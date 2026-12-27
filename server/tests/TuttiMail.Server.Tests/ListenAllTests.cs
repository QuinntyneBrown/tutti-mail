using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography.X509Certificates;

namespace TuttiMail.Server.Tests;

public sealed class ListenAllTests
{
    /// <summary>
    /// The installed server listens on every address. Tests on a person's computer stay on loopback, so this
    /// runs only on CI's throwaway machines.
    /// </summary>
    [Fact] // TM-001 AC1
    public async Task By_default_https_and_smtp_answer_over_ipv4_and_ipv6()
    {
        if (Environment.GetEnvironmentVariable("CI") is null) return;
        var smtp = TestServer.FreePort();
        await using var server = await TestServer.StartAsync("--Listen=", $"--SmtpPort={smtp}");

        foreach (var address in new[] { IPAddress.Loopback, IPAddress.IPv6Loopback })
        {
            using var tcp = new TcpClient(address.AddressFamily);
            await tcp.ConnectAsync(address, smtp);
            using var reader = new StreamReader(tcp.GetStream());
            Assert.StartsWith("220", await reader.ReadLineAsync());

            var host = address.AddressFamily == AddressFamily.InterNetworkV6 ? "[::1]" : "127.0.0.1";
            using var authority = server.Authority();
            using var https = new HttpClient(new HttpClientHandler
            {
                ServerCertificateCustomValidationCallback = (_, certificate, _, errors) => TestServer.Trusts(authority, certificate, errors),
            });
            (await https.GetAsync($"https://{host}:{server.BaseAddress.Port}/api/v1/health")).EnsureSuccessStatusCode();
        }
    }
}
