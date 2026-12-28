# Write and recover a draft

## Overview

A draft is an unfinished message that follows its author across signed-in devices. Its revision is a number that identifies the last saved edit. It prevents one browser from silently replacing another browser's work.

## Description

`RecipientField` suggests up to six local people and expands bare names with the household domain. `Composer` starts with the account signature. The editor keeps formatted and plain text. A signature alone does not create a draft. A new message starts with To focused and offers Cc and Bcc. Discarding deletes the saved draft.

`Compose.changed` keeps a browser copy when storage permits. A 600 ms pause schedules a save. `Compose.save` serializes requests. `Sending.Save` accepts incomplete addresses, cleans HTML and checks the ownership of referenced uploads and replies.

`POST /api/v1/drafts` creates revision 1. A PUT compares the supplied revision in the write transaction, and sending a draft compares it too. A stale revision returns 409, keeps the newer draft and sends nothing. The composer suspends autosave until the person keeps a separate copy or loads the other version. Drafts lists the most recently updated first. A discarded draft returns 404 to a later read.

`Connection` triggers a retry when service resumes. `Compose.restore` recovers addresses, subject, body and reply reference after reload. The local copy excludes file contents. A completed save without further edits or sign-out clears the recovery data.

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [compose.ts](../../../../web/src/app/core/compose.ts) · [composer.html](../../../../web/src/app/composer/composer.html) · [recipient-field.ts](../../../../web/src/app/recipient-field/recipient-field.ts) · [composer.ts](../../../../web/src/app/composer/composer.ts) · [connection.ts](../../../../web/src/app/core/connection.ts)

**Related checks** · [DraftTests.cs](../../../../server/tests/TuttiMail.Server.Tests/DraftTests.cs) · [writing.spec.ts](../../../../e2e/tests/writing.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-024` | `L1-005` | Drafts must preserve work across sessions while allowing incomplete addresses during editing. |
| `L2-025` | `L1-005` | Draft changes and sends must check the revision before replacing or submitting saved work. |
| `L2-042` | `L1-007` | The composer must help people address, format and correct a message before submission. |
| `L2-051` | `L1-008` | The app must retain unsaved words locally when browser storage is available and retry saving when the server returns. |

**Acceptance criteria** · [L2-024](../../../specs/L2.md#l2-024-save-and-resume-drafts) · [L2-025](../../../specs/L2.md#l2-025-conflicting-edits) · [L2-042](../../../specs/L2.md#l2-042-address-and-compose-messages) · [L2-051](../../../specs/L2.md#l2-051-recover-interrupted-writing) · [Design index](../../README.md)

## Diagrams

### System context

The writer can resume saved work from a second browser and preserve a conflicting edit separately.

![System context for write and recover a draft](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser holds unsaved words locally. Only a successful API write makes a revision available to another device.

![Containers for write and recover a draft](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`Compose` controls save timing. `Sending` checks the base revision in the account's draft collection.

![Components for write and recover a draft](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`Draft` pairs `DraftContent` with an ID and revision. `Composer` passes changes to the shared `Compose` service.

![Class structure for write and recover a draft](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Save while writing

An address can remain incomplete during a save. The latest confirmed revision becomes the base for the next write.

![Behaviour — Save while writing for write and recover a draft](diagrams/sequence-save-while-writing.png)

[PlantUML source](diagrams/sequence-save-while-writing.puml)

### Behaviour — Resolve competing edits

The decision belongs to the writer. Both choices preserve the newer server revision.

![Behaviour — Resolve competing edits for write and recover a draft](diagrams/sequence-resolve-competing-edits.png)

[PlantUML source](diagrams/sequence-resolve-competing-edits.puml)

### Behaviour — Recover after an outage

The local recovery copy holds unsent content. Reconnection retries the save without starting delivery.

![Behaviour — Recover after an outage for write and recover a draft](diagrams/sequence-recover-after-an-outage.png)

[PlantUML source](diagrams/sequence-recover-after-an-outage.puml)
