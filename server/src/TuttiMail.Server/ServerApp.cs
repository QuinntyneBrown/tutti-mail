using System.Net;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Data.Sqlite;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Api;
using TuttiMail.Server.Certificates;
using TuttiMail.Server.Mail;
using TuttiMail.Server.Network;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server;

/// <summary>Builds the server, so that the program and the acceptance tests run the same one.</summary>
public static class ServerApp
{
    // Component styles are added by Angular at run time, hence 'unsafe-inline' for styles only.
    private const string ContentPolicy =
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
        "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

    public static readonly string Version = typeof(ServerApp).Assembly
        .GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion;

    public static WebApplication Build(string[] args, Action<IServiceCollection>? replace = null)
    {
        // An installed server keeps the web app beside itself, whatever folder it is started from.
        var installed = Directory.Exists(Path.Combine(AppContext.BaseDirectory, "wwwroot"));
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            Args = args,
            ContentRootPath = installed ? AppContext.BaseDirectory : null,
        });
        var options = ServerOptions.From(builder.Configuration);

        // Structured, and without ASP.NET's own request lines, which hold search terms (TM-008).
        builder.Logging.ClearProviders();
        builder.Logging.AddJsonConsole();
        builder.Logging.AddFilter("Microsoft.AspNetCore", LogLevel.Warning);
        builder.Logging.AddFilter("ModelContextProtocol", LogLevel.Warning);
        // Does nothing unless Windows started it as a service; then warnings and errors go to the event log.
        builder.Services.AddWindowsService(service => service.ServiceName = "TuttiMail");

        builder.Services.AddSingleton(options);
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton(new ClientAddresses());
        builder.Services.AddSingleton<ListeningPorts>();
        builder.Services.AddSingleton<EventHub>();
        builder.Services.AddSingleton(_ =>
        {
            FileStore.CreatePrivateFolder(options.Data);
            return new Database(Path.Combine(options.Data, "mail.db"));
        });
        builder.Services.AddSingleton<LocalAuthority>();
        builder.Services.AddSingleton<AccountStore>();
        builder.Services.AddSingleton<RateLimiter>();
        builder.Services.AddSingleton<Attachments>();
        builder.Services.AddSingleton<Outbox>();
        builder.Services.AddSingleton<Mailbox>();
        builder.Services.AddSingleton<Sending>();
        builder.Services.AddSingleton<Housekeeping>();
        // Housekeeping first: it prepares the folders before anything is delivered.
        builder.Services.AddHostedService(services => services.GetRequiredService<Housekeeping>());
        builder.Services.AddHostedService<DeliveryWorker>();
        builder.Services.AddHostedService<Smtp.SmtpService>();
        builder.Services.AddMailMcp(options);
        replace?.Invoke(builder.Services);

        // Unknown fields in a request are refused; see the API contract.
        builder.Services.ConfigureHttpJsonOptions(json => json.SerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow);
        builder.Services.Configure<RouteHandlerOptions>(routes => routes.ThrowOnBadRequest = true);

        builder.WebHost.ConfigureKestrel(kestrel =>
        {
            kestrel.AddServerHeader = false;
            kestrel.Limits.MaxRequestBodySize = options.MaxMessageBytes + 1024 * 1024;
            var services = kestrel.ApplicationServices;
            void Https(Microsoft.AspNetCore.Server.Kestrel.Core.ListenOptions listen)
            {
                // Refuse anything from outside the home network before a byte is read (TM-002).
                listen.Use(next => connection =>
                {
                    var actual = (connection.RemoteEndPoint as IPEndPoint)?.Address;
                    if (actual is null || !PrivateNetwork.Allows(services.GetRequiredService<ClientAddresses>().Of(actual)))
                    {
                        connection.Abort();
                        return Task.CompletedTask;
                    }
                    return next(connection);
                });
                var authority = services.GetRequiredService<LocalAuthority>();
                listen.UseHttps(https => https.ServerCertificateSelector = (_, _) => authority.ServerCertificate);
            }
            if (options.Listen is { } address) kestrel.Listen(address, options.Port, Https);
            else kestrel.ListenAnyIP(options.Port, Https);
        });

        var app = builder.Build();
        app.Services.GetRequiredService<Database>();
        app.Services.GetRequiredService<LocalAuthority>();

        app.Use(async (context, next) =>
        {
            var headers = context.Response.Headers;
            headers.ContentSecurityPolicy = ContentPolicy;
            headers.XContentTypeOptions = "nosniff";
            headers["Referrer-Policy"] = "no-referrer";
            if (context.Request.Path.StartsWithSegments("/api")) headers.CacheControl = "no-store";
            try
            {
                if (!PrivateNetwork.IsOwnHost(context.Request.Host.Host, options.ComputerName))
                    throw new ApiException(421, "wrong_host", "This server does not answer to that name.");
                await next(context);
            }
            catch (Exception exception) when (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
            {
                await Problem(context, exception, app.Logger);
            }
        });
        app.Use(async (context, next) =>
        {
            var started = System.Diagnostics.Stopwatch.GetTimestamp();
            await next(context);
            // The route pattern, never the path or query: they hold ids and search terms.
            if (context.GetEndpoint() is RouteEndpoint route)
                app.Logger.LogInformation("{Method} {Route} {Status} {Milliseconds}ms", context.Request.Method, route.RoutePattern.RawText,
                    context.Response.StatusCode, (long)System.Diagnostics.Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        });
        app.UseStaticFiles();
        app.UseRouting();
        app.UseCallers();

        app.MapGet("/api/v1/health", () => new { status = "ok", version = Version }).Allow(Access.Public);
        app.MapAccounts();
        app.MapMail();
        app.MapEvents();
        app.MapMailMcp();
        app.Map("/api/{**path}", IResult () => throw new ApiException(404, "not_found", "There is no such route.")).Allow(Access.Public);
        app.MapFallbackToFile("index.html");

        app.Lifetime.ApplicationStarted.Register(() =>
        {
            var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.First();
            app.Services.GetRequiredService<ListeningPorts>().Https = new Uri(address.Replace("[::]", "localhost").Replace("0.0.0.0", "localhost")).Port;
        });
        app.Lifetime.ApplicationStopped.Register(() => app.Services.GetRequiredService<Database>().Dispose());
        return app;
    }

    private static Task Problem(HttpContext context, Exception exception, ILogger logger)
    {
        var (status, code, detail) = exception switch
        {
            ApiException api => (api.Status, api.Code, api.Message),
            BadHttpRequestException { StatusCode: 413 } => (413, "too_large", "The request is larger than this server accepts."),
            BadHttpRequestException bad => (bad.StatusCode, "invalid_request", "The request is not what this route expects. Check the field names and types."),
            JsonException or InvalidDataException => (400, "invalid_request", "The request could not be read."),
            IOException or SqliteException { SqliteErrorCode: 13 } => (503, "unavailable", "The server cannot store this now. Check its disk space and try again."),
            _ => (500, "internal", "Something went wrong on the server."),
        };
        // The type and place, not the message: it could quote mail.
        if (status >= 500) logger.LogError("Request failed with {Exception} {Stack}", exception.GetType().Name, exception.StackTrace);
        if (exception is ApiException { RetryAfter: { } wait })
            context.Response.Headers.RetryAfter = ((int)Math.Ceiling(wait.TotalSeconds)).ToString();
        var extensions = new Dictionary<string, object?> { ["code"] = code };
        if (exception is ApiException { Addresses: { } addresses }) extensions["addresses"] = addresses;
        return Results.Problem(statusCode: status, detail: detail, extensions: extensions).ExecuteAsync(context);
    }
}
