# End access on other devices

## Overview

A device in Profile represents one browser session. Ending a session signs out its tabs. Changing a password through Profile keeps the session that submitted the change.

## Description

`SettingsProfile` loads `GET /api/v1/sessions`. `AccountStore.Sessions` orders active records by last use and flags the requesting session. Each `SessionInfo` includes its `createdAt`, `lastSeenAt` and recorded browser `userAgent`, from which Profile derives the device description.

`EndSession` scopes deletion to the current account; an unknown ID, or one of another account, returns 404. On deletion, `AccountEndpoints` writes a `session_ended` audit record and `SettingsProfile` reloads `GET /api/v1/sessions`.

Before sending `PUT /api/v1/account/password`, `SettingsProfile` refuses a new password shorter than 10 characters locally. On the server, `AccountEndpoints` rejects a missing current password or one over 256 characters with 422 before calling `RateLimiter.AttemptAsync`. `RateLimiter` shares one source counter across password sign-in, password change, bearer tokens and SMTP (`L2-013`), grouping IPv6 clients by `/64` prefix: ten failures within 60 seconds block that source for 60 seconds and return 429 `too_many_attempts` with a rounded-up `Retry-After` header before checking credentials. After three consecutive failures for one account within 15 minutes, `RateLimiter` delays the next check for that account by 100 ms, doubling on each further failure up to 4 seconds, and clears the account's failure count on a valid check.

`Passwords.Verify` derives an Argon2id hash with the stored salt and compares it in fixed time (`L2-010`). A wrong current password returns 422 and leaves every session intact. When the current password matches, `AccountStore.ChangePassword` validates the new password with `Passwords.Check` (10 to 256 characters, otherwise 422 `weak_password`), hashes it with Argon2id and a fresh 16-byte salt (`Passwords.Hash`, so two accounts with the same password never share a stored value), updates the hash and removes every other session of the account in one transaction while keeping the submitting session, and `AccountEndpoints` writes a `password_changed` audit record. `SettingsProfile` closes the dialog and reloads `GET /api/v1/sessions`.

Profile signs another device out at once. **Sign out here** also acts at once, without a confirmation: `DELETE /api/v1/session` deletes the current session row, writes a `signout` audit record, clears `tmail_session` and sets `tmail_signed_out` so local auto sign-in does not immediately reopen the account.

`EventHub.Signal` wakes open streams after any session removal or password change. `EventStream` closes a stream whose session cookie or bearer token no longer resolves. `LiveEvents` rechecks `GET /api/v1/session` after a healthy connection check; a 401 clears the tab and opens Sign in. Explicit sign-out also broadcasts to sibling tabs.

**Implementation** · [AccountEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/AccountEndpoints.cs) · [AccountStore.cs](../../../../server/src/TuttiMail.Server/Accounts/AccountStore.cs) · [Passwords.cs](../../../../server/src/TuttiMail.Server/Accounts/Passwords.cs) · [RateLimiter.cs](../../../../server/src/TuttiMail.Server/Accounts/RateLimiter.cs) · [EventStream.cs](../../../../server/src/TuttiMail.Server/Api/EventStream.cs) · [settings-profile.ts](../../../../web/src/app/settings-profile/settings-profile.ts) · [session.ts](../../../../web/src/app/core/session.ts) · [events.ts](../../../../web/src/app/core/events.ts)

**Related checks** · [AccountTests.cs](../../../../server/tests/TuttiMail.Server.Tests/AccountTests.cs) · [settings.spec.ts](../../../../e2e/tests/settings.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-010` | `L1-003` | Sign-in must protect stored passwords and avoid revealing whether an account exists. |
| `L2-012` | `L1-003` | People must be able to review active sessions and end access from other devices. |
| `L2-013` | `L1-003` | The service must slow repeated guesses for one account and block excessive failures from one client address. |

**Acceptance criteria** · [L2-010](../../../specs/L2.md#l2-010-password-sign-in) · [L2-012](../../../specs/L2.md#l2-012-end-access-on-one-or-more-devices) · [L2-013](../../../specs/L2.md#l2-013-shared-sign-in-limits) · [Design index](../../README.md)

## Diagrams

### System context

The account holder can remove a lost device without interrupting the current browser.

![System context for end access on other devices](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The service keeps session records centrally, so ending access takes effect across devices.

![Containers for end access on other devices](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

A session change wakes event readers. Each reader checks its own credential again.

![Components for end access on other devices](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`SettingsProfile` lists `SessionInfo` entries. `AccountStore` signals `EventHub` after deletion.

![Class structure for end access on other devices](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — End a device session

A session ID from another account cannot select a row for deletion.

![Behaviour — End a device session for end access on other devices](diagrams/sequence-end-a-device-session.png)

[PlantUML source](diagrams/sequence-end-a-device-session.puml)

### Behaviour — Sign out here

Tabs of one browser share the session cookie, so signing out in one returns all of them to Sign in.

![Behaviour — Sign out here for end access on other devices](diagrams/sequence-sign-out-here.png)

[PlantUML source](diagrams/sequence-sign-out-here.puml)

### Behaviour — Replace the password

A blocked source, a wrong current password or a weak new password leaves every active device in place.

![Behaviour — Replace the password for end access on other devices](diagrams/sequence-replace-the-password.png)

[PlantUML source](diagrams/sequence-replace-the-password.puml)
