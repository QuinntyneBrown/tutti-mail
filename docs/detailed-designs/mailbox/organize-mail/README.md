# Organize and remove mail

## Overview

A system folder collects mail in a particular state. Archive removes Inbox membership. A personal label groups entries without moving them. A bulk action applies the same change to a selection of messages or conversations.

## Description

`LabelStore` loads folder counts and creates, edits and removes personal labels. `Mailbox.SaveLabel` checks the name and palette. Names occupy 1 to 60 characters after trimming and exclude control characters and double quotes. Duplicate and reserved names conflict regardless of case. Renaming preserves the ID. Deletion removes associations and preserves mail.
Changing or deleting a label the account does not have returns 404.

`LabelDialog` opens from the toolbar or with `l` and lists the personal labels for what is selected. A box is
ticked when every selected conversation has the label, mixed when only some have it, and empty otherwise. Choosing
a ticked box applies `removeLabel` to the
whole selection, and a mixed or empty box applies `addLabel` to it, at once, so there is nothing to submit. Manage labels opens the Labels
page, which creates, renames, recolours and deletes labels and asks before deleting one.

`MailStore.act` updates visible rows immediately. The browser fixture allows 150 ms for archive feedback. `Mailbox.Apply` checks the action, the 1,000-entry limit on each ID array (else 400) and the session requirement for `deleteForever` (else 403), then resolves targets, personal label (else 404) and Spam or Bin eligibility for `deleteForever` (else 400) in one write transaction; a refused request changes nothing. Overlapping targets produce a single list of changed message IDs. Undo waits for that list before sending the inverse action. Rejection restores the active view.

Undo and its live event can each request the first page. A response for the current view can restore the
row while a later request is still pending. Once a newer response has updated the view, an older one cannot
replace it. After the read, `Ui.returnTo` returns the cursor and open pane to the restored row if the reader
has stayed in place.

Star and read state survive archiving. Restoring a binned spam entry exposes it in Spam again. Moving to Inbox clears both states. Permanent deletion requires a session, else 403, and an entry in Spam or Bin, else 400. It offers no Undo.
Some actions change with the list. Bin has Restore and Delete for good where other lists have Archive and Bin.
Spam has Not spam where other lists have Report spam, and its rows offer it in place of Archive. Drafts offers
only Discard, which deletes the draft and offers no Undo. In populated Bin and Spam views, `MessageList` asks the person to confirm
Empty in the toolbar. Empty processes up to 200 messages per request, stops on error and refreshes the active folder list either way.

`Housekeeping` removes copies that have spent more than 30 days in Spam or Bin. Deletion removes the account's search result and leaves other accounts' entries intact. Draft counts come from the draft collection.

**Implementation** · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs) · [Housekeeping.cs](../../../../server/src/TuttiMail.Server/Mail/Housekeeping.cs) · [labels-page.ts](../../../../web/src/app/labels-page/labels-page.ts) · [label-dialog.ts](../../../../web/src/app/label-dialog/label-dialog.ts) · [mail.ts](../../../../web/src/app/core/mail.ts) · [message-list.html](../../../../web/src/app/message-list/message-list.html) · [virtual.ts](../../../../web/src/app/message-list/virtual.ts)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [settings.spec.ts](../../../../e2e/tests/settings.spec.ts) · [keyboard.spec.ts](../../../../e2e/tests/keyboard.spec.ts) · [performance.spec.ts](../../../../e2e/tests/performance.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-032` | `L1-006` | Folder membership, read state and retention must apply to an account's own entry. |
| `L2-033` | `L1-006` | People must be able to organize messages with named, colored labels without affecting the mail itself. |
| `L2-034` | `L1-006` | A bulk request must report exactly which message entries changed so the app can undo the operation. |
| `L2-069` | `L1-011` | The browser must bound rendered rows and respond to input before slow network actions complete. |

**Acceptance criteria** · [L2-032](../../../specs/L2.md#l2-032-system-folders-and-retention) · [L2-033](../../../specs/L2.md#l2-033-personal-labels) · [L2-034](../../../specs/L2.md#l2-034-atomic-bulk-actions) · [L2-069](../../../specs/L2.md#l2-069-browser-interaction-and-scrolling-budgets) · [Design index](../../README.md)

## Diagrams

### System context

The owner can group, move and remove copies within one mailbox.

![System context for organize and remove mail](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser can show a tentative result while the service determines exactly which entries changed.

![Containers for organize and remove mail](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`Mailbox` owns label and entry changes. `Housekeeping` removes expired entries from the database itself.

![Components for organize and remove mail](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`ActionRequest` can identify messages, conversations and a label. `Label` carries the two counts shown in navigation.

![Class structure for organize and remove mail](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Edit a personal label

Changing a label's display properties preserves its associations.

![Behaviour — Edit a personal label for organize and remove mail](diagrams/sequence-edit-a-personal-label.png)

[PlantUML source](diagrams/sequence-edit-a-personal-label.puml)

### Behaviour — Archive and undo

An early Undo waits for the server's changed IDs. A rejected archive rolls back the tentative display.

![Behaviour — Archive and undo for organize and remove mail](diagrams/sequence-archive-and-undo.png)

[PlantUML source](diagrams/sequence-archive-and-undo.puml)

### Behaviour — Empty a folder

Each request makes permanent changes to one batch. An error prevents the next request.

![Behaviour — Empty a folder for organize and remove mail](diagrams/sequence-empty-a-folder.png)

[PlantUML source](diagrams/sequence-empty-a-folder.puml)
