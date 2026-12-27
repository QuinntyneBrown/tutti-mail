using System.Net;
using System.Net.Http.Json;

namespace TuttiMail.Server.Tests;

public sealed class AccountTests
{
    [Fact] // TM-010
    public async Task First_run_creates_the_owner_once_from_this_computer_only()
    {
        await using var server = await TestServer.StartAsync();
        var request = new { localPart = "quinntyne", displayName = "Q", password = Secrets.Password };
        server.Addresses.From = IPAddress.Parse("192.168.1.20");
        var other = server.Client();
        Assert.False((await other.GetJsonAsync("/api/v1/setup")).GetProperty("canSetUp").GetBoolean());
        var refused = await other.PostJsonAsync("/api/v1/setup", request, HttpStatusCode.Forbidden);
        Assert.Equal("setup_not_local", refused.Str("code"));
        other.Dispose();

        server.Addresses.From = null;
        var client = server.Client();
        var status = await client.GetJsonAsync("/api/v1/setup");
        Assert.True(status.GetProperty("canSetUp").GetBoolean());
        Assert.Equal("home.arpa", status.Str("domain"));
        var session = await client.PostJsonAsync("/api/v1/setup", request, HttpStatusCode.Created);

        Assert.Equal("quinntyne@home.arpa", session.GetProperty("account").Str("address"));
        Assert.Equal("owner", session.GetProperty("account").Str("role"));
        var again = await server.Client().PostJsonAsync("/api/v1/setup", request, HttpStatusCode.Conflict);
        Assert.Equal("already_set_up", again.Str("code"));
    }

    [Fact] // TM-012
    public async Task Sessions_use_a_locked_down_cookie_and_need_the_csrf_token()
    {
        await using var server = await TestServer.StartAsync();
        await server.SetupOwnerAsync();
        var client = server.Client();

        var response = await client.PostAsJsonAsync("/api/v1/session", new { address = "quinntyne@home.arpa", password = Secrets.Password });
        var cookie = response.Headers.GetValues("Set-Cookie").Single().ToLowerInvariant();
        var session = await response.ReadAsync();
        var withoutToken = await client.PostJsonAsync("/api/v1/tokens", new { name = "a", scopes = new[] { "mail.read" } }, HttpStatusCode.Forbidden);

        Assert.Contains("tmail_session=", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Equal("csrf", withoutToken.Str("code"));
        client.DefaultRequestHeaders.Add("X-CSRF-Token", session.Str("csrfToken"));
        client.DefaultRequestHeaders.Add("Origin", "https://evil.example");
        await client.PostJsonAsync("/api/v1/tokens", new { name = "a", scopes = new[] { "mail.read" } }, HttpStatusCode.Forbidden);
    }

    [Fact] // TM-012 AC3
    public async Task Sessions_can_be_listed_and_ended_and_a_password_change_ends_the_others()
    {
        await using var server = await TestServer.StartAsync();
        var first = await server.SetupOwnerAsync();
        var second = await server.SignInAsync("quinntyne@home.arpa");
        Assert.Equal(2, (await first.GetJsonAsync("/api/v1/sessions")).Items().Length);

        var weak = await (await first.PutAsJsonAsync("/api/v1/account/password",
            new { currentPassword = Secrets.Password, newPassword = "short" })).ReadAsync(HttpStatusCode.UnprocessableEntity);
        Assert.Equal("weak_password", weak.Str("code"));
        await (await first.PutAsJsonAsync("/api/v1/account/password",
            new { currentPassword = Secrets.Password, newPassword = Secrets.Password + "-next" })).ReadAsync(HttpStatusCode.NoContent);

        await second.GetJsonAsync("/api/v1/session", HttpStatusCode.Unauthorized);
        Assert.Single((await first.GetJsonAsync("/api/v1/sessions")).Items());
        await (await first.DeleteAsync("/api/v1/session")).ReadAsync(HttpStatusCode.NoContent);
        await first.GetJsonAsync("/api/v1/session", HttpStatusCode.Unauthorized);
    }

    [Fact] // TM-011
    public async Task Only_the_owner_manages_accounts_and_disabling_stops_access()
    {
        await using var server = await TestServer.StartAsync();
        var owner = await server.SetupOwnerAsync();
        var member = await server.AddAccountAsync(owner, "tutti");
        var token = server.WithToken(await server.TokenAsync(member, "mail.read"));

        await member.GetJsonAsync("/api/v1/accounts", HttpStatusCode.Forbidden);
        await member.GetJsonAsync("/api/v1/audit", HttpStatusCode.Forbidden);
        await owner.PostJsonAsync("/api/v1/accounts", new { localPart = "tutti", displayName = "x", password = Secrets.Password }, HttpStatusCode.Conflict);
        await owner.PostJsonAsync("/api/v1/accounts", new { localPart = "Bad Name", displayName = "x", password = Secrets.Password }, HttpStatusCode.UnprocessableEntity);
        await owner.PostJsonAsync("/api/v1/accounts", new { localPart = "ok", displayName = "x", password = Secrets.Password, role = "owner" }, HttpStatusCode.BadRequest);
        var accounts = (await owner.GetJsonAsync("/api/v1/accounts")).Items();
        var id = accounts.Single(a => a.Str("address") == "tutti@home.arpa").Str("id");
        var ownerId = accounts.Single(a => a.Str("role") == "owner").Str("id");

        await (await owner.PatchAsJsonAsync($"/api/v1/accounts/{ownerId}", new { disabled = true })).ReadAsync(HttpStatusCode.Conflict);
        await (await owner.DeleteAsync($"/api/v1/accounts/{ownerId}")).ReadAsync(HttpStatusCode.Conflict);
        await (await owner.PatchAsJsonAsync($"/api/v1/accounts/{id}", new { disabled = true })).ReadAsync();

        await member.GetJsonAsync("/api/v1/me", HttpStatusCode.Unauthorized);
        await token.GetJsonAsync("/api/v1/me", HttpStatusCode.Unauthorized);
        await server.Client().PostJsonAsync("/api/v1/session", new { address = "tutti@home.arpa", password = Secrets.Password }, HttpStatusCode.Unauthorized);
        await (await owner.DeleteAsync($"/api/v1/accounts/{id}")).ReadAsync(HttpStatusCode.NoContent);
        Assert.Single((await owner.GetJsonAsync("/api/v1/accounts")).Items());
    }

    [Fact] // TM-014
    public async Task Tokens_are_shown_once_limited_to_their_scopes_and_revocable()
    {
        await using var server = await TestServer.StartAsync();
        var owner = await server.SetupOwnerAsync();
        var secret = await server.TokenAsync(owner, "mail.read");
        var app = server.WithToken(secret);

        Assert.StartsWith("tmail_", secret);
        Assert.Equal(49, secret.Length);
        var listed = Assert.Single((await owner.GetJsonAsync("/api/v1/tokens")).Items());
        Assert.DoesNotContain(secret, listed.ToString());
        var me = await app.GetJsonAsync("/api/v1/me");
        Assert.Equal("token", me.Str("kind"));
        Assert.Equal("test app", me.Str("tokenName"));
        // A token never manages accounts, sessions, tokens or settings.
        await app.GetJsonAsync("/api/v1/tokens", HttpStatusCode.Forbidden);
        await app.GetJsonAsync("/api/v1/sessions", HttpStatusCode.Forbidden);
        await app.GetJsonAsync("/api/v1/accounts", HttpStatusCode.Forbidden);
        await app.PostJsonAsync("/api/v1/tokens", new { name = "more", scopes = new[] { "mail.send" } }, HttpStatusCode.Forbidden);
        await (await app.PatchAsJsonAsync("/api/v1/account", new { displayName = "x" })).ReadAsync(HttpStatusCode.Forbidden);

        await (await owner.DeleteAsync($"/api/v1/tokens/{listed.Str("id")}")).ReadAsync(HttpStatusCode.NoContent);

        await app.GetJsonAsync("/api/v1/me", HttpStatusCode.Unauthorized);
    }

    [Fact] // TM-013
    public async Task Repeated_failures_from_one_address_are_stopped_without_telling_whether_the_account_exists()
    {
        await using var server = await TestServer.StartAsync();
        await server.SetupOwnerAsync();
        var client = server.Client();

        var known = await client.PostJsonAsync("/api/v1/session", new { address = "quinntyne@home.arpa", password = "wrong-password" }, HttpStatusCode.Unauthorized);
        var unknown = await client.PostJsonAsync("/api/v1/session", new { address = "nobody@home.arpa", password = "wrong-password" }, HttpStatusCode.Unauthorized);
        Assert.Equal(known.ToString(), unknown.ToString());
        for (var i = 0; i < 8; i++)
            await client.PostJsonAsync("/api/v1/session", new { address = "nobody@home.arpa", password = "wrong-password" }, HttpStatusCode.Unauthorized);

        var blocked = await client.PostAsJsonAsync("/api/v1/session", new { address = "quinntyne@home.arpa", password = Secrets.Password });
        Assert.Equal("too_many_attempts", (await blocked.ReadAsync(HttpStatusCode.TooManyRequests)).Str("code"));
        Assert.True(blocked.Headers.RetryAfter?.Delta > TimeSpan.Zero);
        // TM-016, L2-071. Local sign-in respects the same block.
        client.DefaultRequestHeaders.Add("Origin", server.BaseAddress.GetLeftPart(UriPartial.Authority));
        await (await client.PostAsync("/api/v1/session/local", null)).ReadAsync(HttpStatusCode.TooManyRequests);
        server.Time.Offset = TimeSpan.FromSeconds(61);
        await client.PostJsonAsync("/api/v1/session", new { address = "quinntyne@home.arpa", password = Secrets.Password });
    }

    [Fact] // TM-015, TM-008
    public async Task The_owner_sees_an_audit_and_no_secret_is_logged()
    {
        await using var server = await TestServer.StartAsync();
        var owner = await server.SetupOwnerAsync();
        var token = await server.TokenAsync(owner, "mail.read");
        await server.Client().PostJsonAsync("/api/v1/session", new { address = "quinntyne@home.arpa", password = "wrong-password" }, HttpStatusCode.Unauthorized);

        var audit = await owner.GetJsonAsync("/api/v1/audit?limit=2");

        Assert.Equal("signin_failed", audit.Items()[0].Str("action"));
        Assert.Equal("token_created", audit.Items()[1].Str("action"));
        var rest = await owner.GetJsonAsync($"/api/v1/audit?cursor={audit.Str("nextCursor")}");
        Assert.Equal("setup", rest.Items()[^1].Str("action"));
        Assert.DoesNotContain(Secrets.Password, server.Logs.All);
        Assert.DoesNotContain(token, server.Logs.All);
        Assert.DoesNotContain("wrong-password", server.Logs.All);
    }
}
