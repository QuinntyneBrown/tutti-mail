using System.Text.Json;
using Microsoft.Data.Sqlite;
using MimeKit;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

/// <summary>A message ready to be accepted. The MIME carries no Bcc; the envelope does.</summary>
public sealed record Outgoing(
    Account Sender, MimeMessage Mime, List<Recipient> Recipients, DateTimeOffset SendAfter, string? AppName,
    string? ContentJson = null, string? DraftId = null, int? DraftRevision = null, string? IdempotencyKey = null,
    bool SenderKeepsCopy = true);

/// <summary>
/// All sending goes through here (TM-005). The message is written to disk and then recorded before anyone
/// is told it was accepted; delivery is one transaction, so it happens exactly once, restart or not.
/// </summary>
public sealed class Outbox(Database db, TimeProvider time, EventHub events, ServerOptions options, ILogger<Outbox> logger)
{
    private readonly SemaphoreSlim _due = new(0);

    public string Folder => Path.Combine(options.Data, "messages");

    public Submission Accept(Outgoing outgoing)
    {
        using var buffer = new MemoryStream();
        outgoing.Mime.WriteTo(buffer);
        if (buffer.Length > options.MaxMessageBytes) throw ApiException.TooLarge(options.MaxMessageBytes);
        var file = Ids.FileName() + ".eml";
        var path = Path.Combine(Folder, file);
        FileStore.WriteAtomic(path, buffer.ToArray());

        var id = Ids.New();
        var recorded = false;
        try
        {
            var existing = db.Write(sql =>
            {
                var now = time.GetUtcNow();
                if (outgoing.IdempotencyKey is { } key)
                {
                    sql.Execute("UPDATE submissions SET idempotency_key = NULL WHERE account_id = @0 AND idempotency_key = @1 AND created < @2",
                        outgoing.Sender.Id, key, now.AddHours(-24).Millis());
                    if (sql.Scalar<string>("SELECT id FROM submissions WHERE account_id = @0 AND idempotency_key = @1", outgoing.Sender.Id, key) is { } found)
                        return found;
                }
                if (outgoing.DraftId is { } draft &&
                    sql.Execute("UPDATE drafts SET submission_id = @3 WHERE id = @0 AND account_id = @1 AND revision = @2 AND submission_id IS NULL",
                        draft, outgoing.Sender.Id, outgoing.DraftRevision, id) == 0)
                    throw ApiException.Conflict("The draft was changed or sent elsewhere. Load it again.");
                sql.Execute(
                    "INSERT INTO submissions (id, account_id, state, send_after, created, file, envelope, content, draft_id, app_name, idempotency_key, sender_copy) " +
                    "VALUES (@0, @1, 'pending', @2, @3, @4, @5, @6, @7, @8, @9, @10)",
                    id, outgoing.Sender.Id, outgoing.SendAfter.Millis(), now.Millis(), file, JsonSerializer.Serialize(outgoing.Recipients),
                    outgoing.ContentJson, outgoing.DraftId, outgoing.AppName, outgoing.IdempotencyKey, outgoing.SenderKeepsCopy);
                events.Add(sql, outgoing.Sender.Id, "submission.updated", new { SubmissionId = id });
                if (outgoing.DraftId is not null) events.Add(sql, outgoing.Sender.Id, "drafts.changed", new { outgoing.DraftId });
                return null;
            });
            if (existing is not null) return Get(outgoing.Sender.Id, existing);
            recorded = true;
        }
        finally
        {
            if (!recorded) File.Delete(path);
        }
        events.Signal(outgoing.Sender.Id);
        if (outgoing.SendAfter <= time.GetUtcNow()) TryDeliver(id);
        else _due.Release();
        return Get(outgoing.Sender.Id, id);
    }

    public Submission Get(string accountId, string id) => db.Read(sql => Find(sql, accountId, id)) ?? throw ApiException.NotFound();

    private static Submission? Find(Sql sql, string accountId, string id) => sql.First(
        "SELECT id, state, send_after, entry_id, draft_id, error FROM submissions WHERE account_id = @0 AND id = @1",
        reader => new Submission(reader.GetString(0), reader.GetString(1), reader.Time(2), reader.Text(3), reader.Text(4), reader.Text(5)),
        accountId, id);

    /// <summary>Undo send (TM-028): nobody receives it, and it is a draft again.</summary>
    public Submission Undo(string accountId, string id)
    {
        string? file = null;
        var result = db.Write(sql =>
        {
            var found = sql.Query("SELECT state, file, content, draft_id FROM submissions WHERE account_id = @0 AND id = @1",
                reader => (State: reader.GetString(0), File: reader.GetString(1), Content: reader.Text(2), Draft: reader.Text(3)), accountId, id);
            if (found.Count == 0) throw ApiException.NotFound();
            if (found[0].State != "pending" || found[0].Content is null)
                throw ApiException.Conflict("It has already been sent.", "already_sent");
            file = found[0].File;
            var draft = found[0].Draft;
            if (draft is null)
            {
                draft = Ids.New();
                sql.Execute("INSERT INTO drafts (id, account_id, revision, content, updated) VALUES (@0, @1, 1, @2, @3)",
                    draft, accountId, found[0].Content, time.GetUtcNow().Millis());
            }
            else sql.Execute("UPDATE drafts SET submission_id = NULL WHERE id = @0", draft);
            sql.Execute("UPDATE submissions SET state = 'cancelled', draft_id = @1 WHERE id = @0", id, draft);
            events.Add(sql, accountId, "submission.updated", new { SubmissionId = id });
            events.Add(sql, accountId, "drafts.changed", new { DraftId = draft });
            return Find(sql, accountId, id)!;
        });
        FileStore.TryDelete(Path.Combine(Folder, file!));
        events.Signal(accountId);
        return result;
    }

    /// <summary>Delivers everything that is due, and returns when the next one will be.</summary>
    public DateTimeOffset? DeliverDue()
    {
        var now = time.GetUtcNow();
        foreach (var id in db.Read(sql => sql.Query("SELECT id FROM submissions WHERE state = 'pending' AND send_after <= @0 ORDER BY send_after, created",
            reader => reader.GetString(0), now.Millis())))
            TryDeliver(id);
        return db.Read(sql => sql.Scalar<long?>("SELECT min(send_after) FROM submissions WHERE state = 'pending'")) is { } next
            ? DateTimeOffset.FromUnixTimeMilliseconds(next)
            : null;
    }

    public async Task WaitAsync(TimeSpan longest, CancellationToken cancellation) => await _due.WaitAsync(longest, cancellation);

    private void TryDeliver(string id)
    {
        try
        {
            Deliver(id);
        }
        catch (Exception exception)
        {
            // The message stays on disk and pending: it was accepted, so it is tried again.
            logger.LogError("Delivery of {Submission} failed with {Exception}; it will be retried", id, exception.GetType().Name);
            db.Write(sql => sql.Execute("UPDATE submissions SET send_after = @1 WHERE id = @0 AND state = 'pending'",
                id, time.GetUtcNow().AddSeconds(30).Millis()));
        }
    }

    private sealed record Pending(string AccountId, string File, List<Recipient> Recipients, string? DraftId, string? AppName, string? Content, bool SenderKeepsCopy);

    private void Deliver(string id)
    {
        var pending = db.Read(sql => sql.Query(
            "SELECT account_id, file, envelope, draft_id, app_name, content, sender_copy FROM submissions WHERE id = @0 AND state = 'pending'",
            reader => new Pending(reader.GetString(0), reader.GetString(1), JsonSerializer.Deserialize<List<Recipient>>(reader.GetString(2))!,
                reader.Text(3), reader.Text(4), reader.Text(5), reader.GetInt64(6) != 0), id)).SingleOrDefault();
        if (pending is null) return;

        // Read the MIME outside the write lock.
        var path = Path.Combine(Folder, pending.File);
        using var stream = File.OpenRead(path);
        var mime = Mime.Parse(stream);
        var parts = Mime.Parts(mime);
        var (plain, html) = Mime.Bodies(parts);
        var text = plain ?? (html is null ? "" : HtmlCleaner.ToText(html));
        var snippet = string.Join(' ', text[..Math.Min(text.Length, 2000)].Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        if (snippet.Length > 160) snippet = snippet[..(char.IsHighSurrogate(snippet[159]) ? 159 : 160)];
        var attachments = Mime.Attachments(parts).Select(item => (item.Index, Name: Mime.Name(item.Part), Type: item.Part.ContentType.MimeType,
            Size: Mime.Content(item.Part).LongLength, Inline: item.Part.ContentId is not null && item.Part.ContentDisposition?.Disposition != "attachment",
            item.Part.ContentId)).ToList();
        var subject = OneLine(mime.Subject ?? "");
        var refs = mime.References.Append(mime.InReplyTo).Where(value => !string.IsNullOrEmpty(value)).Distinct().Take(100).ToList();
        var from = mime.From.Mailboxes.First();
        var used = new List<string>();

        var touched = db.Write(sql =>
        {
            var accounts = new List<string>();
            // Someone may have undone it since.
            if (sql.Scalar<string>("SELECT state FROM submissions WHERE id = @0", id) != "pending") return accounts;
            var now = time.GetUtcNow().Millis();
            var messageId = string.IsNullOrEmpty(mime.MessageId) ? MimeKit.Utils.MimeUtils.GenerateMessageId() : mime.MessageId;
            sql.Execute(
                "INSERT INTO messages (message_id, from_address, from_name, subject, date, size, file, text, snippet, has_html, has_attachments, app_name) " +
                "VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11)",
                messageId, from.Address, from.Name, subject, now, stream.Length, pending.File, text, snippet,
                html is not null, attachments.Any(a => !a.Inline), pending.AppName);
            var message = sql.Scalar<long>("SELECT last_insert_rowid()");
            for (var i = 0; i < pending.Recipients.Count; i++)
                sql.Execute("INSERT INTO recipients (message, ord, kind, address, name) VALUES (@0, @1, @2, @3, @4)",
                    message, i, pending.Recipients[i].Kind, pending.Recipients[i].Address, pending.Recipients[i].Name);
            foreach (var reference in refs) sql.Execute("INSERT INTO message_refs (message, ref) VALUES (@0, @1)", message, reference);
            foreach (var a in attachments)
                sql.Execute("INSERT INTO attachments (id, message, part, name, content_type, size, inline, content_id, created) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8)",
                    Ids.New(), message, a.Index, a.Name, a.Type, a.Size, a.Inline, a.ContentId, now);

            string? Account(string address) => sql.Scalar<string>("SELECT id FROM accounts WHERE address = @0", address);
            var received = pending.Recipients.Select(r => Account(r.Address)).OfType<string>().ToHashSet();
            string? senderEntry = null;
            foreach (var account in pending.SenderKeepsCopy ? received.Append(pending.AccountId).Distinct() : received)
            {
                var sender = pending.SenderKeepsCopy && account == pending.AccountId;
                var recipient = received.Contains(account);
                var entry = Ids.New();
                if (sender) senderEntry = entry;
                sql.Execute(
                    "INSERT INTO entries (id, account_id, message, conversation_id, received, read, inbox, sent) VALUES (@0, @1, @2, @3, @4, @5, @6, @7)",
                    entry, account, message, ConversationFor(sql, account, messageId, refs), now, !recipient, recipient, sender);
                var num = sql.Scalar<long>("SELECT last_insert_rowid()");
                // Bcc is searchable only by the sender.
                var visible = pending.Recipients.Where(r => sender || r.Kind != "bcc");
                sql.Execute("INSERT INTO search (rowid, from_text, recipients, subject, body) VALUES (@0, @1, @2, @3, @4)",
                    num, $"{from.Name} {from.Address}", string.Join(' ', visible.Select(r => $"{r.Name} {r.Address}")), subject,
                    text + " " + string.Join(' ', attachments.Select(a => a.Name)));
                var conversation = sql.Scalar<string>("SELECT conversation_id FROM entries WHERE num = @0", num);
                events.Add(sql, account, "message.created", new { MessageId = entry, ConversationId = conversation });
                events.Add(sql, account, "labels.changed");
                accounts.Add(account);
            }

            sql.Execute("UPDATE submissions SET state = 'delivered', entry_id = @1, content = NULL, error = NULL WHERE id = @0", id, senderEntry);
            events.Add(sql, pending.AccountId, "submission.updated", new { SubmissionId = id });
            if (pending.DraftId is { } draft)
            {
                sql.Execute("DELETE FROM drafts WHERE id = @0", draft);
                events.Add(sql, pending.AccountId, "drafts.changed", new { DraftId = draft });
            }
            // The uploads are inside the message now.
            if (pending.Content is { } content)
                foreach (var upload in JsonSerializer.Deserialize<DraftContent>(content, JsonSerializerOptions.Web)!.AttachmentIds ?? [])
                {
                    if (sql.Scalar<long>("SELECT count(*) FROM drafts WHERE instr(content, @0) > 0", upload) > 0) continue;
                    if (sql.Scalar<string>("SELECT file FROM attachments WHERE id = @0 AND account_id = @1", upload, pending.AccountId) is not { } file) continue;
                    sql.Execute("DELETE FROM attachments WHERE id = @0", upload);
                    used.Add(file);
                }
            return accounts;
        });
        foreach (var file in used) FileStore.TryDelete(Path.Combine(options.Data, "attachments", file));
        foreach (var account in touched) events.Signal(account);
    }

    private static string OneLine(string value) => new([.. value.Select(c => char.IsControl(c) ? ' ' : c)]);

    /// <summary>TM-024: by Message-ID, In-Reply-To and References, within one account.</summary>
    private static string ConversationFor(Sql sql, string account, string messageId, List<string?> refs)
    {
        var related = new List<string>();
        foreach (var reference in refs)
            related.AddRange(sql.Query(
                "SELECT e.conversation_id FROM messages m JOIN entries e ON e.message = m.id WHERE m.message_id = @0 AND e.account_id = @1",
                reader => reader.GetString(0), reference, account));
        // Replies that arrived before this one.
        related.AddRange(sql.Query(
            "SELECT e.conversation_id FROM message_refs r JOIN entries e ON e.message = r.message WHERE r.ref = @0 AND e.account_id = @1",
            reader => reader.GetString(0), messageId, account));
        if (related.Count == 0) return Ids.New();
        foreach (var other in related.Skip(1).Distinct().Where(other => other != related[0]))
            sql.Execute("UPDATE entries SET conversation_id = @0 WHERE account_id = @1 AND conversation_id = @2", related[0], account, other);
        return related[0];
    }
}

/// <summary>Delivers delayed messages when their time comes, including those left from before a restart.</summary>
public sealed class DeliveryWorker(Outbox outbox, TimeProvider time, ILogger<DeliveryWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Yield();
        while (!stoppingToken.IsCancellationRequested)
        {
            var wait = TimeSpan.FromSeconds(1);
            try
            {
                if (outbox.DeliverDue() - time.GetUtcNow() is { } until && until < wait)
                    wait = until > TimeSpan.Zero ? until : TimeSpan.FromMilliseconds(10);
            }
            catch (Exception exception) when (exception is SqliteException or IOException)
            {
                logger.LogError("Delivery could not run: {Exception}", exception.GetType().Name);
            }
            try { await outbox.WaitAsync(wait, stoppingToken); }
            catch (OperationCanceledException) { }
        }
    }
}
