using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using MimeKit;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Mail;

namespace TuttiMail.Server.Tests;

/// <summary>A server with an owner (quinntyne) and a member (tutti), signed in.</summary>
public sealed class Mailroom : IAsyncDisposable
{
    public const string Me = "quinntyne@home.arpa";
    public const string Bot = "tutti@home.arpa";
    public required TestServer Server { get; init; }
    public required HttpClient Owner { get; init; }
    public required HttpClient Member { get; init; }

    public static async Task<Mailroom> OpenAsync(params string[] settings)
    {
        var server = await TestServer.StartAsync(settings);
        var owner = await server.SetupOwnerAsync();
        return new() { Server = server, Owner = owner, Member = await server.AddAccountAsync(owner, "tutti") };
    }

    public ValueTask DisposeAsync() => Server.DisposeAsync();

    /// <summary>Accepts MIME as it arrives from an SMTP client, not cleaned by the API first.</summary>
    public void DeliverHtml(string subject, string html)
    {
        var services = Server.App.Services;
        var sender = services.GetRequiredService<AccountStore>().All().Single(a => a.Address == Bot);
        var mime = new MimeMessage { Subject = subject, Body = new TextPart("html") { Text = html } };
        mime.From.Add(new MailboxAddress("", Bot));
        mime.To.Add(new MailboxAddress("", Me));
        services.GetRequiredService<Outbox>().Accept(new Outgoing(sender, mime, [new Recipient("to", Me, null)], DateTimeOffset.UtcNow, "test"));
    }

    public static Task<JsonElement> Send(HttpClient from, object message) =>
        from.PostJsonAsync("/api/v1/send", message, HttpStatusCode.Accepted);

    public static Task<JsonElement> Send(HttpClient from, string to, string subject, string text = "Hello") =>
        Send(from, new { to = new[] { to }, subject, text });

    public static async Task<JsonElement[]> List(HttpClient client, string? query = null, string? label = null)
    {
        var url = "/api/v1/messages?limit=200";
        if (query is not null) url += "&q=" + Uri.EscapeDataString(query);
        if (label is not null) url += "&label=" + label;
        return (await client.GetJsonAsync(url)).Items();
    }

    public static async Task<string[]> Subjects(HttpClient client, string? query = null, string? label = null) =>
        [.. (await List(client, query, label)).Select(m => m.Str("subject")).Order()];

    public static async Task<JsonElement> Upload(HttpClient client, string name, byte[] content, string type = "application/octet-stream", bool inline = false, HttpStatusCode expected = HttpStatusCode.Created)
    {
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = MediaTypeHeaderValue.Parse(type);
        using var form = new MultipartFormDataContent { { file, "file", name } };
        if (inline) form.Add(new StringContent("true"), "inline");
        return await (await client.PostAsync("/api/v1/attachments", form)).ReadAsync(expected);
    }

    public static Task<JsonElement> Act(HttpClient client, string action, params string[] messageIds) =>
        client.PostJsonAsync("/api/v1/actions", new { action, messageIds });

    public static string[] Labels(JsonElement message) => [.. message.GetProperty("labels").EnumerateArray().Select(l => l.GetString()!)];

    public static byte[] Bytes(string text) => Encoding.UTF8.GetBytes(text);
}
