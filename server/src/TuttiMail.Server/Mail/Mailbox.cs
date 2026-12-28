using Microsoft.Data.Sqlite;
using TuttiMail.Server.Accounts;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

/// <summary>One account's mail. Every query starts from the account id (TM-011).</summary>
public sealed class Mailbox(Database db, TimeProvider time, EventHub events, ServerOptions options)
{
    public sealed record Entry(
        long Num, string Id, long Message, string ConversationId, long Received, bool Read, bool Inbox, bool Sent,
        bool Starred, bool Spam, bool Trashed, string FromAddress, string? FromName, string Subject, string Snippet,
        bool HasAttachments, string? AppName);

    private const string Columns =
        "e.num, e.id, e.message, e.conversation_id, e.received, e.read, e.inbox, e.sent, e.starred, e.spam_at, e.trashed_at, " +
        "m.from_address, m.from_name, m.subject, m.snippet, m.has_attachments, m.app_name";
    private const string Source = "FROM entries e JOIN messages m ON m.id = e.message";

    private static Entry Map(SqliteDataReader r) => new(
        r.GetInt64(0), r.GetString(1), r.GetInt64(2), r.GetString(3), r.GetInt64(4), r.GetInt64(5) != 0, r.GetInt64(6) != 0,
        r.GetInt64(7) != 0, r.GetInt64(8) != 0, !r.IsDBNull(9), !r.IsDBNull(10), r.GetString(11), r.Text(12), r.GetString(13),
        r.GetString(14), r.GetInt64(15) != 0, r.Text(16));

    public static Entry? Find(Sql sql, string accountId, string id) =>
        sql.First($"SELECT {Columns} {Source} WHERE e.account_id = @0 AND e.id = @1", Map, accountId, id);

    private static List<Recipient> Recipients(Sql sql, long message) => sql.Query(
        "SELECT kind, address, name FROM recipients WHERE message = @0 ORDER BY ord",
        r => new Recipient(r.GetString(0), r.GetString(1), r.Text(2)), message);

    private static List<Address> Addresses(List<Recipient> recipients, string kind) =>
        [.. recipients.Where(r => r.Kind == kind).Select(r => new Address(r.Address, r.Name))];

    private static List<string> LabelsOf(Sql sql, Entry e)
    {
        var labels = new List<string>();
        if (e.Inbox && !e.Spam && !e.Trashed) labels.Add("inbox");
        if (e.Starred) labels.Add("starred");
        if (e.Sent) labels.Add("sent");
        if (e.Spam) labels.Add("spam");
        if (e.Trashed) labels.Add("bin");
        labels.AddRange(sql.Query("SELECT label_id FROM entry_labels WHERE entry = @0", r => r.GetString(0), e.Num));
        return labels;
    }

    private static MessageSummary Summary(Sql sql, Entry e, List<Recipient>? recipients = null) => new()
    {
        Id = e.Id,
        ConversationId = e.ConversationId,
        From = new(e.FromAddress, e.FromName),
        To = Addresses(recipients ?? Recipients(sql, e.Message), "to"),
        Subject = e.Subject,
        Snippet = e.Snippet,
        Date = DateTimeOffset.FromUnixTimeMilliseconds(e.Received),
        Read = e.Read,
        Labels = LabelsOf(sql, e),
        HasAttachments = e.HasAttachments,
        SentByApp = e.AppName,
    };

    private static Filter Build(Account account, string? query, string? label) =>
        Filter.For(account.Id, query, label,
            TimeZoneInfo.TryFindSystemTimeZoneById(account.Settings.TimeZone, out var zone) ? zone : TimeZoneInfo.Utc);

    private static (long Time, string Key)? Cursor(string? cursor)
    {
        if (cursor is null) return null;
        var parts = cursor.Split('.', 2);
        return parts.Length == 2 && long.TryParse(parts[0], out var time) && parts[1].Length is > 0 and < 100
            ? (time, parts[1])
            : throw ApiException.Invalid("The cursor is not one this server gave.");
    }

    public Page<MessageSummary> Messages(Account account, string? query, string? label, string? cursor, int limit)
    {
        var filter = Build(account, query, label);
        return db.Read(sql =>
        {
            var total = (int)sql.Scalar<long>($"SELECT count(*) FROM entries e WHERE {filter.Where}", [.. filter.Values]);
            var where = filter.Where;
            if (Cursor(cursor) is { } after)
            {
                if (!long.TryParse(after.Key, out var num)) throw ApiException.Invalid("The cursor is not one this server gave.");
                where += $" AND (e.received, e.num) < ({filter.Value(after.Time)}, {filter.Value(num)})";
            }
            var rows = sql.Query($"SELECT {Columns} {Source} WHERE {where} ORDER BY e.received DESC, e.num DESC LIMIT {limit + 1}",
                Map, [.. filter.Values]);
            var next = rows.Count > limit ? $"{rows[limit - 1].Received}.{rows[limit - 1].Num}" : null;
            return new Page<MessageSummary>([.. rows.Take(limit).Select(e => Summary(sql, e))], next, total);
        });
    }

    private Message Full(Sql sql, Entry e)
    {
        var recipients = Recipients(sql, e.Message);
        var (text, hasHtml, file, messageId) = sql.Query("SELECT text, has_html, file, message_id FROM messages WHERE id = @0",
            r => (r.GetString(0), r.GetInt64(1) != 0, r.GetString(2), r.GetString(3)), e.Message).Single();
        var blocked = false;
        if (hasHtml && Html(file) is { } html) blocked = HtmlCleaner.Clean(html, keepContentIds: true)?.BlockedRemoteContent ?? true;
        return new Message(Summary(sql, e, recipients))
        {
            Cc = Addresses(recipients, "cc"),
            Bcc = e.Sent ? Addresses(recipients, "bcc") : [],
            Text = text,
            HasHtml = hasHtml,
            BlockedRemoteContent = blocked,
            Attachments = sql.Query("SELECT id, name, content_type, size, inline, content_id FROM attachments WHERE message = @0 ORDER BY part",
                Attachments.Map, e.Message),
            MessageId = messageId,
        };
    }

    private string? Html(string file)
    {
        using var stream = File.OpenRead(Path.Combine(options.Data, "messages", file));
        return Mime.Bodies(Mime.Parts(Mime.Parse(stream))).Html;
    }

    public Message Get(string accountId, string id) =>
        db.Read(sql => Full(sql, Find(sql, accountId, id) ?? throw ApiException.NotFound()));

    /// <summary>The sanitised body as a document for the sandboxed frame.</summary>
    public string Frame(string accountId, string id, bool dark)
    {
        var (file, text) = db.Read(sql =>
        {
            var entry = Find(sql, accountId, id) ?? throw ApiException.NotFound();
            return sql.Query("SELECT file, text FROM messages WHERE id = @0", r => (r.GetString(0), r.GetString(1)), entry.Message).Single();
        });
        using var stream = File.OpenRead(Path.Combine(options.Data, "messages", file));
        var parts = Mime.Parts(Mime.Parse(stream));
        var inline = new Dictionary<string, string>();
        foreach (var (_, part) in Mime.Attachments(parts))
        {
            var type = part.ContentType.MimeType.ToLowerInvariant();
            if (part.ContentId is null || type is not ("image/png" or "image/jpeg" or "image/gif" or "image/webp")) continue;
            inline[part.ContentId] = $"data:{type};base64,{Convert.ToBase64String(Mime.Content(part))}";
        }
        var html = Mime.Bodies(parts).Html;
        var body = (html is null ? null : HtmlCleaner.Clean(html, inline)?.Html)
            ?? $"<pre style=\"white-space: pre-wrap; font: inherit\">{System.Net.WebUtility.HtmlEncode(text)}</pre>";
        var colours = dark ? "color-scheme: dark; color: #e6e6e6; background: #16181c" : "color-scheme: light; color: #1a1a1a; background: #ffffff";
        return "<!doctype html><html><head><meta charset=\"utf-8\"><style>body{" + colours +
            ";font-family:system-ui,sans-serif;line-height:1.45;margin:0;padding:8px;overflow-wrap:anywhere}img,table{max-width:100%}</style></head><body>" +
            body + "</body></html>";
    }

    /// <summary>The stored message. Only the sender's copy says who was in Bcc.</summary>
    public byte[] Raw(string accountId, string id)
    {
        var (file, bcc) = db.Read(sql =>
        {
            var entry = Find(sql, accountId, id) ?? throw ApiException.NotFound();
            var hidden = entry.Sent ? Addresses(Recipients(sql, entry.Message), "bcc") : [];
            return (sql.Scalar<string>("SELECT file FROM messages WHERE id = @0", entry.Message)!, hidden);
        });
        var content = File.ReadAllBytes(Path.Combine(options.Data, "messages", file));
        return bcc.Count == 0 ? content : [.. System.Text.Encoding.ASCII.GetBytes($"Bcc: {string.Join(", ", bcc.Select(a => a.address))}\r\n"), .. content];
    }

    public Page<ConversationSummary> Conversations(Account account, string? query, string? label, string? cursor, int limit)
    {
        var filter = Build(account, query, label);
        return db.Read(sql =>
        {
            var total = (int)sql.Scalar<long>($"SELECT count(DISTINCT e.conversation_id) FROM entries e WHERE {filter.Where}", [.. filter.Values]);
            var having = "";
            var where = filter.Where;
            var values = filter;
            if (Cursor(cursor) is { } after)
                having = $"HAVING (max(e.received), e.conversation_id) < ({values.Value(after.Time)}, {values.Value(after.Key)})";
            var rows = sql.Query(
                $"SELECT e.conversation_id, max(e.received) AS latest FROM entries e WHERE {where} GROUP BY e.conversation_id {having} " +
                $"ORDER BY latest DESC, e.conversation_id DESC LIMIT {limit + 1}",
                r => (Id: r.GetString(0), Latest: r.GetInt64(1)), [.. values.Values]);
            var next = rows.Count > limit ? $"{rows[limit - 1].Latest}.{rows[limit - 1].Id}" : null;
            var items = rows.Take(limit).Select(row => Summarise(sql, account.Id, row.Id, row.Latest, filter.IncludesHidden)).ToList();
            return new Page<ConversationSummary>(items, next, total);
        });
    }

    // The + signs keep SQLite from walking all of an account's mail in date order to find one conversation,
    // which made a page of the list take seconds with much mail (TM-046).
    private static List<Entry> Thread(Sql sql, string accountId, string conversation) => sql.Query(
        $"SELECT {Columns} {Source} WHERE e.account_id = @0 AND e.conversation_id = @1 ORDER BY +e.received, +e.num", Map, accountId, conversation);

    private static ConversationSummary Summarise(Sql sql, string accountId, string id, long latest, bool hidden)
    {
        var all = Thread(sql, accountId, id);
        var shown = all.Where(e => hidden || !e.Spam && !e.Trashed).ToList();
        var last = shown[^1];
        return new(id, shown[0].Subject, last.Snippet,
            [.. shown.Select(e => new Address(e.FromAddress, e.FromName)).DistinctBy(a => a.address)],
            DateTimeOffset.FromUnixTimeMilliseconds(latest), shown.Count, shown.Count(e => !e.Read),
            [.. shown.SelectMany(e => LabelsOf(sql, e)).Distinct()], shown.Any(e => e.HasAttachments),
            shown.LastOrDefault(e => e.AppName is not null)?.AppName);
    }

    public Conversation Conversation(string accountId, string id) => db.Read(sql =>
    {
        var entries = Thread(sql, accountId, id);
        if (entries.Count == 0) throw ApiException.NotFound();
        return new Conversation(id, entries[0].Subject, [.. entries.Select(e => Full(sql, e))]);
    });

    private static readonly string[] Actions =
        ["archive", "moveToInbox", "bin", "restore", "deleteForever", "markRead", "markUnread", "star", "unstar", "spam", "notSpam", "addLabel", "removeLabel"];

    /// <summary>One action on many, all or nothing; answers with exactly what changed (TM-030).</summary>
    public List<string> Apply(string accountId, bool isSession, ActionRequest request)
    {
        var action = request.Action;
        if (action is null || !Actions.Contains(action)) throw ApiException.Invalid("Unknown action.");
        var messages = request.MessageIds ?? [];
        var conversations = request.ConversationIds ?? [];
        if (messages.Length > 1000 || conversations.Length > 1000) throw ApiException.Invalid("At most 1000 at a time.");
        if (action == "deleteForever" && !isSession) throw ApiException.Forbidden("Only a person in the web app can delete mail for good.");
        var changed = db.Write(sql =>
        {
            var targets = new Dictionary<string, Entry>();
            foreach (var id in messages)
                targets[id ?? ""] = Find(sql, accountId, id ?? "") ?? throw ApiException.NotFound();
            foreach (var id in conversations)
            {
                var thread = Thread(sql, accountId, id ?? "");
                if (thread.Count == 0) throw ApiException.NotFound();
                foreach (var entry in thread) targets[entry.Id] = entry;
            }
            var label = action is "addLabel" or "removeLabel"
                ? sql.Scalar<string>("SELECT id FROM labels WHERE account_id = @0 AND id = @1", accountId, request.LabelId ?? "")
                    ?? throw ApiException.NotFound()
                : null;
            var now = time.GetUtcNow().Millis();
            var changed = new List<string>();
            foreach (var e in targets.Values)
            {
                int Update(string set, string condition, params object?[] values) =>
                    sql.Execute($"UPDATE entries SET {set} WHERE num = @0 AND ({condition})", [e.Num, .. values]);
                var count = action switch
                {
                    "archive" => Update("inbox = 0", "inbox = 1"),
                    "moveToInbox" => Update("inbox = 1, spam_at = NULL, trashed_at = NULL", "inbox = 0 OR spam_at IS NOT NULL OR trashed_at IS NOT NULL"),
                    "bin" => Update("trashed_at = @1", "trashed_at IS NULL", now),
                    "restore" => Update("trashed_at = NULL", "trashed_at IS NOT NULL"),
                    "markRead" => Update("read = 1", "read = 0"),
                    "markUnread" => Update("read = 0", "read = 1"),
                    "star" => Update("starred = 1", "starred = 0"),
                    "unstar" => Update("starred = 0", "starred = 1"),
                    "spam" => Update("spam_at = @1", "spam_at IS NULL", now),
                    "notSpam" => Update("spam_at = NULL", "spam_at IS NOT NULL"),
                    "addLabel" => sql.Execute("INSERT OR IGNORE INTO entry_labels (entry, label_id) VALUES (@0, @1)", e.Num, label),
                    "removeLabel" => sql.Execute("DELETE FROM entry_labels WHERE entry = @0 AND label_id = @1", e.Num, label),
                    _ => Delete(sql, e),
                };
                if (count == 0) continue;
                changed.Add(e.Id);
                events.Add(sql, accountId, action == "deleteForever" ? "message.deleted" : "message.updated",
                    new { MessageId = e.Id, e.ConversationId });
            }
            if (changed.Count > 0) events.Add(sql, accountId, "labels.changed");
            return changed;
        });
        events.Signal(accountId);
        return changed;
    }

    /// <summary>Removes this account's copy. The stored message goes when nobody has it (see housekeeping).</summary>
    public static int Delete(Sql sql, Entry e)
    {
        if (!e.Spam && !e.Trashed) throw ApiException.Invalid("Only mail in the bin or spam can be deleted for good.");
        sql.Execute("DELETE FROM search WHERE rowid = @0", e.Num);
        return sql.Execute("DELETE FROM entries WHERE num = @0", e.Num);
    }

    private static readonly (string Id, string Name)[] SystemLabels =
        [("inbox", "Inbox"), ("starred", "Starred"), ("sent", "Sent"), ("drafts", "Drafts"), ("spam", "Spam"), ("bin", "Bin")];
    private static readonly string[] Colours = ["grey", "red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"];

    public List<Label> Labels(string accountId) => db.Read(sql =>
    {
        (int Unread, int Total) Count(string condition, params object?[] values) => sql.Query(
            $"SELECT count(*) - coalesce(sum(e.read), 0), count(*) FROM entries e WHERE e.account_id = @0 AND {condition}",
            r => ((int)r.GetInt64(0), (int)r.GetInt64(1)), [accountId, .. values]).Single();
        const string Visible = "e.spam_at IS NULL AND e.trashed_at IS NULL";
        var labels = SystemLabels.Select(label =>
        {
            var (unread, total) = label.Id switch
            {
                "inbox" => Count($"e.inbox = 1 AND {Visible}"),
                "starred" => Count($"e.starred = 1 AND {Visible}"),
                "sent" => Count($"e.sent = 1 AND {Visible}"),
                "spam" => Count("e.spam_at IS NOT NULL AND e.trashed_at IS NULL"),
                "bin" => Count("e.trashed_at IS NOT NULL"),
                _ => (0, (int)sql.Scalar<long>("SELECT count(*) FROM drafts WHERE account_id = @0 AND submission_id IS NULL", accountId)),
            };
            return new Label(label.Id, label.Name, true, null, unread, total);
        }).ToList();
        foreach (var (id, name, colour) in sql.Query("SELECT id, name, colour FROM labels WHERE account_id = @0 ORDER BY name",
            r => (r.GetString(0), r.GetString(1), r.Text(2)), accountId))
        {
            var (unread, total) = Count($"{Visible} AND EXISTS (SELECT 1 FROM entry_labels el WHERE el.entry = e.num AND el.label_id = @1)", id);
            labels.Add(new(id, name, false, colour, unread, total));
        }
        return labels;
    });

    /// <summary>Creates a label, or renames and recolours one when an id is given.</summary>
    public Label SaveLabel(string accountId, string? id, string? name, string? colour)
    {
        name = name?.Trim();
        if (name is not { Length: >= 1 and <= 60 } || name.Any(char.IsControl) || name.Contains('"'))
            throw ApiException.Invalid("A label name has 1 to 60 characters on one line, without quotes.");
        if (colour is not null && !Colours.Contains(colour)) throw ApiException.Invalid("Unknown colour.");
        var saved = db.Write(sql =>
        {
            if (id is not null && sql.Scalar<string>("SELECT id FROM labels WHERE account_id = @0 AND id = @1", accountId, id) is null)
                throw ApiException.NotFound();
            if (SystemLabels.Any(s => s.Name.Equals(name, StringComparison.OrdinalIgnoreCase)) || name.Equals("all", StringComparison.OrdinalIgnoreCase)
                || sql.Scalar<long>("SELECT count(*) FROM labels WHERE account_id = @0 AND name = @1 AND id <> @2", accountId, name, id ?? "") > 0)
                throw ApiException.Conflict("A label with this name exists already.");
            var labelId = id ?? Ids.New();
            sql.Execute(id is null
                ? "INSERT INTO labels (id, account_id, name, colour) VALUES (@0, @1, @2, @3)"
                : "UPDATE labels SET name = @2, colour = coalesce(@3, colour) WHERE id = @0 AND account_id = @1", labelId, accountId, name, colour);
            events.Add(sql, accountId, "labels.changed");
            return labelId;
        });
        events.Signal(accountId);
        return Labels(accountId).Single(label => label.Id == saved);
    }

    public void DeleteLabel(string accountId, string id)
    {
        db.Write(sql =>
        {
            if (sql.Execute("DELETE FROM labels WHERE account_id = @0 AND id = @1", accountId, id) == 0) throw ApiException.NotFound();
            events.Add(sql, accountId, "labels.changed");
        });
        events.Signal(accountId);
    }

    public List<Address> Directory(string? text) => db.Read(sql => sql.Query(
        "SELECT address, display_name FROM accounts WHERE disabled = 0 AND (instr(lower(address), @0) > 0 OR instr(lower(display_name), @0) > 0) ORDER BY address LIMIT 20",
        r => new Address(r.GetString(0), r.GetString(1)), (text ?? "").ToLowerInvariant()));

    public List<Suggestion> Suggestions(string accountId, string typed)
    {
        if (typed.Length > 500) throw ApiException.Invalid("A search has at most 500 characters.");
        var last = typed[(typed.LastIndexOf(' ') + 1)..].ToLowerInvariant();
        var before = typed[..(typed.Length - last.Length)];
        if (last.Length == 0) return [];
        var items = new List<Suggestion>();
        items.AddRange(new[] { "from:", "to:", "subject:", "has:attachment", "is:unread", "is:read", "is:starred", "label:", "in:inbox", "in:sent", "in:spam", "in:bin", "before:", "after:" }
            .Where(o => o.StartsWith(last, StringComparison.Ordinal)).Select(o => new Suggestion(before + o, "operator", null)));
        items.AddRange(Directory(last).Take(5).Select(a => new Suggestion($"{before}from:{a.address}", "person", a.name)));
        db.Read(sql =>
        {
            items.AddRange(sql.Query("SELECT name FROM labels WHERE account_id = @0 AND instr(lower(name), @1) > 0 LIMIT 5",
                r => new Suggestion($"{before}label:\"{r.GetString(0)}\"", "label", r.GetString(0)), accountId, last));
            items.AddRange(sql.Query(
                $"SELECT DISTINCT m.subject {Source} WHERE e.account_id = @0 AND e.trashed_at IS NULL AND e.spam_at IS NULL AND instr(lower(m.subject), @1) > 0 ORDER BY e.received DESC LIMIT 5",
                r => new Suggestion($"subject:\"{r.GetString(0).Replace("\"", "")}\"", "subject", r.GetString(0)), accountId, typed.ToLowerInvariant()));
            return 0;
        });
        return items;
    }
}
