// Acceptance tests for L2-071 (TM-016). Each client has its own cookie jar.
using System.Net;

namespace TuttiMail.Server.Tests;

public sealed class LocalSignInTests
{
    private const string Local = "/api/v1/session/local";

    private static void SameOrigin(HttpClient client) =>
        client.DefaultRequestHeaders.Add("Origin", client.BaseAddress!.GetLeftPart(UriPartial.Authority));

    private static async Task<bool> Offered(HttpClient client) =>
        (await client.GetJsonAsync("/api/v1/setup")).GetProperty("canSignInLocally").GetBoolean();

    private static async Task Refused(HttpClient client)
    {
        var response = await client.PostAsync(Local, null);
        await response.ReadAsync(HttpStatusCode.Forbidden);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact] // TM-016, TM-010, TM-012, TM-015
    public async Task Local_sign_in_after_setup_creates_an_audited_revocable_owner_session()
    {
        await using var server = await TestServer.StartAsync();
        var client = server.Client();
        SameOrigin(client);
        await Refused(client);
        Assert.False(await Offered(client));

        var owner = await server.SetupOwnerAsync("zoe");
        await server.AddAccountAsync(owner, "alex");
        Assert.True(await Offered(client));
        await client.GetJsonAsync("/api/v1/session", HttpStatusCode.Unauthorized);

        var response = await client.PostAsync(Local, null);
        var session = await response.ReadAsync();
        Assert.Equal("zoe@home.arpa", session.GetProperty("account").Str("address"));
        var cookie = response.Headers.GetValues("Set-Cookie").Single().ToLowerInvariant();
        Assert.Contains("secure", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=strict", cookie);
        var audit = (await owner.GetJsonAsync("/api/v1/audit")).Items()[0];
        Assert.Equal("signin", audit.Str("action"));
        Assert.Equal("local", audit.Str("detail"));

        await (await client.DeleteAsync("/api/v1/session")).ReadAsync(HttpStatusCode.Forbidden);
        var other = (await owner.GetJsonAsync("/api/v1/sessions")).Items().Single(s => !s.GetProperty("current").GetBoolean());
        await (await owner.DeleteAsync($"/api/v1/sessions/{other.Str("id")}")).ReadAsync(HttpStatusCode.NoContent);
        await client.GetJsonAsync("/api/v1/session", HttpStatusCode.Unauthorized);
        Assert.False(await Offered(client));
        await Refused(client);
    }

    [Fact] // TM-016, TM-002, TM-014
    public async Task A_matching_origin_and_an_actual_loopback_connection_and_host_are_required()
    {
        await using var server = await TestServer.StartAsync();
        var owner = await server.SetupOwnerAsync();
        var loopback = server.Client();
        loopback.BaseAddress = new Uri($"https://127.0.0.1:{server.BaseAddress.Port}");
        SameOrigin(loopback);
        Assert.True(await Offered(loopback));
        await (await loopback.PostAsync(Local, null)).ReadAsync();

        await Refused(server.Client());
        var foreign = server.Client();
        foreign.DefaultRequestHeaders.Add("Origin", "https://other.example");
        await Refused(foreign);

        var token = server.WithToken(await server.TokenAsync(owner, "mail.read"));
        SameOrigin(token);
        Assert.False(await Offered(token));
        await Refused(token);

        var network = server.Client();
        network.DefaultRequestHeaders.Host = $"testbox.local:{server.BaseAddress.Port}";
        network.DefaultRequestHeaders.Add("Origin", $"https://{network.DefaultRequestHeaders.Host}");
        Assert.False(await Offered(network));
        await Refused(network);

        server.Addresses.From = IPAddress.Parse("192.168.1.20");
        var remote = server.Client();
        SameOrigin(remote);
        remote.DefaultRequestHeaders.Add("X-Forwarded-For", "127.0.0.1");
        Assert.False(await Offered(remote));
        await Refused(remote);
        await remote.GetJsonAsync("/api/v1/me", HttpStatusCode.Unauthorized);
    }

    [Fact] // TM-016, TM-011, TM-012
    public async Task A_member_session_or_explicit_sign_out_prevents_automatic_sign_in()
    {
        await using var server = await TestServer.StartAsync();
        var member = await server.AddAccountAsync(await server.SetupOwnerAsync(), "alex");
        SameOrigin(member);
        Assert.False(await Offered(member));
        await Refused(member);
        Assert.Equal("alex@home.arpa", (await member.GetJsonAsync("/api/v1/session")).GetProperty("account").Str("address"));
        await (await member.DeleteAsync("/api/v1/session")).ReadAsync(HttpStatusCode.NoContent);
        Assert.False(await Offered(member));
        await Refused(member);
        await member.GetJsonAsync("/api/v1/session", HttpStatusCode.Unauthorized);
    }

    [Fact] // TM-016
    public async Task A_shared_computer_can_require_passwords_even_on_loopback()
    {
        await using var server = await TestServer.StartAsync("--LocalAutoSignIn=false");
        await server.SetupOwnerAsync();
        var client = server.Client();
        SameOrigin(client);
        Assert.False(await Offered(client));
        await Refused(client);
        await server.SignInAsync("quinntyne@home.arpa");
    }
}
