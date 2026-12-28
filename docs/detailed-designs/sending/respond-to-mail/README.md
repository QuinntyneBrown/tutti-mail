# Reply or forward a message

## Overview

A reply preserves the relationship to an earlier message. Reply all includes visible participants. A forward creates a new message for recipients chosen by the writer.

The web composer prepares an editable draft. A program can ask the direct send endpoint to derive recipients or copy files from an original.

## Description

`Compose.reply` starts with the sender of incoming mail or the To list of a sent message. Reply all removes the writer and duplicates. An empty result falls back to the writer. Blind copies stay private. A reply or reply all opens with the body focused and keeps the original's reference.

`Compose.forward` quotes the original text and visible headers. It downloads and uploads each file so the writer can remove individual copies. A failed copy produces a warning.

`Sending.Send` requires both read and send grants for a token referencing an original. When a reply names no To, Cc or Bcc, it addresses the original sender, or the original To list for a Sent copy. With `replyAll` it adds the visible To and Cc, removes duplicates and the caller, never uses Bcc, and falls back to the caller. It defaults an omitted subject to `Re:` or `Fwd:` without repeating the prefix. A direct forward copies original parts and uses the caller's new body.

`Sending.Queue` writes `In-Reply-To` and carries up to 50 prior references plus the original message ID. The web composer sends the saved draft with the delay chosen in Mail settings: 0, 5, 10, 20 or 30 seconds. A positive delay offers an Undo countdown. `Compose` tracks the returned submission and reports success only when it is delivered; see [Delay or undo a send](../undo-a-send/README.md).

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [compose.ts](../../../../web/src/app/core/compose.ts) · [settings-mail.ts](../../../../web/src/app/settings-mail/settings-mail.ts)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-023` | `L1-004` | The direct send API must derive reply headers and copy forwarded attachments from an accessible original. |
| `L2-044` | `L1-007` | The composer must prepare replies and forwards and distinguish pending mail from confirmed delivery. |

**Acceptance criteria** · [L2-023](../../../specs/L2.md#l2-023-replies-and-forwarding-through-the-api) · [L2-044](../../../specs/L2.md#l2-044-respond-and-follow-delivery) · [Design index](../../README.md)

## Diagrams

### System context

The reader chooses a particular message or responds to the latest one in a conversation.

![System context for reply or forward a message](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser prepares editable content. The service resolves reply references within the signed-in mailbox.

![Containers for reply or forward a message](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The direct send path derives omitted fields on the server. Browser replies pass through the draft route.

![Components for reply or forward a message](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`MessageView` invokes `Compose` with a selected message. `SendRequest` identifies an original for a direct API call.

![Class structure for reply or forward a message](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Reply to visible participants

The browser applies the recipient rules before the writer edits the message.

![Behaviour — Reply to visible participants for reply or forward a message](diagrams/sequence-reply-to-visible-participants.png)

[PlantUML source](diagrams/sequence-reply-to-visible-participants.puml)

### Behaviour — Forward editable file copies

An unavailable file leaves the composer open with a warning so the writer can replace it.

![Behaviour — Forward editable file copies for reply or forward a message](diagrams/sequence-forward-editable-file-copies.png)

[PlantUML source](diagrams/sequence-forward-editable-file-copies.puml)
