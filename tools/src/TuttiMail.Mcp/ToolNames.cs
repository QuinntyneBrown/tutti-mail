namespace TuttiMail.Mcp;

/// <summary>The tools the MCP server offers (TM-050).</summary>
public static class ToolNames
{
    public static readonly IReadOnlyList<string> All =
        ["send_mail", "list_mail", "search_mail", "read_mail", "reply_mail", "label_mail", "archive_mail", "mark_read"];
}
