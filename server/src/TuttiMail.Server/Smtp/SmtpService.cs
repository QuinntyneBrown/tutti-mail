using System.Buffers;
using System.Net;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using Microsoft.Data.Sqlite;
using MimeKit;
using MimeKit.Utils;
using SmtpServer;
using SmtpServer.Authentication;
using SmtpServer.IO;
using SmtpServer.Mail;
using SmtpServer.Net;
using SmtpServer.Protocol;
using SmtpServer.Storage;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Certificates;
using TuttiMail.Server.Mail;
using TuttiMail.Server.Network;
using Recipient = TuttiMail.Server.Mail.Recipient;

namespace TuttiMail.Server.Smtp;

/// <summary>
/// Submission on 587 with STARTTLS and an app token (TM-022), and port 25 only when turned on (TM-004).
/// Nothing is relayed: every recipient is a local account.
/// </summary>
public sealed class SmtpService(
    ServerOptions options, LocalAuthority authority, ClientAddresses addresses, ListeningPorts ports, TimeProvider time,
    AccountStore accounts, RateLimiter limiter, Sending sending, Outbox outbox, ILogger<SmtpService> logger)
    : IHostedService, IUserAuthenticator, IMailboxFilter, IMessageStore, ICertificateFactory, IEndpointListenerFactory
{
    private const string TokenKey = "tutti-mail:token";
    private const string RefusedKey = "tutti-mail:refused";
    private readonly CancellationTokenSource _stop = new();
    private Task _running = Task.CompletedTask;

    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var builder = new SmtpServerOptionsBuilder()
            .ServerName($"{options.ComputerName}.local")
            .MaxMessageSize((int)Math.Min(options.MaxMessageBytes, int.MaxValue), MaxMessageSizeHandling.Strict)
            .MaxAuthenticationAttempts(3);
        IPAddress[] listen = options.Listen is { } only ? [only] : [IPAddress.Any, IPAddress.IPv6Any];
        var endpoints = 0;
        foreach (var (port, submission) in new[] { (options.SmtpPort, true), (options.Smtp25Port, false) })
        {
            if (!submission && port == 0) continue;
            foreach (var address in listen)
            {
                endpoints++;
                builder.Endpoint(endpoint => endpoint
                    .Endpoint(new IPEndPoint(address, port))
                    .AuthenticationRequired(submission)
                    .AllowUnsecureAuthentication(false)
                    .SessionTimeout(TimeSpan.FromMinutes(5))
                    .SupportedSslProtocols(SslProtocols.Tls12 | SslProtocols.Tls13)
                    .Certificate(this));
            }
        }

        var services = new SmtpServer.ComponentModel.ServiceProvider();
        services.Add((IUserAuthenticator)this);
        services.Add((IMailboxFilter)this);
        services.Add((IMessageStore)this);
        services.Add((IEndpointListenerFactory)this);
        var server = new SmtpServer.SmtpServer(builder.Build(), services);

        var listening = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _listening = (definition, endpoint) =>
        {
            var port = ((IPEndPoint)endpoint).Port;
            if (definition.AuthenticationRequired) ports.Smtp = port;
            else ports.Smtp25 = port;
            if (Interlocked.Decrement(ref endpoints) == 0) listening.TrySetResult();
        };
        _running = server.StartAsync(_stop.Token);
        // A port in use must stop the start, not fail unseen.
        if (await Task.WhenAny(listening.Task, _running).WaitAsync(TimeSpan.FromSeconds(30), cancellationToken) == _running)
        {
            await _running;
            throw new InvalidOperationException("SMTP could not listen.");
        }
    }

    public async Task StopAsync(CancellationToken cancellationToken)
    {
        await _stop.CancelAsync();
        try { await _running.WaitAsync(TimeSpan.FromSeconds(5), cancellationToken); }
        catch (Exception exception) when (exception is OperationCanceledException or TimeoutException or System.Net.Sockets.SocketException) { }
    }

    public X509Certificate GetServerCertificate(ISessionContext context) => authority.ServerCertificate;

    // The private-network guard (TM-002): an outside connection is closed before it is greeted.

    private Action<IEndpointDefinition, EndPoint> _listening = (_, _) => { };

    public IEndpointListener CreateListener(IEndpointDefinition endpointDefinition)
    {
        var factory = new EndpointListenerFactory();
        factory.EndpointStarted += (_, e) => _listening(e.EndpointDefinition, e.LocalEndPoint);
        return new Guarded(factory.CreateListener(endpointDefinition), addresses, _connections,
            // Before sign-in there is nothing to send but commands.
            context => endpointDefinition.AuthenticationRequired && !context.Properties.ContainsKey(TokenKey)
                ? MaxUnsignedBytes : options.MaxMessageBytes + 1024 * 1024);
    }

    private const int MaxUnsignedBytes = 64 * 1024;
    private readonly ConnectionCount _connections = new();

    private sealed class Guarded(
        IEndpointListener inner, ClientAddresses addresses, ConnectionCount connections, Func<ISessionContext, long> limit) : IEndpointListener
    {
        public async Task<ISecurableDuplexPipe> GetPipeAsync(ISessionContext context, CancellationToken cancellationToken)
        {
            while (true)
            {
                var pipe = await inner.GetPipeAsync(context, cancellationToken);
                if (context.Properties[EndpointListener.RemoteEndPointKey] is IPEndPoint remote && PrivateNetwork.Allows(addresses.Of(remote.Address)))
                {
                    var source = PrivateNetwork.Source(addresses.Of(remote.Address));
                    if (connections.TryAdd(source))
                        return new LimitedPipe(pipe, () => limit(context), () => connections.Remove(source));
                }
                pipe.Dispose();
                // The library adds the addresses to the session, and cannot add them twice.
                context.Properties.Clear();
            }
        }

        public void Dispose() => inner.Dispose();
    }

    private IPAddress Remote(ISessionContext context) =>
        context.Properties[EndpointListener.RemoteEndPointKey] is IPEndPoint remote ? addresses.Of(remote.Address) : IPAddress.None;

    private static SmtpResponseException Refuse(SmtpReplyCode code, string message, bool quit = false) =>
        new(new SmtpResponse(code, message), quit);

    // Sign-in: the account's address and an app token with mail.send. Passwords are not accepted here.

    public async Task<bool> AuthenticateAsync(ISessionContext context, string user, string password, CancellationToken cancellationToken)
    {
        var remote = Remote(context);
        try
        {
            var ok = await limiter.AttemptAsync(remote, user, () => SignedIn(user, password) is not null);
            if (ok) context.Properties[TokenKey] = (user, password);
            else
            {
                accounts.Audit("signin_failed", null, remote, "SMTP");
                if (limiter.Blocked(remote) is not null) throw Refuse(SmtpReplyCode.ServiceUnavailable, "Too many failed sign-ins. Try again later.", quit: true);
            }
            return ok;
        }
        catch (ApiException)
        {
            throw Refuse(SmtpReplyCode.ServiceUnavailable, "Too many failed sign-ins. Try again later.", quit: true);
        }
    }

    private Identity? SignedIn(string user, string token) =>
        accounts.FindToken(token) is { } identity && identity.Scopes.Contains(Scopes.Send)
        && identity.Account.Address.Equals(user, StringComparison.OrdinalIgnoreCase) ? identity : null;

    /// <summary>The token is checked again for each message, so that revoking it works at once.</summary>
    private Identity Current(ISessionContext context) =>
        context.Properties.TryGetValue(TokenKey, out var value) && value is ValueTuple<string, string>(var user, var token) && SignedIn(user, token) is { } identity
            ? identity
            : throw Refuse(SmtpReplyCode.AuthenticationRequired, "Sign in again.", quit: true);

    public Task<bool> CanAcceptFromAsync(ISessionContext context, IMailbox from, int size, CancellationToken cancellationToken)
    {
        context.Properties.Remove(RefusedKey);
        if (size > options.MaxMessageBytes) throw Refuse(SmtpReplyCode.SizeLimitExceeded, Limit());
        var address = $"{from.User}@{from.Host}";
        if (context.EndpointDefinition.AuthenticationRequired)
        {
            if (!address.Equals(Current(context).Account.Address, StringComparison.OrdinalIgnoreCase))
                throw Refuse(SmtpReplyCode.MailboxNameNotAllowed, "The sender must be the address you signed in with.");
        }
        else if (accounts.FindForSignIn(address) is not null)
            throw Refuse(SmtpReplyCode.MailboxNameNotAllowed, "Sign in on the submission port to send as this address.");
        return Task.FromResult(true);
    }

    public Task<bool> CanDeliverToAsync(ISessionContext context, IMailbox to, IMailbox from, CancellationToken cancellationToken)
    {
        var address = $"{to.User}@{to.Host}";
        try
        {
            sending.LocalRecipients([("to", address)]);
        }
        catch (ApiException refused)
        {
            // The whole message is refused, not only this recipient (TM-020).
            context.Properties[RefusedKey] = true;
            throw Refuse(SmtpReplyCode.MailboxUnavailable, Printable(refused.Message));
        }
        return Task.FromResult(true);
    }

    private static string Printable(string text) => new([.. text.Select(c => c is >= ' ' and <= '~' ? c : '?')]);

    private string Limit() => $"A message can be at most {options.MaxMessageBytes} bytes.";

    public Task<SmtpResponse> SaveAsync(ISessionContext context, IMessageTransaction transaction, ReadOnlySequence<byte> buffer, CancellationToken cancellationToken)
    {
        try
        {
            return Task.FromResult(Save(context, transaction, buffer));
        }
        catch (SmtpResponseException refused)
        {
            return Task.FromResult(refused.Response);
        }
        catch (ApiException refused)
        {
            return Task.FromResult(new SmtpResponse(
                refused.Status == 413 ? SmtpReplyCode.SizeLimitExceeded : SmtpReplyCode.MailboxUnavailable, Printable(refused.Message)));
        }
        catch (Exception exception) when (exception is IOException or SqliteException)
        {
            logger.LogError("SMTP could not store a message: {Exception}", exception.GetType().Name);
            return Task.FromResult(new SmtpResponse(SmtpReplyCode.InsufficientStorage, "The server cannot store this now. Try again later."));
        }
        catch (Exception exception)
        {
            logger.LogError("SMTP could not read a message: {Exception}", exception.GetType().Name);
            return Task.FromResult(new SmtpResponse(SmtpReplyCode.TransactionFailed, "The message could not be read."));
        }
    }

    private SmtpResponse Save(ISessionContext context, IMessageTransaction transaction, ReadOnlySequence<byte> buffer)
    {
        if (context.Properties.ContainsKey(RefusedKey))
            return new(SmtpReplyCode.TransactionFailed, "Not sent: a recipient was refused, so nobody receives it.");
        if (buffer.Length > options.MaxMessageBytes) return new(SmtpReplyCode.SizeLimitExceeded, Limit());
        var content = buffer.ToArray();
        for (var i = 0; i < content.Length; i++)
        {
            if (content[i] == '\n' && (i == 0 || content[i - 1] != '\r') || content[i] == '\r' && (i + 1 == content.Length || content[i + 1] != '\n'))
                return new(SmtpReplyCode.TransactionFailed, "Lines must end with CR LF.");
        }

        var signedIn = context.EndpointDefinition.AuthenticationRequired ? Current(context) : null;
        using var stream = new MemoryStream(content);
        var mime = Mime.Parse(stream);

        var from = mime.From.OfType<MailboxAddress>().ToList();
        if (mime.From.Count != 1 || from.Count != 1)
            return new(SmtpReplyCode.MailboxNameNotAllowed, "Give exactly one From address.");
        Account sender;
        if (signedIn is not null)
        {
            sender = signedIn.Account;
            if (new[] { from[0], mime.Sender, mime.ResentSender }.Concat(mime.ResentFrom.OfType<MailboxAddress>())
                .Any(m => m is not null && !m.Address.Equals(sender.Address, StringComparison.OrdinalIgnoreCase)))
                return new(SmtpReplyCode.MailboxNameNotAllowed, "From must be the address you signed in with.");
        }
        else
        {
            if (accounts.FindForSignIn(from[0].Address) is not null)
                return new(SmtpReplyCode.MailboxNameNotAllowed, "Sign in on the submission port to send as this address.");
            // Nobody signed in: the first recipient's account holds the submission until it is delivered.
            sender = accounts.FindForSignIn($"{transaction.To[0].User}@{transaction.To[0].Host}")!.Value.Account;
        }

        var domain = accounts.Domain!;
        var headers = new[] { mime.To, mime.Cc, mime.Bcc }.SelectMany(list => list.Mailboxes).ToList();
        var elsewhere = headers.FirstOrDefault(m => !Sending.IsLocal(m.Address, domain));
        if (elsewhere is not null)
            return new(SmtpReplyCode.MailboxUnavailable, Printable($"This server sends only within {domain}; a header names {elsewhere.Address}."));

        string Kind(string address) =>
            mime.To.Mailboxes.Any(m => m.Address.Equals(address, StringComparison.OrdinalIgnoreCase)) ? "to"
            : mime.Cc.Mailboxes.Any(m => m.Address.Equals(address, StringComparison.OrdinalIgnoreCase)) ? "cc" : "bcc";
        List<Recipient> recipients = sending.LocalRecipients(transaction.To.Select(m => $"{m.User}@{m.Host}").Select(a => (Kind(a), a)));

        mime.Bcc.Clear();
        mime.ResentBcc.Clear();
        if (string.IsNullOrEmpty(mime.MessageId)) mime.MessageId = MimeUtils.GenerateMessageId(domain);
        if (!mime.Headers.Contains(HeaderId.Date)) mime.Date = time.GetUtcNow();

        // Without sign-in the sender is not an account, so it gets no copy.
        outbox.Accept(new Outgoing(sender, mime, recipients, time.GetUtcNow(), signedIn?.TokenName, SenderKeepsCopy: signedIn is not null));
        logger.LogInformation("Accepted a message over SMTP from {Sender}", signedIn is null ? "port 25" : "an app token");
        return SmtpResponse.Ok;
    }
}
