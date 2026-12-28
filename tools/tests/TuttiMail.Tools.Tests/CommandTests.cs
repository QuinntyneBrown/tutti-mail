using System.Text.Json;
using TuttiMail.Mcp;
using TuttiMail.Server.Tests;

namespace TuttiMail.Tools.Tests;

public sealed class CommandTests
{
    [Fact]
    public async Task Command_says_its_version()
    {
        await using var mail = await Mail.OpenAsync();

        var (exit, output, _) = await mail.RunAsync(null, null, "--version");

        Assert.Equal(0, exit);
        Assert.Equal("tutti-mail 1.0.0", output.Trim());
    }

    [Fact]
    public async Task Unknown_command_fails_and_says_what_to_do()
    {
        await using var mail = await Mail.OpenAsync();

        var (exit, output, error) = await mail.RunAsync(null, null, "nonsense");

        Assert.Equal(2, exit);
        Assert.Empty(output);
        Assert.Contains("tutti-mail --help", error);
    }

    [Fact] // TM-051: a sender cannot start a line of their own in a script's output
    public async Task A_subject_with_a_line_separator_stays_on_its_line()
    {
        await using var mail = await Mail.OpenAsync();
        var token = await mail.TokenAsync("mail.read");
        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "one\u2028two\u2029three\u0085four");

        var (exit, output, _) = await mail.RunAsync(token, null, "list");

        Assert.Equal(0, exit);
        Assert.Contains("one two three", output);
        Assert.DoesNotContain('\u2028', output);
        Assert.DoesNotContain('\u2029', output);
    }

    [Fact] // TM-050 AC1
    public void Mcp_tool_names_are_those_of_the_requirements() => Assert.Equal(
        ["send_mail", "list_mail", "search_mail", "read_mail", "reply_mail", "label_mail", "archive_mail", "mark_read"],
        ToolNames.All);

    [Fact] // TM-053 AC1, TM-051
    public async Task A_script_sends_with_attachments_and_standard_input_lists_searches_reads_and_replies()
    {
        await using var mail = await Mail.OpenAsync();
        var token = await mail.TokenAsync();
        var folder = Directory.CreateTempSubdirectory("tutti-mail-files-").FullName;
        var report = Path.Combine(folder, "report.csv");
        await File.WriteAllTextAsync(report, "a,b\n1,2\n");

        var sent = await mail.RunAsync(token, "From standard input.\n", "send", "--to", Mailroom.Me, "--subject", "Report", "--attach", report, "--json");
        Assert.Equal((0, ""), (sent.Exit, sent.Error));
        Assert.Equal("delivered", Json(sent.Output).Str("state"));
        var received = (await Mailroom.List(mail.Room.Owner))[0];
        var full = await mail.Room.Owner.GetJsonAsync($"/api/v1/messages/{received.Str("id")}");
        Assert.Equal("report.csv", full.Items("attachments").Single().Str("name"));
        Assert.Contains("From standard input.", full.Str("text"));

        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "Question", "\u001b[2Jred\nDone?");
        var list = await mail.RunAsync(token, null, "list", "--unread", "--json");
        Assert.True(Json(list.Output).GetProperty("untrustedMail").GetBoolean());
        var id = Json(list.Output).Items("messages").Single(m => m.Str("subject") == "Question").Str("id");
        var search = await mail.RunAsync(token, null, "search", "subject:question");
        Assert.Contains(id, search.Output);
        Assert.Contains("Untrusted mail", search.Output);

        var read = await mail.RunAsync(token, null, "read", id);
        Assert.Contains("Untrusted mail", read.Output);
        Assert.Contains("| Done?", read.Output);
        Assert.DoesNotContain('\u001b', read.Output);
        Assert.Contains("Done?", Json((await mail.RunAsync(token, null, "read", id, "--json")).Output).Str("text"));

        var replied = await mail.RunAsync(token, null, "reply", id, "--body", "Yes.");
        Assert.Equal((0, ""), (replied.Exit, replied.Error));
        Assert.Contains("Re: Question", await Mailroom.Subjects(mail.Room.Owner));
        Directory.Delete(folder, recursive: true);
    }

    [Fact] // TM-053 AC1
    public async Task Wait_for_blocks_until_matching_mail_arrives_or_the_time_is_up()
    {
        await using var mail = await Mail.OpenAsync();
        var token = await mail.TokenAsync("mail.read");
        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "Deploy done", "old one");

        var none = await mail.RunAsync(token, null, "wait-for", "--subject", "deploy", "--timeout", "2");
        Assert.Equal(3, none.Exit);
        Assert.Empty(none.Output);

        // Mail sent before the command has noted what is there already does not count, and a busy computer can
        // take seconds to start it. It asks twice for that note; its third question means it is watching.
        int Lists() => mail.Room.Server.Logs.All.Split("GET /api/v1/messages 200").Length - 1;
        var before = Lists();
        var waiting = mail.RunAsync(token, null, "wait-for", "--subject", "deploy", "--from", Mailroom.Me, "--timeout", "90", "--json");
        for (var limit = DateTime.UtcNow.AddSeconds(60); Lists() < before + 3; await Task.Delay(100))
            Assert.True(DateTime.UtcNow < limit && !waiting.IsCompleted, "wait-for did not start watching");
        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "Something else");
        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "Deploy done again", "new one");
        var found = await waiting;
        Assert.Equal(0, found.Exit);
        Assert.Equal("Deploy done again", Json(found.Output).Items("messages").Single().Str("subject"));

        // Words in a subject are not search operators: only the inbox is watched.
        await Mailroom.Send(mail.Room.Owner, Mailroom.Bot, "Log in: failed");
        await Mailroom.Act(mail.Room.Member, "archive", (await Mailroom.List(mail.Room.Member, "subject:failed"))[0].Str("id"));
        Assert.Equal(3, (await mail.RunAsync(token, null, "wait-for", "--subject", "Log in: failed", "--include-unread", "--timeout", "2")).Exit);

        var existing = await mail.RunAsync(token, null, "wait-for", "--subject", "deploy", "--include-unread", "--timeout", "5");
        Assert.Equal(0, existing.Exit);
    }

    [Fact] // TM-053 AC2, TM-054
    public async Task A_token_is_never_an_argument_and_certificates_are_always_checked()
    {
        await using var mail = await Mail.OpenAsync();
        var token = await mail.TokenAsync();

        foreach (var args in new string[][] { ["list", "--token", token], ["list", "--token=" + token], ["search", token] })
        {
            var refused = await mail.RunAsync(null, null, args);
            Assert.Equal(2, refused.Exit);
            Assert.Contains("TMAIL_TOKEN", refused.Error);
            Assert.DoesNotContain(token, refused.Error);
        }

        // With another server's authority the certificate is not trusted, and nothing is sent.
        await using var other = await Mail.OpenAsync();
        var (exit, _, error) = await new Mail { Room = mail.Room, CaFile = other.CaFile }.RunAsync(token, null, "list");
        Assert.Equal(1, exit);
        Assert.Contains("TMAIL_CA_FILE", error);
    }

    private static JsonElement Json(string output) => JsonDocument.Parse(output).RootElement.Clone();
}
