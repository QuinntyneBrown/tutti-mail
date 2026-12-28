# Delay or undo a send

## Overview

A submission is the server's record of a send. A pending submission holds mail until its scheduled time. Undo cancels that submission and returns its contents to the writer. An idempotency key identifies retries of the same send.

## Description

`Compose.send` submits a draft. `Sending.SendDraft` uses the account delay, initially ten seconds. Direct `Sending.Send` defaults to zero. An explicit delay from zero through 30 seconds overrides either default; any other value returns 400. Sending a stale draft revision returns 409 and sends nothing.

A key of 1 to 100 characters identifies one submission for 24 hours; an empty or longer key returns 400. `SendDraft` looks up the key before it reads the draft, so a repeat returns the first result after delivery has removed the draft. `Outbox.Accept` checks every keyed send again inside the write transaction. Keys belong to one account. The web app makes a new key for each Send press; repeating a key is how a program retries safely.

A pending draft stays hidden from lists, reads and edits. `Compose.follow` watches the submission and offers Undo during the countdown. A delivered result includes the sender's message ID.

`Outbox.Undo` changes a pending submission to cancelled. It releases the original draft or creates one from saved direct-send content. Delivery and cancellation check the state under the database write lock. A late cancellation returns 409 and leaves delivered copies intact.

Mail settings offer delays of 0, 5, 10, 20 and 30 seconds. The browser reports each outcome in a toast. A countdown carries Undo, and only a delivered submission reads as sent. After Undo the toast says the message is a draft again. A late Undo says it has already been sent. A failed submission says it was not sent and is in Drafts. The API allows the `failed` state, but the current server never sets it: a delivery that fails is tried again every 30 seconds.

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs) · [compose.ts](../../../../web/src/app/core/compose.ts)

**Related checks** · [DraftTests.cs](../../../../server/tests/TuttiMail.Server.Tests/DraftTests.cs) · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-027` | `L1-005` | Each accepted API send must expose its status and apply the correct delay for its entry point. |
| `L2-028` | `L1-005` | Undo must cancel an undelivered API submission and restore editable content. |
| `L2-029` | `L1-005` | Send retries must reuse an account's original submission within the idempotency window. |

**Acceptance criteria** · [L2-027](../../../specs/L2.md#l2-027-submission-delays-and-status) · [L2-028](../../../specs/L2.md#l2-028-undo-pending-mail) · [L2-029](../../../specs/L2.md#l2-029-retry-without-duplicate-sends) · [Design index](../../README.md)

## Diagrams

### System context

The writer can cancel while the submission remains pending.

![System context for delay or undo a send](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser shows time remaining. The stored submission state determines whether cancellation succeeds.

![Containers for delay or undo a send](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The API sends status and cancellation requests to the same outbox that accepts new work.

![Components for delay or undo a send](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`Compose` follows a submission by ID. `Outbox` returns its state and the relevant draft or message ID.

![Class structure for delay or undo a send](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Schedule and track delivery

The browser follows the submission even while the original draft is hidden.

![Behaviour — Schedule and track delivery for delay or undo a send](diagrams/sequence-schedule-and-track-delivery.png)

[PlantUML source](diagrams/sequence-schedule-and-track-delivery.puml)

### Behaviour — Cancel before delivery

The winner of the write transaction determines whether the browser reopens a draft.

![Behaviour — Cancel before delivery for delay or undo a send](diagrams/sequence-cancel-before-delivery.png)

[PlantUML source](diagrams/sequence-cancel-before-delivery.puml)

### Behaviour — Retry after a lost response

A program that repeats its key recovers the original ID without another delivery.

![Behaviour — Retry after a lost response for delay or undo a send](diagrams/sequence-retry-after-a-lost-response.png)

[PlantUML source](diagrams/sequence-retry-after-a-lost-response.puml)
