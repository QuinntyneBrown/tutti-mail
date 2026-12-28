# Submit mail over SMTP

## Overview

Simple Mail Transfer Protocol (SMTP) lets a program or appliance submit a message. The envelope supplies delivery addresses separately from the headers that appear in the message. A second, optional listener accepts reports from devices that lack sign-in support.

## Description

Before sign-in, the submission listener limits buffered input to 64 KiB. If an unfinished
command exceeds that limit, the service closes the connection. The test client keeps the
stream it used to write, since the connection can close before the write returns. It still
requires an end of stream or a connection error within ten seconds. A timeout fails the check.

`SmtpService` uses SmtpServer to run the listeners. The submission port defaults to 587. STARTTLS upgrades the connection to encrypted transport before the server advertises authentication. Until then it offers no AUTH and takes no mail. `AuthenticateAsync` accepts an account address and a matching app token with `mail.send` through PLAIN or LOGIN, including .NET `SmtpClient` with `EnableSsl`. A password, another account’s address or a token without that scope fails. A failed sign-in is written to the audit history and counted by `RateLimiter`. The [shared limit](../../accounts/authorize-apps/README.md#description) counts failures across password, bearer and SMTP authentication, grouping IPv6 by /64. The tenth failure in 60 seconds triggers 421 and disconnect. Blocked SMTP attempts get 421 until the 60-second block expires.

MAIL checks declared size before `Current` rechecks the token. A revoked token at MAIL gets 530 and disconnects. DATA rechecks after the size and line-ending checks. A revoked token there also gets 530. `SaveAsync` returns the reply from the exception, so this path does not rely on disconnect to prevent delivery. The envelope sender and the From, Sender, Resent-From and Resent-Sender mailboxes have to agree with the account, or the answer is 553. `CanDeliverToAsync` rejects invalid recipients with 550. A refusal marks the transaction so that DATA cannot deliver to a subset: it gets 554.

After ruling out a refused recipient, `Save` checks size and line endings (bare CR or LF gets 554), then the submission credential. `Mime.Parse` limits nesting to 30 MIME levels and three address-group levels. Extraction visits at most 500 leaf parts. The message needs exactly one From mailbox (553). To, Cc and Bcc must be local (550). `Sending.LocalRecipients` resolves the full envelope. More than the configured number of distinct recipients (default 100) gets 550.

`Save` clears Bcc and Resent-Bcc. `Outbox.Accept` checks the re-encoded message, including attachments, before storage. It records the signed-in token name and keeps a Sent copy for that account. `MaxMessageBytes` defaults to 25 MiB (26,214,400 bytes). Oversize declarations, DATA or encoded mail get 552. The service’s size diagnostic names the configured limit. Storage failure gets temporary 452. After malformed or deeply nested mail the service remains available to the next client.

The device listener defaults to off. It rejects an envelope sender or From address that belongs to an account (553) and a recipient outside the domain or without an account (550). The first local recipient holds the submission. The sender receives no Sent copy.

**Implementation** · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs) · [SmtpService.cs](../../../../server/src/TuttiMail.Server/Smtp/SmtpService.cs) · [ServerOptions.cs](../../../../server/src/TuttiMail.Server/ServerOptions.cs) · [Mime.cs](../../../../server/src/TuttiMail.Server/Mail/Mime.cs) · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs) · [SecurityTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SecurityTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-013` | `L1-003` | The service must slow repeated guesses for one account and block excessive failures from one client address. |
| `L2-016` | `L1-004` | A send must target at least one local account and respect the configurable recipient limit. |
| `L2-017` | `L1-004` | Authenticated submissions must use the authenticated account as sender and reject invalid headers. |
| `L2-018` | `L1-004` | Programs must be able to submit mail with STARTTLS and a matching send token. |
| `L2-019` | `L1-004` | An explicitly enabled device listener must accept local delivery without permitting devices to impersonate accounts. |
| `L2-020` | `L1-004` | The service must bound encoded message size and MIME processing. |

**Acceptance criteria** · [L2-013](../../../specs/L2.md#l2-013-shared-sign-in-limits) · [L2-016](../../../specs/L2.md#l2-016-validate-the-entire-recipient-list) · [L2-017](../../../specs/L2.md#l2-017-sender-and-header-validation) · [L2-018](../../../specs/L2.md#l2-018-authenticated-smtp-submission) · [L2-019](../../../specs/L2.md#l2-019-optional-device-mail) · [L2-020](../../../specs/L2.md#l2-020-message-and-mime-limits) · [Design index](../../README.md)

## Diagrams

### System context

The operator configures the device with a submission address and, on the normal port, an app token.

![System context for submit mail over smtp](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The same service accepts both SMTP listeners and stores accepted messages locally.

![Containers for submit mail over smtp](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`SmtpService` controls the conversation with the client and counts failed sign-ins with `RateLimiter`. `Outbox` takes over after the final checks.

![Components for submit mail over smtp](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`SmtpService` resolves a token to an `Identity` and passes an `Outgoing` message to `Outbox`.

![Class structure for submit mail over smtp](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Authenticate and submit

Only the encrypted connection offers sign-in. A revoked credential stops the next transaction even on the same connection. A refused message leaves the service ready for the next one.

![Behaviour — Authenticate and submit for submit mail over smtp](diagrams/sequence-authenticate-and-submit.png)

[PlantUML source](diagrams/sequence-authenticate-and-submit.puml)

### Behaviour — Reject a partial submission

A refusal remains in the transaction even if the client continues to DATA.

![Behaviour — Reject a partial submission for submit mail over smtp](diagrams/sequence-reject-a-partial-submission.png)

[PlantUML source](diagrams/sequence-reject-a-partial-submission.puml)

### Behaviour — Receive an appliance report

The optional listener gives the device no account identity and creates no sender copy.

![Behaviour — Receive an appliance report for submit mail over smtp](diagrams/sequence-receive-an-appliance-report.png)

[PlantUML source](diagrams/sequence-receive-an-appliance-report.puml)
