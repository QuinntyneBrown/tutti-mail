namespace TuttiMail.Mcp;

/// <summary>The tools the MCP server offers (TM-050).</summary>
public static class ToolNames
{
    public const string Send = "send_mail";
    public const string List = "list_mail";
    public const string Search = "search_mail";
    public const string Read = "read_mail";
    public const string Reply = "reply_mail";
    public const string Label = "label_mail";
    public const string Archive = "archive_mail";
    public const string MarkRead = "mark_read";

    public static readonly IReadOnlyList<string> All = [Send, List, Search, Read, Reply, Label, Archive, MarkRead];
}
