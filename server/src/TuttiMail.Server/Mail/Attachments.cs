using Microsoft.Data.Sqlite;
using MimeKit;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

/// <summary>Uploads are files with random names; parts of delivered mail are read from the stored message.</summary>
public sealed class Attachments(Database db, TimeProvider time, ServerOptions options)
{
    public string Folder => Path.Combine(options.Data, "attachments");

    public static AttachmentInfo Map(SqliteDataReader r) =>
        new(r.GetString(0), r.GetString(1), r.GetString(2), r.GetInt64(3), r.GetInt64(4) != 0, r.Text(5));

    public AttachmentInfo Upload(string accountId, string? name, string? contentType, byte[] content, bool inline)
    {
        if (content.LongLength > options.MaxMessageBytes) throw ApiException.TooLarge(options.MaxMessageBytes);
        var type = MimeKit.ContentType.TryParse(contentType ?? "", out var parsed) ? parsed.MimeType.ToLowerInvariant() : "application/octet-stream";
        var info = new AttachmentInfo(Ids.New(), Mime.SafeName(name), type, content.LongLength, inline,
            inline ? Ids.FileName() + "@tutti-mail" : null);
        var file = Ids.FileName();
        FileStore.WriteAtomic(Path.Combine(Folder, file), content);
        db.Write(sql => sql.Execute(
            "INSERT INTO attachments (id, account_id, name, content_type, size, inline, content_id, file, created) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8)",
            info.Id, accountId, info.Name, type, info.Size, inline, info.ContentId, file, time.GetUtcNow().Millis()));
        return info;
    }

    /// <summary>The uploads of this account with these ids, in order.</summary>
    public List<AttachmentInfo> Uploads(Sql sql, string accountId, IEnumerable<string> ids) =>
    [
        .. ids.Select(id => sql.Query(
            "SELECT id, name, content_type, size, inline, content_id FROM attachments WHERE id = @0 AND account_id = @1", Map, id ?? "", accountId)
            .SingleOrDefault() ?? throw ApiException.Invalid("An attachment id is not one of your uploads.")),
    ];

    private sealed record Found(string Name, string Type, string? File, long? Message, long? Part);

    /// <summary>An upload of this account, or a part of a message the account has.</summary>
    public (string Name, string ContentType, byte[] Content) Read(string accountId, string id)
    {
        var (found, messageFile) = db.Read(sql =>
        {
            var found = sql.First(
                "SELECT name, content_type, file, message, part FROM attachments a WHERE id = @0 AND (account_id = @1 OR " +
                "EXISTS (SELECT 1 FROM entries e WHERE e.message = a.message AND e.account_id = @1))",
                r => new Found(r.GetString(0), r.GetString(1), r.Text(2), r.Number(3), r.Number(4)), id, accountId)
                ?? throw ApiException.NotFound();
            var messageFile = found.Message is null ? null : sql.Scalar<string>("SELECT file FROM messages WHERE id = @0", found.Message);
            return (found, messageFile);
        });
        if (messageFile is null) return (found.Name, found.Type, File.ReadAllBytes(Path.Combine(Folder, found.File!)));
        using var stream = File.OpenRead(Path.Combine(options.Data, "messages", messageFile));
        return (found.Name, found.Type, Mime.Content(Mime.Parts(Mime.Parse(stream))[(int)found.Part!.Value]));
    }

    public void DeleteUpload(string accountId, string id)
    {
        var file = db.Write(sql =>
        {
            var file = sql.Scalar<string>("SELECT file FROM attachments WHERE id = @0 AND account_id = @1", id, accountId)
                ?? throw ApiException.NotFound();
            if (sql.Scalar<long>("SELECT (SELECT count(*) FROM drafts WHERE instr(content, @0) > 0) + (SELECT count(*) FROM submissions WHERE state = 'pending' AND instr(content, @0) > 0)", id) > 0)
                throw ApiException.Conflict("A draft uses this attachment.", "in_use");
            sql.Execute("DELETE FROM attachments WHERE id = @0", id);
            return file;
        });
        FileStore.TryDelete(Path.Combine(Folder, file));
    }
}
