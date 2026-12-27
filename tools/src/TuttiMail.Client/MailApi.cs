using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Security;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;

namespace TuttiMail.Client;

/// <summary>A refusal or failure. <c>Code</c> is the API's, or <c>settings</c>, <c>certificate</c>, <c>unreachable</c>.</summary>
public sealed class MailException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

/// <summary>The public API of the server, with an app token (docs/api/openapi.yaml).</summary>
public sealed class MailApi : IDisposable
{
    public const string UrlVariable = "TMAIL_URL";
    public const string TokenVariable = "TMAIL_TOKEN";
    public const string CaFileVariable = "TMAIL_CA_FILE";

    private readonly HttpClient _http;

    public MailApi(Uri address, string token, HttpMessageHandler handler, bool ownsHandler = true)
    {
        _http = new HttpClient(handler, ownsHandler) { BaseAddress = address, Timeout = TimeSpan.FromMinutes(2) };
        try { _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token); }
        catch (FormatException) { throw new MailException("settings", $"{TokenVariable} is not a token: it must be one line without spaces."); }
    }

    /// <summary>The settings of <c>TMAIL_URL</c>, <c>TMAIL_TOKEN</c> and <c>TMAIL_CA_FILE</c> (TM-052).</summary>
    public static MailApi FromEnvironment()
    {
        var url = Required(UrlVariable, "the server's address, such as https://mailserver.local:8443");
        var token = Required(TokenVariable, "an app token made in the web app");
        // A token is never sent in the clear.
        if (!Uri.TryCreate(url, UriKind.Absolute, out var address) || address.Scheme != Uri.UriSchemeHttps)
            throw new MailException("settings", $"{UrlVariable} must be an https address.");
        var caFile = Environment.GetEnvironmentVariable(CaFileVariable);
        return new(new Uri(address.GetLeftPart(UriPartial.Authority)), token, Handler(string.IsNullOrWhiteSpace(caFile) ? null : caFile));
    }

    private static string Required(string name, string what) =>
        Environment.GetEnvironmentVariable(name)?.Trim() is { Length: > 0 } value ? value
            : throw new MailException("settings", $"Set the environment variable {name} to {what}.");

    /// <summary>A handler that trusts the authority in <paramref name="caFile"/>, or else what the system trusts.</summary>
    public static SocketsHttpHandler Handler(string? caFile)
    {
        if (caFile is null) return Handler();
        try { return Handler(X509CertificateLoader.LoadCertificateFromFile(caFile)); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or CryptographicException)
        {
            throw new MailException("settings", $"{CaFileVariable} does not name a readable certificate. Copy the server's ca.crt and give its path.");
        }
    }

    /// <summary>Certificate checks are always on (TM-054); an authority only changes whom they trust.</summary>
    public static SocketsHttpHandler Handler(X509Certificate2? authority = null)
    {
        // No proxy and no redirect: the token goes to the server and nowhere else.
        var handler = new SocketsHttpHandler { UseProxy = false, AllowAutoRedirect = false, UseCookies = false, ConnectTimeout = TimeSpan.FromSeconds(15) };
        if (authority is not null)
            handler.SslOptions.RemoteCertificateValidationCallback = (_, certificate, _, errors) => Trusts(authority, certificate, errors);
        return handler;
    }

    private static bool Trusts(X509Certificate2 authority, X509Certificate? certificate, SslPolicyErrors errors)
    {
        if (certificate is not X509Certificate2 server || (errors & ~SslPolicyErrors.RemoteCertificateChainErrors) != 0) return false;
        using var chain = new X509Chain();
        chain.ChainPolicy.TrustMode = X509ChainTrustMode.CustomRootTrust;
        chain.ChainPolicy.CustomTrustStore.Add(authority);
        chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
        chain.ChainPolicy.ApplicationPolicy.Add(new Oid("1.3.6.1.5.5.7.3.1"));
        return chain.Build(server);
    }

    public Task<JsonElement> GetAsync(string path, CancellationToken ct = default) =>
        SendAsync(new HttpRequestMessage(HttpMethod.Get, path), ct);

    public Task<JsonElement> PostAsync(string path, object body, string? idempotencyKey = null, CancellationToken ct = default)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
        if (idempotencyKey is not null) request.Headers.TryAddWithoutValidation("Idempotency-Key", idempotencyKey);
        return SendAsync(request, ct);
    }

    public async Task<JsonElement> UploadAsync(string file, CancellationToken ct = default)
    {
        await using var content = File.OpenRead(file);
        var part = new StreamContent(content);
        part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        var form = new MultipartFormDataContent { { part, "file", Path.GetFileName(file) } };
        return await SendAsync(new HttpRequestMessage(HttpMethod.Post, "/api/v1/attachments") { Content = form }, ct);
    }

    /// <summary>Sends, and waits until the server has delivered or given up.</summary>
    public async Task<JsonElement> SendMailAsync(object message, string? idempotencyKey = null, CancellationToken ct = default)
    {
        var submission = await PostAsync("/api/v1/send", message, idempotencyKey, ct);
        for (var i = 0; i < 50 && submission.GetProperty("state").GetString() == "pending"; i++)
        {
            await Task.Delay(200, ct);
            submission = await GetAsync($"/api/v1/submissions/{submission.GetProperty("id").GetString()}", ct);
        }
        return submission;
    }

    private async Task<JsonElement> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        using (request)
        {
            try
            {
                using var response = await _http.SendAsync(request, ct);
                var text = await response.Content.ReadAsStringAsync(ct);
                if (!response.IsSuccessStatusCode) throw Refusal(response.StatusCode, text);
                if (text.Length == 0) return default;
                using var document = JsonDocument.Parse(text);
                return document.RootElement.Clone();
            }
            catch (HttpRequestException ex) when (ex.InnerException is AuthenticationException)
            {
                throw new MailException("certificate", $"The server's certificate is not trusted. Set {CaFileVariable} to the server's ca.crt, and use the server's own name in {UrlVariable}.");
            }
            catch (HttpRequestException) { throw Unreachable(); }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw Unreachable(); }
            catch (JsonException) { throw new MailException("unreachable", $"The answer is not from a tutti-mail server. Check {UrlVariable}."); }
        }
    }

    private static MailException Unreachable() =>
        new("unreachable", $"The mail server cannot be reached. Check that it runs and that {UrlVariable} is right, then try again.");

    private static MailException Refusal(HttpStatusCode status, string body)
    {
        var (code, detail) = ("", "");
        try
        {
            using var problem = JsonDocument.Parse(body);
            code = problem.RootElement.TryGetProperty("code", out var c) ? c.GetString() ?? "" : "";
            detail = problem.RootElement.TryGetProperty("detail", out var d) ? d.GetString() ?? "" : "";
            if (problem.RootElement.TryGetProperty("addresses", out var addresses))
                detail += " Refused: " + string.Join(", ", addresses.EnumerateArray().Select(a => a.GetString())) + ".";
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException) { }
        return new(code.Length > 0 ? code : "internal", detail.Length > 0 ? detail : $"The server answered with status {(int)status}.");
    }

    public void Dispose() => _http.Dispose();
}
