using System.Net;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class ContentTests
{
    private const string Hostile = """
        <html><head><link rel="stylesheet" href="https://tracker.example/x.css"><style>@import url(https://tracker.example/y.css);</style>
        <meta http-equiv="refresh" content="0;url=https://tracker.example/"><base href="https://tracker.example/"></head>
        <body onload="alert(1)"><script>alert('pwned')</script><h1 style="color: red">Title</h1>
        <img src="https://tracker.example/pixel.gif" alt="pixel"><img src="/api/v1/session" onerror="alert(2)">
        <div style="background-image: url('https://tracker.example/bg.png')">bg</div>
        <table background="https://tracker.example/t.png"><tr><td>cell</td></tr></table>
        <a href="javascript:alert(3)">js</a> <a href="https://example.com/page">link</a> <a href="/api/v1/x">relative</a>
        <form action="https://tracker.example/post"><input name="password"><button>Go</button></form>
        <iframe src="https://tracker.example/"></iframe><object data="x"></object><svg><script>alert(4)</script></svg>
        <math><mtext><table><mglyph><style><img src=x onerror=alert(5)></style></table></math></body></html>
        """;

    [Fact] // TM-032
    public async Task Html_mail_is_cleaned_and_framed_so_that_nothing_runs_or_loads()
    {
        await using var room = await OpenAsync();
        room.DeliverHtml("html", Hostile);
        var id = (await List(room.Owner))[0].Str("id");

        var response = await room.Owner.GetAsync($"/api/v1/messages/{id}/frame?theme=dark");
        var html = (await response.Content.ReadAsStringAsync()).ToLowerInvariant();
        var message = await room.Owner.GetJsonAsync($"/api/v1/messages/{id}");

        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
        var policy = response.Headers.GetValues("Content-Security-Policy").Single();
        Assert.StartsWith("default-src 'none'; img-src data:; style-src 'unsafe-inline'", policy);
        Assert.Contains("sandbox allow-popups allow-popups-to-escape-sandbox", policy);
        foreach (var bad in new[] { "<script", "alert(", "onload", "onerror", "tracker.example", "javascript:", "<form", "<input", "<iframe", "<object", "<svg", "<link", "<meta http", "<base", "/api/v1/" })
            Assert.DoesNotContain(bad, html);
        Assert.Contains("title</h1>", html);
        Assert.Contains("href=\"https://example.com/page\"", html);
        Assert.Contains("target=\"_blank\"", html);
        Assert.Contains("rel=\"noopener noreferrer nofollow\"", html);
        Assert.Contains("title=\"https://example.com/page\"", html);
        Assert.True(message.GetProperty("blockedRemoteContent").GetBoolean());
        Assert.True(message.GetProperty("hasHtml").GetBoolean());
        Assert.Contains("Title", message.Str("text"));
        Assert.DoesNotContain("alert", message.Str("text"));
    }

    [Fact] // TM-032, inline images
    public async Task Inline_images_are_shown_from_the_message_itself()
    {
        await using var room = await OpenAsync();
        var image = await Upload(room.Member, "dot.png", [0x89, 0x50, 0x4E, 0x47], "image/png", inline: true);
        await Send(room.Member, new { to = new[] { Me }, subject = "pic", html = $"<p><img src=\"cid:{image.Str("contentId")}\"></p>", attachmentIds = new[] { image.Str("id") } });
        var id = (await List(room.Owner))[0].Str("id");

        var html = await room.Owner.GetStringAsync($"/api/v1/messages/{id}/frame");

        Assert.Contains("src=\"data:image/png;base64,iVBORw==\"", html);
    }

    [Theory] // TM-027, path traversal in attachment names
    [InlineData("../../etc/passwd", "passwd")]
    [InlineData("..\\..\\windows\\system32\\evil.dll", "evil.dll")]
    [InlineData("/absolute/name.txt", "name.txt")]
    [InlineData("..", "attachment")]
    [InlineData("a\u0001b\tc.txt", "abc.txt")]
    [InlineData("page.html", "page.html")]
    public async Task A_file_name_never_chooses_a_path_and_downloads_are_never_shown(string name, string expected)
    {
        await using var room = await OpenAsync();
        var uploaded = await Upload(room.Member, name, Bytes("<script>x</script>"), "text/html");
        await Send(room.Member, new { to = new[] { Me }, subject = "file", text = "t", attachmentIds = new[] { uploaded.Str("id") } });
        var message = await room.Owner.GetJsonAsync($"/api/v1/messages/{(await List(room.Owner))[0].Str("id")}");
        var attachment = Assert.Single(message.Items("attachments"));

        var download = await room.Owner.GetAsync($"/api/v1/attachments/{attachment.Str("id")}");

        Assert.Equal(expected, uploaded.Str("name"));
        Assert.Equal(expected, attachment.Str("name"));
        Assert.Equal("<script>x</script>", await download.Content.ReadAsStringAsync());
        Assert.Equal("application/octet-stream", download.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", download.Content.Headers.ContentDisposition?.DispositionType);
        Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Contains("sandbox", download.Headers.GetValues("Content-Security-Policy").Single());
        var files = Directory.GetFiles(room.Server.Data, "*", SearchOption.AllDirectories).Select(Path.GetFileName);
        Assert.DoesNotContain(expected, files);
    }

    [Fact] // TM-006
    public async Task Messages_over_the_limit_are_refused_naming_the_limit()
    {
        await using var room = await OpenAsync("--MaxMessageBytes=1048576", "--MaxRecipients=3");

        var upload = await Upload(room.Owner, "big.bin", new byte[1_100_000], expected: HttpStatusCode.RequestEntityTooLarge);
        var text = await room.Owner.PostJsonAsync("/api/v1/send", new { to = new[] { Bot }, text = new string('x', 1_100_000) }, HttpStatusCode.RequestEntityTooLarge);
        var many = await room.Owner.PostJsonAsync("/api/v1/send", new { to = new[] { Bot, Me }, cc = new[] { "a@home.arpa", "b@home.arpa" }, text = "x" }, HttpStatusCode.UnprocessableEntity);

        Assert.Equal("too_large", upload.Str("code"));
        Assert.Contains("1 MiB", text.Str("detail"));
        Assert.Contains("3", many.Str("detail"));
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/drafts")
        {
            Content = new StringContent("{\"text\":\"" + new string('x', 3_000_000) + "\"}", System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.ExpectContinue = true;
        var huge = await room.Owner.SendAsync(request);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, huge.StatusCode);
    }

    [Fact] // TM-006 AC3
    public async Task Deeply_nested_html_does_not_stop_the_server()
    {
        await using var room = await OpenAsync();
        var nested = string.Concat(Enumerable.Repeat("<div>", 100_000)) + "deep";

        await Send(room.Member, new { to = new[] { Me }, subject = "deep", html = nested });
        var id = (await List(room.Owner))[0].Str("id");
        await room.Owner.GetJsonAsync($"/api/v1/messages/{id}");
        (await room.Owner.GetAsync($"/api/v1/messages/{id}/frame")).EnsureSuccessStatusCode();

        await room.Server.Client().GetJsonAsync("/api/v1/health");
    }

    [Fact] // TM-008
    public async Task Logs_hold_no_mail()
    {
        await using var room = await OpenAsync();
        var file = (await Upload(room.Member, "salary-sheet.pdf", Bytes("x"))).Str("id");
        await Send(room.Member, new { to = new[] { Me }, subject = "zebra-subject", text = "zebra-body", attachmentIds = new[] { file } });
        await List(room.Owner, "zebra-search");
        await room.Owner.GetJsonAsync($"/api/v1/messages/{(await List(room.Owner))[0].Str("id")}");

        var logs = room.Server.Logs.All;

        Assert.Contains("/api/v1/send", logs);
        Assert.DoesNotContain("zebra", logs);
        Assert.DoesNotContain("salary", logs);
    }
}
