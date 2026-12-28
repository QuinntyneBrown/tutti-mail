# Follow mailbox changes

## Overview

A server-sent event is a small update on an open web connection. Each event has a sequence number so a returning browser can ask for later changes. A desktop notification is an optional alert about incoming mail.

## Description

`EventHub.Add` records an event in the same transaction as its change. `Signal` wakes waiting readers.
`GET /api/v1/events` needs a session or an app token with `mail.read`. `EventStream` writes an initial
`: connected` comment, reads up to 500 later events for the account at a time, and checks `AccountStore` on each
wake so the stream closes at once when the session ends or the token is revoked. It sends a `: keep-alive`
comment every 15 seconds while idle. `Housekeeping` retains events for 24 hours.

The contract defines eight event types: `message.created`, `message.updated` and `message.deleted` (with
`messageId` and `conversationId`), `labels.changed`, `drafts.changed` (with `draftId`), `submission.updated`
(with `submissionId`), `account.updated` and `resync`. A new stream starts at the latest sequence. A retained
`Last-Event-ID` resumes after that number. A malformed, future or expired position triggers `resync` at the
current sequence so the client reloads its session, label counts, current mailbox and open thread. `LiveEvents`
collects changes for 60 ms and refreshes affected `MailStore` rows, `LabelStore` counts, open `Threads`,
`SessionStore` account state and `onSubmission` listeners. The loopback check expects a `message.created` event
within two seconds.

The inbox can load before the first stream opens. A delivery in that interval falls before the stream's
starting sequence. On initial `onopen`—cleared once an event supplies `lastEventId`—the tab refreshes an active
or loading mailbox and reloads label counts. An older response cannot overwrite a newer result already on
screen. This catch-up does not generate a desktop alert.

Visiting Inbox or notification settings while alerts are off makes no permission request. `Notifications.ask`
requests browser permission only when the person turns the switch on in `SettingsNotifications`. Denial leaves
alerts off and saves nothing. When the browser grants it, `SessionStore.update` sends `PATCH /api/v1/account` to
save `settings.notifications` (recording `account.updated` through `EventHub`); turning the switch off saves
`false` without asking. A save that fails leaves the switch as it was and reports “Not saved.” in a `Toasts`
error toast. `Notifications.arrived` does nothing unless the setting is on and permission is granted, and skips
a visible focused tab before making any request. Otherwise it reads `GET /api/v1/messages/{id}` and suppresses
missing, already-read and self-sent mail (`from.address === session.me()`). The notification shows the sender
name or address, the subject (or `(no subject)`), `/icon-192.png` and a `tag` equal to the message ID so
multiple tabs share one alert. Clicking it focuses the window, closes the alert and navigates to
`/inbox/c/{conversationId}`.

The switch shows on only while the setting is saved and this browser still grants permission. A denied permission shows how to
allow it in the site settings. A browser without notifications disables the switch and says so.

A lost stream asks `Connection.check` (`GET /api/v1/health` without cache) whether the server answers. If it
answers, `LiveEvents` calls `SessionStore.reload` (`GET /api/v1/session`), so a session that has ended returns
401 and signs the tab out to `/signin`. If it does not, `Connection` retries every three seconds; when the
server is back, `Connection.onBack` restarts a closed `EventSource` and queues `resync`. A list change that is
refused restores the rows and reports the error in a toast, as
[Organize and remove mail](../organize-mail/README.md) describes.

**Implementation** · [EventStream.cs](../../../../server/src/TuttiMail.Server/Api/EventStream.cs) · [EventHub.cs](../../../../server/src/TuttiMail.Server/Mail/EventHub.cs) · [events.ts](../../../../web/src/app/core/events.ts) · [notifications.ts](../../../../web/src/app/core/notifications.ts) · [settings-notifications.ts](../../../../web/src/app/settings-notifications/settings-notifications.ts)

**Related checks** · [EventTests.cs](../../../../server/tests/TuttiMail.Server.Tests/EventTests.cs) · [live-and-installed.spec.ts](../../../../e2e/tests/live-and-installed.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-037` | `L1-006` | An authorized event stream must deliver account changes and let clients recover from interrupted connections. |
| `L2-052` | `L1-008` | Desktop notifications must require explicit permission and avoid interrupting active reading. |

**Acceptance criteria** · [L2-037](../../../specs/L2.md#l2-037-live-updates-and-catch-up) · [L2-052](../../../specs/L2.md#l2-052-opt-in-notifications) · [Design index](../../README.md)

## Diagrams

### System context

An open tab follows changes made by other tabs and incoming deliveries.

![System context for follow mailbox changes](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The event stream identifies affected data. The app reads the latest contents over HTTPS.

![Containers for follow mailbox changes](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`EventHub` wakes the stream. `LiveEvents` coordinates refreshes and recovery with `Connection` and `SessionStore`, and delegates alerts to `Notifications`.

![Components for follow mailbox changes](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`EventStream` reads ordered `MailEvent` records while `Housekeeping` prunes expired history. The browser coordinates view stores, connection state and opt-in alerts.

![Class structure for follow mailbox changes](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Resume an event stream

A retained position allows precise catch-up. A gap outside retention triggers a full resync. An ended session closes the stream and signs the tab out, while an outage polls health until recovery.

![Behaviour — Resume an event stream for follow mailbox changes](diagrams/sequence-resume-an-event-stream.png)

[PlantUML source](diagrams/sequence-resume-an-event-stream.puml)

### Behaviour — Notify on arrival

Permission is requested only on opt-in, and focus, read state and sender address govern whether an arrival produces a desktop alert.

![Behaviour — Notify on arrival for follow mailbox changes](diagrams/sequence-notify-on-arrival.png)

[PlantUML source](diagrams/sequence-notify-on-arrival.puml)
