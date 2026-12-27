using System.Net;

namespace TuttiMail.Server.Tests;

public sealed class WalkingSkeletonTests
{
    [Fact] // TM-001 AC3
    public async Task Health_answers_without_sign_in()
    {
        await using var server = await TestServer.StartAsync();

        var health = await server.Client().GetJsonAsync("/api/v1/health");

        Assert.Equal("ok", health.Str("status"));
        Assert.Equal("0.1.0", health.Str("version"));
    }

    [Fact] // TM-001 AC1, TM-045
    public async Task Web_app_is_served_for_its_own_routes_with_a_strict_policy()
    {
        await using var server = await TestServer.StartAsync();

        var response = await server.Client().GetAsync("/mail/inbox");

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
        await using var server = await TestServer.StartAsync();

        var response = await server.Client().GetAsync("/api/v1/nothing");

        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.ReadAsync(HttpStatusCode.NotFound);
        Assert.Equal("not_found", problem.Str("code"));
    }
}
