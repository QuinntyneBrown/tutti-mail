using System.Net;
using TuttiMail.Server.Network;

namespace TuttiMail.Server.Accounts;

/// <summary>
/// TM-013: ten failures from one address within a minute block it for a minute. Repeated failures for one
/// account slow further attempts for it, without locking it out.
/// </summary>
public sealed class RateLimiter(TimeProvider time)
{
    private const int Limit = 10;
    private static readonly TimeSpan Window = TimeSpan.FromSeconds(60);
    private readonly Lock _gate = new();
    private readonly Dictionary<string, Source> _sources = [];
    private readonly Dictionary<string, (int Failures, DateTimeOffset Last)> _accounts = [];

    private sealed class Source
    {
        public readonly Queue<DateTimeOffset> Failures = new();
        public DateTimeOffset BlockedUntil;
        public int Running;
    }

    /// <summary>How long this address must wait, or null when it may try.</summary>
    public TimeSpan? Blocked(IPAddress address)
    {
        lock (_gate)
        {
            var now = time.GetUtcNow();
            return _sources.TryGetValue(PrivateNetwork.Source(address), out var source) && source.BlockedUntil > now
                ? source.BlockedUntil - now
                : null;
        }
    }

    /// <summary>Checks a password. Attempts still running count, so that parallel guesses gain nothing.</summary>
    public async Task<bool> AttemptAsync(IPAddress address, string account, Func<bool> verify)
    {
        var key = account.ToLowerInvariant();
        var delay = TimeSpan.Zero;
        Source source;
        lock (_gate)
        {
            source = For(address);
            var now = time.GetUtcNow();
            if (source.BlockedUntil > now) throw ApiException.Blocked(source.BlockedUntil - now);
            if (source.Failures.Count + source.Running >= Limit) throw ApiException.Blocked(Window);
            source.Running++;
            if (_accounts.TryGetValue(key, out var history) && history.Failures >= 3 && now - history.Last < TimeSpan.FromMinutes(15))
                delay = TimeSpan.FromMilliseconds(Math.Min(4000, 100 * (1 << Math.Min(history.Failures - 3, 6))));
        }
        var succeeded = false;
        try
        {
            if (delay > TimeSpan.Zero) await Task.Delay(delay);
            succeeded = verify();
            return succeeded;
        }
        finally
        {
            lock (_gate)
            {
                source.Running--;
                if (succeeded) _accounts.Remove(key);
                else
                {
                    Record(source);
                    if (_accounts.Count > 10_000) _accounts.Clear();
                    _accounts[key] = (_accounts.GetValueOrDefault(key).Failures + 1, time.GetUtcNow());
                }
            }
        }
    }

    public void Failed(IPAddress address)
    {
        lock (_gate) Record(For(address));
    }

    private Source For(IPAddress address)
    {
        var key = PrivateNetwork.Source(address);
        if (!_sources.TryGetValue(key, out var source)) _sources[key] = source = new Source();
        var oldest = time.GetUtcNow() - Window;
        while (source.Failures.Count > 0 && source.Failures.Peek() <= oldest) source.Failures.Dequeue();
        return source;
    }

    private void Record(Source source)
    {
        var now = time.GetUtcNow();
        source.Failures.Enqueue(now);
        if (source.Failures.Count < Limit) return;
        source.BlockedUntil = now + Window;
        source.Failures.Clear();
    }
}
