using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography.X509Certificates;
using ModelContextProtocol.Protocol;
using TuttiMail.Client;
using TuttiMail.Mcp;
using TuttiMail.Server.Certificates;

namespace TuttiMail.Server.Api;

/// <summary>
/// The MCP tools over HTTPS (TM-050). They call this server's public API with the caller's token, as the program does,
/// so that scopes are enforced in one place.
/// </summary>
public static class McpEndpoint
{
    public static void AddMailMcp(this IServiceCollection services, ServerOptions options)
    {
        services.AddHttpContextAccessor();
        services.AddSingleton(provider => new OwnConnection(options, provider.GetRequiredService<LocalAuthority>()));
        services.AddMcpServer(server =>
            {
                server.ServerInfo = new() { Name = "tutti-mail", Version = ServerApp.Version };
                server.ServerInstructions = MailTools.Instructions;
            })
            // Stateless: every request stands alone and is checked against its own token.
            .WithHttpTransport(transport => transport.Stateless = true)
            .WithListToolsHandler((_, _) => ValueTask.FromResult(new ListToolsResult { Tools = [.. MailTools.All] }))
            .WithCallToolHandler(async (request, ct) =>
            {
                var context = request.Services!.GetRequiredService<IHttpContextAccessor>().HttpContext!;
                var own = request.Services!.GetRequiredService<OwnConnection>();
                var port = request.Services!.GetRequiredService<ListeningPorts>().Https;
                var token = context.Request.Headers.Authorization.ToString()["Bearer ".Length..].Trim();
                return await MailTools.CallAsync(() => new MailApi(new Uri($"https://localhost:{port}"), token, own.Handler, ownsHandler: false),
                    request.Params!, ct);
            });
    }

    public static void MapMailMcp(this IEndpointRouteBuilder app)
    {
        app.MapMcp("/mcp").Allow(Access.Anyone);
        // Stateless, so there is no stream to listen on. Without this the web app's page would answer.
        app.MapGet("/mcp", () => Results.StatusCode(StatusCodes.Status405MethodNotAllowed)).Allow(Access.Anyone);
    }

    /// <summary>A connection to this server itself, with certificate checks on.</summary>
    internal sealed class OwnConnection : IDisposable
    {
        private readonly X509Certificate2 _authority;
        public SocketsHttpHandler Handler { get; }

        public OwnConnection(ServerOptions options, LocalAuthority authority)
        {
            _authority = X509Certificate2.CreateFromPem(authority.AuthorityPem);
            Handler = MailApi.Handler(_authority);
            var address = options.Listen is null || options.Listen.Equals(IPAddress.Any) ? IPAddress.Loopback
                : options.Listen.Equals(IPAddress.IPv6Any) ? IPAddress.IPv6Loopback : options.Listen;
            // The certificate names localhost, also when the server listens on one address of the network only.
            Handler.ConnectCallback = async (context, ct) =>
            {
                var socket = new Socket(address.AddressFamily, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
                try
                {
                    await socket.ConnectAsync(address, context.DnsEndPoint.Port, ct);
                    return new NetworkStream(socket, ownsSocket: true);
                }
                catch
                {
                    socket.Dispose();
                    throw;
                }
            };
        }

        public void Dispose()
        {
            Handler.Dispose();
            _authority.Dispose();
        }
    }
}
