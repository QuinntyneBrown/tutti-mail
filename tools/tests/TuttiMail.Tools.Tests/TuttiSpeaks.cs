using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using TuttiMail.Client;

namespace TuttiMail.Tools.Tests;

/// <summary>Speaks as Tutti's backend/src/Tutti.Node/Tools does (L2-290), without the SDK's kindnesses.</summary>
public sealed class TuttiSpeaks : IAsyncDisposable
{
    private Process? _process;
    private HttpClient? _http;
    private string _url = "";
    private bool _started;

    public static TuttiSpeaks Start(Mail mail, string token)
    {
        var info = new ProcessStartInfo("dotnet")
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            // Tutti starts a tool server in an empty folder.
            WorkingDirectory = Directory.CreateTempSubdirectory("tutti-mail-tool-").FullName,
        };
        info.ArgumentList.Add(Mail.CommandPath);
        info.ArgumentList.Add("mcp");
        foreach (var (name, value) in mail.Environment(token)) info.Environment[name] = value;
        return new() { _process = Process.Start(info) };
    }

    public static TuttiSpeaks Reach(Mail mail, string token)
    {
        var http = new HttpClient(MailApi.Handler(mail.CaFile));
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return new() { _http = http, _url = mail.Url + "/mcp" };
    }

    public Task NotifyAsync(string method) => SendAsync($$"""{"jsonrpc":"2.0","method":"{{method}}"}""", null);

    public async Task<JsonElement> AskAsync(int id, string method, string parameters)
    {
        var answer = await SendAsync($$"""{"jsonrpc":"2.0","id":{{id}},"method":"{{method}}","params":{{parameters}}}""", id);
        Assert.True(answer!.Value.TryGetProperty("result", out var result), answer.ToString());
        return result;
    }

    private async Task<JsonElement?> SendAsync(string message, int? id)
    {
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        if (_process is not null)
        {
            await _process.StandardInput.WriteLineAsync(message);
            await _process.StandardInput.FlushAsync(limit.Token);
            if (id is null) return null;
            while (await _process.StandardOutput.ReadLineAsync(limit.Token) is { } line)
            {
                var read = JsonDocument.Parse(line).RootElement;
                if (read.TryGetProperty("id", out var answered) && answered.ValueKind == JsonValueKind.Number && answered.GetInt32() == id) return read.Clone();
            }
            throw new InvalidOperationException("The program stopped: " + await _process.StandardError.ReadToEndAsync(limit.Token));
        }
        using var post = new HttpRequestMessage(HttpMethod.Post, _url) { Content = new StringContent(message, Encoding.UTF8, "application/json") };
        post.Headers.Accept.ParseAdd("application/json");
        post.Headers.Accept.ParseAdd("text/event-stream");
        if (_started) post.Headers.Add("MCP-Protocol-Version", "2025-06-18");
        using var response = await _http!.SendAsync(post, limit.Token);
        Assert.True(response.IsSuccessStatusCode, response.StatusCode.ToString());
        _started = true;
        if (id is null) return null;
        var body = await response.Content.ReadAsStringAsync(limit.Token);
        if (response.Content.Headers.ContentType?.MediaType == "text/event-stream")
            body = body.Split('\n').Last(l => l.StartsWith("data:", StringComparison.Ordinal))[5..];
        return JsonDocument.Parse(body).RootElement.Clone();
    }

    public async ValueTask DisposeAsync()
    {
        _http?.Dispose();
        if (_process is null) return;
        _process.StandardInput.Close();
        using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        try { await _process.WaitForExitAsync(limit.Token); }
        finally
        {
            if (!_process.HasExited) _process.Kill(entireProcessTree: true);
            _process.Dispose();
        }
    }
}
