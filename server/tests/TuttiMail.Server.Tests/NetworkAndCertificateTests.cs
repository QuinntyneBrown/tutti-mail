using System.Net;
using System.Security.Cryptography.X509Certificates;
using TuttiMail.Server.Network;

namespace TuttiMail.Server.Tests;

public sealed class NetworkAndCertificateTests
{
    [Theory] // TM-002 AC1
    [InlineData("127.0.0.1", true)]
    [InlineData("10.0.0.7", true)]
    [InlineData("172.16.0.9", true)]
    [InlineData("192.168.1.20", true)]
    [InlineData("169.254.1.5", true)]
    [InlineData("::1", true)]
    [InlineData("fe80::1", true)]
    [InlineData("fd00::1", true)]
    [InlineData("::ffff:192.168.1.20", true)]
    [InlineData("203.0.113.5", false)]
    [InlineData("::ffff:203.0.113.5", false)]
    [InlineData("2001:db8::1", false)]
    public void Only_private_and_loopback_addresses_are_allowed(string address, bool allowed) =>
        Assert.Equal(allowed, PrivateNetwork.Allows(IPAddress.Parse(address)));

    [Fact] // TM-002 AC1, AC2
    public async Task Connection_from_a_public_address_is_refused_even_with_forwarded_headers()
    {
        await using var server = await TestServer.StartAsync();
        server.Addresses.From = IPAddress.Parse("203.0.113.5");
        var client = server.Client();
        client.DefaultRequestHeaders.Add("X-Forwarded-For", "127.0.0.1");

        await Assert.ThrowsAsync<HttpRequestException>(() => client.GetAsync("/api/v1/health"));
    }

    [Theory] // TM-002 AC3
    [InlineData("evil.example", HttpStatusCode.MisdirectedRequest)]
    [InlineData("203.0.113.5", HttpStatusCode.MisdirectedRequest)]
    [InlineData("testbox", HttpStatusCode.OK)]
    [InlineData("TESTBOX.local:8443", HttpStatusCode.OK)]
    [InlineData("127.0.0.1", HttpStatusCode.OK)]
    public async Task Host_must_name_this_server(string host, HttpStatusCode expected)
    {
        await using var server = await TestServer.StartAsync();
        var client = server.Client();
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/health");
        request.Headers.Host = host;
        // The certificate is checked against the Host name by .NET, so name checks are left to other tests here.
        var authority = server.Authority();
        using var lax = new HttpClient(new HttpClientHandler
        {
            ServerCertificateCustomValidationCallback = (_, certificate, _, _) =>
                TestServer.Trusts(authority, certificate, System.Net.Security.SslPolicyErrors.None),
        })
        { BaseAddress = server.BaseAddress };

        var response = await lax.SendAsync(request);

        await response.ReadAsync(expected);
    }

    [Fact] // TM-003 AC1, AC3
    public async Task The_server_has_its_own_authority_and_offers_only_its_public_part()
    {
        await using var server = await TestServer.StartAsync();
        var client = server.Client();

        var response = await client.GetAsync("/api/v1/setup/ca.crt");
        var pem = await response.Content.ReadAsStringAsync();
        var setup = await client.GetJsonAsync("/api/v1/setup");

        Assert.Equal("application/x-pem-file", response.Content.Headers.ContentType?.MediaType);
        Assert.DoesNotContain("PRIVATE KEY", pem);
        using var authority = X509Certificate2.CreateFromPem(pem);
        Assert.Equal(Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(authority.RawData)), setup.Str("certificateSha256"));
        if (!OperatingSystem.IsWindows())
        {
            foreach (var key in Directory.GetFiles(Path.Combine(server.Data, "certs"), "*.pfx"))
                Assert.Equal(UnixFileMode.UserRead | UnixFileMode.UserWrite, File.GetUnixFileMode(key));
            Assert.Equal((UnixFileMode)0, File.GetUnixFileMode(server.Data) & (UnixFileMode.OtherRead | UnixFileMode.GroupRead));
        }
    }

    [Fact] // TM-003 AC2
    public async Task The_server_certificate_is_renewed_from_the_same_authority_near_its_end()
    {
        await using var server = await TestServer.StartAsync();
        var authority = server.Authority().Thumbprint;
        var first = await ServedCertificateAsync(server);

        server.Time.Offset = TimeSpan.FromDays(380);
        await server.RestartAsync();
        var second = await ServedCertificateAsync(server);

        Assert.NotEqual(first.Thumbprint, second.Thumbprint);
        Assert.True(second.NotAfter > first.NotAfter);
        Assert.Equal(authority, server.Authority().Thumbprint);
    }

    [Fact] // TM-003, after the computer is renamed or a backup is restored elsewhere
    public async Task A_new_computer_name_gets_a_certificate_the_same_authority_may_issue()
    {
        await using var server = await TestServer.StartAsync();
        var authority = server.Authority().Thumbprint;

        await server.RestartAsync("--ComputerName=newbox");

        var certificate = await ServedCertificateAsync(server);
        Assert.True(certificate.MatchesHostname("newbox.local"));
        Assert.True(TestServer.Trusts(server.Authority(), certificate, System.Net.Security.SslPolicyErrors.None));
        Assert.Equal(authority, server.Authority().Thumbprint);
    }

    [Fact] // TM-003 AC4
    public async Task Nothing_is_served_over_plain_http()
    {
        await using var server = await TestServer.StartAsync();
        using var plain = new HttpClient();

        await Assert.ThrowsAsync<HttpRequestException>(() => plain.GetAsync($"http://localhost:{server.BaseAddress.Port}/api/v1/health"));
    }

    private static async Task<X509Certificate2> ServedCertificateAsync(TestServer server)
    {
        X509Certificate2? served = null;
        using var client = new HttpClient(new HttpClientHandler
        {
            ServerCertificateCustomValidationCallback = (_, certificate, _, _) =>
            {
                served = X509CertificateLoader.LoadCertificate(certificate!.RawData);
                return true;
            },
        });
        await client.GetAsync(new Uri(server.BaseAddress, "/api/v1/health"));
        return served!;
    }
}
