using AngleSharp.Dom;
using AngleSharp.Html.Dom;
using AngleSharp.Html.Parser;
using Ganss.Xss;

namespace TuttiMail.Server.Mail;

public sealed record CleanHtml(string Html, bool BlockedRemoteContent);

/// <summary>
/// TM-032: an allow list of elements and attributes. Nothing that runs, submits or loads from anywhere is
/// kept; images are only those carried in the message.
/// </summary>
public static class HtmlCleaner
{
    // Beyond these, HTML is shown as text only: parsing and writing it out costs too much, or recurses too deep.
    private const int MaxLength = 2 * 1024 * 1024;
    private const int MaxTags = 20_000;
    private const int MaxDepth = 200;
    private static readonly HtmlSanitizer Sanitizer = Create();

    private static HtmlSanitizer Create()
    {
        var sanitizer = new HtmlSanitizer();
        foreach (var tag in new[] { "form", "input", "button", "select", "option", "optgroup", "textarea", "fieldset", "legend",
            "datalist", "output", "keygen", "menu", "menuitem", "meter", "progress", "link", "meta", "base", "style", "script",
            "iframe", "frame", "frameset", "object", "embed", "video", "audio", "source", "track", "svg", "math", "map", "area", "template" })
            sanitizer.AllowedTags.Remove(tag);
        foreach (var attribute in new[] { "action", "formaction", "method", "enctype", "srcset", "poster", "usemap", "autofocus",
            "accesskey", "tabindex", "contenteditable", "draggable", "name", "id", "class", "longdesc", "background", "dynsrc", "lowsrc" })
            sanitizer.AllowedAttributes.Remove(attribute);
        sanitizer.AllowedSchemes.Clear();
        foreach (var scheme in new[] { "http", "https", "mailto", "data", "cid" }) sanitizer.AllowedSchemes.Add(scheme);
        return sanitizer;
    }

    /// <summary>Null when the HTML is too large or too deeply nested to show as anything but text.</summary>
    private static IHtmlDocument? Parse(string html)
    {
        if (html.Length > MaxLength || html.AsSpan().Count('<') > MaxTags) return null;
        var document = new HtmlParser().ParseDocument(html);
        var stack = new Stack<(INode Node, int Depth)>();
        stack.Push((document, 0));
        while (stack.TryPop(out var item))
        {
            if (item.Depth > MaxDepth) return null;
            foreach (var child in item.Node.ChildNodes) stack.Push((child, item.Depth + 1));
        }
        return document;
    }

    /// <param name="inline">The message's own images, by content id, as <c>data:</c> URLs.</param>
    public static CleanHtml? Clean(string html, IReadOnlyDictionary<string, string>? inline = null, bool keepContentIds = false)
    {
        using var document = Parse(html);
        if (document?.Body is null) return null;
        var blocked = document.QuerySelector("link, style, iframe, object, embed, video, audio, [background], [srcset], [poster]") is not null;
        Sanitizer.SanitizeDom(document);
        foreach (var element in document.Body.QuerySelectorAll("*"))
        {
            if (element.GetAttribute("style") is { } style &&
                (style.Contains("url", StringComparison.OrdinalIgnoreCase) || style.Contains("image", StringComparison.OrdinalIgnoreCase)
                    || style.Contains('\\') || style.Contains('@') || style.Contains("expression", StringComparison.OrdinalIgnoreCase)))
            {
                element.RemoveAttribute("style");
                blocked = true;
            }
            if (element.LocalName == "img") blocked |= !KeepImage(element, inline, keepContentIds);
            else element.RemoveAttribute("src");
            if (element.LocalName == "a") Link(element);
            else element.RemoveAttribute("href");
        }
        return new(document.Body.InnerHtml, blocked);
    }

    private static bool KeepImage(IElement image, IReadOnlyDictionary<string, string>? inline, bool keepContentIds)
    {
        image.RemoveAttribute("href");
        var source = image.GetAttribute("src")?.Trim();
        if (source is null) return true;
        if (source.StartsWith("cid:", StringComparison.OrdinalIgnoreCase))
        {
            if (keepContentIds) return true;
            if (inline is not null && inline.TryGetValue(source[4..], out var data))
            {
                image.SetAttribute("src", data);
                return true;
            }
        }
        else if (IsDataImage(source)) return true;
        image.RemoveAttribute("src");
        return false;
    }

    public static bool IsDataImage(string source) =>
        new[] { "data:image/png;", "data:image/jpeg;", "data:image/gif;", "data:image/webp;" }
            .Any(prefix => source.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));

    /// <summary>Links open apart from the app, carry nothing back and show where they lead.</summary>
    private static void Link(IElement link)
    {
        var target = link.GetAttribute("href")?.Trim();
        if (target is null || !Uri.TryCreate(target, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https" or "mailto"))
        {
            link.RemoveAttribute("href");
            return;
        }
        link.SetAttribute("target", "_blank");
        link.SetAttribute("rel", "noopener noreferrer nofollow");
        link.SetAttribute("title", target);
    }

    /// <summary>The words of an HTML body, without recursion.</summary>
    public static string ToText(string html)
    {
        using var document = Parse(html);
        var text = new System.Text.StringBuilder();
        if (document is null)
        {
            var inTag = false;
            foreach (var c in html.AsSpan(0, Math.Min(html.Length, MaxLength)))
            {
                if (c == '<') inTag = true;
                else if (c == '>') { inTag = false; text.Append(' '); }
                else if (!inTag) text.Append(c);
            }
        }
        else
        {
            var stack = new Stack<INode>();
            stack.Push(document.Body!);
            while (stack.TryPop(out var node))
            {
                if (node is IText words) text.Append(words.Data);
                if (node is IElement element)
                {
                    if (element.LocalName is "script" or "style" or "template") continue;
                    if (element.LocalName is "p" or "br" or "div" or "tr" or "li" or "h1" or "h2" or "h3") text.Append('\n');
                }
                for (var i = node.ChildNodes.Length - 1; i >= 0; i--) stack.Push(node.ChildNodes[i]);
            }
        }
        return text.ToString().Trim();
    }
}
