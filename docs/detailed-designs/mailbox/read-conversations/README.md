# Read a conversation safely

## Overview

A conversation collects a chain of replies for one account. Each message can contain text, formatted HTML and files. A sandboxed frame is a separate browser document that limits what the sender's markup can do inside the reader.

## Description

`Threads.open` loads the thread oldest first. The app marks unread entries read. With more than two messages, the earlier read ones start collapsed and show a snippet that expands them; the latest is open. Marking the open row unread returns to the list. Outside Spam, Bin and search results, the reader leaves out messages that are in Spam or Bin, unless that would leave none. A load that takes longer than 150 ms shows placeholders;
a failed load shows the reason and Try again. `MessageView` shows download links, the original message action and an accessible program indicator when an app token supplied a name.

`Mailbox.Frame` retrieves the account's message. `HtmlCleaner.Clean` removes active markup and external resources. It replaces embedded PNG, JPEG, GIF and WebP images with their data and reports blocked content; an unresolved image reference fetches nothing. It accepts absolute HTTP, HTTPS and mail links, shows their destinations and opens them with `noopener noreferrer nofollow`. Relative and unsupported links lose their target.

The parser declines input over 2,097,152 characters, more than 20,000 opening angle brackets or depth over 200. The frame falls back to escaped text. Its policy starts with `default-src 'none'` and allows data images and inline styles. The frame has a title that names the sender, sends no referrer and grants neither scripts nor same-origin access.

**Implementation** · [thread.ts](../../../../web/src/app/thread/thread.ts) · [ui.ts](../../../../web/src/app/core/ui.ts) · [message.html](../../../../web/src/app/message/message.html) · [via-mark.html](../../../../web/src/app/via-mark/via-mark.html) · [HtmlCleaner.cs](../../../../server/src/TuttiMail.Server/Mail/HtmlCleaner.cs) · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs) · [MailEndpoints.cs](../../../../server/src/TuttiMail.Server/Api/MailEndpoints.cs)

**Related checks** · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs) · [reading-safely.spec.ts](../../../../e2e/tests/reading-safely.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-040` | `L1-007` | The reading pane must show the conversation, its origin and available downloads. |
| `L2-041` | `L1-007` | The server and browser must prevent active or remote sender content from running or loading. |

**Acceptance criteria** · [L2-040](../../../specs/L2.md#l2-040-read-conversations-and-identify-programs) · [L2-041](../../../specs/L2.md#l2-041-isolate-sender-html) · [Design index](../../README.md)

## Diagrams

### System context

The reader can inspect messages and files without allowing sender markup to control the mailbox.

![System context for read a conversation safely](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The service reads local message bytes. The browser confines formatted content to a separate document.

![Containers for read a conversation safely](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The thread endpoint supplies message data. A separate frame request passes through `HtmlCleaner`.

![Components for read a conversation safely](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`Mailbox` returns a conversation for navigation and uses `CleanHtml` when constructing an individual frame.

![Class structure for read a conversation safely](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Open and expand a thread

An app name identifies program submissions. Mail from a browser leaves that indicator absent.

![Behaviour — Open and expand a thread for read a conversation safely](diagrams/sequence-open-and-expand-a-thread.png)

[PlantUML source](diagrams/sequence-open-and-expand-a-thread.puml)

### Behaviour — Render formatted mail

The service rejects excessive markup before the browser receives a document. The frame policy also constrains permitted HTML.

![Behaviour — Render formatted mail for read a conversation safely](diagrams/sequence-render-formatted-mail.png)

[PlantUML source](diagrams/sequence-render-formatted-mail.puml)
