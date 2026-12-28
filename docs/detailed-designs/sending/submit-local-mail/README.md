# Submit a local message

## Overview

A submission is a request to deliver one message to a set of local accounts. The envelope contains the delivery addresses. The visible headers contain only the recipients the sender discloses.

## Description

`MailEndpoints` requires a session or an app token with `mail.send` at `POST /api/v1/send`. A token that replies to or forwards a message also needs `mail.read`, and its name is kept with the mail it sends. `Sending.Send` takes the sender from the authenticated account. Unknown request fields fail binding. `CheckSubject` rejects CR, LF, NUL and subjects longer than 998 characters.

`LocalRecipients` removes duplicates without regard to case, in To, Cc and Bcc order. The default limit is 100 distinct recipients. An outside domain or missing account rejects the whole message with 422 and the offending addresses.

`Sending.Queue` builds MIME, the format for combining message text, markup and files. `Outbox.Accept` checks the encoded size before writing. The default ceiling is 25 MiB. The API returns 413 for oversize content.

`Mime` limits parsing to 30 MIME levels and three address-group levels. Part extraction visits at most 500 leaves. These limits also apply when the server reads SMTP mail.

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [SmtpService.cs](../../../../server/src/TuttiMail.Server/Smtp/SmtpService.cs) · [Mime.cs](../../../../server/src/TuttiMail.Server/Mail/Mime.cs) · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-016` | `L1-004` | A send must target at least one local account and respect the configurable recipient limit. |
| `L2-017` | `L1-004` | Authenticated submissions must use the authenticated account as sender and reject invalid headers. |
| `L2-020` | `L1-004` | The service must bound encoded message size and MIME processing. |

**Acceptance criteria** · [L2-016](../../../specs/L2.md#l2-016-validate-the-entire-recipient-list) · [L2-017](../../../specs/L2.md#l2-017-sender-and-header-validation) · [L2-020](../../../specs/L2.md#l2-020-message-and-mime-limits) · [Design index](../../README.md)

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
