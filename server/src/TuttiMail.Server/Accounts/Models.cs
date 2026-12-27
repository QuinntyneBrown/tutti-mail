namespace TuttiMail.Server.Accounts;

public static class Scopes
{
    public const string Read = "mail.read";
    public const string Send = "mail.send";
    public const string Modify = "mail.modify";
    public static readonly string[] All = [Read, Send, Modify];
}

public sealed record Settings(
    string Theme = "system",
    string Density = "comfortable",
    bool ConversationView = true,
    bool KeyboardShortcuts = true,
    bool Notifications = false,
    int UndoSendSeconds = 10,
    string TimeZone = "UTC");

public sealed record SettingsUpdate(
    string? Theme, string? Density, bool? ConversationView, bool? KeyboardShortcuts, bool? Notifications,
    int? UndoSendSeconds, string? TimeZone);

public sealed record Account(string Id, string Address, string DisplayName, string Role, bool Disabled, Settings Settings, string Signature)
{
    public bool IsOwner => Role == "owner";
}

public sealed record SessionInfo(string Id, bool Current, string? UserAgent, DateTimeOffset CreatedAt, DateTimeOffset LastSeenAt);
public sealed record NewSession(string Secret, string CsrfToken, DateTimeOffset ExpiresAt, Account Account);
public sealed record AppToken(string Id, string Name, string[] Scopes, DateTimeOffset CreatedAt, DateTimeOffset? LastUsedAt);
public sealed record AuditEntry(DateTimeOffset At, string Action, string? AccountAddress, string? RemoteAddress, string? Detail);
