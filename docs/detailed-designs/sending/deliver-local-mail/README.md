# Deliver and group local mail

## Overview

Delivery creates a mailbox entry for each participating account. An entry holds that account's folders and read state. A conversation groups related entries for one account. A blind copy, or Bcc, hides its recipient from the other recipients.

## Description

`Outbox.Accept` writes and flushes the message file before it commits a submission. An early storage failure produces an API 503 or a temporary SMTP failure. Due mail gets an immediate attempt. `DeliveryWorker` also picks up pending records after a restart. `TryDeliver` schedules a failed attempt 30 seconds later when storage permits.

`Deliver` parses the file and checks for pending state again inside the transaction. It writes entries, search data and change events and marks the submission delivered together. A second worker skips completed work. The server records the delivery time for mailbox ordering.

Each recipient gets one unread Inbox entry. The sender gets a read Sent entry. Self-delivery combines both folders on one unread entry. Only the sender's copy includes blind recipients in details, search and the original message download. `Mailbox.Raw` serves the original as `message.eml`.

`ConversationFor` matches message identifiers in reply and reference headers in both directions. It joins matching threads even when a reply arrives first. Subject alone never links mail. `Mailbox.Conversation` reads entries oldest first and computes the summary within the account.

**Implementation** · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs) · [FileStore.cs](../../../../server/src/TuttiMail.Server/Storage/FileStore.cs) · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs)

**Related checks** · [DurabilityTests.cs](../../../../server/tests/TuttiMail.Server.Tests/DurabilityTests.cs) · [FullDiskTests.cs](../../../../server/tests/TuttiMail.Server.Tests/FullDiskTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-021` | `L1-004` | The service must persist accepted mail before acknowledgement and resume outstanding delivery after restart. |
| `L2-022` | `L1-004` | Delivery must keep separate mailbox entries and protect blind recipients in all views. |
| `L2-030` | `L1-006` | The service must group replies by mail headers separately for each participant. |

**Acceptance criteria** · [L2-021](../../../specs/L2.md#l2-021-durable-acceptance-and-retry) · [L2-022](../../../specs/L2.md#l2-022-delivery-and-blind-copies) · [L2-030](../../../specs/L2.md#l2-030-account-specific-conversations) · [Design index](../../README.md)

## Diagrams

### System context

The program can check delivery and retrieve the account's own copy.

![System context for deliver and group local mail](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

A committed submission links the file to the delivery work that survives restart.

![Containers for deliver and group local mail](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

Both the initial attempt and the worker reach the same pending-state check. The read path selects entries by account.

![Components for deliver and group local mail](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`DeliveryWorker` invokes `Outbox`. `Mailbox` reads the entries that the worker commits.

![Class structure for deliver and group local mail](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Accept and recover pending mail

The service acknowledges durable acceptance. Restart resumes pending work even if the first delivery attempt failed.

![Behaviour — Accept and recover pending mail for deliver and group local mail](diagrams/sequence-accept-and-recover-pending-mail.png)

[PlantUML source](diagrams/sequence-accept-and-recover-pending-mail.puml)

### Behaviour — Read a delivered copy

The sender can recover blind recipients. Downloading another account's copy cannot reveal them.

![Behaviour — Read a delivered copy for deliver and group local mail](diagrams/sequence-read-a-delivered-copy.png)

[PlantUML source](diagrams/sequence-read-a-delivered-copy.puml)

### Behaviour — Group an out-of-order reply

A reference in an existing child can identify the new parent's conversation.

![Behaviour — Group an out-of-order reply for deliver and group local mail](diagrams/sequence-group-an-out-of-order-reply.png)

[PlantUML source](diagrams/sequence-group-an-out-of-order-reply.puml)
