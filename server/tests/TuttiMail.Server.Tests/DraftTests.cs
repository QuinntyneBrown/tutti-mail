using System.Net;
using System.Net.Http.Json;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class DraftTests
{
    [Fact] // TM-026
    public async Task A_draft_is_saved_and_an_old_revision_does_not_overwrite_it()
    {
        await using var room = await OpenAsync();
        var draft = await room.Owner.PostJsonAsync("/api/v1/drafts", new { subject = "Start", to = new[] { "tut" } }, HttpStatusCode.Created);
        var url = $"/api/v1/drafts/{draft.Str("id")}";
        var second = await room.Server.SignInAsync(Me);

        var saved = await (await second.PutAsJsonAsync(url, new { revision = 1, content = new { subject = "Newer", to = new[] { Bot } } })).ReadAsync();
        await (await room.Owner.PutAsJsonAsync(url, new { revision = 1, content = new { subject = "Older" } })).ReadAsync(HttpStatusCode.Conflict);

        Assert.Equal(2, saved.GetProperty("revision").GetInt32());
        Assert.Equal("Newer", (await room.Owner.GetJsonAsync(url)).GetProperty("content").Str("subject"));
        Assert.Single((await room.Owner.GetJsonAsync("/api/v1/drafts")).Items());
        var drafts = (await room.Owner.GetJsonAsync("/api/v1/labels")).Items().Single(l => l.Str("id") == "drafts");
        Assert.Equal(1, drafts.GetProperty("totalCount").GetInt32());
        await (await room.Owner.DeleteAsync(url)).ReadAsync(HttpStatusCode.NoContent);
        await room.Owner.GetJsonAsync(url, HttpStatusCode.NotFound);
    }

    [Fact] // TM-028 AC1
    public async Task Send_can_be_undone_and_the_draft_returns()
    {
        await using var room = await OpenAsync();
        var draft = await room.Owner.PostJsonAsync("/api/v1/drafts", new { to = new[] { Bot }, subject = "Oops", text = "t" }, HttpStatusCode.Created);
        var url = $"/api/v1/drafts/{draft.Str("id")}";

        var sending = await room.Owner.PostJsonAsync($"{url}/send", new { revision = 1, undoSeconds = 30 }, HttpStatusCode.Accepted);
        Assert.Equal("pending", sending.Str("state"));
        Assert.Empty((await room.Owner.GetJsonAsync("/api/v1/drafts")).Items());
        await (await room.Owner.PutAsJsonAsync(url, new { revision = 1, content = new { } })).ReadAsync(HttpStatusCode.NotFound);
        var undone = await (await room.Owner.DeleteAsync($"/api/v1/submissions/{sending.Str("id")}")).ReadAsync();

        Assert.Equal("cancelled", undone.Str("state"));
        Assert.Equal(draft.Str("id"), undone.Str("draftId"));
        room.Server.Time.Offset = TimeSpan.FromMinutes(2);
        await Task.Delay(1500);
        Assert.Empty(await List(room.Member));
        Assert.Single((await room.Owner.GetJsonAsync("/api/v1/drafts")).Items());

        // Without a draft, undo makes one.
        var direct = await Send(room.Owner, new { to = new[] { Bot }, subject = "Direct", text = "t", undoSeconds = 30 });
        var back = await (await room.Owner.DeleteAsync($"/api/v1/submissions/{direct.Str("id")}")).ReadAsync();
        Assert.Equal("Direct", (await room.Owner.GetJsonAsync($"/api/v1/drafts/{back.Str("draftId")}")).GetProperty("content").Str("subject"));
    }

    [Fact] // TM-028, after the delay
    public async Task A_delayed_message_is_delivered_when_its_time_comes_and_the_draft_goes()
    {
        await using var room = await OpenAsync();
        var draft = await room.Owner.PostJsonAsync("/api/v1/drafts", new { to = new[] { Bot }, subject = "Later" }, HttpStatusCode.Created);

        var sending = await room.Owner.PostJsonAsync($"/api/v1/drafts/{draft.Str("id")}/send", new { revision = 1, undoSeconds = 1 }, HttpStatusCode.Accepted);
        Assert.Empty(await List(room.Member));
        await Eventually(async () => (await List(room.Member)).Length == 1);

        await (await room.Owner.DeleteAsync($"/api/v1/submissions/{sending.Str("id")}")).ReadAsync(HttpStatusCode.Conflict);
        await room.Owner.GetJsonAsync($"/api/v1/drafts/{draft.Str("id")}", HttpStatusCode.NotFound);
        Assert.Equal("delivered", (await room.Owner.GetJsonAsync($"/api/v1/submissions/{sending.Str("id")}")).Str("state"));
    }

    [Fact]
    public async Task Repeating_an_idempotency_key_sends_once()
    {
        await using var room = await OpenAsync();
        room.Owner.DefaultRequestHeaders.Add("Idempotency-Key", "job-1");

        var first = await Send(room.Owner, Bot, "Once");
        var second = await Send(room.Owner, Bot, "Once");

        Assert.Equal(first.Str("id"), second.Str("id"));
        Assert.Single(await List(room.Member));
    }

    internal static async Task Eventually(Func<Task<bool>> done)
    {
        for (var i = 0; i < 200; i++)
        {
            if (await done()) return;
            await Task.Delay(50);
        }
        Assert.Fail("It did not happen within 10 seconds.");
    }
}
