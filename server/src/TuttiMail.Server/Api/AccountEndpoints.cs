using TuttiMail.Server.Accounts;
using TuttiMail.Server.Certificates;
using TuttiMail.Server.Network;

namespace TuttiMail.Server.Api;

public sealed record SetupRequest(string? Domain, string? LocalPart, string? DisplayName, string? Password);
public sealed record SignInRequest(string? Address, string? Password);
public sealed record PasswordChange(string? CurrentPassword, string? NewPassword);
public sealed record AccountChange(string? DisplayName, string? Signature, SettingsUpdate? Settings);
public sealed record NewAccount(string? LocalPart, string? DisplayName, string? Password);
public sealed record AccountAdministration(string? DisplayName, bool? Disabled, string? Password);
public sealed record NewToken(string? Name, string[]? Scopes);

public static class AccountEndpoints
{
    private const string SignedOut = "tmail_signed_out";

    public static void MapAccounts(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api/v1");

        api.MapGet("/setup", (HttpContext context, AccountStore accounts, LocalAuthority authority, ServerOptions options, ListeningPorts ports) =>
        {
            var initialized = accounts.Initialised;
            return new
            {
                initialized,
                canSetUp = !initialized && PrivateNetwork.IsLoopback(context.RemoteAddress()),
                canSignInLocally = initialized && CanSignInLocally(context, options),
                domain = accounts.Domain ?? "home.arpa",
                computerName = options.ComputerName,
                url = $"https://{options.ComputerName}.local:{ports.Https}",
                smtpPort = ports.Smtp,
                certificateSha256 = authority.AuthoritySha256,
            };
        }).Allow(Access.Public);

        api.MapGet("/setup/ca.crt", (LocalAuthority authority) =>
            Results.Text(authority.AuthorityPem, "application/x-pem-file")).Allow(Access.Public);

        api.MapPost("/setup", (SetupRequest body, HttpContext context, AccountStore accounts) =>
        {
            var remote = context.RemoteAddress();
            if (!PrivateNetwork.IsLoopback(remote))
                throw new ApiException(403, "setup_not_local", "Set up the server in a browser on the server computer itself.");
            var account = accounts.SetUp(body.Domain, body.LocalPart, body.DisplayName, body.Password);
            accounts.Audit("setup", account.Address, remote);
            return Results.Json(SignedIn(context, accounts, account), statusCode: StatusCodes.Status201Created);
        }).Allow(Access.Public);

        api.MapPost("/session", async (SignInRequest body, HttpContext context, AccountStore accounts, RateLimiter limiter) =>
        {
            var remote = context.RemoteAddress();
            if (body.Address is not { Length: <= 320 } address || body.Password is not { Length: <= 256 } password)
                throw ApiException.Invalid("Give an address and a password.");
            var found = accounts.FindForSignIn(address);
            try
            {
                var ok = await limiter.AttemptAsync(remote, address,
                    () => Passwords.Verify(password, found?.Hash) && found is { Account.Disabled: false });
                if (!ok)
                {
                    accounts.Audit("signin_failed", found?.Account.Address, remote);
                    throw new ApiException(401, "unauthenticated", "The address or password is not right.");
                }
            }
            catch (ApiException e) when (e.Status == 429)
            {
                accounts.Audit("rate_limited", found?.Account.Address, remote);
                throw;
            }
            accounts.Audit("signin", found!.Value.Account.Address, remote);
            return SignedIn(context, accounts, found.Value.Account);
        }).Allow(Access.Public);

        api.MapPost("/session/local", (HttpContext context, AccountStore accounts, ServerOptions options, RateLimiter limiter) =>
        {
            // UseCallers checks that the Origin matches. Here it must also be present exactly once.
            if (!CanSignInLocally(context, options) || context.Request.Headers.Origin.Count != 1)
                throw ApiException.Forbidden("Local sign-in is unavailable.");
            var remote = context.RemoteAddress();
            if (limiter.Blocked(remote) is { } wait) throw ApiException.Blocked(wait);
            var owner = accounts.EnabledOwner() ?? throw ApiException.Forbidden("Local sign-in is unavailable.");
            accounts.Audit("signin", owner.Address, remote, "local");
            return SignedIn(context, accounts, owner);
        }).Allow(Access.Public);

        api.MapGet("/session", (Caller caller) => new
        {
            account = caller.Account,
            csrfToken = caller.Identity.CsrfToken,
            expiresAt = caller.Identity.ExpiresAt,
        }).Allow(Access.Session);

        api.MapDelete("/session", (Caller caller, HttpContext context, AccountStore accounts) =>
        {
            accounts.EndSession(caller.Id, caller.Identity.SessionId!);
            accounts.Audit("signout", caller.Account.Address, context.RemoteAddress());
            context.Response.Cookies.Delete(Authentication.Cookie, CookieOptions(null));
            context.Response.Cookies.Append(SignedOut, "1", CookieOptions(null));
            return Results.NoContent();
        }).Allow(Access.Session);

        api.MapGet("/sessions", (Caller caller, AccountStore accounts) =>
            new { items = accounts.Sessions(caller.Id, caller.Identity.SessionId!) }).Allow(Access.Session);

        api.MapDelete("/sessions/{id}", (string id, Caller caller, HttpContext context, AccountStore accounts) =>
        {
            accounts.EndSession(caller.Id, id);
            accounts.Audit("session_ended", caller.Account.Address, context.RemoteAddress());
            return Results.NoContent();
        }).Allow(Access.Session);

        api.MapGet("/me", (Caller caller) => new
        {
            account = caller.Account,
            kind = caller.IsSession ? "session" : "token",
            scopes = caller.IsSession ? Scopes.All : caller.Identity.Scopes,
            tokenName = caller.Identity.TokenName,
        }).Allow(Access.Anyone);

        api.MapPatch("/account", (AccountChange body, Caller caller, AccountStore accounts) =>
            accounts.Update(caller.Id, body.DisplayName, body.Signature, body.Settings)).Allow(Access.Session);

        api.MapPut("/account/password", async (PasswordChange body, Caller caller, HttpContext context, AccountStore accounts, RateLimiter limiter) =>
        {
            // Limited like signing in: a stolen session must not be a way to guess the password.
            if (body.CurrentPassword is not { Length: <= 256 } current
                || !await limiter.AttemptAsync(context.RemoteAddress(), caller.Account.Address, () => accounts.PasswordMatches(caller.Id, current)))
                throw ApiException.Unprocessable("invalid_request", "The current password is not right.");
            accounts.ChangePassword(caller.Id, caller.Identity.SessionId!, body.NewPassword);
            accounts.Audit("password_changed", caller.Account.Address, context.RemoteAddress());
            return Results.NoContent();
        }).Allow(Access.Session);

        api.MapGet("/accounts", (AccountStore accounts) => new { items = accounts.All() }).Allow(Access.Administrator);

        api.MapPost("/accounts", (NewAccount body, HttpContext context, AccountStore accounts) =>
        {
            var account = accounts.Create(body.LocalPart, body.DisplayName, body.Password);
            accounts.Audit("account_created", account.Address, context.RemoteAddress());
            return Results.Json(account, statusCode: StatusCodes.Status201Created);
        }).Allow(Access.Administrator);

        api.MapPatch("/accounts/{id}", (string id, AccountAdministration body, HttpContext context, AccountStore accounts) =>
        {
            var account = accounts.Administer(id, body.DisplayName, body.Disabled, body.Password);
            var action = body.Disabled == true ? "account_disabled" : body.Password is not null ? "password_reset" : "account_updated";
            accounts.Audit(action, account.Address, context.RemoteAddress());
            return account;
        }).Allow(Access.Administrator);

        api.MapDelete("/accounts/{id}", (string id, HttpContext context, AccountStore accounts) =>
        {
            var account = accounts.Delete(id);
            accounts.Audit("account_deleted", account.Address, context.RemoteAddress());
            return Results.NoContent();
        }).Allow(Access.Administrator);

        api.MapGet("/audit", (string? cursor, int? limit, AccountStore accounts) =>
        {
            var (items, next) = accounts.ReadAudit(cursor, Paging.Limit(limit));
            return new { items, nextCursor = next };
        }).Allow(Access.Administrator);

        api.MapGet("/tokens", (Caller caller, AccountStore accounts) => new { items = accounts.Tokens(caller.Id) }).Allow(Access.Session);

        api.MapPost("/tokens", (NewToken body, Caller caller, HttpContext context, AccountStore accounts) =>
        {
            var (token, info) = accounts.CreateToken(caller.Id, body.Name, body.Scopes);
            accounts.Audit("token_created", caller.Account.Address, context.RemoteAddress(), info.Name);
            return Results.Json(new { token, info }, statusCode: StatusCodes.Status201Created);
        }).Allow(Access.Session);

        api.MapDelete("/tokens/{id}", (string id, Caller caller, HttpContext context, AccountStore accounts) =>
        {
            var name = accounts.RevokeToken(caller.Id, id);
            accounts.Audit("token_revoked", caller.Account.Address, context.RemoteAddress(), name);
            return Results.NoContent();
        }).Allow(Access.Session);
    }

    // TM-016. A stale or revoked session also requires a password, even for a local browser.
    private static bool CanSignInLocally(HttpContext context, ServerOptions options) =>
        options.LocalAutoSignIn && PrivateNetwork.IsLoopback(context.RemoteAddress())
        && PrivateNetwork.IsLoopbackHost(context.Request.Host.Host)
        && !context.Request.Headers.ContainsKey("Authorization")
        && !context.Request.Cookies.ContainsKey(Authentication.Cookie)
        && !context.Request.Cookies.ContainsKey(SignedOut);

    private static object SignedIn(HttpContext context, AccountStore accounts, Account account)
    {
        var session = accounts.StartSession(account, context.Request.Headers.UserAgent.ToString() is { Length: > 0 } agent ? agent : null);
        context.Response.Cookies.Append(Authentication.Cookie, session.Secret, CookieOptions(session.ExpiresAt));
        return new { account = session.Account, csrfToken = session.CsrfToken, expiresAt = session.ExpiresAt };
    }

    private static CookieOptions CookieOptions(DateTimeOffset? expires) =>
        new() { HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict, Path = "/", Expires = expires };
}

public static class Paging
{
    public static int Limit(int? limit) => limit is null ? 50
        : limit is >= 1 and <= 200 ? limit.Value
        : throw ApiException.Invalid("limit is between 1 and 200.");
}
