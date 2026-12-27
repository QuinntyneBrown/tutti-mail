using System.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using TuttiMail.Server.Storage;
using static TuttiMail.Server.Tests.Mailroom;

namespace TuttiMail.Server.Tests;

/// <summary>Timing is measured with no other test running beside it.</summary>
[CollectionDefinition(nameof(PerformanceTests), DisableParallelization = true)]
[Collection(nameof(PerformanceTests))]
public sealed class PerformanceTests
{
    [Fact] // TM-029 AC4, TM-046
    public async Task A_search_of_fifty_thousand_messages_answers_quickly()
    {
        await using var room = await OpenAsync();
        var me = (await room.Owner.GetJsonAsync("/api/v1/me")).GetProperty("account").Str("id");
        room.Server.App.Services.GetRequiredService<Database>().Write(sql => sql.Execute($"""
            WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 50000)
            INSERT INTO messages (id, message_id, from_address, from_name, subject, date, size, file, text, snippet, has_html, has_attachments)
            SELECT i, i || '@home.arpa', 'tutti@home.arpa', 'tutti', 'Report ' || i, i, 100, 'x', 'nightly build result', 'nightly', 0, 0 FROM n;
            INSERT INTO entries (num, id, account_id, message, conversation_id, received, read, inbox, sent)
            SELECT id, 'e' || id, '{me}', id, 'c' || (id / 3), id, id % 2, 1, 0 FROM messages;
            INSERT INTO search (rowid, from_text, recipients, subject, body)
            SELECT id, 'tutti tutti@home.arpa', 'quinntyne@home.arpa', subject, text FROM messages;
            """));

        foreach (var url in new[]
        {
            "/api/v1/messages?q=nightly", "/api/v1/messages?q=from%3Atutti+is%3Aunread+build", "/api/v1/messages?label=inbox",
            "/api/v1/messages?q=49999", "/api/v1/conversations?label=inbox", "/api/v1/labels",
        })
        {
            // The budget is for the server, on a computer doing nothing else: the best of a few tries, because
            // tests run beside other work.
            var best = long.MaxValue;
            for (var i = 0; i < 5 && best >= 500; i++)
            {
                var clock = Stopwatch.StartNew();
                await room.Owner.GetJsonAsync(url);
                best = Math.Min(best, clock.ElapsedMilliseconds);
            }
            Assert.True(best < 500, $"{url} took {best} ms");
        }
    }
}
