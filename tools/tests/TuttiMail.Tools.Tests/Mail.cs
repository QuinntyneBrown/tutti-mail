using System.Diagnostics;
using System.Text.Json;
using ModelContextProtocol.Client;
using ModelContextProtocol.Protocol;
using TuttiMail.Client;
using TuttiMail.Server.Tests;

namespace TuttiMail.Tools.Tests;

/// <summary>A running server with two people, and tokens for programs.</summary>
public sealed class Mail : IAsyncDisposable
{
    public required Mailroom Room { get; init; }
    public required string CaFile { get; init; }
    public string Url => Room.Server.BaseAddress.ToString().TrimEnd('/');

    public static async Task<Mail> OpenAsync()
    {
        var room = await Mailroom.OpenAsync();
        return new() { Room = room, CaFile = Path.Combine(room.Server.Data, "certs", "ca.crt") };
    }

    public ValueTask DisposeAsync() => Room.DisposeAsync();

    /// <summary>A token of tutti@home.arpa.</summary>
    public Task<string> TokenAsync(params string[] scopes) =>
        Room.Server.TokenAsync(Room.Member, scopes.Length > 0 ? scopes : ["mail.read", "mail.send", "mail.modify"]);

    public Dictionary<string, string?> Environment(string token) =>
        new() { ["TMAIL_URL"] = Url, ["TMAIL_TOKEN"] = token, ["TMAIL_CA_FILE"] = CaFile };

    public static string CommandPath => Path.Combine(AppContext.BaseDirectory, "tutti-mail.dll");

    /// <summary>The official MCP client, over the program's input and output.</summary>
    public Task<McpClient> StdioAsync(string token) => McpClient.CreateAsync(new StdioClientTransport(new()
    {
        Command = "dotnet",
        Arguments = [CommandPath, "mcp"],
        EnvironmentVariables = Environment(token),
    }));

    /// <summary>The official MCP client, over HTTPS to the server's /mcp, with certificate checks on.</summary>
    public Task<McpClient> HttpAsync(string token)
    {
        var http = MailApi.Handler(CaFile);
        return McpClient.CreateAsync(new HttpClientTransport(new()
        {
            Endpoint = new Uri(Url + "/mcp"),
            TransportMode = HttpTransportMode.StreamableHttp,
            AdditionalHeaders = new Dictionary<string, string> { ["Authorization"] = "Bearer " + token },
        }, new HttpClient(http), null, ownsHttpClient: true));
    }

    public async Task<(int Exit, string Output, string Error)> RunAsync(string? token, string? input, params string[] args)
    {
        var info = new ProcessStartInfo("dotnet") { RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true };
        info.ArgumentList.Add(CommandPath);
        foreach (var arg in args) info.ArgumentList.Add(arg);
        if (token is not null)
            foreach (var (name, value) in Environment(token)) info.Environment[name] = value;
        using var process = Process.Start(info)!;
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        if (input is not null) await process.StandardInput.WriteAsync(input);
        process.StandardInput.Close();
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(60));
        try { await process.WaitForExitAsync(limit.Token); }
        catch (OperationCanceledException) { process.Kill(); throw; }
        return (process.ExitCode, await output, await error);
    }

    public static string Text(CallToolResult result) => string.Join('\n', result.Content.OfType<TextContentBlock>().Select(c => c.Text));

    /// <summary>The data of a result that worked: the JSON between the untrusted markers, or the whole text.</summary>
    public static JsonElement Data(CallToolResult result)
    {
        var text = Text(result);
        Assert.True(result.IsError != true, text);
        var lines = text.Split('\n');
        var start = Array.FindIndex(lines, l => l.StartsWith('{'));
        return JsonDocument.Parse(lines[start]).RootElement.Clone();
    }
}
