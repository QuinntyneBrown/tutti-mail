# Navigate and act by keyboard

## Overview

A shortcut maps a key or short key sequence to an action. The command palette is a searchable dialog of available actions. Both operate on the current mailbox selection or open message.

## Description

`AppShell.key` handles Control or Command with K before the single-key preference check. The palette and help dialog retain focus until dismissal. Escape closes the active interaction. From the mail view it
returns from an open conversation to the list, or clears the selection and cursor; from a settings page it opens Inbox. The shell leaves ordinary typing to inputs, editable content and the composer. The composer handles Control or Command with Enter for Send.

`shortcut` maps J and K, and the Down and Up arrows (from the list or from nowhere, so that they still scroll
elsewhere), to movement within list bounds, X to toggling selection and Enter to opening the first target or the newest row.
Enter on a focused link or button activates that control. Shift with an arrow leaves the cursor alone. G starts a 1.5-second window for I, S, T, D or A to open Inbox, Starred, Sent, Drafts or All mail. Slash focuses search, C starts a draft and the question mark opens help.

When a shortcut moves the cursor, `AppShell` updates the view within the key handler.
`MessageList` focuses the new row's link so another key can use it immediately. If the list has
to render an off-screen row first, it scrolls to it and focuses it after rendering, provided the
cursor still points there. Fetching the conversation in advance never holds up the move.
The [large-mailbox budget](../../../specs/L2.md#l2-069-browser-interaction-and-scrolling-budgets)
allows 100 ms for the first move and 150 ms for the archived row to start leaving.

`Ui` uses the selected rows, then the cursor, then the open conversation. E archives, the number sign bins, the exclamation mark reports spam, U toggles read, S toggles star, L opens labels and Z invokes Undo. With rows but no target, E, #, !, U, S, L or X first points at the first row and acts when
pressed again. In a conversation R, A and F open reply, reply all and forward.

When archiving from the reading pane, the cursor can move ahead of the address bar. A second
archive follows the new cursor even if the first navigation has yet to finish. Rows already
leaving the list cannot be the next target. At 75 rem or wider, the reader follows the next available
conversation, or the previous one at the end. With no neighbour or on a narrow screen it closes.

Undo is available immediately. It waits for the changed message IDs before posting the inverse
to `/api/v1/actions`. In the same view, the store restores the rows alongside new arrivals.
After the inverse and refresh, `Ui.returnTo` focuses the restored row and reopens it in an active
reader only if the cursor and focus have stayed put. A refused action restores the same view's
previous rows and reports the error. A failed inverse reports the failure and refreshes from the server.

In the composer, Shift with Control or Command and A opens the file picker.

The shortcut sheet shows `KEY_SHEET` in three groups: Move, Act, and Write and find.

`Commands.available` supplies actions for the current context, listed under “Actions”, and places under “Go to”.
`Palette` filters them by title, adds “Search all mail for …” once something is typed, and runs the highlighted
choice. Up and Down wrap and typing resets the highlight. Tab and Shift+Tab stay inside either
dialog. Escape cancels. Enter closes the palette and returns focus before dispatching the choice.
Only owners see People. Reply actions require an open conversation and filing actions require
non-draft targets. A mailbox change uses the same `MailStore.act` and account checks as a toolbar action.

**Implementation** · [shortcuts.ts](../../../../web/src/app/app-shell/shortcuts.ts) · [app-shell.ts](../../../../web/src/app/app-shell/app-shell.ts) · [composer.ts](../../../../web/src/app/composer/composer.ts) · [palette.ts](../../../../web/src/app/palette/palette.ts)

**Related checks** · [keyboard.spec.ts](../../../../e2e/tests/keyboard.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-048` | `L1-008` | The app must offer keyboard shortcuts without intercepting ordinary editing. |
| `L2-049` | `L1-008` | People must be able to discover commands and use dialogs without leaving the keyboard. |

**Acceptance criteria** · [L2-048](../../../specs/L2.md#l2-048-keyboard-navigation-and-actions) · [L2-049](../../../specs/L2.md#l2-049-command-palette-and-shortcut-help) · [Design index](../../README.md)

## Diagrams

### System context

The keyboard user can reach an action by name even with single-key shortcuts disabled.

![System context for navigate and act by keyboard](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

Selection and focus stay local. Commands that change mail use the account API.

![Containers for navigate and act by keyboard](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The shell handles shortcuts and the palette lists commands. Both delegate mailbox actions through the same client state.

![Components for navigate and act by keyboard](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`AppShell` uses `Ui` for targets. `Commands` and `Palette` expose those actions by name.

![Class structure for navigate and act by keyboard](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Use a mail shortcut

Ordinary text entry consumes letter keys. With nothing pointed at, the first press only points at a row.

![Behaviour — Use a mail shortcut for navigate and act by keyboard](diagrams/sequence-use-a-mail-shortcut.png)

[PlantUML source](diagrams/sequence-use-a-mail-shortcut.puml)

### Behaviour — Choose a command

The palette shortcut works independently of the single-key setting. Escape leaves mail unchanged.

![Behaviour — Choose a command for navigate and act by keyboard](diagrams/sequence-choose-a-command.png)

[PlantUML source](diagrams/sequence-choose-a-command.puml)
