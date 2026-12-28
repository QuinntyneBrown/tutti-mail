# Follow mailbox changes

## Overview

A server-sent event is a small update on an open web connection. Each event has a sequence number so a returning browser can ask for later changes. A desktop notification is an optional alert about incoming mail.

## Description

`EventHub.Add` records an event in the same transaction as its change. `Signal` wakes waiting readers. `EventStream` checks access and reads up to 500 later events for the account at a time. It sends an idle comment every 15 seconds. Maintenance retains events for 24 hours.

A new stream starts at the latest sequence. A retained `Last-Event-ID` resumes after that number. A malformed, future or expired position triggers `resync` so the client can reload. `LiveEvents` collects changes for 60 ms and refreshes affected rows, counts and open threads. The loopback check expects a new message event within two seconds.

The inbox can load before the first stream opens. A delivery in that interval falls before the stream's
starting sequence. Once the stream opens, the tab reads the current mailbox and counts again. The latest
request takes precedence if responses arrive out of order. This catch-up does not generate a desktop alert.

`Notifications.ask` requests permission only when the person opts in. Denial leaves alerts off. `arrived` skips a visible focused tab. It fetches the message and suppresses missing, read and self-sent mail. The notification uses the sender, subject and a message ID tag shared by tabs. Clicking it focuses the app and opens the conversation.

Notification settings keep the switch off until the browser grants permission. A denied permission shows how to
allow it in the site settings. A browser without notifications disables the switch and says so.

A lost stream asks `Connection` whether the server answers. When it does again, `LiveEvents` restarts a closed
stream and reloads as for `resync`. A list change that is refused restores the rows and reports the error in a
toast, as [Organize and remove mail](../organize-mail/README.md) describes.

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

`EventHub` wakes the stream. `LiveEvents` coordinates refreshes and delegates alerts to `Notifications`.

![Components for follow mailbox changes](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`EventStream` reads ordered `MailEvent` records. The browser handles mailbox refresh and alert eligibility separately.

![Class structure for follow mailbox changes](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Resume an event stream

A retained position allows precise catch-up. A gap outside retention triggers a fresh read.

![Behaviour — Resume an event stream for follow mailbox changes](diagrams/sequence-resume-an-event-stream.png)

[PlantUML source](diagrams/sequence-resume-an-event-stream.puml)

### Behaviour — Notify on arrival

Permission, focus and message state all influence whether an arrival produces a desktop alert.

![Behaviour — Notify on arrival for follow mailbox changes](diagrams/sequence-notify-on-arrival.png)

[PlantUML source](diagrams/sequence-notify-on-arrival.puml)
