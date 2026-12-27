using System.Net;
using System.Net.Http.Json;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class MailTests
{
    [Fact] // TM-023
    public async Task A_message_reaches_each_recipient_once_and_hides_bcc_from_others()
    {
        await using var room = await OpenAsync();
        var third = await room.Server.AddAccountAsync(room.Owner, "sam");

        var sent = await Send(room.Owner, new { to = new[] { Bot, Bot }, cc = new[] { Me }, bcc = new[] { "sam@home.arpa" }, subject = "Once", text = "Body" });

        Assert.Equal("delivered", sent.Str("state"));
        var mine = Assert.Single(await List(room.Owner));
        Assert.Equal(sent.Str("messageId"), mine.Str("id"));
        Assert.Equal(["inbox", "sent"], Labels(mine));
        var theirs = Assert.Single(await List(room.Member));
        Assert.False(theirs.GetProperty("read").GetBoolean());
        Assert.Equal(["inbox"], Labels(theirs));
        var full = await room.Member.GetJsonAsync($"/api/v1/messages/{theirs.Str("id")}");
        Assert.Empty(full.Items("bcc"));
        Assert.Equal("Body", full.Str("text").Trim());
        Assert.DoesNotContain("sam@", await room.Member.GetStringAsync($"/api/v1/messages/{theirs.Str("id")}/raw"));
        Assert.Single((await room.Owner.GetJsonAsync($"/api/v1/messages/{mine.Str("id")}")).Items("bcc"));
        Assert.Contains("Bcc: sam@home.arpa", await room.Owner.GetStringAsync($"/api/v1/messages/{mine.Str("id")}/raw"));
        Assert.Single(await List(third));
        Assert.Empty(await List(third, "to:sam"));
    }

    [Theory] // TM-020, relay attempts
    [InlineData("someone@example.com", "not_local_domain")]
    [InlineData("\"tutti@home.arpa\"@example.com", "not_local_domain")]
    [InlineData("tutti%example.com@example.net", "not_local_domain")]
    [InlineData("nobody@home.arpa", "unknown_recipient")]
    [InlineData("tutti@home.arpa" + ".example.com", "not_local_domain")] // looks local, is not
    public async Task Mail_to_anyone_who_is_not_local_is_refused_whole(string address, string code)
    {
        await using var room = await OpenAsync();

        var problem = await room.Owner.PostJsonAsync("/api/v1/send",
            new { to = new[] { Bot, address }, subject = "x", text = "x" }, HttpStatusCode.UnprocessableEntity);

        Assert.Equal(code, problem.Str("code"));
        Assert.Single(problem.Items("addresses"));
        Assert.Contains("home.arpa", problem.Str("detail"));
        Assert.Empty(await List(room.Member));
    }

    [Theory] // TM-022 AC4: header injection
    [InlineData("""{"to":["tutti@home.arpa"],"subject":"a\r\nBcc: tutti@home.arpa","text":"x"}""")]
    [InlineData("""{"to":["tutti@home.arpa\r\nBcc: x@example.com"],"subject":"a","text":"x"}""")]
    [InlineData("""{"to":["\"x\ny\" <tutti@home.arpa>"],"subject":"a","text":"x"}""")]
    [InlineData("""{"to":["tutti@home.arpa"],"from":"tutti@home.arpa","subject":"a","text":"x"}""")]
    [InlineData("""{"to":[],"subject":"a","text":"x"}""")]
    [InlineData("""{"to":["not an address"],"subject":"a","text":"x"}""")]
    [InlineData("""{"to":[null],"subject":"a","text":"x"}""")]
    [InlineData("""not json""")]
    public async Task Hostile_send_requests_are_refused(string json)
    {
        await using var room = await OpenAsync();

        var response = await room.Owner.PostAsync("/api/v1/send", new StringContent(json, System.Text.Encoding.UTF8, "application/json"));

        Assert.Contains(response.StatusCode, new[] { HttpStatusCode.BadRequest, HttpStatusCode.UnprocessableEntity });
        Assert.Empty(await List(room.Member));
    }

    [Fact] // TM-011 AC3: no account reads another's mail, not even the owner
    public async Task Another_accounts_mail_cannot_be_read_or_changed()
    {
        await using var room = await OpenAsync();
        var sam = await room.Server.AddAccountAsync(room.Owner, "sam");
        var file = (await Upload(room.Member, "note.txt", Bytes("private"))).Str("id");
        await Send(sam, new { to = new[] { Bot }, subject = "Secret", text = "x", html = "<p>x</p>" });
        var message = (await List(room.Member))[0];
        var id = message.Str("id");
        var label = (await room.Member.PostJsonAsync("/api/v1/labels", new { name = "Mine" }, HttpStatusCode.Created)).Str("id");
        var draft = (await room.Member.PostJsonAsync("/api/v1/drafts", new { subject = "d" }, HttpStatusCode.Created)).Str("id");
        var submission = (await Send(room.Member, new { to = new[] { Me }, subject = "s", text = "x", undoSeconds = 30 })).Str("id");

        foreach (var client in new[] { room.Owner, room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.read", "mail.send", "mail.modify")) })
        {
            foreach (var url in new[] { $"/api/v1/messages/{id}", $"/api/v1/messages/{id}/frame", $"/api/v1/messages/{id}/raw",
                $"/api/v1/conversations/{message.Str("conversationId")}", $"/api/v1/drafts/{draft}", $"/api/v1/attachments/{file}", $"/api/v1/submissions/{submission}" })
                await client.GetJsonAsync(url, HttpStatusCode.NotFound);
            await client.PostJsonAsync("/api/v1/actions", new { action = "bin", messageIds = new[] { id } }, HttpStatusCode.NotFound);
            await client.PostJsonAsync("/api/v1/actions", new { action = "bin", conversationIds = new[] { message.Str("conversationId") } }, HttpStatusCode.NotFound);
            await client.PostJsonAsync("/api/v1/send", new { replyToMessageId = id, text = "x" }, HttpStatusCode.NotFound);
            await client.PostJsonAsync("/api/v1/send", new { to = new[] { Bot }, forwardMessageId = id }, HttpStatusCode.NotFound);
            await client.PostJsonAsync("/api/v1/send", new { to = new[] { Bot }, attachmentIds = new[] { file } }, HttpStatusCode.BadRequest);
            foreach (var url in new[] { $"/api/v1/drafts/{draft}", $"/api/v1/labels/{label}", $"/api/v1/attachments/{file}", $"/api/v1/submissions/{submission}" })
                await (await client.DeleteAsync(url)).ReadAsync(HttpStatusCode.NotFound);
        }
        Assert.DoesNotContain(await List(room.Owner), m => m.Str("subject") == "Secret");
    }

    [Fact] // TM-014 AC2
    public async Task A_token_does_only_what_its_scopes_allow()
    {
        await using var room = await OpenAsync();
        await Send(room.Member, Me, "Hello");
        var read = room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.read"));
        var send = room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.send"));
        var modify = room.Server.WithToken(await room.Server.TokenAsync(room.Owner, "mail.modify"));
        var id = (await List(read))[0].Str("id");

        await read.PostJsonAsync("/api/v1/send", new { to = new[] { Bot }, text = "x" }, HttpStatusCode.Forbidden);
        await read.PostJsonAsync("/api/v1/actions", new { action = "bin", messageIds = new[] { id } }, HttpStatusCode.Forbidden);
        await send.GetJsonAsync("/api/v1/messages", HttpStatusCode.Forbidden);
        await send.PostJsonAsync("/api/v1/send", new { replyToMessageId = id, text = "x" }, HttpStatusCode.Forbidden);
        await modify.GetJsonAsync($"/api/v1/messages/{id}", HttpStatusCode.Forbidden);
        await modify.PostJsonAsync("/api/v1/actions", new { action = "bin", messageIds = new[] { id } });
        await modify.PostJsonAsync("/api/v1/actions", new { action = "deleteForever", messageIds = new[] { id } }, HttpStatusCode.Forbidden);
        await Send(send, Bot, "From an app");

        var marked = Assert.Single(await List(room.Member, "subject:app"));
        Assert.Equal("test app", marked.Str("sentByApp")); // TM-047
    }

    [Fact] // TM-024
    public async Task Replies_stay_in_one_conversation_for_each_account()
    {
        await using var room = await OpenAsync();
        await Send(room.Owner, Bot, "Plan");
        var first = (await List(room.Member))[0];

        await Send(room.Member, new { replyToMessageId = first.Str("id"), text = "Yes" });
        var reply = (await List(room.Owner, "subject:re"))[0];
        await Send(room.Owner, new { replyToMessageId = reply.Str("id"), text = "Good" });
        await Send(room.Owner, Bot, "Plan"); // the same subject alone does not join

        var mine = (await room.Owner.GetJsonAsync("/api/v1/conversations")).Items();
        Assert.Equal([1, 3], mine.Select(c => c.GetProperty("messageCount").GetInt32()));
        var theirs = (await room.Member.GetJsonAsync("/api/v1/conversations"));
        Assert.Equal(2, theirs.GetProperty("total").GetInt32());
        var thread = await room.Member.GetJsonAsync($"/api/v1/conversations/{first.Str("conversationId")}");
        Assert.Equal(["Plan", "Re: Plan", "Re: Plan"], thread.Items("messages").Select(m => m.Str("subject")));
        Assert.Equal(Me, reply.GetProperty("to")[0].Str("address"));
    }

    [Fact] // TM-025, TM-030
    public async Task Labels_states_and_bulk_actions_report_exactly_what_changed()
    {
        await using var room = await OpenAsync();
        await Send(room.Member, Me, "One");
        await Send(room.Member, Me, "Two");
        var ids = (await List(room.Owner)).Select(m => m.Str("id")).ToArray();
        await Act(room.Owner, "markRead", ids[0]);

        var changed = (await Act(room.Owner, "markRead", ids)).Items("changed");

        Assert.Equal(ids[1], Assert.Single(changed).GetString());
        await Act(room.Owner, "archive", ids[0]);
        Assert.Single(await List(room.Owner, label: "inbox"));
        Assert.Equal(2, (await List(room.Owner)).Length);

        await Act(room.Owner, "bin", ids[0]);
        await Act(room.Owner, "spam", ids[1]);
        Assert.Empty(await List(room.Owner));
        Assert.Single(await List(room.Owner, "in:bin"));
        Assert.Single(await List(room.Owner, label: "spam"));
        await Act(room.Owner, "restore", ids[0]);
        await Act(room.Owner, "notSpam", ids[1]);
        Assert.Equal(2, (await List(room.Owner)).Length);

        var label = (await room.Owner.PostJsonAsync("/api/v1/labels", new { name = "Work", colour = "blue" }, HttpStatusCode.Created)).Str("id");
        await room.Owner.PostJsonAsync("/api/v1/labels", new { name = "work" }, HttpStatusCode.Conflict);
        await room.Owner.PostJsonAsync("/api/v1/labels", new { name = "Inbox" }, HttpStatusCode.Conflict);
        await room.Owner.PostJsonAsync("/api/v1/actions", new { action = "addLabel", labelId = label, messageIds = ids });
        Assert.Equal(2, (await List(room.Owner, "label:work")).Length);
        await (await room.Owner.PatchAsJsonAsync($"/api/v1/labels/{label}", new { name = "Office" })).ReadAsync();
        var labels = (await room.Owner.GetJsonAsync("/api/v1/labels")).Items();
        Assert.Equal(["inbox", "starred", "sent", "drafts", "spam", "bin"], labels.Take(6).Select(l => l.Str("id")));
        Assert.Equal(2, labels[^1].GetProperty("totalCount").GetInt32());
        await (await room.Owner.DeleteAsync($"/api/v1/labels/{label}")).ReadAsync(HttpStatusCode.NoContent);
        Assert.Equal(2, (await List(room.Owner)).Length);

        // All or nothing.
        await room.Owner.PostJsonAsync("/api/v1/actions", new { action = "star", messageIds = new[] { ids[0], "nothing" } }, HttpStatusCode.NotFound);
        Assert.Empty(await List(room.Owner, "is:starred"));
    }

    [Fact] // TM-025 AC4
    public async Task Bin_and_spam_are_emptied_after_thirty_days()
    {
        await using var room = await OpenAsync();
        await Send(room.Member, Me, "Old");
        await Send(room.Member, Me, "Junk");
        await Send(room.Member, Me, "Keep");
        var all = await List(room.Owner);
        await Act(room.Owner, "bin", all.Single(m => m.Str("subject") == "Old").Str("id"));
        await Act(room.Owner, "spam", all.Single(m => m.Str("subject") == "Junk").Str("id"));

        room.Server.Time.Offset = TimeSpan.FromDays(31);
        await room.Server.RestartAsync();

        var again = await room.Server.SignInAsync(Me);
        Assert.Empty(await List(again, "in:bin"));
        Assert.Empty(await List(again, "in:spam"));
        Assert.Equal(["Keep"], await Subjects(again));
        // The sender still has their copies.
        Assert.Equal(3, (await List(await room.Server.SignInAsync(Bot))).Length);
    }

    [Fact] // TM-029
    public async Task Search_matches_words_phrases_and_operators()
    {
        await using var room = await OpenAsync();
        var file = (await Upload(room.Member, "report.pdf", Bytes("%PDF"))).Str("id");
        await Send(room.Member, new { to = new[] { Me }, subject = "Quarterly report", text = "The numbers look good", attachmentIds = new[] { file } });
        await Send(room.Member, Me, "Lunch", "good soup today");
        await Send(room.Owner, Bot, "Question", "look at the soup");
        var lunch = (await List(room.Owner, "subject:lunch"))[0].Str("id");
        await Act(room.Owner, "star", lunch);
        await Act(room.Owner, "markRead", lunch);
        var today = DateTime.UtcNow.ToString("yyyy-MM-dd");

        Assert.Equal(["Lunch", "Question"], await Subjects(room.Owner, "soup"));
        Assert.Equal(["Lunch"], await Subjects(room.Owner, "soup good"));
        Assert.Equal(["Quarterly report"], await Subjects(room.Owner, "\"numbers look\""));
        Assert.Empty(await Subjects(room.Owner, "\"look numbers\""));
        Assert.Equal(["Lunch", "Quarterly report"], await Subjects(room.Owner, "from:tutti"));
        Assert.Equal(["Question"], await Subjects(room.Owner, $"to:{Bot}"));
        Assert.Equal(["Quarterly report"], await Subjects(room.Owner, "has:attachment"));
        Assert.Equal(["Lunch"], await Subjects(room.Owner, "is:starred is:read"));
        Assert.Equal(["Quarterly report"], await Subjects(room.Owner, "is:unread in:inbox"));
        Assert.Equal(["Question"], await Subjects(room.Owner, "in:sent"));
        Assert.Equal(3, (await Subjects(room.Owner, $"after:{today}")).Length);
        Assert.Empty(await Subjects(room.Owner, $"before:{today}"));
        foreach (var hostile in new[] { "\"", "AND OR NOT", "subject:\"a\"\"b\"", "*", "(", "x' OR 1=1 --", "NEAR(a b)", "from:", "unknown:thing", "before:nonsense" })
            await List(room.Owner, hostile);
        var suggestions = (await room.Owner.GetJsonAsync("/api/v1/search/suggestions?q=tu")).Items();
        Assert.Contains(suggestions, s => s.Str("kind") == "person" && s.Str("query") == $"from:{Bot}");
        var people = (await room.Owner.GetJsonAsync("/api/v1/directory?q=tut")).Items();
        Assert.Equal(Bot, Assert.Single(people).Str("address"));
    }

    [Fact] // TM-029: a term of symbols alone is still a term, not an excuse to show everything
    public async Task Search_for_symbols_alone_finds_only_mail_that_holds_them()
    {
        await using var room = await OpenAsync();
        await Send(room.Member, Me, "Party 🎉", "bring cake");
        await Send(room.Member, Me, "Discount", "now 20 % off");
        await Send(room.Member, Me, "Plain", "nothing special - really");

        Assert.Equal(["Party 🎉"], await Subjects(room.Owner, "🎉"));
        Assert.Equal(["Discount"], await Subjects(room.Owner, "%"));
        Assert.Equal(["Discount"], await Subjects(room.Owner, "off %"));
        Assert.Equal(["Party 🎉"], await Subjects(room.Owner, "subject:🎉"));
        Assert.Empty(await Subjects(room.Owner, "?!"));
        Assert.Empty(await Subjects(room.Owner, "from:🎉"));
        Assert.Empty(await Subjects(room.Owner, "_"));
        // Nothing typed, or only an unfinished quote, asks for nothing in particular.
        Assert.Equal(3, (await Subjects(room.Owner, "\"")).Length);
    }

    [Fact] // TM-029, paging
    public async Task Lists_are_paged_without_gaps()
    {
        await using var room = await OpenAsync();
        for (var i = 0; i < 5; i++) await Send(room.Member, Me, $"m{i}");
        var seen = new List<string>();
        var url = "/api/v1/messages?limit=2";
        while (true)
        {
            var page = await room.Owner.GetJsonAsync(url);
            Assert.Equal(5, page.GetProperty("total").GetInt32());
            seen.AddRange(page.Items().Select(m => m.Str("subject")));
            if (page.GetProperty("nextCursor").GetString() is not { } next) break;
            url = $"/api/v1/messages?limit=2&cursor={Uri.EscapeDataString(next)}";
        }
        Assert.Equal(["m4", "m3", "m2", "m1", "m0"], seen);
        await room.Owner.GetJsonAsync("/api/v1/messages?cursor=junk", HttpStatusCode.BadRequest);
        await room.Owner.GetJsonAsync("/api/v1/messages?limit=1000", HttpStatusCode.BadRequest);
    }
}
