using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using TuttiMail.Server.Api;

namespace TuttiMail.Server.Tests;

/// <summary>docs/api/openapi.yaml is the contract: its operations and who may call them.</summary>
public sealed partial class ContractTests
{
    [GeneratedRegex(@"^  (/api/\S+):$")]
    private static partial Regex PathLine();

    [GeneratedRegex("^    (get|post|put|patch|delete):$")]
    private static partial Regex MethodLine();

    private static string Describe(bool anonymous, bool sessionOnly, bool owner, IEnumerable<string>? scopes) =>
        anonymous ? "public" : owner ? "owner" : sessionOnly ? "session" : scopes is null ? "any" : string.Join(",", scopes.Order());

    private static IEnumerable<string> Documented()
    {
        var folder = AppContext.BaseDirectory;
        while (!File.Exists(Path.Combine(folder, "docs", "api", "openapi.yaml"))) folder = Path.GetDirectoryName(folder)!;
        string? path = null, method = null;
        var block = new List<string>();
        var operations = new List<string>();
        void Close()
        {
            if (method is null) return;
            var text = string.Join('\n', block);
            var scopes = Regex.Match(text, @"x-scopes: \[(.*)\]");
            operations.Add($"{method.ToUpperInvariant()} {path} " + Describe(
                text.Contains("security: []"), text.Contains("security: [{ session: [] }]"), text.Contains("x-owner: true"),
                scopes.Success ? scopes.Groups[1].Value.Split(", ") : null));
            method = null;
            block.Clear();
        }
        foreach (var line in File.ReadLines(Path.Combine(folder, "docs", "api", "openapi.yaml")))
        {
            if (PathLine().Match(line) is { Success: true } p) { Close(); path = p.Groups[1].Value; }
            else if (MethodLine().Match(line) is { Success: true } m) { Close(); method = m.Groups[1].Value; }
            else if (line.StartsWith("components:", StringComparison.Ordinal)) Close();
            else block.Add(line);
        }
        return operations;
    }

    [Fact]
    public async Task The_server_has_exactly_the_documented_operations_with_the_documented_access()
    {
        await using var server = await TestServer.StartAsync();

        var built = server.App.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .SelectMany(endpoint => (endpoint.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? [])
                .Select(method => (method, endpoint)))
            .Where(e => e.endpoint.RoutePattern.RawText!.StartsWith("/api/v1/", StringComparison.Ordinal))
            .Select(e =>
            {
                var access = e.endpoint.Metadata.GetMetadata<Access>()!;
                return $"{e.method} {e.endpoint.RoutePattern.RawText} " + Describe(access.Anonymous, access.SessionOnly, access.Owner, access.Scopes);
            });

        Assert.True(Documented().Count() > 40);
        Assert.Equal(Documented().Order(StringComparer.Ordinal), built.Order(StringComparer.Ordinal));
    }
}
