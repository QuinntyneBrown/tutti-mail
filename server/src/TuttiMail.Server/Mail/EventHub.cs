using System.Collections.Concurrent;
using System.Text.Json;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Mail;

public sealed record MailEvent(long Seq, string Type, string Data);

/// <summary>
/// Changes are written as rows in the same transaction as the change itself; open streams are then woken to
/// read them (TM-031). A reader that was away catches up from the rows.
/// </summary>
public sealed class EventHub(TimeProvider time)
{
    private readonly ConcurrentDictionary<string, TaskCompletionSource> _waiting = new();

    public void Add(Sql sql, string accountId, string type, object? fields = null)
    {
        var data = new Dictionary<string, object?> { ["type"] = type };
        if (fields is not null)
            foreach (var property in fields.GetType().GetProperties())
                data[JsonNamingPolicy.CamelCase.ConvertName(property.Name)] = property.GetValue(fields);
        sql.Execute("INSERT INTO events (account_id, type, payload, created) VALUES (@0, @1, @2, @3)",
            accountId, type, JsonSerializer.Serialize(data), time.GetUtcNow().Millis());
    }

    /// <summary>Completes at the next <see cref="Signal"/>. Take it before reading, so that nothing is missed.</summary>
    public Task Changes(string accountId) =>
        _waiting.GetOrAdd(accountId, _ => new(TaskCreationOptions.RunContinuationsAsynchronously)).Task;

    public void Signal(string accountId)
    {
        if (_waiting.TryRemove(accountId, out var waiting)) waiting.TrySetResult();
    }
}
