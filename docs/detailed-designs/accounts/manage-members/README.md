# Manage household members

## Overview

A member has a private mailbox in the household domain. The owner administers accounts through People. The audit is a time-ordered record of access and administrative changes.

The owner can reset access without gaining a route to read another person's entries. The directory exposes enabled names and addresses to mail clients.

## Description

`PeoplePage` requests accounts and the latest 30 audit entries together. People shows no pager. The route guard redirects members to Inbox. `Access.Administrator` independently checks the session and owner role on the server.

`AccountStore.Create` checks the lowercase local part and display name, then enforces unique addresses. `Mailbox.Directory` returns at most 20 enabled matches in address order. Renaming changes only the display name.

`Administer` deletes sessions on disable or password reset. `Delete` removes the account's search rows and events along with its data. Both operations protect the owner from losing the administrative account.

Each person has a Manage menu. A member's offers Rename, Reset password, Disable and Delete account. A disabled member's offers Enable in place of Disable. The owner's offers Rename only: the owner cannot be disabled or deleted, and changes their own password in Profile. Disabling and enabling apply at once. Deleting asks once.

Add a person, Rename, Reset password and Delete are dialogs. A refused request stays in its dialog with the server's message. A password shorter than 10 characters is refused before sending. A successful change closes the dialog, reports it in a toast and reloads People. A failed load is reported in a toast.

`AccountStore.Audit` records actions separately after the change. `ReadAudit` pages backwards by sequence. Maintenance retains the latest 10,000 records.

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

The owner receives a conflict for a duplicate address. A new account enters the directory under the configured domain.

![Behaviour — Add a member for manage household members](diagrams/sequence-add-a-member.png)

[PlantUML source](diagrams/sequence-add-a-member.puml)

### Behaviour — Change access and review activity

A disabled member loses existing sessions. The owner can still see when the change occurred.

![Behaviour — Change access and review activity for manage household members](diagrams/sequence-change-access-and-review-activity.png)

[PlantUML source](diagrams/sequence-change-access-and-review-activity.puml)
