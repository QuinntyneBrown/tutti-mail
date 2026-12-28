# Adapt the mailbox to the screen

## Overview

The mailbox shares one navigation area, list, reader and message editor across screen sizes. A drawer temporarily covers the page. A rail keeps compact navigation visible. A reading pane shows a conversation alongside the list when space permits.

## Description

`AppShell` derives its page, reading, writing and density states from the route, `Threads`, `Compose` and `SessionStore`. `Theme` applies the account preference or follows the device. The skip link calls `skip` to focus the main content. The open drawer makes the header and main area inert.

At 360 to 767 pixels the drawer replaces fixed navigation. Reading replaces the list, writing fills the screen and settings tabs scroll within their row. At 768 to 1199 pixels a rail remains, settings links wrap and the editor can float or expand.

From 1200 pixels a populated Inbox can show navigation, list and reader together. A view with nothing in it, such as an empty folder
or a search with no results, hides the reading pane at every width that has one, so the list has the room. Minimizing and restoring the editor keeps the draft in `Compose`. Reduced motion removes the 220 ms wait for a departing row.

Browser checks cover breakpoint edges through 1920 pixels in both themes. Accessibility checks exercise the configured WCAG 2.2 A and AA rules at 360 and 1280 pixels. Contrast checks also cover the design colors.

The phone composer slides up as a unit. The [recipient check](../../../../e2e/tests/polish.spec.ts)
reads the centers of the To label and first chip in one frame so the slide cannot change their relative position.

The component gallery gives each variant and state a link in each theme. Its
[rendering tests](../../../../web/projects/components/gallery/src/app/app.spec.ts)
take one component at a time from the registry. Each test checks that the story list is
nonempty and unique, opens each address and looks for the named heading and rendered content.
The five-second test timeout applies independently to each component, so adding a component
does not consume another's time.

**Implementation** · [app-shell.scss](../../../../web/src/app/app-shell/app-shell.scss) · [sidebar.scss](../../../../web/src/app/sidebar/sidebar.scss) · [settings.scss](../../../../web/src/app/settings/settings.scss) · [composer.ts](../../../../web/src/app/composer/composer.ts) · [theme.ts](../../../../web/src/app/core/theme.ts) · [settings-appearance.html](../../../../web/src/app/settings-appearance/settings-appearance.html) · [_base.scss](../../../../web/src/styles/_base.scss)

**Related checks** · [every-page.spec.ts](../../../../e2e/tests/every-page.spec.ts) · [design.test.mjs](../../../../tests/design.test.mjs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-046` | `L1-008` | All web flows must adapt from 360 to 1920 CSS pixels. Use a 16 px root size for the following viewport checks. |
| `L2-047` | `L1-008` | The app must support system, light and dark themes, compact and comfortable density, keyboard focus and reduced motion. |

**Acceptance criteria** · [L2-046](../../../specs/L2.md#l2-046-responsive-mailbox-and-settings) · [L2-047](../../../specs/L2.md#l2-047-accessible-themes-and-motion) · [Design index](../../README.md)

## Diagrams

### System context

The reader can continue composing while the available space changes.

![System context for adapt the mailbox to the screen](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser decides which panes fit using the same account and conversation data at every width.

![Containers for adapt the mailbox to the screen](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`AppShell` combines the current route with account density and reading state. The server returns the same thread for each layout.

![Components for adapt the mailbox to the screen](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

The shell observes the open thread and composer independently. A change of layout preserves the editor's state.

![Class structure for adapt the mailbox to the screen](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Open mail at different widths

The same conversation can take the list's place or occupy the adjacent pane.

![Behaviour — Open mail at different widths for adapt the mailbox to the screen](diagrams/sequence-open-mail-at-different-widths.png)

[PlantUML source](diagrams/sequence-open-mail-at-different-widths.puml)

### Behaviour — Apply preferences and move focus

The saved preference supplies density and theme. Focus changes stay inside the browser.

![Behaviour — Apply preferences and move focus for adapt the mailbox to the screen](diagrams/sequence-apply-preferences-and-move-focus.png)

[PlantUML source](diagrams/sequence-apply-preferences-and-move-focus.puml)
