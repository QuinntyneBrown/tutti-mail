using System.Net;
using System.Text.Json;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class EventTests
{
    [Fact] // TM-031
    public async Task New_mail_arrives_on_the_stream_and_a_client_catches_up()
    {
        await using var room = await OpenAsync();
        var app = room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.read"));
        using var stream = await OpenStream(app, null);

        var sent = DateTime.UtcNow;
        await Send(room.Member, Me, "Ping");
        var created = await Next(stream, "message.created");

        Assert.True(DateTime.UtcNow - sent < TimeSpan.FromSeconds(2));
        var message = await app.GetJsonAsync($"/api/v1/messages/{created.Data.Str("messageId")}");
        Assert.Equal("Ping", message.Str("subject"));
        await Send(room.Member, Me, "While away");
        using var again = await OpenStream(app, created.Id);
        var missed = await Next(again, "message.created");
        Assert.NotEqual(created.Data.Str("messageId"), missed.Data.Str("messageId"));
        using var lost = await OpenStream(app, "999999");
        await Next(lost, "resync");
    }

    [Fact] // TM-014 AC3
    public async Task Revoking_a_token_ends_its_stream_at_once()
    {
        await using var room = await OpenAsync();
        var app = room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.read"));
        using var stream = await OpenStream(app, null);
        var id = (await room.Owner.GetJsonAsync("/api/v1/tokens")).Items()[0].Str("id");

        await (await room.Owner.DeleteAsync($"/api/v1/tokens/{id}")).ReadAsync(HttpStatusCode.NoContent);

        var rest = await stream.ReadToEndAsync().WaitAsync(TimeSpan.FromSeconds(5));
        Assert.DoesNotContain("message.", rest);
    }

    private static async Task<StreamReader> OpenStream(HttpClient client, string? lastId)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/events");
        if (lastId is not null) request.Headers.Add("Last-Event-ID", lastId);
        var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);
        return new StreamReader(await response.Content.ReadAsStreamAsync());
    }

    private static async Task<(string Id, JsonElement Data)> Next(StreamReader stream, string type)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        string? id = null, name = null;
        while (await stream.ReadLineAsync(timeout.Token) is { } line)
        {
            if (line.StartsWith("id: ")) id = line[4..];
            else if (line.StartsWith("event: ")) name = line[7..];
            else if (line.StartsWith("data: ") && name == type) return (id ?? "", JsonDocument.Parse(line[6..]).RootElement.Clone());
        }
        throw new InvalidOperationException("The stream ended.");
    }
}
