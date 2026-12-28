using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using Microsoft.Extensions.DependencyInjection;
using TuttiMail.Server.Mail;

namespace TuttiMail.Server.Tests;

/// <summary>Attacks another device on the network can try (see SECURITY.md).</summary>
public sealed class SecurityTests
{
    private static int SmtpPort(TestServer server) => server.App.Services.GetRequiredService<ListeningPorts>().Smtp;

    private static async Task<TcpClient> DialAsync(TestServer server)
    {
        var client = new TcpClient();
        await client.ConnectAsync(IPAddress.Loopback, SmtpPort(server));
        return client;
    }

    /// <summary>The next bytes, or 0 once the server has closed the connection.</summary>
    private static async Task<int> ReadAsync(TcpClient client)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        try { return await client.GetStream().ReadAsync(new byte[1024], limit.Token); }
        catch (IOException) { return 0; }
    }

    private static async Task<bool> ClosedByServerAsync(NetworkStream stream)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        var buffer = new byte[1024];
        try
        {
            while (await stream.ReadAsync(buffer, limit.Token) > 0) { }
            return true;
        }
        catch (IOException) { return true; }
        catch (OperationCanceledException) { return false; }
    }

    [Fact] // TM-006: nobody who has not signed in can make the server hold much
    public async Task An_endless_line_before_sign_in_ends_the_connection()
    {
        await using var server = await TestServer.StartAsync();
        using var client = await DialAsync(server);
        Assert.True(await ReadAsync(client) > 0);

        // The server can close during the write. GetStream then rejects the disconnected client.
        var stream = client.GetStream();
        try { await stream.WriteAsync(Enumerable.Repeat((byte)'A', 512 * 1024).ToArray()); }
        catch (IOException) { }

        Assert.True(await ClosedByServerAsync(stream));
    }

    [Fact] // TM-006
    public async Task One_address_cannot_hold_every_smtp_connection()
    {
        await using var server = await TestServer.StartAsync();
        var held = new List<TcpClient>();
        try
        {
            for (var i = 0; i < 20; i++)
            {
                held.Add(await DialAsync(server));
                Assert.True(await ReadAsync(held[i]) > 0);
            }
            using (var another = await DialAsync(server))
                Assert.Equal(0, await ReadAsync(another));

            // Closing one makes room again.
            held[0].Dispose();
            var greeted = 0;
            for (var attempt = 0; attempt < 50 && greeted == 0; attempt++)
            {
                await Task.Delay(100);
                using var next = await DialAsync(server);
                greeted = await ReadAsync(next);
            }
            Assert.True(greeted > 0);
        }
        finally
        {
            foreach (var client in held) client.Dispose();
        }
    }

    [Fact] // TM-002: turning one away does not leave the next one waiting
    public async Task The_connection_after_a_refused_one_is_answered()
    {
        await using var server = await TestServer.StartAsync();
        server.Addresses.From = IPAddress.Parse("203.0.113.5");
        using (var outside = await DialAsync(server))
            Assert.Equal(0, await ReadAsync(outside));

        server.Addresses.From = null;
        using var next = await DialAsync(server);

        Assert.True(await ReadAsync(next) > 0);
    }

    [Fact] // TM-013: a computer has many IPv6 addresses
    public async Task Changing_ipv6_address_does_not_reset_the_sign_in_limit()
    {
        await using var server = await TestServer.StartAsync();
        await server.SetupOwnerAsync();
        var client = server.Client();
        var statuses = new List<HttpStatusCode>();
        for (var i = 1; i <= 11; i++)
        {
            server.Addresses.From = IPAddress.Parse($"fd00:1234:5678:9::{i:x}");
            statuses.Add((await client.PostAsJsonAsync("/api/v1/session", new { address = $"nobody{i}@home.arpa", password = "not the password" })).StatusCode);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[^1]);
        // Another part of the network is not affected.
        server.Addresses.From = IPAddress.Parse("fd00:1234:5678:a::1");
        await server.SignInAsync("quinntyne@home.arpa");
    }

    [Theory] // TM-006
    [InlineData("/api/v1/session")]
    [InlineData("/api/v1/setup")]
    public async Task A_route_open_to_anyone_takes_only_a_small_body(string route)
    {
        await using var server = await TestServer.StartAsync();

        var answer = await server.Client().PostAsJsonAsync(route, new { password = new string('x', 200_000) });

        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, answer.StatusCode);
    }

    [Fact] // TM-013: a stolen session must not be a way to guess the password
    public async Task Guessing_the_current_password_is_limited()
    {
        await using var server = await TestServer.StartAsync();
        var owner = await server.SetupOwnerAsync();
        for (var i = 0; i < 10; i++)
            Assert.Equal(HttpStatusCode.UnprocessableEntity,
                (await owner.PutAsJsonAsync("/api/v1/account/password", new { currentPassword = $"wrong {i}", newPassword = Secrets.Password + "x" })).StatusCode);

        var right = await owner.PutAsJsonAsync("/api/v1/account/password", new { currentPassword = Secrets.Password, newPassword = Secrets.Password + "x" });

        Assert.Equal(HttpStatusCode.TooManyRequests, right.StatusCode);
    }

    [Fact] // TM-027: nothing invisible can turn a name around
    public void A_file_name_loses_every_direction_control()
    {
        var controls = "\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069\u2028\u2029";

        Assert.Equal("invoicefdp.exe", Mime.SafeName($"invoice{controls}fdp.exe"));
    }
}
