using System.Net;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

public sealed class FullDiskTests
{
    [Fact] // TM-005 AC2
    public async Task A_message_that_cannot_be_stored_is_refused_for_now_and_not_half_kept()
    {
        await using var room = await OpenAsync();
        var messages = Path.Combine(room.Server.Data, "messages");
        // Writing fails as it would on a full disk: the folder for messages is gone and a file is in its place.
        Directory.Delete(messages, recursive: true);
        await File.WriteAllTextAsync(messages, "");

        var problem = await room.Owner.PostJsonAsync("/api/v1/send",
            new { to = new[] { Bot }, subject = "x", text = "x" }, HttpStatusCode.ServiceUnavailable);

        Assert.Equal("unavailable", problem.Str("code"));
        Assert.Empty(await List(room.Member));
        File.Delete(messages);
        Directory.CreateDirectory(messages);
        await Send(room.Owner, Bot, "after");
        Assert.Single(await List(room.Member));
    }
}
