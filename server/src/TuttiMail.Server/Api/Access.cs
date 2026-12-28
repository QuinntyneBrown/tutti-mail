using Microsoft.AspNetCore.Http.Features;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Network;

namespace TuttiMail.Server.Api;

/// <summary>Who may call a route. A route without one is refused, so that none is open by mistake.</summary>
public sealed record Access(bool Anonymous = false, bool SessionOnly = false, bool Owner = false, string[]? Scopes = null)
{
    public static readonly Access Public = new(Anonymous: true);
    public static readonly Access Session = new(SessionOnly: true);
    public static readonly Access Administrator = new(SessionOnly: true, Owner: true);
    public static readonly Access Anyone = new();
    public static Access Scope(params string[] anyOf) => new(Scopes: anyOf);
}

/// <summary>The signed-in caller of a request.</summary>
public sealed class Caller(Identity identity)
{
    public Identity Identity { get; } = identity;
    public Account Account => Identity.Account;
    public string Id => Identity.Account.Id;
    public bool IsSession => Identity.SessionId is not null;
    public bool Has(string scope) => IsSession || Identity.Scopes.Contains(scope);

    public static ValueTask<Caller?> BindAsync(HttpContext context) => ValueTask.FromResult(context.Items[typeof(Caller)] as Caller);
}

public static class Authentication
{
    public const string Cookie = "tmail_session";

    public static TBuilder Allow<TBuilder>(this TBuilder builder, Access access) where TBuilder : IEndpointConventionBuilder =>
        builder.WithMetadata(access);

    public static IApplicationBuilder UseCallers(this IApplicationBuilder app) => app.Use(async (context, next) =>
    {
        var mcp = context.Request.Path.StartsWithSegments("/mcp");
        if (context.GetEndpoint() is null || !(mcp || context.Request.Path.StartsWithSegments("/api")))
        {
            await next(context);
            return;
        }
        var access = context.GetEndpoint()!.Metadata.GetMetadata<Access>() ?? throw ApiException.Forbidden("This route is closed.");
        // /mcp is for programs: only an app token counts, never a browser's session.
        if (mcp && !context.Request.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            throw ApiException.Unauthenticated();
        var request = context.Request;
        var unsafeMethod = !(HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method));
        // A page from elsewhere must not act here, signed in or not.
        if (unsafeMethod && request.Headers.Origin is [{ } origin] && !string.Equals(origin, $"https://{request.Host.Value}", StringComparison.OrdinalIgnoreCase))
            throw new ApiException(403, "csrf", "The request comes from another origin.");

        // What anyone may send is small, so that a stranger cannot make the server hold much (TM-006).
        if (access.Anonymous && context.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
            size.MaxRequestBodySize = 64 * 1024;

        if (!access.Anonymous)
        {
            var identity = Identify(context);
            var caller = new Caller(identity);
            if (caller.IsSession)
            {
                if (unsafeMethod && !string.Equals(request.Headers["X-CSRF-Token"], identity.CsrfToken, StringComparison.Ordinal))
                    throw new ApiException(403, "csrf", "Send the session's CSRF token in X-CSRF-Token.");
            }
            else
            {
                if (access.SessionOnly) throw ApiException.Forbidden("This needs a person signed in to the web app; an app token cannot do it.");
                if (access.Scopes is { } scopes && !scopes.Any(caller.Has))
                    throw ApiException.Forbidden($"The token needs the scope {string.Join(" or ", scopes)}.");
            }
            if (access.Owner && !caller.Account.IsOwner) throw ApiException.Forbidden("Only the owner can do this.");
            context.Items[typeof(Caller)] = caller;
        }
        await next(context);
    });

    private static Identity Identify(HttpContext context)
    {
        var accounts = context.RequestServices.GetRequiredService<AccountStore>();
        var header = context.Request.Headers.Authorization.ToString();
        if (header.Length > 0)
        {
            var limiter = context.RequestServices.GetRequiredService<RateLimiter>();
            var remote = context.RemoteAddress();
            if (limiter.Blocked(remote) is { } wait) throw ApiException.Blocked(wait);
            var identity = header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase) ? accounts.FindToken(header[7..].Trim()) : null;
            if (identity is not null) return identity;
            limiter.Failed(remote);
            accounts.Audit("signin_failed", null, remote, "app token");
            throw ApiException.Unauthenticated();
        }
        return (context.Request.Cookies[Cookie] is { } secret ? accounts.FindSession(secret) : null) ?? throw ApiException.Unauthenticated();
    }

    public static System.Net.IPAddress RemoteAddress(this HttpContext context) =>
        context.RequestServices.GetRequiredService<ClientAddresses>().Of(context.Connection.RemoteIpAddress ?? System.Net.IPAddress.None);
}
