using System.Net;
using System.Reflection;

namespace TuttiMail.Server;

/// <summary>Builds the server, so that the program and the acceptance tests run the same one.</summary>
public static class ServerApp
{
    public const int DefaultPort = 5080;

    // Component styles are added by Angular at run time, hence 'unsafe-inline' for styles only.
    private const string ContentPolicy =
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
        "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

    public static readonly string Version = typeof(ServerApp).Assembly
        .GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion;

    public static WebApplication Build(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        var port = builder.Configuration.GetValue("Port", DefaultPort);

        // Loopback only, in plain HTTP, until the local certificate authority (TM-003) and the
        // private-network guard (TM-002) exist. Other devices must not reach the server before that.
        builder.WebHost.ConfigureKestrel(kestrel =>
        {
            kestrel.AddServerHeader = false;
            kestrel.Listen(IPAddress.Loopback, port);
        });
        builder.Services.AddProblemDetails();

        var app = builder.Build();
        app.Use((context, next) =>
        {
            var headers = context.Response.Headers;
            headers.ContentSecurityPolicy = ContentPolicy;
            headers.XContentTypeOptions = "nosniff";
            headers["Referrer-Policy"] = "no-referrer";
            return next(context);
        });
        app.UseStaticFiles();

        app.MapGet("/api/v1/health", () => new { status = "ok", version = Version });
        app.Map("/api/{**path}", () => Results.Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Not found",
            extensions: new Dictionary<string, object?> { ["code"] = "not_found" }));
        app.MapFallbackToFile("index.html");
        return app;
    }
}
