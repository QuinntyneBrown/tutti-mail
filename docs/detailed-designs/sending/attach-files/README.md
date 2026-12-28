# Attach and download files

## Overview

An upload is a file held for one writer before delivery. An inline picture is an image that appears in the message body. A content ID connects that image to its position in the text.

## Description

`Composer` accepts selected and dropped files and lists them as attachments, pictures included. Only a pasted picture, or one chosen with Insert image, goes into the editor, and only as PNG, JPEG, GIF or WebP. `Compose.addFiles` limits the combined file bytes to 25 MiB. Pending or failed uploads block sending, and the composer says what to do. An addition that would pass the limit is named and skipped.

`POST /api/v1/attachments` accepts a multipart `file` and returns 201 with its ID, name, media type, size and content ID. A request without a file returns 400; a file over the message limit returns 413. `Attachments.Upload` stores bytes under a generated name. `Mime.SafeName` strips path components and controls from the display name; a name of only dots becomes `attachment`. The inline flag requests a content ID.

`Attachments.Read` checks ownership of an upload or the presence of the delivered message in the account. The endpoint sends bytes as an attachment with `nosniff` and a sandbox policy.

Removing a file in the composer only takes it out of the draft: the web app does not call `DELETE`. `DeleteUpload`, at `DELETE /api/v1/attachments/{id}`, removes an unused upload at once. It returns 409 `in_use` for one held by a draft or pending submission. Maintenance removes unused uploads older than 24 hours. After delivery, readers retrieve parts from the stored message.

**Implementation** · [Attachments.cs](../../../../server/src/TuttiMail.Server/Mail/Attachments.cs) · [MailEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/MailEndpoints.cs) · [Mime.cs](../../../../server/src/TuttiMail.Server/Mail/Mime.cs) · [Housekeeping.cs](../../../../server/src/TuttiMail.Server/Mail/Housekeeping.cs) · [compose.ts](../../../../web/src/app/core/compose.ts) · [composer.ts](../../../../web/src/app/composer/composer.ts)

**Related checks** · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs) · [editor-html.spec.ts](../../../../web/src/app/composer/editor-html.spec.ts) · [writing.spec.ts](../../../../e2e/tests/writing.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-026` | `L1-005` | Files must stay bound to their uploader or delivered message and download as inert data. |
| `L2-043` | `L1-007` | The browser must distinguish downloadable files from inline images and show upload failures before sending. |

**Acceptance criteria** · [L2-026](../../../specs/L2.md#l2-026-attachment-access-and-lifetime) · [L2-043](../../../specs/L2.md#l2-043-files-and-inline-pictures-in-the-composer) · [Design index](../../README.md)

## Diagrams

### System context

Writers choose whether a picture belongs in the text or in the file list.

![System context for attach and download files](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The app previews an inline picture locally. The service holds unsent bytes apart from delivered messages.

![Containers for attach and download files](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The attachment handler checks ownership before reading either storage location.

![Components for attach and download files](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`AttachmentInfo` identifies each upload independently of its display name. `Mime` supplies name handling.

![Class structure for attach and download files](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Insert an inline picture

The editor inserts the local preview after the upload returns its content ID.

![Behaviour — Insert an inline picture for attach and download files](diagrams/sequence-insert-an-inline-picture.png)

[PlantUML source](diagrams/sequence-insert-an-inline-picture.puml)

### Behaviour — Download or remove a file

Delivery changes where the reader finds the bytes. A draft reference prevents early deletion of an upload.

![Behaviour — Download or remove a file for attach and download files](diagrams/sequence-download-or-remove-a-file.png)

[PlantUML source](diagrams/sequence-download-or-remove-a-file.puml)
