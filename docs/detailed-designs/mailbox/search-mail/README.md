# Search local mail

## Overview

Search narrows the current account's mail by words, phrases, dates and message properties. An operator is a prefix such as `from:` that limits a term to one field. A suggestion completes the last word without losing preceding terms.

## Description

`Topbar.type` waits 80 ms and ignores replies for superseded input. `Mailbox.Suggestions` completes the last word with operators, up to five people as `from:` and up to five personal labels as `label:`, keeping the words before it. It also offers up to five distinct subjects from the caller's mail outside Spam and Bin. A subject must contain the whole typed text and replaces it. An empty last word yields none. The top bar shows at most twelve choices.

Arrow keys and Enter select a suggestion. A trailing colon leaves the field ready for a value. `Ui.search` puts a complete query in the route. Returning from a thread restores that query. Clear returns to Inbox.

`Filter.For` builds a parameterized database filter. SQLite's FTS5 full-text index matches word prefixes and quoted phrases. Literal substring checks handle punctuation and emoji alone. All terms apply together. Unknown operators count as text. Queries over 500 characters fail with 400.

Address, subject, attachment, label, read and star filters operate on the caller's copy. Inline images alone do not count as attachments. The account time zone sets inclusive `after:` and exclusive `before:` day boundaries. Spam and Bin require explicit selection. The performance fixture checks three searches against a 500 ms target within five attempts.

**Implementation** · [Search.cs](../../../../server/src/TuttiMail.Server/Mail/Search.cs) · [Outbox.cs](../../../../server/src/TuttiMail.Server/Mail/Outbox.cs) · [Mailbox.cs](../../../../server/src/TuttiMail.Server/Mail/Mailbox.cs) · [topbar.ts](../../../../web/src/app/topbar/topbar.ts) · [ui.ts](../../../../web/src/app/core/ui.ts)

**Related checks** · [MailTests.cs](../../../../server/tests/TuttiMail.Server.Tests/MailTests.cs) · [walking-path.spec.ts](../../../../e2e/tests/walking-path.spec.ts) · [PerformanceTests.cs](../../../../server/tests/TuttiMail.Server.Tests/PerformanceTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-035` | `L1-006` | Search must combine terms within one account and respect visible recipients and local dates. |
| `L2-036` | `L1-006` | Search suggestions must draw from local people, personal labels and visible subjects. |
| `L2-039` | `L1-007` | The search box must support suggestions, keyboard selection and links back to the same results. |
| `L2-068` | `L1-011` | The service must meet the repository's query budget on a seeded 50,000-message mailbox. |

**Acceptance criteria** · [L2-035](../../../specs/L2.md#l2-035-search-terms-and-filters) · [L2-036](../../../specs/L2.md#l2-036-search-suggestions) · [L2-039](../../../specs/L2.md#l2-039-search-from-the-top-bar) · [L2-068](../../../specs/L2.md#l2-068-server-response-budget) · [Design index](../../README.md)

## Diagrams

### System context

The reader can combine words and mailbox state in a single query.

![System context for search local mail](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

Suggestions and results use the signed-in account's data. The browser retains the submitted query in its route.

![Containers for search local mail](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`Mailbox` looks up suggestions separately from the indexed filter used for the result page.

![Components for search local mail](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`Topbar` selects a `Suggestion`. The list path passes the query to `Filter.For`.

![Class structure for search local mail](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Complete a search term

A later edit supersedes an earlier suggestion request.

![Behaviour — Complete a search term for search local mail](diagrams/sequence-complete-a-search-term.png)

[PlantUML source](diagrams/sequence-complete-a-search-term.puml)

### Behaviour — Run and revisit a search

The result page applies every condition to the same account. A return from the reader restores the query.

![Behaviour — Run and revisit a search for search local mail](diagrams/sequence-run-and-revisit-a-search.png)

[PlantUML source](diagrams/sequence-run-and-revisit-a-search.puml)
