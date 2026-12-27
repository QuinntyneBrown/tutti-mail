using TuttiMail.Server.Accounts;
using TuttiMail.Server.Mail;

namespace TuttiMail.Server.Api;

public sealed record SaveDraft(int? Revision, DraftContent? Content);
public sealed record SendDraftRequest(int? Revision, int? UndoSeconds);
public sealed record LabelInput(string? Name, string? Colour);

public static class MailEndpoints
{
    private const string FramePolicy =
        "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; " +
        "frame-ancestors 'self'; sandbox allow-popups allow-popups-to-escape-sandbox";

    public static void MapMail(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api/v1");
        var read = Access.Scope(Scopes.Read);
        var modify = Access.Scope(Scopes.Modify);
        var send = Access.Scope(Scopes.Send);
        var compose = Access.Scope(Scopes.Send, Scopes.Modify);

        api.MapGet("/messages", (string? q, string? label, string? cursor, int? limit, Caller caller, Mailbox mail) =>
            mail.Messages(caller.Account, q, label, cursor, Paging.Limit(limit))).Allow(read);
        api.MapGet("/messages/{id}", (string id, Caller caller, Mailbox mail) => mail.Get(caller.Id, id)).Allow(read);
        api.MapGet("/messages/{id}/frame", (string id, string? theme, Caller caller, HttpContext context, Mailbox mail) =>
        {
            var html = mail.Frame(caller.Id, id, theme == "dark");
            context.Response.Headers.ContentSecurityPolicy = FramePolicy;
            return Results.Text(html, "text/html", System.Text.Encoding.UTF8);
        }).Allow(read);
        api.MapGet("/messages/{id}/raw", (string id, Caller caller, HttpContext context, Mailbox mail) =>
        {
            var content = mail.Raw(caller.Id, id);
            context.Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
            return Results.File(content, "message/rfc822", "message.eml");
        }).Allow(read);

        api.MapGet("/conversations", (string? q, string? label, string? cursor, int? limit, Caller caller, Mailbox mail) =>
            mail.Conversations(caller.Account, q, label, cursor, Paging.Limit(limit))).Allow(read);
        api.MapGet("/conversations/{id}", (string id, Caller caller, Mailbox mail) => mail.Conversation(caller.Id, id)).Allow(read);

        api.MapPost("/actions", (ActionRequest body, Caller caller, Mailbox mail) =>
            new { changed = mail.Apply(caller.Id, caller.IsSession, body) }).Allow(modify);

        api.MapGet("/labels", (Caller caller, Mailbox mail) => new { items = mail.Labels(caller.Id) }).Allow(Access.Scope(Scopes.Read, Scopes.Modify));
        api.MapPost("/labels", (LabelInput body, Caller caller, Mailbox mail) =>
            Results.Json(mail.SaveLabel(caller.Id, null, body.Name, body.Colour), statusCode: 201)).Allow(modify);
        api.MapPatch("/labels/{id}", (string id, LabelInput body, Caller caller, Mailbox mail) =>
            mail.SaveLabel(caller.Id, id, body.Name, body.Colour)).Allow(modify);
        api.MapDelete("/labels/{id}", (string id, Caller caller, Mailbox mail) =>
        {
            mail.DeleteLabel(caller.Id, id);
            return Results.NoContent();
        }).Allow(modify);

        api.MapGet("/drafts", (string? cursor, int? limit, Caller caller, Sending sending) =>
        {
            var (items, next) = sending.List(caller.Id, cursor, Paging.Limit(limit));
            return new { items, nextCursor = next };
        }).Allow(modify);
        api.MapPost("/drafts", (DraftContent body, Caller caller, Sending sending) =>
            Results.Json(sending.Save(caller.Id, null, null, body), statusCode: 201)).Allow(modify);
        api.MapGet("/drafts/{id}", (string id, Caller caller, Sending sending) => sending.Get(caller.Id, id)).Allow(modify);
        api.MapPut("/drafts/{id}", (string id, SaveDraft body, Caller caller, Sending sending) =>
            body is { Revision: { } revision, Content: { } content }
                ? sending.Save(caller.Id, id, revision, content)
                : throw ApiException.Invalid("Give the revision and the content.")).Allow(modify);
        api.MapDelete("/drafts/{id}", (string id, Caller caller, Sending sending) =>
        {
            sending.Discard(caller.Id, id);
            return Results.NoContent();
        }).Allow(modify);
        api.MapPost("/drafts/{id}/send", (string id, SendDraftRequest body, HttpContext context, Caller caller, Sending sending) =>
            Results.Json(sending.SendDraft(caller.Identity, id, body.Revision, body.UndoSeconds, Key(context)), statusCode: 202)).Allow(send);

        api.MapPost("/send", (SendRequest body, HttpContext context, Caller caller, Sending sending) =>
            Results.Json(sending.Send(caller.Identity, body, Key(context)), statusCode: 202)).Allow(send);
        api.MapGet("/submissions/{id}", (string id, Caller caller, Outbox outbox) => outbox.Get(caller.Id, id)).Allow(send);
        api.MapDelete("/submissions/{id}", (string id, Caller caller, Outbox outbox) => outbox.Undo(caller.Id, id)).Allow(send);

        api.MapPost("/attachments", async (HttpContext context, Caller caller, Attachments attachments, ServerOptions options) =>
        {
            if (!context.Request.HasFormContentType) throw ApiException.Invalid("Send the file as multipart/form-data.");
            if (context.Request.ContentLength > options.MaxMessageBytes + 64 * 1024) throw ApiException.TooLarge(options.MaxMessageBytes);
            var form = await context.Request.ReadFormAsync(context.RequestAborted);
            var file = form.Files["file"] ?? throw ApiException.Invalid("Send the file in the field named file.");
            if (file.Length > options.MaxMessageBytes) throw ApiException.TooLarge(options.MaxMessageBytes);
            using var content = new MemoryStream();
            await file.CopyToAsync(content, context.RequestAborted);
            var info = attachments.Upload(caller.Id, file.FileName, file.ContentType, content.ToArray(), form["inline"] == "true");
            return Results.Json(info, statusCode: 201);
        }).Allow(compose);
        api.MapGet("/attachments/{id}", (string id, Caller caller, HttpContext context, Attachments attachments) =>
        {
            var (name, _, content) = attachments.Read(caller.Id, id);
            // Whatever it claims to be, a browser only saves it (TM-027).
            context.Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
            return Results.File(content, "application/octet-stream", name);
        }).Allow(read);
        api.MapDelete("/attachments/{id}", (string id, Caller caller, Attachments attachments) =>
        {
            attachments.DeleteUpload(caller.Id, id);
            return Results.NoContent();
        }).Allow(compose);

        api.MapGet("/search/suggestions", (string q, Caller caller, Mailbox mail) => new { items = mail.Suggestions(caller.Id, q) }).Allow(read);
        api.MapGet("/directory", (string? q, Mailbox mail) => new { items = mail.Directory(q) }).Allow(Access.Scope(Scopes.Read, Scopes.Send));
    }

    private static string? Key(HttpContext context) => context.Request.Headers["Idempotency-Key"] is [{ } key] ? key : null;
}
