# Grant and revoke app access

## Overview

An app token is a secret that lets one program act for an account. Its scopes describe the allowed operations. The account holder can revoke one program while leaving other programs connected.

## Description

A signed-in person can list, create and revoke tokens only for their account. Missing credentials return 401. A valid bearer token gets 403 even with every grant. POST and DELETE also require the session’s `X-CSRF-Token` (403 `csrf` on mismatch).

`AppsPage` requests a nonblank name of up to 60 characters and a distinct set of scopes. `AccountStore.CreateToken` refuses a blank name, one over 60 characters or with a control character, and a repeated, unknown or empty access list with 400. Otherwise the API returns 201 with metadata and a `tmail_` secret from 32 random bytes. Lists expose metadata and last use. Only the hash supports lookup. `FindToken` records first use and updates last use when more than 60 seconds have passed since the recorded use.

The Connected apps page lists each active token with its name, access and last use, newest first, all on one
page, and says when there are none. New token asks for the name and access, with Read and Send ticked. A blank
name or no access shows a message in the dialog and creates nothing, and so does a refused request. On success
the page shows the secret once, offers Copy and reloads the list. Closing that dialog leaves only metadata.
Revoke asks once for the selected ID. Cancel changes nothing. The shipped page closes the confirmation,
sends DELETE, reports success or failure in a toast and reloads the list either way. A failed list load
also produces a toast. See [O-26](../../../alignment.md#open-items) for differences in the previews. Connection help links to the page.

`Authentication` resolves the token and checks `Access` metadata. Read covers messages, conversations, downloads, search suggestions and events. Send covers submission, sending a draft, checking a submission and undo. Modify covers labels, actions (read state among them) and drafts, but not sending one. Direct replies and forwards also require read access to the original. Uploading or removing an unused file takes send or modify, the directory takes read or send, and listing labels takes read or modify.

`Caller.Id` limits lookup to one mailbox. A missing scope produces 403. Another account's private message, thread, draft or attachment produces 404 `not_found`, for the owner too. Even a fully scoped token cannot administer accounts, settings, sessions or tokens, or delete mail permanently. A disabled account's tokens do not work. `GET /api/v1/me` returns the account, credential kind, scopes and token name. For a session the kind is `session`, all scopes apply and the token name is null. For a bearer the kind is `token` and only its grants apply. A wrong token is written to the audit history and counts towards the shared sign-in limit. Creating and revoking a token are both written to the audit history.

`RateLimiter` counts password failures (including wrong current passwords during changes), bearer failures and SMTP sign-in failures together. IPv6 addresses in one /64 share a source. Ten failures within 60 seconds start a 60-second block. During it HTTPS authentication attempts return 429 `too_many_attempts` with the remaining seconds rounded up in `Retry-After`. SMTP authentication returns 421. Valid credentials work again after expiry.

For an unblocked source, three consecutive password failures for the account delay the next verification within 15 minutes by 100 ms. Each further failure doubles the delay up to four seconds. Success resets it. SMTP also uses `AttemptAsync`. Bearer lookup checks the source block without applying the account delay.

`RevokeToken` sets a timestamp and signals the account. Another account's token, an unknown one or one already revoked produces 404 `not_found`. Success returns 204. The next lookup excludes the token, so the next request gets 401. The signal wakes an open event stream, which looks the token up again and closes.

**Implementation** · [AccountStore.cs](../../../../server/src/TuttiMail.Server/Accounts/AccountStore.cs) · [apps-page.ts](../../../../web/src/app/apps-page/apps-page.ts) · [Access.cs](../../../../server/src/TuttiMail.Server/Api/Access.cs) · [EventStream.cs](../../../../server/src/TuttiMail.Server/Api/EventStream.cs) · [MailEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/MailEndpoints.cs) · [Sending.cs](../../../../server/src/TuttiMail.Server/Mail/Sending.cs)

**Related checks** · [settings.spec.ts](../../../../e2e/tests/settings.spec.ts) · [EventTests.cs](../../../../server/tests/TuttiMail.Server.Tests/EventTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [ContractTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContractTests.cs) · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-013` | `L1-003` | The service must slow repeated guesses for one account and block excessive failures from one client address. |
| `L2-014` | `L1-003` | A signed-in person must be able to issue a separate, revocable secret for each app. |
| `L2-015` | `L1-003` | Authorization must restrict each operation to the caller's account and permissions. |

**Acceptance criteria** · [L2-013](../../../specs/L2.md#l2-013-shared-sign-in-limits) · [L2-014](../../../specs/L2.md#l2-014-app-token-lifecycle) · [L2-015](../../../specs/L2.md#l2-015-scope-and-mailbox-boundaries) · [Design index](../../README.md)

## Diagrams

### System context

An account holder grants a named program only the operations it uses.

![System context for grant and revoke app access](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The Apps page receives the secret once. Subsequent visits retrieve the grants and usage metadata.

![Containers for grant and revoke app access](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`AccountEndpoints` manages tokens through a session. `Authentication` checks the bearer credential on program requests, under `RateLimiter`. `EventStream` closes a revoked program's stream.

![Components for grant and revoke app access](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

The stored token metadata and the resolved `Identity` serve different callers. `Caller` exposes the effective grants.

![Class structure for grant and revoke app access](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Issue and use a token

The list and both changes need a signed-in session. The program gets the issued secret from its operator. Mail access depends on the requested operation.

![Behaviour — Issue and use a token for grant and revoke app access](diagrams/sequence-issue-and-use-a-token.png)

[PlantUML source](diagrams/sequence-issue-and-use-a-token.puml)

### Behaviour — Revoke a program

Revocation affects both new calls and readers already waiting for changes.

![Behaviour — Revoke a program for grant and revoke app access](diagrams/sequence-revoke-a-program.png)

[PlantUML source](diagrams/sequence-revoke-a-program.puml)
