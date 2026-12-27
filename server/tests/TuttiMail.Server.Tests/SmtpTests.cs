using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Text;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.DependencyInjection;
using MimeKit;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class SmtpTests
{
    private static ListeningPorts Ports(Mailroom room) => room.Server.App.Services.GetRequiredService<ListeningPorts>();

    private static Task<string> Token(Mailroom room, params string[] scopes) =>
        room.Server.TokenAsync(room.Member, scopes.Length > 0 ? scopes : ["mail.send"]);

    private static async Task<SmtpClient> Connect(Mailroom room, string? token = null)
    {
        var authority = room.Server.Authority();
        var client = new SmtpClient
        {
            ServerCertificateValidationCallback = (_, certificate, _, errors) =>
                TestServer.Trusts(authority, certificate as System.Security.Cryptography.X509Certificates.X509Certificate2, errors),
        };
        await client.ConnectAsync("localhost", Ports(room).Smtp, SecureSocketOptions.StartTls);
        if (token is not null) await client.AuthenticateAsync(Bot, token);
        return client;
    }

    private static MimeMessage Mail(string from, string to, string subject = "Over SMTP")
    {
        var message = new MimeMessage { Subject = subject, Body = new TextPart("plain") { Text = "Hello" } };
        message.From.Add(MailboxAddress.Parse(from));
        message.To.Add(MailboxAddress.Parse(to));
        return message;
    }

    [Theory] // TM-022 AC1
    [InlineData("PLAIN")]
    [InlineData("LOGIN")]
    public async Task A_program_sends_with_its_token_after_starttls(string mechanism)
    {
        await using var room = await OpenAsync();
        using var client = await Connect(room);
        var token = await Token(room);
        Assert.Superset(new HashSet<string> { "PLAIN", "LOGIN" }, client.AuthenticationMechanisms);
        client.AuthenticationMechanisms.RemoveWhere(m => m != mechanism);
        await client.AuthenticateAsync(Bot, token);
        var message = Mail(Bot, Me);

        await client.SendAsync(new MailKit.SendRequest(message, MailboxAddress.Parse(Bot), new[] { MailboxAddress.Parse(Me), MailboxAddress.Parse(Bot) }));

        var received = Assert.Single(await List(room.Owner));
        Assert.Equal("Over SMTP", received.Str("subject"));
        Assert.Equal("test app", received.Str("sentByApp"));
        Assert.Single(await List(room.Member, label: "inbox"));
    }

    [Fact] // TM-022 AC2: exactly what Tutti's workflow alerts use
    public async Task DotNet_SmtpClient_with_EnableSsl_sends()
    {
        await using var room = await OpenAsync();
        var token = await Token(room);
        var authority = room.Server.Authority();
#pragma warning disable SYSLIB0014, SYSLIB0049 // The only way to give SmtpClient a certificate check without the trust store.
        ServicePointManager.ServerCertificateValidationCallback = (_, certificate, _, errors) =>
            TestServer.Trusts(authority, certificate as System.Security.Cryptography.X509Certificates.X509Certificate2, errors);
        try
        {
            using var client = new System.Net.Mail.SmtpClient("localhost", Ports(room).Smtp)
            {
                EnableSsl = true,
                DeliveryMethod = System.Net.Mail.SmtpDeliveryMethod.Network,
                Credentials = new NetworkCredential(Bot, token),
            };
            using var message = new System.Net.Mail.MailMessage(Bot, Bot, "Workflow alert", "A workflow needs you.");
            await client.SendMailAsync(message);

            using var mixed = new System.Net.Mail.MailMessage(Bot, Me, "Not this one", "x");
            mixed.To.Add("someone@example.com");
            await Assert.ThrowsAnyAsync<System.Net.Mail.SmtpException>(() => client.SendMailAsync(mixed));
        }
        finally { ServicePointManager.ServerCertificateValidationCallback = null; }
#pragma warning restore SYSLIB0014, SYSLIB0049

        Assert.Equal(["Workflow alert"], await Subjects(room.Member, label: "inbox"));
        Assert.Empty(await List(room.Owner));
    }

    [Fact] // TM-022 AC3: nothing without STARTTLS and sign-in
    public async Task Nothing_is_accepted_without_starttls_and_sign_in()
    {
        await using var room = await OpenAsync();
        var token = await Token(room);
        var plain = Convert.ToBase64String(Bytes($"\0{Bot}\0{token}"));
        await using var session = await Raw.ConnectAsync(Ports(room).Smtp);

        var hello = await session.Command("EHLO client");
        Assert.Contains("STARTTLS", hello);
        Assert.DoesNotContain("AUTH", hello.Replace("STARTTLS", ""));
        Assert.StartsWith("5", await session.Command($"AUTH PLAIN {plain}"));
        Assert.StartsWith("5", await session.Command($"MAIL FROM:<{Bot}>"));

        await session.StartTls(room.Server);
        await session.Command("EHLO client");
        Assert.StartsWith("530", await session.Command($"MAIL FROM:<{Bot}>"));
        Assert.Empty(await List(room.Owner));
    }

    [Fact] // TM-022, TM-014: only an app token with mail.send, for its own address
    public async Task Passwords_other_scopes_and_other_addresses_do_not_sign_in()
    {
        await using var room = await OpenAsync();
        var readOnly = await Token(room, "mail.read");
        var good = await Token(room);

        foreach (var (user, secret) in new[] { (Bot, Secrets.Password), (Bot, readOnly), (Me, good), (Bot, "wrong") })
        {
            using var client = await Connect(room);
            await Assert.ThrowsAsync<AuthenticationException>(() => client.AuthenticateAsync(user, secret));
        }
    }

    [Fact] // TM-021
    public async Task The_sender_must_be_the_signed_in_account()
    {
        await using var room = await OpenAsync();
        using var client = await Connect(room, await Token(room));
        var spoofed = Mail(Me, Me);
        var twoSenders = Mail(Bot, Me);
        twoSenders.From.Add(MailboxAddress.Parse(Me));
        var sender = Mail(Bot, Me);
        sender.Sender = MailboxAddress.Parse(Me);

        await Assert.ThrowsAsync<SmtpCommandException>(() => client.SendAsync(new MailKit.SendRequest(spoofed, MailboxAddress.Parse(Me), new[] { MailboxAddress.Parse(Me) })));
        foreach (var message in new[] { spoofed, twoSenders, sender })
            await Assert.ThrowsAsync<SmtpCommandException>(() => client.SendAsync(new MailKit.SendRequest(message, MailboxAddress.Parse(Bot), new[] { MailboxAddress.Parse(Me) })));

        Assert.Empty(await List(room.Owner));
    }

    [Theory] // TM-020
    [InlineData("someone@example.com", "only within home.arpa")]
    [InlineData("nobody@home.arpa", "no account")]
    public async Task One_refused_recipient_refuses_the_whole_message(string address, string reason)
    {
        await using var room = await OpenAsync();
        await using var session = await Raw.SignedInAsync(room, await Token(room));

        await session.Command($"MAIL FROM:<{Bot}>");
        Assert.StartsWith("250", await session.Command($"RCPT TO:<{Me}>"));
        var refused = await session.Command($"RCPT TO:<{address}>");
        Assert.StartsWith("550", refused);
        Assert.Contains(address, refused);
        Assert.Contains(reason, refused);
        await session.Command("DATA");
        Assert.StartsWith("5", await session.Command($"From: {Bot}\r\nTo: {Me}\r\nSubject: x\r\n\r\nx\r\n."));
        Assert.Empty(await List(room.Owner));
    }

    [Fact] // TM-020: a header cannot name anyone outside either
    public async Task A_header_recipient_outside_the_domain_is_refused()
    {
        await using var room = await OpenAsync();
        using var client = await Connect(room, await Token(room));

        await Assert.ThrowsAsync<SmtpCommandException>(() =>
            client.SendAsync(Mail(Bot, "someone@example.com"), MailboxAddress.Parse(Bot), new[] { MailboxAddress.Parse(Me) }));
        Assert.Empty(await List(room.Owner));
    }

    [Theory] // TM-022 AC4: smuggling and header injection with bare line endings
    [InlineData("hello\n.\nMAIL FROM:<tutti@home.arpa>\r\n")]
    [InlineData("hello\r\n\n.\r\nmore\r\n")]
    [InlineData("hello\r.\r\n")]
    [InlineData("a\nBcc: quinntyne@home.arpa\r\n")]
    public async Task Bare_line_endings_are_refused(string body)
    {
        await using var room = await OpenAsync();
        await using var session = await Raw.SignedInAsync(room, await Token(room));
        await session.Command($"MAIL FROM:<{Bot}>");
        await session.Command($"RCPT TO:<{Me}>");
        await session.Command("DATA");

        var answer = await session.Command($"From: {Bot}\r\nTo: {Me}\r\nSubject: x\r\n\r\n{body}\r\n.");

        Assert.StartsWith("5", answer);
        Assert.Empty(await List(room.Owner));
    }

    [Fact] // TM-006
    public async Task A_message_over_the_limit_is_answered_552()
    {
        await using var room = await OpenAsync("--MaxMessageBytes=100000");
        using var client = await Connect(room, await Token(room));
        var big = Mail(Bot, Me);
        big.Body = new TextPart("plain") { Text = string.Concat(Enumerable.Repeat(new string('x', 70) + "\r\n", 2000)) };

        var refused = await Assert.ThrowsAnyAsync<Exception>(() => client.SendAsync(new MailKit.SendRequest(big)));

        if (refused is SmtpCommandException command) Assert.Equal(552, (int)command.StatusCode);
        Assert.Empty(await List(room.Owner));
        await room.Server.Client().GetJsonAsync("/api/v1/health");
    }

    [Fact] // TM-006 AC3
    public async Task Malformed_and_deeply_nested_mime_does_not_stop_the_server()
    {
        await using var room = await OpenAsync();
        await using var session = await Raw.SignedInAsync(room, await Token(room));
        var nested = new StringBuilder($"From: {Bot}\r\nTo: {Me}\r\nSubject: nested\r\n");
        for (var i = 0; i < 5000; i++) nested.Append($"Content-Type: multipart/mixed; boundary=b{i}\r\n\r\n--b{i}\r\n");
        nested.Append("\r\ndeep");

        foreach (var data in new[] { nested.ToString(), $"From: {Bot}\r\nContent-Type: multipart/mixed\r\n\r\n--\r\n\u0001\u0002", "not a header at all", "" })
        {
            await session.Command("RSET");
            await session.Command($"MAIL FROM:<{Bot}>");
            await session.Command($"RCPT TO:<{Me}>");
            await session.Command("DATA");
            Assert.Matches("^[25]", await session.Command(data + "\r\n."));
        }

        await room.Server.Client().GetJsonAsync("/api/v1/health");
        foreach (var message in await List(room.Owner))
            await room.Owner.GetJsonAsync($"/api/v1/messages/{message.Str("id")}");
    }

    [Fact] // TM-013
    public async Task Repeated_failed_sign_ins_are_answered_421()
    {
        await using var room = await OpenAsync();
        var token = await Token(room);
        var codes = new List<string>();
        var wrong = Convert.ToBase64String(Bytes($"\0{Bot}\0wrong"));
        for (var i = 0; i < 12 && (codes.Count == 0 || codes[^1] != "421"); i++)
        {
            await using var session = await Raw.ConnectAsync(Ports(room).Smtp);
            await session.Command("EHLO client");
            await session.StartTls(room.Server);
            await session.Command("EHLO client");
            codes.Add((await session.Command($"AUTH PLAIN {wrong}"))[..3]);
        }

        Assert.Equal("421", codes[^1]);
        Assert.Equal(10, codes.Count);
        using var client = await Connect(room);
        await Assert.ThrowsAnyAsync<Exception>(() => client.AuthenticateAsync(Bot, token));
    }

    [Fact] // TM-002
    public async Task A_public_address_gets_no_smtp_greeting()
    {
        await using var room = await OpenAsync();
        room.Server.Addresses.From = IPAddress.Parse("203.0.113.5");

        await Assert.ThrowsAnyAsync<Exception>(async () =>
        {
            await using var session = await Raw.ConnectAsync(Ports(room).Smtp);
        });
    }

    [Fact] // TM-004
    public async Task Port_25_is_off_by_default_and_when_on_takes_local_mail_only()
    {
        await using (var closed = await OpenAsync())
            Assert.Equal(0, Ports(closed).Smtp25);
        await using var room = await OpenAsync($"--Smtp25Port={TestServer.FreePort()}");
        await using var session = await Raw.ConnectAsync(Ports(room).Smtp25);
        await session.Command("EHLO device");

        Assert.StartsWith("5", await session.Command($"MAIL FROM:<{Bot}>"));
        Assert.StartsWith("250", await session.Command("MAIL FROM:<scanner@home.arpa>"));
        Assert.StartsWith("550", await session.Command("RCPT TO:<someone@example.com>"));
        await session.Command("RSET");
        await session.Command("MAIL FROM:<scanner@home.arpa>");
        Assert.StartsWith("250", await session.Command($"RCPT TO:<{Me}>"));
        await session.Command("DATA");
        Assert.StartsWith("250", await session.Command($"From: scanner@home.arpa\r\nTo: {Me}\r\nSubject: Scan\r\n\r\nDone\r\n."));

        Assert.Equal(["Scan"], await Subjects(room.Owner));
    }

    [Fact] // TM-023
    public async Task Envelope_only_recipients_are_blind_copies()
    {
        await using var room = await OpenAsync();
        using var client = await Connect(room, await Token(room));
        var message = Mail(Bot, Bot);
        message.Bcc.Add(MailboxAddress.Parse(Me));

        await client.SendAsync(new MailKit.SendRequest(message, MailboxAddress.Parse(Bot), new[] { MailboxAddress.Parse(Bot), MailboxAddress.Parse(Me) }));

        var mine = (await List(room.Owner))[0].Str("id");
        Assert.Empty((await room.Owner.GetJsonAsync($"/api/v1/messages/{mine}")).Items("bcc"));
        Assert.DoesNotContain("Bcc", await room.Owner.GetStringAsync($"/api/v1/messages/{mine}/raw"));
    }
}

/// <summary>SMTP spoken by hand, for what a well-behaved client would never send.</summary>
public sealed class Raw : IAsyncDisposable
{
    private readonly TcpClient _tcp = new();
    private Stream _stream = null!;

    public static async Task<Raw> ConnectAsync(int port)
    {
        var raw = new Raw();
        await raw._tcp.ConnectAsync(IPAddress.Loopback, port);
        raw._stream = raw._tcp.GetStream();
        Assert.StartsWith("220", await raw.ReadAsync());
        return raw;
    }

    public static async Task<Raw> SignedInAsync(Mailroom room, string token)
    {
        var raw = await ConnectAsync(room.Server.App.Services.GetRequiredService<ListeningPorts>().Smtp);
        await raw.Command("EHLO client");
        await raw.StartTls(room.Server);
        await raw.Command("EHLO client");
        var plain = Convert.ToBase64String(Encoding.UTF8.GetBytes($"\0{Mailroom.Bot}\0{token}"));
        Assert.StartsWith("235", await raw.Command($"AUTH PLAIN {plain}"));
        return raw;
    }

    public async Task StartTls(TestServer server)
    {
        Assert.StartsWith("220", await Command("STARTTLS"));
        var authority = server.Authority();
        var secure = new SslStream(_stream, false, (_, certificate, _, errors) =>
            TestServer.Trusts(authority, certificate as System.Security.Cryptography.X509Certificates.X509Certificate2, errors));
        await secure.AuthenticateAsClientAsync("localhost");
        _stream = secure;
    }

    public async Task<string> Command(string line)
    {
        await _stream.WriteAsync(Encoding.UTF8.GetBytes(line + "\r\n"));
        return await ReadAsync();
    }

    private async Task<string> ReadAsync()
    {
        var reply = new StringBuilder();
        var buffer = new byte[4096];
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        while (true)
        {
            var read = await _stream.ReadAsync(buffer, timeout.Token);
            if (read == 0) return reply.Length > 0 ? reply.ToString() : throw new IOException("Closed.");
            reply.Append(Encoding.UTF8.GetString(buffer, 0, read));
            var lines = reply.ToString().Split("\r\n");
            // The last line of a reply has a space after the code.
            if (reply.ToString().EndsWith("\r\n", StringComparison.Ordinal) && lines[^2].Length > 3 && lines[^2][3] == ' ')
                return reply.ToString();
        }
    }

    public ValueTask DisposeAsync()
    {
        _stream.Dispose();
        _tcp.Dispose();
        return ValueTask.CompletedTask;
    }
}
