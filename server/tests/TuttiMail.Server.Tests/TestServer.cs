using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using TuttiMail.Server.Network;

namespace TuttiMail.Server.Tests;

/// <summary>Test passwords are made up per run, so that none is in the repository.</summary>
public static class Secrets
{
    public static readonly string Password = "pw-" + Guid.NewGuid().ToString("N");
}

public sealed class ShiftableTime : TimeProvider
{
    public TimeSpan Offset;
    public override DateTimeOffset GetUtcNow() => System.GetUtcNow() + Offset;
}

/// <summary>Lets a test pretend that connections come from another computer.</summary>
public sealed class PretendAddresses : ClientAddresses
{
    public IPAddress? From;
    public override IPAddress Of(IPAddress actual) => From ?? actual;
}

public sealed class CapturedLogs : ILoggerProvider, ILogger
{
    private readonly List<string> _lines = [];
    public string All { get { lock (_lines) return string.Join('\n', _lines); } }
    public ILogger CreateLogger(string categoryName) => this;
    public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
    public bool IsEnabled(LogLevel logLevel) => true;
    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        lock (_lines) _lines.Add($"{logLevel} {formatter(state, exception)} {exception}");
    }
    public void Dispose() { }
}

/// <summary>The real server on loopback with a temporary data folder, spoken to as a client does.</summary>
public sealed class TestServer : IAsyncDisposable
{
    public string Data { get; } = Directory.CreateTempSubdirectory("tutti-mail-data-").FullName;
    public string WebRoot { get; } = Directory.CreateTempSubdirectory("tutti-mail-web-").FullName;
    public ShiftableTime Time { get; } = new();
    public PretendAddresses Addresses { get; } = new();
    public CapturedLogs Logs { get; } = new();
    public WebApplication App { get; private set; } = null!;
    public Uri BaseAddress { get; private set; } = null!;
    private readonly List<string> _settings = [];
    private readonly List<HttpClient> _clients = [];

    public static async Task<TestServer> StartAsync(params string[] settings)
    {
        var server = new TestServer();
        await File.WriteAllTextAsync(Path.Combine(server.WebRoot, "index.html"), "<title>app</title>");
        server._settings.AddRange(settings);
        await server.StartAppAsync();
        return server;
    }

    private async Task StartAppAsync()
    {
        App = ServerApp.Build(
            [$"--Data={Data}", "--Port=0", "--SmtpPort=0", "--Listen=127.0.0.1", "--ComputerName=testbox", $"--webroot={WebRoot}", .. _settings],
            services =>
            {
                services.AddSingleton<TimeProvider>(Time);
                services.AddSingleton<ClientAddresses>(Addresses);
                services.AddSingleton<ILoggerProvider>(Logs);
            });
        await App.StartAsync();
        BaseAddress = new($"https://localhost:{new Uri(App.Urls.Single()).Port}");
    }

    public async Task RestartAsync(params string[] settings)
    {
        _settings.AddRange(settings);
        await App.DisposeAsync();
        await StartAppAsync();
    }

    public X509Certificate2 Authority(string? data = null) => X509Certificate2.CreateFromPem(File.ReadAllText(Path.Combine(data ?? Data, "certs", "ca.crt")));

    /// <summary>Certificate checks stay on (TM-054): the server must present a chain from its own authority.</summary>
    public static bool Trusts(X509Certificate2 authority, X509Certificate2? certificate, System.Net.Security.SslPolicyErrors errors)
    {
        if (certificate is null || (errors & System.Net.Security.SslPolicyErrors.RemoteCertificateNameMismatch) != 0) return false;
        using var chain = new X509Chain();
        chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
        chain.ChainPolicy.CustomTrustStore.Add(authority);
        chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
        return chain.Build(certificate);
    }

    public HttpClient Client() => ClientFor(Data);

    /// <summary>For a server started on another data folder.</summary>
    public HttpClient ClientFor(string data)
    {
        var authority = Authority(data);
        var handler = new HttpClientHandler
        {
            CookieContainer = new CookieContainer(),
            ServerCertificateCustomValidationCallback = (_, certificate, _, errors) => Trusts(authority, certificate, errors),
        };
        var client = new HttpClient(handler) { BaseAddress = BaseAddress, Timeout = TimeSpan.FromSeconds(30) };
        _clients.Add(client);
        return client;
    }

    public async Task<HttpClient> SetupOwnerAsync(string localPart = "quinntyne")
    {
        var client = Client();
        var session = await client.PostJsonAsync("/api/v1/setup",
            new { localPart, displayName = "Owner", password = Secrets.Password }, HttpStatusCode.Created);
        client.DefaultRequestHeaders.Add("X-CSRF-Token", session.Str("csrfToken"));
        return client;
    }

    public async Task<HttpClient> SignInAsync(string address)
    {
        var client = Client();
        var session = await client.PostJsonAsync("/api/v1/session", new { address, password = Secrets.Password });
        client.DefaultRequestHeaders.Add("X-CSRF-Token", session.Str("csrfToken"));
        return client;
    }

    public async Task<HttpClient> AddAccountAsync(HttpClient owner, string localPart)
    {
        await owner.PostJsonAsync("/api/v1/accounts",
            new { localPart, displayName = localPart, password = Secrets.Password }, HttpStatusCode.Created);
        return await SignInAsync($"{localPart}@home.arpa");
    }

    public async Task<string> TokenAsync(HttpClient session, params string[] scopes)
    {
        var made = await session.PostJsonAsync("/api/v1/tokens",
            new { name = "test app", scopes }, HttpStatusCode.Created);
        return made.Str("token");
    }

    public HttpClient WithToken(string token)
    {
        var client = Client();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public static int FreePort()
    {
        using var probe = new TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        return ((IPEndPoint)probe.LocalEndpoint).Port;
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var client in _clients) client.Dispose();
        await App.DisposeAsync();
        Directory.Delete(Data, recursive: true);
        Directory.Delete(WebRoot, recursive: true);
    }
}

public static class Json
{
    public static async Task<JsonElement> ReadAsync(this HttpResponseMessage response, HttpStatusCode expected = HttpStatusCode.OK)
    {
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == expected, $"{response.RequestMessage?.Method} {response.RequestMessage?.RequestUri?.PathAndQuery}: {(int)response.StatusCode} {text}");
        return text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone();
    }

    public static async Task<JsonElement> GetJsonAsync(this HttpClient client, string url, HttpStatusCode expected = HttpStatusCode.OK) =>
        await (await client.GetAsync(url)).ReadAsync(expected);

    public static async Task<JsonElement> PostJsonAsync(this HttpClient client, string url, object body, HttpStatusCode expected = HttpStatusCode.OK) =>
        await (await client.PostAsJsonAsync(url, body)).ReadAsync(expected);

    public static string Str(this JsonElement element, string name) => element.GetProperty(name).GetString()!;

    public static JsonElement[] Items(this JsonElement element, string name = "items") => [.. element.GetProperty(name).EnumerateArray()];
}
