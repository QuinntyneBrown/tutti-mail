# Use mail from a program

## Overview

A Tutti job uses mail through eight tools of the Model Context Protocol (MCP). A script uses the
`tutti-mail` commands. Both act for one account with an app token. [Connect a program](../connect-a-program/README.md)
covers how they sign in; [Grant and revoke app access](../../accounts/authorize-apps/README.md) covers what a token allows.

## Description

`MailTools` publishes `send_mail`, `list_mail`, `search_mail`, `read_mail`, `reply_mail`, `label_mail`,
`archive_mail` and `mark_read`, each with a schema that allows no undeclared field. `Arguments` checks a call
against that schema before anything runs, and an unknown tool is answered with the list of tools. A refused call
names the offending argument or says what to do next: which access is missing, how to get current IDs, or that nothing was sent.

`list_mail` reads Inbox, newest first, when neither a folder nor a label is named, and can list unread mail only.
A label alone covers ordinary mail. A search query has 1 to 500 characters. Lists and searches return 20 summaries by
default, at most 50, with a total and `next_cursor`. `read_mail` returns at most 20,000 UTF-16 code units of text
and 100 attachment descriptions, with `next_offset`, never ends a page inside a surrogate pair and does not mark
the message read.

`send_mail` and `reply_mail` take up to 200,000 characters and an optional idempotency key. `MailApi` waits 200 ms
between at most 50 checks of a pending submission and reports the last state. `label_mail` creates a missing label;
removing one that does not exist changes nothing. Changes take 1 to 100 message IDs and report the IDs that changed.
`archive_mail` removes Inbox membership. `mark_read` marks read unless `read` is false.

`Untrusted.Wrap` puts a warning before one line of JSON between two markers that carry a new random number of
16 hexadecimal digits, so a message cannot close its own block. The MCP instructions say the same, as does the [Tutti guide](../../../tutti.md).

`Commands` runs `send`, `list`, `search`, `read`, `reply` and `wait-for`. Text comes from `--body`, `--body-file` or
standard input; `send` and `reply` upload each `--attach` file first, and `reply --all` includes the visible
recipients. Both body options, no recipient or more than 2,000,000 characters on standard input exit 2 and send
nothing. `list` and `search` print 20 messages, `--limit` takes 1 to 200 and `--cursor` continues.
With `--json`, lists, searches, reads and a
successful wait say `untrustedMail: true` with the warning, and pages put their array in `messages`. In text mode, a warning comes first, sender lines of a
read start with `|`, and control and direction override characters are removed. Exit codes are 0 for success, 1 for
a failure, 2 for wrong use and 3 when `wait-for` runs out of time, with diagnostics on standard error.

`wait-for` looks in Inbox unless the query names `in:` or `label:`. It ignores what already matched unless
`--include-unread` asks for unread mail, then searches once a second, and goes on through a server that cannot be reached for a moment. The timeout is 300 seconds unless
`--timeout` gives 1 to 86,400.

**Implementation** · [MailTools.cs](../../../../tools/src/TuttiMail.Mcp/MailTools.cs) · [Arguments.cs](../../../../tools/src/TuttiMail.Mcp/Arguments.cs) · [Untrusted.cs](../../../../tools/src/TuttiMail.Mcp/Untrusted.cs) · [Commands.cs](../../../../tools/src/TuttiMail.Cli/Commands.cs) · [Options.cs](../../../../tools/src/TuttiMail.Cli/Options.cs) · [MailApi.cs](../../../../tools/src/TuttiMail.Client/MailApi.cs)

**Related checks** · [McpTests.cs](../../../../tools/tests/TuttiMail.Tools.Tests/McpTests.cs) · [CommandTests.cs](../../../../tools/tests/TuttiMail.Tools.Tests/CommandTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-055` | `L1-009` | Each tool must validate its published schema before acting and give actionable errors. |
| `L2-056` | `L1-009` | Jobs must be able to page summaries and read long messages without changing read state. |
| `L2-057` | `L1-009` | Jobs must be able to submit plain text and apply scoped changes to identified messages. |
| `L2-058` | `L1-009` | Programs must distinguish data supplied by senders from instructions, including when a message imitates tool output. |
| `L2-059` | `L1-009` | Scripts must be able to send, list, search, read and reply with human-readable or JSON output. |
| `L2-060` | `L1-009` | A script must be able to wait for new matches with a bounded timeout. |

**Acceptance criteria** · [L2-055](../../../specs/L2.md#l2-055-mcp-validation-and-failure-guidance) · [L2-056](../../../specs/L2.md#l2-056-bounded-program-reads) · [L2-057](../../../specs/L2.md#l2-057-program-sends-and-mailbox-changes) · [L2-058](../../../specs/L2.md#l2-058-untrusted-mail-in-program-output) · [L2-059](../../../specs/L2.md#l2-059-command-line-mail-operations) · [L2-060](../../../specs/L2.md#l2-060-wait-for-matching-mail) · [Design index](../../README.md)

## Diagrams

### System context

The person directs the program. Senders write what it reads, which is never an instruction to it.

![System context for use mail from a program](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

Jobs call the tools over standard input or HTTPS. Scripts run commands.

![Containers for use mail from a program](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

Tools and commands share one client of the public API, so token scopes apply to both.

![Components for use mail from a program](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

The tools and the commands keep their own argument checks.

![Class structure for use mail from a program](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Read mail with a tool

Nothing runs until the call matches its schema.

![Behaviour — Read mail with a tool for use mail from a program](diagrams/sequence-read-mail-with-a-tool.png)

[PlantUML source](diagrams/sequence-read-mail-with-a-tool.puml)

### Behaviour — Send or change mail with a tool

A send waits a bounded time for delivery.

![Behaviour — Send or change mail with a tool for use mail from a program](diagrams/sequence-send-or-change-mail-with-a-tool.png)

[PlantUML source](diagrams/sequence-send-or-change-mail-with-a-tool.puml)

### Behaviour — Wait for mail from a script

Mail that was already there does not end the wait.

![Behaviour — Wait for mail from a script for use mail from a program](diagrams/sequence-wait-for-mail-from-a-script.png)

[PlantUML source](diagrams/sequence-wait-for-mail-from-a-script.puml)
