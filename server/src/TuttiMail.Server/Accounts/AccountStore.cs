using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;
using TuttiMail.Server.Mail;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Accounts;

/// <summary>A signed-in web session or an app token.</summary>
public sealed record Identity(Account Account, string? SessionId, string? CsrfToken, DateTimeOffset? ExpiresAt, string[] Scopes, string? TokenId, string? TokenName);

public sealed partial class AccountStore(Database db, TimeProvider time, EventHub events)
{
    private static readonly TimeSpan SessionLife = TimeSpan.FromDays(30);
    private static readonly JsonSerializerOptions Json = JsonSerializerOptions.Web;
    private const string Columns = "a.id, a.address, a.display_name, a.role, a.disabled, a.settings, a.signature";

    [GeneratedRegex("^[a-z0-9][a-z0-9._-]{0,63}$")]
    private static partial Regex LocalPart();

    [GeneratedRegex(@"^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$")]
    private static partial Regex DomainName();

    private static Account Map(SqliteDataReader reader) => new(
        reader.GetString(0), reader.GetString(1), reader.GetString(2), reader.GetString(3), reader.GetInt64(4) != 0,
        JsonSerializer.Deserialize<Settings>(reader.GetString(5), Json)!, reader.GetString(6));

    public string? Domain => db.Read(sql => sql.Scalar<string>("SELECT value FROM server WHERE key = 'domain'"));
    public bool Initialised => db.Read(sql => sql.Scalar<long>("SELECT count(*) FROM accounts")) > 0;

    /// <summary>Creates the owner, once (TM-010).</summary>
    public Account SetUp(string? domain, string? localPart, string? displayName, string? password)
    {
        domain = (domain ?? "home.arpa").Trim().ToLowerInvariant();
        if (!DomainName().IsMatch(domain)) throw ApiException.Invalid("The domain is not a valid name, such as home.arpa.");
        CheckNew(localPart, displayName, password);
        var hash = Passwords.Hash(password!);
        return db.Write(sql =>
        {
            if (sql.Scalar<long>("SELECT count(*) FROM accounts") > 0)
                throw ApiException.Conflict("This server is already set up.", "already_set_up");
            sql.Execute("INSERT OR REPLACE INTO server (key, value) VALUES ('domain', @0)", domain);
            return Insert(sql, $"{localPart}@{domain}", displayName!, "owner", hash);
        });
    }

    public Account Create(string? localPart, string? displayName, string? password)
    {
        CheckNew(localPart, displayName, password);
        var hash = Passwords.Hash(password!);
        var domain = Domain;
        return db.Write(sql =>
        {
            var address = $"{localPart}@{domain}";
            if (sql.Scalar<long>("SELECT count(*) FROM accounts WHERE address = @0", address) > 0)
                throw ApiException.Conflict($"{address} exists already.");
            return Insert(sql, address, displayName!, "member", hash);
        });
    }

    private static void CheckNew(string? localPart, string? displayName, string? password)
    {
        if (localPart is null || !LocalPart().IsMatch(localPart))
            throw ApiException.Unprocessable("invalid_request", "The name before @ has 1 to 64 of a-z 0-9 . _ - and starts with a letter or digit.");
        CheckDisplayName(displayName);
        Passwords.Check(password);
    }

    private static void CheckDisplayName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Length > 100 || name.Any(char.IsControl))
            throw ApiException.Invalid("A display name has 1 to 100 characters on one line.");
    }

    private Account Insert(Sql sql, string address, string displayName, string role, string hash)
    {
        var account = new Account(Ids.New(), address, displayName, role, false, new Settings(), "");
        sql.Execute("INSERT INTO accounts (id, address, display_name, role, password_hash, settings, created) VALUES (@0, @1, @2, @3, @4, @5, @6)",
            account.Id, address, displayName, role, hash, JsonSerializer.Serialize(account.Settings, Json), time.GetUtcNow().Millis());
        return account;
    }

    public List<Account> All() => db.Read(sql => sql.Query($"SELECT {Columns} FROM accounts a ORDER BY a.address", Map));

    public Account Get(string id) => db.Read(sql => Find(sql, id)) ?? throw ApiException.NotFound();

    public Account? EnabledOwner() => db.Read(sql =>
        sql.First($"SELECT {Columns} FROM accounts a WHERE a.role = 'owner' AND a.disabled = 0", Map));

    private static Account? Find(Sql sql, string id) => sql.First($"SELECT {Columns} FROM accounts a WHERE a.id = @0", Map, id);

    public (Account Account, string Hash)? FindForSignIn(string address) => db.Read(sql => sql.Query(
        $"SELECT {Columns}, a.password_hash FROM accounts a WHERE a.address = @0",
        reader => ((Account, string)?)(Map(reader), reader.GetString(7)), address).FirstOrDefault());

    /// <summary>Changes made by the owner to any account.</summary>
    public Account Administer(string id, string? displayName, bool? disabled, string? password)
    {
        if (displayName is not null) CheckDisplayName(displayName);
        if (password is not null) Passwords.Check(password);
        var hash = password is null ? null : Passwords.Hash(password);
        var account = db.Write(sql =>
        {
            var existing = Find(sql, id) ?? throw ApiException.NotFound();
            if (disabled == true && existing.IsOwner) throw ApiException.Conflict("The owner cannot be disabled.");
            if (displayName is not null) sql.Execute("UPDATE accounts SET display_name = @1 WHERE id = @0", id, displayName);
            if (disabled is not null) sql.Execute("UPDATE accounts SET disabled = @1 WHERE id = @0", id, disabled.Value);
            if (hash is not null) sql.Execute("UPDATE accounts SET password_hash = @1 WHERE id = @0", id, hash);
            if (disabled == true || hash is not null) sql.Execute("DELETE FROM sessions WHERE account_id = @0", id);
            events.Add(sql, id, "account.updated");
            return Find(sql, id)!;
        });
        events.Signal(id);
        return account;
    }

    public Account Delete(string id)
    {
        var account = db.Write(sql =>
        {
            var existing = Find(sql, id) ?? throw ApiException.NotFound();
            if (existing.IsOwner) throw ApiException.Conflict("The owner cannot be deleted.");
            sql.Execute("DELETE FROM search WHERE rowid IN (SELECT num FROM entries WHERE account_id = @0)", id);
            sql.Execute("DELETE FROM events WHERE account_id = @0", id);
            // Everything else of the account goes with it; unused message files are removed by housekeeping.
            sql.Execute("DELETE FROM accounts WHERE id = @0", id);
            return existing;
        });
        events.Signal(id);
        return account;
    }

    public Account Update(string id, string? displayName, string? signature, SettingsUpdate? change)
    {
        if (displayName is not null) CheckDisplayName(displayName);
        if (signature is { Length: > 4000 }) throw ApiException.Invalid("A signature has at most 4000 characters.");
        if (change is not null && !(change.Theme is null or "system" or "light" or "dark"
            && change.Density is null or "comfortable" or "compact"
            && change.UndoSendSeconds is null or (>= 0 and <= 30)
            && (change.TimeZone is null || TimeZoneInfo.TryFindSystemTimeZoneById(change.TimeZone, out _))))
            throw ApiException.Invalid("A setting has a value that is not allowed.");
        var account = db.Write(sql =>
        {
            var old = Find(sql, id) ?? throw ApiException.NotFound();
            var s = old.Settings;
            var settings = change is null ? s : new Settings(
                change.Theme ?? s.Theme, change.Density ?? s.Density, change.ConversationView ?? s.ConversationView,
                change.KeyboardShortcuts ?? s.KeyboardShortcuts, change.Notifications ?? s.Notifications,
                change.UndoSendSeconds ?? s.UndoSendSeconds, change.TimeZone ?? s.TimeZone);
            sql.Execute("UPDATE accounts SET display_name = @1, signature = @2, settings = @3 WHERE id = @0",
                id, displayName ?? old.DisplayName, signature ?? old.Signature, JsonSerializer.Serialize(settings, Json));
            events.Add(sql, id, "account.updated");
            return Find(sql, id)!;
        });
        events.Signal(id);
        return account;
    }

    public void ChangePassword(string accountId, string keepSessionId, string? current, string? next)
    {
        var stored = db.Read(sql => sql.Scalar<string>("SELECT password_hash FROM accounts WHERE id = @0", accountId));
        if (current is null || !Passwords.Verify(current, stored))
            throw ApiException.Unprocessable("invalid_request", "The current password is not right.");
        Passwords.Check(next);
        var hash = Passwords.Hash(next!);
        db.Write(sql =>
        {
            sql.Execute("UPDATE accounts SET password_hash = @1 WHERE id = @0", accountId, hash);
            sql.Execute("DELETE FROM sessions WHERE account_id = @0 AND id <> @1", accountId, keepSessionId);
        });
        events.Signal(accountId);
    }

    // Sessions

    public NewSession StartSession(Account account, string? userAgent)
    {
        var now = time.GetUtcNow();
        var session = new NewSession(Ids.Secret(), Ids.Secret(), now + SessionLife, account);
        db.Write(sql => sql.Execute(
            "INSERT INTO sessions (id, account_id, token_hash, csrf_token, created, last_seen, expires, user_agent) VALUES (@0, @1, @2, @3, @4, @4, @5, @6)",
            Ids.New(), account.Id, Ids.Hash(session.Secret), session.CsrfToken, now.Millis(), session.ExpiresAt.Millis(),
            userAgent is { Length: > 200 } ? userAgent[..200] : userAgent));
        return session;
    }

    public Identity? FindSession(string secret)
    {
        var now = time.GetUtcNow();
        var found = db.Read(sql => sql.Query(
            $"SELECT {Columns}, s.id, s.csrf_token, s.expires, s.last_seen FROM sessions s JOIN accounts a ON a.id = s.account_id " +
            "WHERE s.token_hash = @0 AND s.expires > @1 AND a.disabled = 0",
            reader => (Identity: new Identity(Map(reader), reader.GetString(7), reader.GetString(8), reader.Time(9), [], null, null), Seen: reader.Time(10)),
            Ids.Hash(secret), now.Millis()));
        if (found.Count == 0) return null;
        if (now - found[0].Seen > TimeSpan.FromMinutes(1))
            db.Write(sql => sql.Execute("UPDATE sessions SET last_seen = @1, expires = @2 WHERE id = @0",
                found[0].Identity.SessionId, now.Millis(), (now + SessionLife).Millis()));
        return found[0].Identity;
    }

    public List<SessionInfo> Sessions(string accountId, string currentId) => db.Read(sql => sql.Query(
        "SELECT id, user_agent, created, last_seen FROM sessions WHERE account_id = @0 AND expires > @1 ORDER BY last_seen DESC",
        reader => new SessionInfo(reader.GetString(0), reader.GetString(0) == currentId, reader.Text(1), reader.Time(2), reader.Time(3)),
        accountId, time.GetUtcNow().Millis()));

    public void EndSession(string accountId, string id)
    {
        if (db.Write(sql => sql.Execute("DELETE FROM sessions WHERE account_id = @0 AND id = @1", accountId, id)) == 0)
            throw ApiException.NotFound();
        events.Signal(accountId);
    }

    // App tokens

    public (string Token, AppToken Info) CreateToken(string accountId, string? name, string[]? scopes)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Length > 60 || name.Any(char.IsControl))
            throw ApiException.Invalid("A token name has 1 to 60 characters on one line.");
        if (scopes is not { Length: > 0 } || scopes.Distinct().Count() != scopes.Length || scopes.Except(Scopes.All).Any())
            throw ApiException.Invalid("Choose one or more of mail.read, mail.send and mail.modify.");
        var secret = "tmail_" + Ids.Secret();
        var info = new AppToken(Ids.New(), name, scopes, time.GetUtcNow(), null);
        db.Write(sql => sql.Execute("INSERT INTO app_tokens (id, account_id, name, token_hash, scopes, created) VALUES (@0, @1, @2, @3, @4, @5)",
            info.Id, accountId, name, Ids.Hash(secret), string.Join(' ', scopes), info.CreatedAt.Millis()));
        return (secret, info);
    }

    public Identity? FindToken(string secret)
    {
        var now = time.GetUtcNow();
        var found = db.Read(sql => sql.Query(
            $"SELECT {Columns}, t.id, t.name, t.scopes, t.last_used FROM app_tokens t JOIN accounts a ON a.id = t.account_id " +
            "WHERE t.token_hash = @0 AND t.revoked IS NULL AND a.disabled = 0",
            reader => (Identity: new Identity(Map(reader), null, null, null, reader.GetString(9).Split(' '), reader.GetString(7), reader.GetString(8)), Used: reader.Number(10)),
            Ids.Hash(secret)));
        if (found.Count == 0) return null;
        if (found[0].Used is not { } used || now.Millis() - used > 60_000)
            db.Write(sql => sql.Execute("UPDATE app_tokens SET last_used = @1 WHERE id = @0", found[0].Identity.TokenId, now.Millis()));
        return found[0].Identity;
    }

    public List<AppToken> Tokens(string accountId) => db.Read(sql => sql.Query(
        "SELECT id, name, scopes, created, last_used FROM app_tokens WHERE account_id = @0 AND revoked IS NULL ORDER BY created DESC",
        reader => new AppToken(reader.GetString(0), reader.GetString(1), reader.GetString(2).Split(' '), reader.Time(3),
            reader.IsDBNull(4) ? null : reader.Time(4)),
        accountId));

    public string RevokeToken(string accountId, string id)
    {
        var name = db.Write(sql =>
        {
            var found = sql.Scalar<string>("SELECT name FROM app_tokens WHERE account_id = @0 AND id = @1 AND revoked IS NULL", accountId, id)
                ?? throw ApiException.NotFound();
            sql.Execute("UPDATE app_tokens SET revoked = @1 WHERE id = @0", id, time.GetUtcNow().Millis());
            return found;
        });
        events.Signal(accountId);
        return name;
    }

    // Audit (TM-015). It never holds mail content or secrets.

    public void Audit(string action, string? accountAddress, System.Net.IPAddress? remote, string? detail = null) => db.Write(sql => sql.Execute(
        "INSERT INTO audit (time, action, account_address, remote_address, detail) VALUES (@0, @1, @2, @3, @4)",
        time.GetUtcNow().Millis(), action, accountAddress, remote?.ToString(), detail));

    public (List<AuditEntry> Items, string? NextCursor) ReadAudit(string? cursor, int limit)
    {
        var before = long.MaxValue;
        if (cursor is not null && !long.TryParse(cursor, out before)) throw ApiException.Invalid("The cursor is not one this server gave.");
        var rows = db.Read(sql => sql.Query(
            "SELECT time, action, account_address, remote_address, detail, seq FROM audit WHERE seq < @0 ORDER BY seq DESC LIMIT @1",
            reader => (Entry: new AuditEntry(reader.Time(0), reader.GetString(1), reader.Text(2), reader.Text(3), reader.Text(4)), Seq: reader.GetInt64(5)),
            before, limit + 1));
        var more = rows.Count > limit;
        if (more) rows.RemoveAt(limit);
        return (rows.ConvertAll(row => row.Entry), more ? rows[^1].Seq.ToString() : null);
    }
}
