using System.Text.Json;
using MimeKit;
using MimeKit.Utils;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

/// <summary>Drafts and sending from the API: checks the request, builds the MIME and hands it to the outbox.</summary>
public sealed class Sending(Database db, TimeProvider time, EventHub events, ServerOptions options, AccountStore accounts, Attachments attachments, Outbox outbox)
{
    private static readonly JsonSerializerOptions Json = JsonSerializerOptions.Web;

    private string Domain => accounts.Domain!;

    /// <summary>One address as typed, without line breaks or anything a header could be built from.</summary>
    private static string ParseAddress(string? input)
    {
        if (input is null || input.Length > 320 || input.Any(char.IsControl)
            || !MailboxAddress.TryParse(input, out var mailbox) || !mailbox.Address.Contains('@'))
            throw ApiException.Invalid("A recipient is not an email address.");
        return mailbox.Address;
    }

    /// <summary>TM-020: every recipient is an account on this server, or the whole message is refused.</summary>
    public List<Recipient> LocalRecipients(IEnumerable<(string Kind, string Address)> addresses)
    {
        var all = addresses.DistinctBy(a => a.Address.ToLowerInvariant()).ToList();
        if (all.Count == 0) throw ApiException.Invalid("Give at least one recipient.");
        if (all.Count > options.MaxRecipients)
            throw ApiException.Unprocessable("too_large", $"A message can have at most {options.MaxRecipients} recipients.");
        var domain = Domain;
        var elsewhere = all.Where(a => !IsLocal(a.Address, domain)).Select(a => a.Address).ToList();
        if (elsewhere.Count > 0)
            throw ApiException.Unprocessable("not_local_domain",
                $"This server sends only within {domain}. It cannot send to {string.Join(", ", elsewhere)}.", elsewhere);
        return db.Read(sql =>
        {
            var unknown = new List<string>();
            var found = new List<Recipient>();
            foreach (var (kind, address) in all)
            {
                var account = sql.Query("SELECT address, display_name FROM accounts WHERE address = @0",
                    r => new Recipient(kind, r.GetString(0), r.GetString(1)), address);
                if (account.Count == 0) unknown.Add(address);
                else found.Add(account[0]);
            }
            return unknown.Count == 0 ? found : throw ApiException.Unprocessable("unknown_recipient",
                $"There is no account {string.Join(", ", unknown)} on {domain}.", unknown);
        });
    }

    public static bool IsLocal(string address, string domain)
    {
        var at = address.LastIndexOf('@');
        return at > 0 && address.IndexOf('@') == at && address[(at + 1)..].Equals(domain, StringComparison.OrdinalIgnoreCase);
    }

    private static void CheckSubject(string? subject)
    {
        if (subject is not null && (subject.Length > 998 || subject.Any(c => c is '\r' or '\n' or '\0')))
            throw ApiException.Invalid("A subject is one line of at most 998 characters.");
    }

    private static int Undo(int? seconds, int fallback) => seconds is null ? fallback
        : seconds is >= 0 and <= 30 ? seconds.Value
        : throw ApiException.Invalid("undoSeconds is between 0 and 30.");

    private sealed record Original(string MessageId, List<string> References, Address From, List<Recipient> Recipients, bool Sent, string Subject, string File);

    private Original Read(string accountId, string entryId)
    {
        var (entry, file, recipients) = db.Read(sql =>
        {
            var entry = Mailbox.Find(sql, accountId, entryId) ?? throw ApiException.NotFound();
            return (entry, sql.Scalar<string>("SELECT file FROM messages WHERE id = @0", entry.Message)!,
                sql.Query("SELECT kind, address, name FROM recipients WHERE message = @0 ORDER BY ord",
                    r => new Recipient(r.GetString(0), r.GetString(1), r.Text(2)), entry.Message));
        });
        using var stream = File.OpenRead(Path.Combine(outbox.Folder, file));
        var mime = Mime.Parse(stream);
        return new(mime.MessageId ?? "", [.. mime.References], new(entry.FromAddress, entry.FromName), recipients, entry.Sent, entry.Subject, file);
    }

    private static string Prefixed(string prefix, string subject) =>
        subject.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) ? subject : $"{prefix} {subject}";

    public Submission Send(Identity caller, SendRequest request, string? idempotencyKey)
    {
        var account = caller.Account;
        CheckKey(idempotencyKey);
        if ((request.ReplyToMessageId ?? request.ForwardMessageId) is not null && caller.SessionId is null && !caller.Scopes.Contains(Scopes.Read))
            throw ApiException.Forbidden("Replying to or forwarding a message needs the scope mail.read too.");
        var content = new DraftContent(request.To, request.Cc, request.Bcc, request.Subject, request.Text, request.Html,
            request.AttachmentIds, request.ReplyToMessageId);
        var forwarded = request.ForwardMessageId is { } id ? Read(account.Id, id) : null;
        if (request.ReplyToMessageId is { } replyTo)
        {
            var original = Read(account.Id, replyTo);
            if (content.To is null && content.Cc is null && content.Bcc is null)
            {
                var me = account.Address;
                var to = original.Sent ? original.Recipients.Where(r => r.Kind == "to").Select(r => r.Address).ToList() : [original.From.address];
                var cc = new List<string>();
                if (request.ReplyAll == true)
                {
                    to.AddRange(original.Recipients.Where(r => r.Kind == "to").Select(r => r.Address));
                    cc.AddRange(original.Recipients.Where(r => r.Kind == "cc").Select(r => r.Address));
                    to = [.. to.Where(a => !a.Equals(me, StringComparison.OrdinalIgnoreCase)).Distinct(StringComparer.OrdinalIgnoreCase)];
                    cc = [.. cc.Where(a => !a.Equals(me, StringComparison.OrdinalIgnoreCase)).Except(to, StringComparer.OrdinalIgnoreCase)];
                    if (to.Count == 0 && cc.Count == 0) to = [me];
                }
                content = content with { To = [.. to], Cc = [.. cc] };
            }
            content = content with { Subject = content.Subject ?? Prefixed("Re:", original.Subject) };
        }
        if (forwarded is not null) content = content with { Subject = content.Subject ?? Prefixed("Fwd:", forwarded.Subject) };
        return Queue(caller, content, Undo(request.UndoSeconds, 0), idempotencyKey, null, null, forwarded);
    }

    public Submission SendDraft(Identity caller, string draftId, int? revision, int? undoSeconds, string? idempotencyKey)
    {
        CheckKey(idempotencyKey);
        var account = caller.Account;
        if (idempotencyKey is not null && db.Read(sql => sql.Scalar<string>(
            "SELECT id FROM submissions WHERE account_id = @0 AND idempotency_key = @1 AND created >= @2",
            account.Id, idempotencyKey, time.GetUtcNow().AddHours(-24).Millis())) is { } sent)
            return outbox.Get(account.Id, sent);
        var draft = Get(account.Id, draftId);
        if (revision != draft.Revision) throw ApiException.Conflict("The draft was changed elsewhere. Load it again.");
        return Queue(caller, draft.Content, Undo(undoSeconds, account.Settings.UndoSendSeconds), idempotencyKey, draftId, draft.Revision, null);
    }

    private static void CheckKey(string? key)
    {
        if (key is { Length: > 100 or 0 }) throw ApiException.Invalid("Idempotency-Key has 1 to 100 characters.");
    }

    private Submission Queue(Identity caller, DraftContent content, int undo, string? key, string? draftId, int? revision, Original? forwarded)
    {
        var account = caller.Account;
        CheckSubject(content.Subject);
        var recipients = LocalRecipients(
            (content.To ?? []).Select(a => ("to", ParseAddress(a)))
                .Concat((content.Cc ?? []).Select(a => ("cc", ParseAddress(a))))
                .Concat((content.Bcc ?? []).Select(a => ("bcc", ParseAddress(a)))));

        var mime = new MimeMessage { Subject = content.Subject ?? "", Date = time.GetUtcNow(), MessageId = MimeUtils.GenerateMessageId(Domain) };
        mime.From.Add(new MailboxAddress(account.DisplayName, account.Address));
        foreach (var r in recipients.Where(r => r.Kind == "to")) mime.To.Add(new MailboxAddress(r.Name, r.Address));
        foreach (var r in recipients.Where(r => r.Kind == "cc")) mime.Cc.Add(new MailboxAddress(r.Name, r.Address));
        if (content.ReplyToMessageId is { } replyTo)
        {
            var original = Read(account.Id, replyTo);
            if (original.MessageId.Length > 0)
            {
                mime.InReplyTo = original.MessageId;
                foreach (var reference in original.References.TakeLast(50).Append(original.MessageId)) mime.References.Add(reference);
            }
        }

        var builder = new BodyBuilder { TextBody = content.Text ?? "" };
        if (content.Html is { } html)
        {
            var clean = HtmlCleaner.Clean(html, keepContentIds: true);
            if (clean is not null) builder.HtmlBody = clean.Html;
            if (string.IsNullOrEmpty(content.Text)) builder.TextBody = HtmlCleaner.ToText(html);
        }
        var uploads = db.Read(sql => attachments.Uploads(sql, account.Id, content.AttachmentIds ?? []));
        if (uploads.Sum(u => u.Size) > options.MaxMessageBytes) throw ApiException.TooLarge(options.MaxMessageBytes);
        foreach (var upload in uploads)
        {
            var (name, type, bytes) = attachments.Read(account.Id, upload.Id);
            var entity = (upload.Inline ? builder.LinkedResources : builder.Attachments).Add(name, bytes, MimeKit.ContentType.Parse(type));
            if (upload.ContentId is not null) entity.ContentId = upload.ContentId;
        }
        if (forwarded is not null)
        {
            using var stream = File.OpenRead(Path.Combine(outbox.Folder, forwarded.File));
            foreach (var (_, part) in Mime.Attachments(Mime.Parts(Mime.Parse(stream))))
                builder.Attachments.Add(Mime.Name(part), Mime.Content(part), part.ContentType);
        }
        mime.Body = builder.ToMessageBody();

        return outbox.Accept(new Outgoing(account, mime, recipients, time.GetUtcNow().AddSeconds(undo), caller.TokenName,
            JsonSerializer.Serialize(content, Json), draftId, revision, key));
    }

    // Drafts (TM-026)

    private DraftContent Check(string accountId, DraftContent content)
    {
        CheckSubject(content.Subject);
        foreach (var list in new[] { content.To, content.Cc, content.Bcc })
            if (list is not null && (list.Length > 100 || list.Any(a => a is null || a.Length > 320 || a.Any(char.IsControl))))
                throw ApiException.Invalid("A list of recipients has at most 100 addresses, each on one line.");
        db.Read(sql =>
        {
            if (content.ReplyToMessageId is { } reply && Mailbox.Find(sql, accountId, reply) is null) throw ApiException.NotFound();
            return attachments.Uploads(sql, accountId, content.AttachmentIds ?? []);
        });
        return content.Html is null ? content : content with { Html = HtmlCleaner.Clean(content.Html, keepContentIds: true)?.Html ?? "" };
    }

    private const string DraftColumns = "id, revision, content, conversation_id, updated";

    private List<Draft> Query(Sql sql, string accountId, string tail, params object?[] values) =>
    [
        .. sql.Query($"SELECT {DraftColumns} FROM drafts WHERE account_id = @0 AND submission_id IS NULL {tail}",
            r => (Id: r.GetString(0), Revision: (int)r.GetInt64(1), Content: r.GetString(2), Conversation: r.Text(3), Updated: r.Time(4)),
            [accountId, .. values])
        .Select(row =>
        {
            var content = JsonSerializer.Deserialize<DraftContent>(row.Content, Json)!;
            var files = (content.AttachmentIds ?? []).SelectMany(id => sql.Query(
                "SELECT id, name, content_type, size, inline, content_id FROM attachments WHERE id = @0 AND account_id = @1",
                Attachments.Map, id, accountId)).ToList();
            return new Draft(row.Id, row.Revision, content, files, row.Conversation, row.Updated);
        }),
    ];

    public Draft Get(string accountId, string id) =>
        db.Read(sql => Query(sql, accountId, "AND id = @1", id).SingleOrDefault()) ?? throw ApiException.NotFound();

    public (List<Draft> Items, string? NextCursor) List(string accountId, string? cursor, int limit)
    {
        var offset = 0;
        if (cursor is not null && (!int.TryParse(cursor, out offset) || offset < 0))
            throw ApiException.Invalid("The cursor is not one this server gave.");
        var items = db.Read(sql => Query(sql, accountId, $"ORDER BY updated DESC, id LIMIT {limit + 1} OFFSET {offset}"));
        var more = items.Count > limit;
        if (more) items.RemoveAt(limit);
        return (items, more ? (offset + limit).ToString() : null);
    }

    /// <summary>Creates a draft, or saves over the revision the change is based on.</summary>
    public Draft Save(string accountId, string? id, int? revision, DraftContent content)
    {
        content = Check(accountId, content);
        var json = JsonSerializer.Serialize(content, Json);
        var saved = db.Write(sql =>
        {
            var conversation = content.ReplyToMessageId is { } reply ? Mailbox.Find(sql, accountId, reply)?.ConversationId : null;
            var draft = id ?? Ids.New();
            if (id is null)
                sql.Execute("INSERT INTO drafts (id, account_id, revision, content, conversation_id, updated) VALUES (@0, @1, 1, @2, @3, @4)",
                    draft, accountId, json, conversation, time.GetUtcNow().Millis());
            else
            {
                var current = Query(sql, accountId, "AND id = @1", id).SingleOrDefault() ?? throw ApiException.NotFound();
                if (current.Revision != revision) throw ApiException.Conflict("The draft was changed elsewhere. Load it again.");
                sql.Execute("UPDATE drafts SET revision = revision + 1, content = @1, conversation_id = @2, updated = @3 WHERE id = @0",
                    id, json, conversation, time.GetUtcNow().Millis());
            }
            events.Add(sql, accountId, "drafts.changed", new { DraftId = draft });
            return Query(sql, accountId, "AND id = @1", draft).Single();
        });
        events.Signal(accountId);
        return saved;
    }

    public void Discard(string accountId, string id)
    {
        db.Write(sql =>
        {
            if (sql.Execute("DELETE FROM drafts WHERE account_id = @0 AND id = @1 AND submission_id IS NULL", accountId, id) == 0)
                throw ApiException.NotFound();
            events.Add(sql, accountId, "drafts.changed", new { DraftId = id });
        });
        events.Signal(accountId);
    }
}
