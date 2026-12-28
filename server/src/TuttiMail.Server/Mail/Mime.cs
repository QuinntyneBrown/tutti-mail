using MimeKit;

namespace TuttiMail.Server.Mail;

/// <summary>Reading MIME with limits, so that hostile structure costs little (TM-006).</summary>
public static class Mime
{
    public const int MaxParts = 500;

    private static readonly ParserOptions Options = new() { MaxMimeDepth = 30, MaxAddressGroupDepth = 3 };

    public static MimeMessage Parse(Stream stream) => MimeMessage.Load(Options, stream);

    /// <summary>The leaf parts, in order, walked without recursion.</summary>
    public static List<MimeEntity> Parts(MimeMessage message)
    {
        var parts = new List<MimeEntity>();
        var stack = new Stack<MimeEntity>();
        if (message.Body is not null) stack.Push(message.Body);
        while (stack.TryPop(out var entity) && parts.Count < MaxParts)
        {
            if (entity is Multipart multipart)
                for (var i = multipart.Count - 1; i >= 0; i--) stack.Push(multipart[i]);
            else parts.Add(entity);
        }
        return parts;
    }

    private static bool IsAttachment(MimeEntity part) =>
        part.ContentDisposition?.Disposition?.Equals("attachment", StringComparison.OrdinalIgnoreCase) == true;

    public static (string? Text, string? Html) Bodies(List<MimeEntity> parts)
    {
        var bodies = parts.OfType<TextPart>().Where(part => !IsAttachment(part)).ToList();
        return (bodies.FirstOrDefault(part => part.IsPlain)?.Text, bodies.FirstOrDefault(part => part.IsHtml)?.Text);
    }

    /// <summary>Parts that are not the body, with their position among the leaf parts.</summary>
    public static IEnumerable<(int Index, MimeEntity Part)> Attachments(List<MimeEntity> parts)
    {
        var plain = false;
        var html = false;
        for (var i = 0; i < parts.Count; i++)
        {
            var part = parts[i];
            if (!IsAttachment(part) && part is TextPart text)
            {
                if (text.IsPlain && !plain) { plain = true; continue; }
                if (text.IsHtml && !html) { html = true; continue; }
            }
            yield return (i, part);
        }
    }

    public static byte[] Content(MimeEntity entity)
    {
        using var buffer = new MemoryStream();
        if (entity is MimePart part) part.Content?.DecodeTo(buffer);
        else if (entity is MessagePart message) message.Message?.WriteTo(buffer);
        else entity.WriteTo(buffer);
        return buffer.ToArray();
    }

    /// <summary>A name to show and offer on download. It never names a file on the server (TM-027).</summary>
    public static string SafeName(string? name)
    {
        name ??= "";
        name = name[(name.LastIndexOfAny(['/', '\\']) + 1)..];
        name = new string([.. name.Where(c => !char.IsControl(c)
            && c is not ('\u061c' or '\u200e' or '\u200f' or >= '\u2028' and <= '\u202e' or >= '\u2066' and <= '\u2069'))]).Trim();
        if (name.Length > 200) name = name[..200];
        return name.Trim('.', ' ').Length == 0 ? "attachment" : name;
    }

    public static string Name(MimeEntity entity) =>
        SafeName(entity.ContentDisposition?.FileName ?? entity.ContentType.Name ?? (entity is MessagePart ? "message.eml" : null));
}
