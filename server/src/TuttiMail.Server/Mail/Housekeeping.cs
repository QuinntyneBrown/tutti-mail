using TuttiMail.Server.Certificates;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

/// <summary>
/// At start and every hour: empties the bin and spam after 30 days, removes what nothing uses and renews the
/// server certificate.
/// </summary>
public sealed class Housekeeping(Database db, TimeProvider time, EventHub events, ServerOptions options, LocalAuthority authority, ILogger<Housekeeping> logger)
    : BackgroundService
{
    public override Task StartAsync(CancellationToken cancellationToken)
    {
        foreach (var folder in new[] { "messages", "attachments" }) FileStore.CreatePrivateFolder(Path.Combine(options.Data, folder));
        // Before anything is served: nothing is half-written now, so every unused file can go.
        Run(TimeSpan.Zero);
        return base.StartAsync(cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try { Run(TimeSpan.FromHours(1)); }
                catch (Exception exception) { logger.LogError("Housekeeping failed: {Exception}", exception.GetType().Name); }
            }
        }
        catch (OperationCanceledException) { }
    }

    /// <param name="fileAge">Unused files younger than this are left: they may be on their way in.</param>
    public void Run(TimeSpan fileAge)
    {
        var now = time.GetUtcNow();
        authority.EnsureCertificates();
        var changed = db.Write(sql =>
        {
            var old = now.AddDays(-30).Millis();
            var expired = sql.Query("SELECT num, id, account_id, conversation_id FROM entries WHERE trashed_at < @0 OR spam_at < @0",
                r => (Num: r.GetInt64(0), Id: r.GetString(1), Account: r.GetString(2), Conversation: r.GetString(3)), old);
            foreach (var entry in expired)
            {
                sql.Execute("DELETE FROM search WHERE rowid = @0", entry.Num);
                sql.Execute("DELETE FROM entries WHERE num = @0", entry.Num);
                events.Add(sql, entry.Account, "message.deleted", new { MessageId = entry.Id, ConversationId = entry.Conversation });
            }
            sql.Execute("DELETE FROM messages WHERE NOT EXISTS (SELECT 1 FROM entries e WHERE e.message = messages.id)");
            sql.Execute("DELETE FROM sessions WHERE expires < @0", now.Millis());
            // The latest ten thousand entries, however hard someone has been guessing.
            sql.Execute("DELETE FROM audit WHERE seq <= (SELECT max(seq) FROM audit) - 10000");
            sql.Execute("DELETE FROM events WHERE created < @0", now.AddHours(-24).Millis());
            sql.Execute("DELETE FROM submissions WHERE state <> 'pending' AND created < @0", now.AddHours(-48).Millis());
            sql.Execute(
                "DELETE FROM attachments WHERE account_id IS NOT NULL AND created < @0 " +
                "AND NOT EXISTS (SELECT 1 FROM drafts d WHERE instr(d.content, attachments.id) > 0) " +
                "AND NOT EXISTS (SELECT 1 FROM submissions s WHERE s.state = 'pending' AND instr(s.content, attachments.id) > 0)",
                now.AddHours(-24).Millis());
            return expired.Select(entry => entry.Account).Distinct().ToList();
        });
        foreach (var account in changed) events.Signal(account);

        RemoveUnused("messages", fileAge,
            "SELECT file FROM messages UNION SELECT file FROM submissions WHERE state = 'pending'");
        RemoveUnused("attachments", fileAge, "SELECT file FROM attachments WHERE file IS NOT NULL");
    }

    private void RemoveUnused(string folder, TimeSpan age, string query)
    {
        // Age is real file time, not the server's clock: it guards against removing a file being written.
        var newest = DateTime.UtcNow - age;
        var candidates = Directory.GetFiles(Path.Combine(options.Data, folder))
            .Where(path => age == TimeSpan.Zero || File.GetLastWriteTimeUtc(path) < newest).ToList();
        var used = db.Read(sql => sql.Query(query, r => r.GetString(0))).ToHashSet();
        foreach (var path in candidates.Where(path => !used.Contains(Path.GetFileName(path)))) FileStore.TryDelete(path);
    }
}
