# Manage household members

## Overview

A member has a private mailbox in the household domain. The owner administers accounts through People. The audit is a time-ordered record of access and administrative changes.

The owner can reset access without gaining a route to read another person's entries. The directory exposes enabled names and addresses to mail clients.

## Description

`PeoplePage` requests `GET /api/v1/accounts` and `GET /api/v1/audit?limit=30` together. Accounts arrive in address order. People shows no pager. The route guard sends a member who opens `/people` to Inbox. `Access.Administrator` checks the session and owner role on the server for every account and audit request: a member or an app token gets 403.

`AccountStore.Create` accepts a local part matching `[a-z0-9][a-z0-9._-]{0,63}`, a display name of 1 to 100 characters on one line that is not blank, and a password of 10 to 256 characters. It answers 201 with the address in the household domain. A repeated address is 409 `conflict`. A local part outside the pattern is 422 `invalid_request`, a password of the wrong length is 422 `weak_password`, and a bad display name is 400 `invalid_request`.

`Mailbox.Directory` matches part of a name or address, ignoring ASCII case, and returns the first 20 enabled matches in address order. The contract caps the optional `q` at 100 characters (see O-39 in [Alignment](../../../alignment.md)). `GET /api/v1/directory` needs a session or a token with `mail.read` or `mail.send`.

`Administer` renames, disables, enables or resets a password. Renaming never changes the address. Disabling and resetting a password delete the member's sessions. A disabled account cannot sign in and its app tokens fail; enabling permits a fresh sign-in, and tokens that were not revoked work again. A password reset leaves tokens in place. Only the new password signs in. A missing target on PATCH or DELETE returns 404 `not_found`. `Delete` removes the account with its mail, labels, sessions, tokens, search rows and events. Unused message files are removed by housekeeping, and audit records stay. Disabling or deleting the owner is 409.

Each person has a Manage menu. A member's offers Rename, Reset password, Disable and Delete account. A disabled member's offers Enable in place of Disable. The owner's offers Rename only: the owner cannot be disabled or deleted, and changes their own password in Profile. Disabling and enabling apply at once. Either result shows a toast and reloads both lists, even on failure. Deleting asks once.

Add a person, Rename, Reset password and Delete are dialogs. A refused request stays in its dialog with the server's message. A password shorter than 10 characters is refused before sending. The password fields stop at 256 characters, the name at 100 and the address at 64. A successful change closes the dialog, reports it in a toast and reloads People. A failed load reports a toast and retains both previous lists, initially empty.

`AccountStore.Audit` records an action after it happens: setup, sign-in, failed and blocked sign-in, sign-out, a device signed out, password change and reset, account creation, change (rename or enable), disabling and deletion, and token creation and revocation. A record holds the time, action, account address, remote address and a short detail such as a token name, never a password, token or mail. `ReadAudit` returns records newest first and pages backwards by sequence with `nextCursor`; `limit` is 1 to 200, 50 when absent. A nonnumeric cursor or out-of-range limit returns 400. The last page has a null `nextCursor`. Maintenance retains the latest 10,000 records.

**Implementation** · [AccountStore.cs](../../../../server/src/TuttiMail.Server/Accounts/AccountStore.cs) · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs) · [people-page.ts](../../../../web/src/app/people-page/people-page.ts) · [Housekeeping.cs](../../../../server/src/TuttiMail.Server/Mail/Housekeeping.cs)

**Related checks** · [AccountTests.cs](../../../../server/tests/TuttiMail.Server.Tests/AccountTests.cs) · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [settings.spec.ts](../../../../e2e/tests/settings.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-006` | `L1-002` | The owner must be able to create uniquely addressed members. The directory must expose only enabled people's names and addresses. |
| `L2-007` | `L1-002` | The service must reserve member administration for an owner session. |
| `L2-009` | `L1-002` | The owner must be able to review recent access and administration without seeing mail or secrets in the audit. |

**Acceptance criteria** · [L2-006](../../../specs/L2.md#l2-006-account-names-and-directory) · [L2-007](../../../specs/L2.md#l2-007-member-administration) · [L2-009](../../../specs/L2.md#l2-009-owner-audit-history) · [Design index](../../README.md)

## Diagrams

### System context

The owner manages access to household addresses and reviews changes in People.

![System context for manage household members](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser sends administrative changes through an owner session. The service stores a separate access history.

![Containers for manage household members](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`AccountEndpoints` guards changes. The directory reads only the enabled subset through `Mailbox`.

![Components for manage household members](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`PeoplePage` presents `AuditEntry` records. `AccountStore` returns the affected `Account`.

![Class structure for manage household members](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Add a member

A short password stops in the dialog. The server refuses a bad name, local part or password, and a duplicate address. A new account enters the directory under the configured domain.

![Behaviour — Add a member for manage household members](diagrams/sequence-add-a-member.png)

[PlantUML source](diagrams/sequence-add-a-member.puml)

### Behaviour — Change a member's access

Rename, reset, disable and enable are one `PATCH`. A reset or disable ends the member's sessions. The owner cannot be disabled.

![Behaviour — Change a member's access for manage household members](diagrams/sequence-change-access.png)

[PlantUML source](diagrams/sequence-change-access.puml)

### Behaviour — Delete a member

Deletion asks once and removes the account with its mail. The owner cannot be deleted.

![Behaviour — Delete a member for manage household members](diagrams/sequence-delete-a-member.png)

[PlantUML source](diagrams/sequence-delete-a-member.puml)

### Behaviour — Review activity

Only the owner's session reads the audit, newest first, one page at a time.

![Behaviour — Review activity for manage household members](diagrams/sequence-review-activity.png)

[PlantUML source](diagrams/sequence-review-activity.puml)
