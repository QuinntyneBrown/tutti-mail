namespace TuttiMail.Server.Mail;

public sealed record Address(string address, string? name);

public sealed record Recipient(string Kind, string Address, string? Name);

public sealed record DraftContent(
    string[]? To = null, string[]? Cc = null, string[]? Bcc = null, string? Subject = null, string? Text = null,
    string? Html = null, string[]? AttachmentIds = null, string? ReplyToMessageId = null);

public sealed record SendRequest(
    string[]? To, string[]? Cc, string[]? Bcc, string? Subject, string? Text, string? Html, string[]? AttachmentIds,
    string? ReplyToMessageId, bool? ReplyAll, string? ForwardMessageId, int? UndoSeconds);

public sealed record AttachmentInfo(string Id, string Name, string ContentType, long Size, bool Inline, string? ContentId);

public record MessageSummary
{
    public required string Id { get; init; }
    public required string ConversationId { get; init; }
    public required Address From { get; init; }
    public required List<Address> To { get; init; }
    public required string Subject { get; init; }
    public required string Snippet { get; init; }
    public required DateTimeOffset Date { get; init; }
    public required bool Read { get; init; }
    public required List<string> Labels { get; init; }
    public required bool HasAttachments { get; init; }
    public required string? SentByApp { get; init; }
}

public sealed record Message : MessageSummary
{
    [System.Diagnostics.CodeAnalysis.SetsRequiredMembers]
    public Message(MessageSummary summary) : base(summary) { }
    public List<Address> Cc { get; init; } = [];
    public List<Address> Bcc { get; init; } = [];
    public string Text { get; init; } = "";
    public bool HasHtml { get; init; }
    public bool BlockedRemoteContent { get; init; }
    public List<AttachmentInfo> Attachments { get; init; } = [];
    public string? MessageId { get; init; }
}

public sealed record ConversationSummary(
    string Id, string Subject, string Snippet, List<Address> Participants, DateTimeOffset Date, int MessageCount,
    int UnreadCount, List<string> Labels, bool HasAttachments, string? SentByApp);

public sealed record Conversation(string Id, string Subject, List<Message> Messages);
public sealed record Page<T>(List<T> Items, string? NextCursor, int Total);
public sealed record Label(string Id, string Name, bool System, string? Colour, int UnreadCount, int TotalCount);
public sealed record Draft(string Id, int Revision, DraftContent Content, List<AttachmentInfo> Attachments, string? ConversationId, DateTimeOffset UpdatedAt);
public sealed record Submission(string Id, string State, DateTimeOffset SendAt, string? MessageId, string? DraftId, string? Error);
public sealed record ActionRequest(string? Action, string[]? MessageIds, string[]? ConversationIds, string? LabelId);
public sealed record Suggestion(string Query, string Kind, string? Label);
