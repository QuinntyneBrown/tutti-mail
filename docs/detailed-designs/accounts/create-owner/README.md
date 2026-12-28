# Create the first owner

## Overview

The owner manages the household accounts. The domain is the part of every address after the at sign. The first setup chooses both the owner and the domain.

Only a browser on the server computer can claim the first account. A remote browser receives directions for completing setup locally.

## Description

`Setup` reads `canSetUp` and proposes `home.arpa`. `SessionStore.create` submits the form to `POST /api/v1/setup`. The endpoint checks the actual peer even when a client skips the form.

`AccountStore.SetUp` trims and lowercases the domain and checks the address, display name and password. The name before
the at sign has 1 to 64 of `a-z 0-9 . _ -` and starts with a letter or digit, or the answer is 422 `invalid_request`. A
display name has 1 to 100 characters on one line, or the answer is 400. A password has 10 to 256 characters,
or the answer is 422 `weak_password`. It hashes the password before entering the write transaction. The transaction rechecks the account count before inserting the domain and owner.

`AccountEndpoints` records setup and starts the owner session. The app reloads setup details and displays the network URL, SMTP port with STARTTLS and authority fingerprint before opening Inbox.

A refused request keeps the form and shows why above it. A domain without a dot or with an empty label returns 400,
and setup stays available. A second setup request returns 409 `already_set_up`; the page says “This server is already
set up. Sign in instead.” and offers no link to Sign in.

**Implementation** · [AccountEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/AccountEndpoints.cs) · [setup.ts](../../../../web/src/app/setup/setup.ts)

**Related checks** · [AccountTests.cs](../../../../server/tests/TuttiMail.Server.Tests/AccountTests.cs) · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-005` | `L1-002` | Setup must create exactly one owner and show how to reach the server. |

**Acceptance criteria** · [L2-005](../../../specs/L2.md#l2-005-first-run-on-the-server-computer) · [Design index](../../README.md)

## Diagrams

### System context

The person at the server establishes the household address space.

![System context for create the first owner](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The setup page sends one creation request. The database determines which concurrent request wins.

![Containers for create the first owner](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The server checks locality at the route and uniqueness inside the account write.

![Components for create the first owner](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`SetupRequest` carries the proposed values. `AccountStore` returns the new `Account` to the session code.

![Class structure for create the first owner](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Claim the first account

A bad domain is refused before anything is stored. A second local request encounters the account count inside the
same transaction as the insert.

![Behaviour — Claim the first account for create the first owner](diagrams/sequence-claim-the-first-account.png)

[PlantUML source](diagrams/sequence-claim-the-first-account.puml)

### Behaviour — Redirect a remote visitor

A direct request from another computer encounters the same restriction as the browser form.

![Behaviour — Redirect a remote visitor for create the first owner](diagrams/sequence-redirect-a-remote-visitor.png)

[PlantUML source](diagrams/sequence-redirect-a-remote-visitor.puml)
