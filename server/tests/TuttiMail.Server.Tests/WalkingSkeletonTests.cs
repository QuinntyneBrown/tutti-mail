using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;

namespace TuttiMail.Server.Tests;

/// <summary>The real server on a loopback port chosen by the system, spoken to as a client does.</summary>
public sealed class WalkingSkeletonTests : IAsyncLifetime
{
    private readonly string _webRoot = Directory.CreateTempSubdirectory("tutti-mail-web-").FullName;
    private WebApplication _app = null!;
    private HttpClient _http = null!;

    public async Task InitializeAsync()
    {
        await File.WriteAllTextAsync(Path.Combine(_webRoot, "index.html"), "<title>app</title>");
        _app = ServerApp.Build(["--Port=0", $"--webroot={_webRoot}"]);
        await _app.StartAsync();
        _http = new() { BaseAddress = new(_app.Urls.Single()) };
    }

    public async Task DisposeAsync()
    {
        _http.Dispose();
        await _app.DisposeAsync();
        Directory.Delete(_webRoot, recursive: true);
    }

    [Fact] // TM-001 AC3
    public async Task Health_answers_without_sign_in()
    {
        var health = await _http.GetFromJsonAsync<JsonElement>("/api/v1/health");

        Assert.Equal("ok", health.GetProperty("status").GetString());
        Assert.Equal("0.1.0", health.GetProperty("version").GetString());
    }

    [Fact] // TM-001 AC1, TM-045
    public async Task Web_app_is_served_for_its_own_routes_with_a_strict_policy()
    {
        var response = await _http.GetAsync("/mail/inbox");

        Assert.Equal("<title>app</title>", await response.Content.ReadAsStringAsync());
        var policy = response.Headers.GetValues("Content-Security-Policy").Single();
        Assert.Contains("default-src 'self'", policy);
        Assert.Contains("frame-ancestors 'none'", policy);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
    }

    [Fact]
    public async Task Unknown_api_route_is_a_problem_not_the_app()
    {
        var response = await _http.GetAsync("/api/v1/nothing");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("not_found", problem.GetProperty("code").GetString());
    }

    [Fact] // TM-002: until the private-network guard and TLS exist, only this computer is served.
    public void Listens_on_loopback_only() => Assert.True(new Uri(_app.Urls.Single()).IsLoopback);
}
