# Submit a local message

## Overview

A submission is a request to deliver one message to a set of local accounts. The envelope contains the delivery addresses. The visible headers contain only the recipients the sender discloses.

## Description

`MailEndpoints` requires a session or an app token with `mail.send` at `POST /api/v1/send`; a token without it gets 403. A token that replies to or forwards a message also needs `mail.read`, or gets 403, and its name is kept with the mail it sends. The service checks read permission before looking up the original in the caller’s mailbox. A missing or foreign original returns 404 `not_found` even for the server owner. `Sending.Send` takes the sender's address and display name from the authenticated account. A `from` field or any other undeclared field returns 400. So does a subject with CR, LF or NUL or over 998 characters, and a recipient with a control character. Nothing is queued.

`LocalRecipients` removes duplicates without regard to case, in To, Cc and Bcc order. No recipient returns 400. The default limit is 100 distinct recipients; more returns 422 `too_large`. An outside domain returns 422 `not_local_domain`, and a missing account returns 422 `unknown_recipient`. Each names the domain and offending addresses, and nobody receives the message.

`Sending.Queue` builds MIME, the format for combining message text, markup and files. `Outbox.Accept` checks the encoded size including attachments before writing the file and recording the submission. The API returns 202 only after acceptance. The default ceiling is 25 MiB (26,214,400 bytes), set by `MaxMessageBytes`. Oversize content returns 413 `too_large`, and the message names the limit.

`Mime` limits parsing to 30 MIME levels and three address-group levels. Part extraction visits at most 500 leaves. These limits also apply when the server reads SMTP mail.

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [SmtpService.cs](../../../../server/src/TuttiMail.Server/Smtp/SmtpService.cs) · [Mime.cs](../../../../server/src/TuttiMail.Server/Mail/Mime.cs) · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-015` | `L1-003` | Authorization must restrict each operation to the caller's account and permissions. |
| `L2-016` | `L1-004` | A send must target at least one local account and respect the configurable recipient limit. |
| `L2-017` | `L1-004` | Authenticated submissions must use the authenticated account as sender and reject invalid headers. |
| `L2-020` | `L1-004` | The service must bound encoded message size and MIME processing. |

**Acceptance criteria** · [L2-015](../../../specs/L2.md#l2-015-scope-and-mailbox-boundaries) · [L2-016](../../../specs/L2.md#l2-016-validate-the-entire-recipient-list) · [L2-017](../../../specs/L2.md#l2-017-sender-and-header-validation) · [L2-020](../../../specs/L2.md#l2-020-message-and-mime-limits) · [Design index](../../README.md)

## Diagrams

### System context

A local program submits the whole envelope in a single operation.

![System context for submit a local message](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The client supplies recipients and content. The service derives the sender from the caller and checks local records.

![Containers for submit a local message](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`Sending` resolves the intended accounts before `Outbox` accepts the encoded bytes.

![Components for submit a local message](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`SendRequest` contains caller input. `Outgoing` combines the resolved sender, envelope and MIME body.

![Class structure for submit a local message](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Validate and submit

The byte limit applies after encoding, including attachment overhead.

![Behaviour — Validate and submit for submit a local message](diagrams/sequence-validate-and-submit.png)

[PlantUML source](diagrams/sequence-validate-and-submit.puml)

### Behaviour — Refuse a mixed envelope

An invalid recipient prevents delivery to the valid local addresses in the same request.

![Behaviour — Refuse a mixed envelope for submit a local message](diagrams/sequence-refuse-a-mixed-envelope.png)

[PlantUML source](diagrams/sequence-refuse-a-mixed-envelope.puml)
