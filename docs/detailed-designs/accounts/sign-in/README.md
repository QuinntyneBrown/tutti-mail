# Sign in to web mail

## Overview

A session lets a browser act for one account after sign-in. A private cookie identifies that session. A separate cross-site request forgery (CSRF) token protects requests that change data.

## Description

`SignIn.submit` trims the address and adds the configured domain to a bare local part. `AccountEndpoints` looks up the address. `Passwords.Verify` performs Argon2id work even for a missing account.

`RateLimiter` shares a source-address failure window across passwords, app tokens and SMTP. Ten failures in 60 seconds block that address for 60 seconds. After three password failures, the account delay starts at 100 ms and doubles up to 4 seconds.

`AccountStore.StartSession` stores the cookie secret's hash. The initial expiry is 30 days. `SignedIn` returns the CSRF value and sets a Secure, HttpOnly, SameSite Strict cookie.

`Authentication.UseCallers` rejects a foreign Origin on unsafe requests. A session change also requires the matching `X-CSRF-Token`. A supplied Authorization header takes precedence over the cookie.

**Implementation** · [Passwords.cs](../../../../server/src/TuttiMail.Server/Accounts/Passwords.cs) · [AccountEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/AccountEndpoints.cs) · [sign-in.ts](../../../../web/src/app/sign-in/sign-in.ts) · [Access.cs](../../../../server/src/TuttiMail.Server/Api/Access.cs) · [AccountStore.cs](../../../../server/src/TuttiMail.Server/Accounts/AccountStore.cs) · [RateLimiter.cs](../../../../server/src/TuttiMail.Server/Accounts/RateLimiter.cs) · [SmtpService.cs](../../../../server/src/TuttiMail.Server/Smtp/SmtpService.cs)

**Related checks** · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts) · [AccountTests.cs](../../../../server/tests/TuttiMail.Server.Tests/AccountTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-010` | `L1-003` | Sign-in must protect stored passwords and avoid revealing whether an account exists. |
| `L2-011` | `L1-003` | A browser session must require a secret cookie and protect state changes against cross-site requests. |
| `L2-013` | `L1-003` | The service must slow repeated guesses for one account and block excessive failures from one client address. |

**Acceptance criteria** · [L2-010](../../../specs/L2.md#l2-010-password-sign-in) · [L2-011](../../../specs/L2.md#l2-011-sessions-and-request-integrity) · [L2-013](../../../specs/L2.md#l2-013-shared-sign-in-limits) · [Design index](../../README.md)

## Diagrams

### System context

The person proves control of an account before the browser can read its mailbox.

![System context for sign in to web mail](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The app holds the CSRF value. The browser manages the session cookie independently.

![Containers for sign in to web mail](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The limiter checks the source before password verification. Session checks also apply to later requests.

![Components for sign in to web mail](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`AccountStore` creates `NewSession` only after the endpoint accepts the password check.

![Class structure for sign in to web mail](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Verify credentials

A rejected attempt gives the same response for an unknown address and a wrong password.

![Behaviour — Verify credentials for sign in to web mail](diagrams/sequence-verify-credentials.png)

[PlantUML source](diagrams/sequence-verify-credentials.puml)

### Behaviour — Authorize a browser change

The origin and session token checks precede the account update.

![Behaviour — Authorize a browser change for sign in to web mail](diagrams/sequence-authorize-a-browser-change.png)

[PlantUML source](diagrams/sequence-authorize-a-browser-change.puml)
