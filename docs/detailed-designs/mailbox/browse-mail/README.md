# Browse a mailbox

## Overview

A mailbox view selects a folder, a personal label or search results. A row can represent a single message, a conversation or an unfinished draft. A cursor marks the position where the next page starts.

## Description

`MailStore.open` selects the view and reuses cached rows while it refreshes. Sent always shows individual messages. Other mail can group by conversation. A draft opens in the composer. Select all targets the loaded rows.

`MailEndpoints` accepts page sizes from 1 to 200 with a default of 50. `Mailbox.Messages` orders by date and entry number, newest first. `Mailbox.Conversations` uses the latest match and conversation ID. A message or conversation page carries the full count of matches and a cursor, which
becomes null at the end. A limit outside that range, or a cursor the service did not give, returns 400.
Drafts come from `GET /api/v1/drafts`, newest change first, with a cursor and no count, so the toolbar shows
the number loaded.

`MailStore` requests 100 rows at a time. It ignores stale responses and removes duplicates. `MessageList` calculates row offsets and uses `indexAt` to find the visible range by binary search. It renders nearby items while preserving the scroll extent of the full list.

An uncached request shows placeholders after 150 ms. An empty response shows a view-specific message. A failed request with no rows to show offers Try again; rows already on screen stay. A further page that
fails leaves the loaded rows, and a later scroll asks for it again. The 50,000-message checks measure API latency, first paint, cursor and archive feedback, switching and scrolling. They allow at most 80 rendered rows.

**Implementation** · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs) · [AccountEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/AccountEndpoints.cs) · [app.routes.ts](../../../../web/src/app/app.routes.ts) · [view.ts](../../../../web/src/app/core/view.ts) · [message-list.html](../../../../web/src/app/message-list/message-list.html) · [virtual.ts](../../../../web/src/app/message-list/virtual.ts) · [mail.ts](../../../../web/src/app/core/mail.ts)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts) · [PerformanceTests.cs](../../../../server/tests/TuttiMail.Server.Tests/PerformanceTests.cs) · [performance.spec.ts](../../../../e2e/tests/performance.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-031` | `L1-006` | Message and conversation lists must support stable navigation over matching results. |
| `L2-038` | `L1-007` | The app must keep each mailbox view addressable and distinguish empty, loading and failed results. |
| `L2-068` | `L1-011` | The service must meet the repository's query budget on a seeded 50,000-message mailbox. |
| `L2-069` | `L1-011` | The browser must bound rendered rows and respond to input before slow network actions complete. |

**Acceptance criteria** · [L2-031](../../../specs/L2.md#l2-031-paged-lists) · [L2-038](../../../specs/L2.md#l2-038-mailbox-navigation-and-feedback) · [L2-068](../../../specs/L2.md#l2-068-server-response-budget) · [L2-069](../../../specs/L2.md#l2-069-browser-interaction-and-scrolling-budgets) · [Design index](../../README.md)

## Diagrams

### System context

The reader moves from a folder to a thread or draft without loading the entire mailbox.

![System context for browse a mailbox](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The client requests small pages even when the service counts a large result.

![Containers for browse a mailbox](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`MailStore` manages pages. `MessageList` limits how many of the loaded rows enter the document.

![Components for browse a mailbox](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

Both list methods return a `Page` with a count and a continuation cursor.

![Class structure for browse a mailbox](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Open a view

A slow initial fetch can show placeholders. Empty and failed responses offer different next actions.

![Behaviour — Open a view for browse a mailbox](diagrams/sequence-open-a-view.png)

[PlantUML source](diagrams/sequence-open-a-view.puml)

### Behaviour — Scroll into another page

Only the visible range and a margin of nearby items need elements on screen.

![Behaviour — Scroll into another page for browse a mailbox](diagrams/sequence-scroll-into-another-page.png)

[PlantUML source](diagrams/sequence-scroll-into-another-page.puml)
