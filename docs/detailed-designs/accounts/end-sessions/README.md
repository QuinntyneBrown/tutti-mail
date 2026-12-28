# End access on other devices

## Overview

A device in Profile represents one browser session. Ending a session signs out its tabs. Changing a password through Profile keeps the session that submitted the change.

## Description

`SettingsProfile` loads `GET /api/v1/sessions`. `AccountStore.Sessions` orders active records by last use and flags the requesting session. Device descriptions derive from the recorded browser user agent.

`EndSession` scopes deletion to the current account; an unknown ID, or one of another account, returns 404. The route checks the current password through `RateLimiter`, like a sign-in; `ChangePassword` then commits the new hash with removal of the other sessions. A wrong current password returns 422 and leaves every session intact; the dialog says so.
It counts as a failed sign-in: after ten within 60 seconds from one source, the route answers 429 with
`Retry-After` before it checks the password. The block lasts 60 seconds. A new password outside 10 to 256 characters returns 422
`weak_password`.

Profile signs another device out at once. **Sign out here** also acts at once, without a confirmation: `DELETE /api/v1/session` clears the cookie.

`EventHub.Signal` wakes open streams. `EventStream` closes a stream whose credential no longer resolves. `LiveEvents` rechecks the session after a healthy connection check. A 401 clears the tab and opens
Sign in. Explicit sign-out also broadcasts to sibling tabs.

**Implementation** · [settings-profile.ts](../../../../web/src/app/settings-profile/settings-profile.ts) · [session.ts](../../../../web/src/app/core/session.ts) · [events.ts](../../../../web/src/app/core/events.ts)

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
