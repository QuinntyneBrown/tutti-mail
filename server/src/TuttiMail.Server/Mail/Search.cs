using System.Globalization;
using System.Text;

namespace TuttiMail.Server.Mail;

/// <summary>A search turned into SQL conditions on <c>entries e</c>. Every value is a parameter (TM-029).</summary>
public sealed class Filter
{
    public readonly List<string> Conditions = [];
    public readonly List<object?> Values = [];
    public bool IncludesHidden { get; private set; }

    public string Where => string.Join(" AND ", Conditions);

    public string Value(object? value)
    {
        Values.Add(value);
        return "@" + (Values.Count - 1);
    }

    public static Filter For(string accountId, string? query, string? label, TimeZoneInfo zone)
    {
        if (query is { Length: > 500 }) throw ApiException.Invalid("A search has at most 500 characters.");
        var filter = new Filter();
        filter.Conditions.Add("e.account_id = " + filter.Value(accountId));
        var match = new List<string>();
        if (!string.IsNullOrEmpty(label)) filter.Label(label);
        foreach (var (name, value) in Terms(query ?? "")) filter.Term(name, value, match, zone);
        if (match.Count > 0)
            filter.Conditions.Add($"e.num IN (SELECT rowid FROM search WHERE search MATCH {filter.Value(string.Join(" AND ", match))})");
        if (!filter.IncludesHidden) filter.Conditions.Add("e.trashed_at IS NULL AND e.spam_at IS NULL");
        return filter;
    }

    /// <summary>A label id, a system label, or nothing for a name that matches no label.</summary>
    private void Label(string id)
    {
        switch (id.ToLowerInvariant())
        {
            case "inbox": Conditions.Add("e.inbox = 1"); break;
            case "sent": Conditions.Add("e.sent = 1"); break;
            case "starred": Conditions.Add("e.starred = 1"); break;
            case "spam": IncludesHidden = true; Conditions.Add("e.spam_at IS NOT NULL AND e.trashed_at IS NULL"); break;
            case "bin": IncludesHidden = true; Conditions.Add("e.trashed_at IS NOT NULL"); break;
            case "drafts": Conditions.Add("0"); break;
            case "all": break;
            default:
                Conditions.Add($"EXISTS (SELECT 1 FROM entry_labels el JOIN labels l ON l.id = el.label_id WHERE el.entry = e.num AND (l.id = {Value(id)} OR l.name = {Value(id)}))");
                break;
        }
    }

    private void Term(string? name, string value, List<string> match, TimeZoneInfo zone)
    {
        var quoted = value.Length > 1 && value[0] == '"';
        var text = value.Trim('"');
        switch (name)
        {
            case "from": Words(match, "from_text", text, quoted); return;
            case "to": Words(match, "recipients", text, quoted); return;
            case "subject": Words(match, "subject", text, quoted); return;
            case "has" when text.Equals("attachment", StringComparison.OrdinalIgnoreCase):
                Conditions.Add("EXISTS (SELECT 1 FROM messages x WHERE x.id = e.message AND x.has_attachments = 1)");
                return;
            case "is" when text is "unread" or "read":
                Conditions.Add(text == "read" ? "e.read = 1" : "e.read = 0");
                return;
            case "is" when text == "starred": Conditions.Add("e.starred = 1"); return;
            case "label" or "in" when text.Length > 0: Label(text); return;
            case "before" or "after" when DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day):
                var start = day.ToDateTime(TimeOnly.MinValue);
                while (zone.IsInvalidTime(start)) start = start.AddMinutes(30);
                var from = new DateTimeOffset(start, zone.GetUtcOffset(start)).ToUnixTimeMilliseconds();
                Conditions.Add((name == "before" ? "e.received < " : "e.received >= ") + Value(from));
                return;
        }
        // An unknown operator is searched as text.
        Words(match, null, name is null ? text : $"{name}:{text}", quoted);
    }

    private void Words(List<string> match, string? column, string text, bool phrase)
    {
        if (!text.Any(char.IsLetterOrDigit))
        {
            // The index holds only letters and digits. Symbols and emoji are looked for in the text itself.
            if (text.Length == 0) return;
            var value = Value(text);
            string[] columns = column is null ? ["from_text", "recipients", "subject", "body"] : [column];
            Conditions.Add($"e.num IN (SELECT rowid FROM search WHERE {string.Join(" OR ", columns.Select(c => $"instr({c}, {value}) > 0"))})");
            return;
        }
        var term = "\"" + text.Replace("\"", "\"\"") + "\"" + (phrase ? "" : " *");
        match.Add(column is null ? term : $"{column} : {term}");
    }

    private static readonly string[] Operators = ["from", "to", "subject", "has", "is", "label", "in", "before", "after"];

    private static IEnumerable<(string? Name, string Value)> Terms(string query)
    {
        var term = new StringBuilder();
        var quoted = false;
        foreach (var c in query + " ")
        {
            if (c == '"') quoted = !quoted;
            if (c == '\0') continue;
            if (!char.IsWhiteSpace(c) || quoted && !(term.Length == 0))
            {
                term.Append(c);
                continue;
            }
            if (term.Length == 0) continue;
            var text = term.ToString();
            term.Clear();
            var colon = text.IndexOf(':');
            var name = colon > 0 ? text[..colon].ToLowerInvariant() : null;
            yield return name is not null && Operators.Contains(name) ? (name, text[(colon + 1)..]) : (null, text);
        }
        // An unclosed quote still searches what was typed.
        if (term.Length > 0) yield return (null, term.ToString());
    }
}
