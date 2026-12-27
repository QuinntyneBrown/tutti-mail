using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using TuttiMail.Client;

namespace TuttiMail.Mcp;

/// <summary>The tools over standard input and output, for a program that starts this one.</summary>
public static class StdioServer
{
    public static async Task RunAsync(string version, CancellationToken ct = default)
    {
        using var api = MailApi.FromEnvironment();
        // Sign in first: a wrong address, certificate or token then fails Tutti's "Test connection", not a job's first call.
        await api.GetAsync("/api/v1/me", ct);
        var options = new McpServerOptions
        {
            ServerInfo = new() { Name = "tutti-mail", Version = version },
            ServerInstructions = MailTools.Instructions,
            Capabilities = new() { Tools = new() },
            Handlers = new()
            {
                ListToolsHandler = (_, _) => ValueTask.FromResult(new ListToolsResult { Tools = [.. MailTools.All] }),
                CallToolHandler = async (request, cancel) => await MailTools.CallAsync(MailApi.FromEnvironment, request.Params!, cancel),
            },
        };
        await using var server = McpServer.Create(new StdioServerTransport("tutti-mail"), options);
        await server.RunAsync(ct);
    }
}
