using TuttiMail.Server.Accounts;
using TuttiMail.Server.Mail;
using TuttiMail.Server.Storage;

namespace TuttiMail.Server.Api;

/// <summary>Server-sent events for one account (TM-031).</summary>
public static class EventStream
{
    private static readonly TimeSpan Heartbeat = TimeSpan.FromSeconds(15);

    public static void MapEvents(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/v1/events", async (HttpContext context, Caller caller, Database db, EventHub hub, AccountStore accounts, IHostApplicationLifetime lifetime) =>
        {
            using var stop = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted, lifetime.ApplicationStopping);
            var newest = db.Read(sql => sql.Scalar<long>("SELECT coalesce((SELECT seq FROM sqlite_sequence WHERE name = 'events'), 0)"));
            var last = newest;
            var resync = false;
            if (context.Request.Headers["Last-Event-ID"] is [{ } header])
            {
                // What was missed is still here unless older events were removed since.
                var oldest = db.Read(sql => sql.Scalar<long?>("SELECT min(seq) FROM events")) ?? newest + 1;
                if (long.TryParse(header, out var seen) && seen <= newest && seen >= oldest - 1) last = seen;
                else resync = true;
            }
            var response = context.Response;
            response.ContentType = "text/event-stream";
            try
            {
                await response.WriteAsync(": connected\n\n", stop.Token);
                if (resync) await response.WriteAsync($"id: {newest}\nevent: resync\ndata: {{\"type\":\"resync\"}}\n\n", stop.Token);
                await response.Body.FlushAsync(stop.Token);
                var secret = context.Request.Headers.Authorization.ToString() is { Length: > 7 } bearer ? bearer[7..].Trim() : null;
                var cookie = context.Request.Cookies[Authentication.Cookie];
                while (!stop.IsCancellationRequested)
                {
                    var changes = hub.Changes(caller.Id);
                    // A revoked token or ended session closes its stream at once (TM-014).
                    if ((secret is not null ? accounts.FindToken(secret) : accounts.FindSession(cookie!)) is null) break;
                    var events = db.Read(sql => sql.Query(
                        "SELECT seq, type, payload FROM events WHERE account_id = @0 AND seq > @1 ORDER BY seq LIMIT 500",
                        r => new MailEvent(r.GetInt64(0), r.GetString(1), r.GetString(2)), caller.Id, last));
                    foreach (var mail in events)
                    {
                        await response.WriteAsync($"id: {mail.Seq}\nevent: {mail.Type}\ndata: {mail.Data}\n\n", stop.Token);
                        last = mail.Seq;
                    }
                    if (events.Count > 0)
                    {
                        await response.Body.FlushAsync(stop.Token);
                        continue;
                    }
                    if (await Task.WhenAny(changes, Task.Delay(Heartbeat, stop.Token)) != changes)
                    {
                        await response.WriteAsync(": keep-alive\n\n", stop.Token);
                        await response.Body.FlushAsync(stop.Token);
                    }
                }
            }
            catch (OperationCanceledException) { }
        }).Allow(Access.Scope(Scopes.Read));
}
