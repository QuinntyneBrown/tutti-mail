# Change profile and mail preferences

## Overview

A profile combines the display name and signature with preferences for reading and sending. A partial update changes only the supplied fields. Other browsers receive a signal to reload their copy.

## Description

`SettingsProfile` saves the name and signature. `SettingsAppearance` updates theme, density and conversation grouping. `SettingsMail` offers undo delays of 0, 5, 10, 20 and 30 seconds. The API accepts any integer from 0 through 30. It also holds the time zone and the single-key shortcut switch. Each choice on Appearance and Mail saves as it changes; only Profile has a Save button.

A new account starts with the system theme, comfortable density, conversations and shortcuts on, notifications off, a 10 second undo delay and the UTC time zone. After web setup or sign-in, `SessionStore` replaces UTC with the browser's IANA time zone when the account is still on UTC and the browser reports another supported zone.

`SessionStore.update` sends `PATCH /api/v1/account`. `AccountStore.Update` validates the name, signature, time zone and choices before merging the settings. The transaction writes the account and an `account.updated` event, and signals `EventHub` so open streams reload the updated account. A display name has 1 to 100 characters on one line. A blank, longer or multi-line name, a signature over 4,000
characters, an unsupported theme, density or time zone, or a delay outside 0 to 30 returns 400 and changes
nothing. The address is not part of the update.

`Theme` saves an explicit light or dark choice locally, and `theme.js` applies it before the next paint. System mode clears that override so the page follows the device scheme. `AppShell` applies the account density, moves keyboard focus to main content from **Skip to mail**, and marks the header and main content inert while the mobile drawer is open. Light and dark tokens meet WCAG 2.2 AA contrast, and reduced motion follows the device preference independently, removing a leaving row without waiting for the 220 ms exit animation.

**Implementation** · [Models.cs](../../../../server/src/TuttiMail.Server/Accounts/Models.cs) · [AccountStore.cs](../../../../server/src/TuttiMail.Server/Accounts/AccountStore.cs) · [session.ts](../../../../web/src/app/core/session.ts) · [settings-profile.ts](../../../../web/src/app/settings-profile/settings-profile.ts) · [theme.ts](../../../../web/src/app/core/theme.ts) · [settings-appearance.html](../../../../web/src/app/settings-appearance/settings-appearance.html) · [_base.scss](../../../../web/src/styles/_base.scss)

**Related checks** · [design.test.mjs](../../../../tests/design.test.mjs) · [every-page.spec.ts](../../../../e2e/tests/every-page.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-008` | `L1-002` | A signed-in person must be able to update individual preferences without losing the others. |
| `L2-047` | `L1-008` | The app must support system, light and dark themes, compact and comfortable density, keyboard focus and reduced motion. |

**Acceptance criteria** · [L2-008](../../../specs/L2.md#l2-008-profile-and-mail-preferences) · [L2-047](../../../specs/L2.md#l2-047-accessible-themes-and-motion) · [Design index](../../README.md)

## Diagrams

### System context

People change how mail looks and how long a draft waits before delivery.

![System context for change profile and mail preferences](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The server retains the account preference across devices. The browser also remembers an explicit theme for startup.

![Containers for change profile and mail preferences](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The API receives only changed fields. The response supplies the merged profile.

![Components for change profile and mail preferences](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`AccountChange` carries an optional `SettingsUpdate`. The account holds a complete `Settings` value.

![Class structure for change profile and mail preferences](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Save one preference

An invalid setting fails before the service changes the saved profile.

![Behaviour — Save one preference for change profile and mail preferences](diagrams/sequence-save-one-preference.png)

[PlantUML source](diagrams/sequence-save-one-preference.puml)

### Behaviour — Restore the theme

On a reload, the remembered theme paints first. The saved settings then apply; a system theme removes the override.

![Behaviour — Restore the theme for change profile and mail preferences](diagrams/sequence-restore-the-theme.png)

[PlantUML source](diagrams/sequence-restore-the-theme.puml)
