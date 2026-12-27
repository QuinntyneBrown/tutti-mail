using System.Diagnostics;
using System.Net;
using System.Security.Cryptography.X509Certificates;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

/// <summary>The server as its own process, killed without warning.</summary>
public sealed class DurabilityTests : IDisposable
{
    private readonly string _data = Directory.CreateTempSubdirectory("tutti-mail-crash-").FullName;
    private readonly int _port = TestServer.FreePort();
    private readonly int _smtp = TestServer.FreePort();
    private Process? _process;

    public void Dispose()
    {
        Kill();
        Directory.Delete(_data, recursive: true);
    }

    [Fact] // TM-005 AC1, TM-028 AC2
    public async Task Accepted_mail_survives_a_sudden_stop_and_arrives_exactly_once()
    {
        using var owner = await StartAsync();
        var session = await owner.PostJsonAsync("/api/v1/setup",
            new { localPart = "quinntyne", displayName = "Q", password = Secrets.Password }, HttpStatusCode.Created);
        owner.DefaultRequestHeaders.Add("X-CSRF-Token", session.Str("csrfToken"));
        await Send(owner, new { to = new[] { Me }, subject = "Delayed", text = "t", undoSeconds = 3 });
        await Send(owner, Me, "Immediate");
        var token = (await owner.PostJsonAsync("/api/v1/tokens", new { name = "a", scopes = new[] { "mail.send" } }, HttpStatusCode.Created)).Str("token");
        await SendBySmtpAsync(token);

        Kill();
        using var after = await StartAsync();
        var again = await after.PostJsonAsync("/api/v1/session", new { address = Me, password = Secrets.Password });
        after.DefaultRequestHeaders.Add("X-CSRF-Token", again.Str("csrfToken"));

        await DraftTests.Eventually(async () => (await List(after)).Length == 3);
        await Task.Delay(500);
        Assert.Equal(["By SMTP", "Delayed", "Immediate"], await Subjects(after));
    }

    /// <summary>Returns as soon as the server has answered 250.</summary>
    private async Task SendBySmtpAsync(string token)
    {
        using var authority = X509Certificate2.CreateFromPem(File.ReadAllText(Path.Combine(_data, "certs", "ca.crt")));
        using var client = new MailKit.Net.Smtp.SmtpClient
        {
            ServerCertificateValidationCallback = (_, certificate, _, errors) => TestServer.Trusts(authority, certificate as X509Certificate2, errors),
        };
        await client.ConnectAsync("localhost", _smtp, MailKit.Security.SecureSocketOptions.StartTls);
        await client.AuthenticateAsync(Me, token);
        var message = new MimeKit.MimeMessage { Subject = "By SMTP", Body = new MimeKit.TextPart("plain") { Text = "t" } };
        message.From.Add(MimeKit.MailboxAddress.Parse(Me));
        message.To.Add(MimeKit.MailboxAddress.Parse(Me));
        await client.SendAsync(new MailKit.SendRequest(message));
    }

    private void Kill()
    {
        if (_process is null) return;
        _process.Kill(entireProcessTree: true);
        _process.WaitForExit();
        _process.Dispose();
        _process = null;
    }

    private async Task<HttpClient> StartAsync()
    {
        var start = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (var argument in new[] { Path.Combine(AppContext.BaseDirectory, "TuttiMail.Server.dll"), $"--Data={_data}",
            $"--Port={_port}", $"--SmtpPort={_smtp}", "--Listen=127.0.0.1", "--ComputerName=testbox", $"--webroot={_data}" })
            start.ArgumentList.Add(argument);
        _process = Process.Start(start)!;
        _process.OutputDataReceived += (_, _) => { };
        _process.ErrorDataReceived += (_, _) => { };
        _process.BeginOutputReadLine();
        _process.BeginErrorReadLine();
        var client = new HttpClient(new HttpClientHandler
        {
            ServerCertificateCustomValidationCallback = (_, certificate, _, errors) =>
            {
                using var authority = X509Certificate2.CreateFromPem(File.ReadAllText(Path.Combine(_data, "certs", "ca.crt")));
                return TestServer.Trusts(authority, certificate, errors);
            },
        })
        { BaseAddress = new($"https://localhost:{_port}") };
        await DraftTests.Eventually(async () =>
        {
            try { return (await client.GetAsync("/api/v1/health")).IsSuccessStatusCode; }
            catch (HttpRequestException) { return false; }
        });
        return client;
    }
}
