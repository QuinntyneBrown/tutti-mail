# Connect a program

## Overview

A Tutti job or a script uses mail through an app token. It can start the `tutti-mail` program, which
serves the Model Context Protocol (MCP) tools over standard input and output, or call the server's
`/mcp` address over HTTPS. Connection help shows both, with what a program needs to trust the server.

## Description

`ConnectPage` offers the `tutti-mail mcp` command and its variables, the server's `/mcp` address, the
SMTP host and port with STARTTLS, and the authority download and fingerprint.

`MailApi.FromEnvironment` reads `TMAIL_URL`, `TMAIL_TOKEN` and `TMAIL_CA_FILE`. It refuses a missing
setting or a plain HTTP address before sending the token, and the command exits 1. Its handler uses no proxy, redirect or
cookie. An authority file changes whom the client trusts; certificate checks stay on, so a
wrong host name, an unreadable certificate file or an untrusted chain fails. `Program`
refuses a token given as an argument with exit code 2 and does not repeat it.

`StdioServer` requests `/api/v1/me` before it serves tools, so a wrong address, certificate or token
is reported on standard error at once. `McpEndpoint` is stateless. Each request carries its own
bearer token, a browser cookie alone is refused with 401, and an authenticated `GET` returns 405.
A refused token counts against the address, and a blocked address gets 429 `too_many_attempts`
([shared sign-in limits](../../accounts/sign-in/README.md)).
Both transports list the same `MailTools`: `send_mail`, `list_mail`, `search_mail`, `read_mail`, `reply_mail`,
`label_mail`, `archive_mail` and `mark_read`, within 30 seconds of the Tutti connection check. They call the public API so that token scopes apply.

**Implementation** · [MailApi.cs](../../../../tools/src/TuttiMail.Client/MailApi.cs) · [Program.cs](../../../../tools/src/TuttiMail.Cli/Program.cs) · [StdioServer.cs](../../../../tools/src/TuttiMail.Mcp/StdioServer.cs) · [McpEndpoint.cs](../../../../server/src/TuttiMail.Server/Api/McpEndpoint.cs) · [connect-page.html](../../../../web/src/app/connect-page/connect-page.html)

**Related checks** · [CommandTests.cs](../../../../tools/tests/TuttiMail.Tools.Tests/CommandTests.cs) · [McpTests.cs](../../../../tools/tests/TuttiMail.Tools.Tests/McpTests.cs) · [TuttiSpeaks.cs](../../../../tools/tests/TuttiMail.Tools.Tests/TuttiSpeaks.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-013` | `L1-003` | The service must slow repeated guesses for one account and block excessive failures from one client address. |
| `L2-053` | `L1-009` | The command and stdio tools must authenticate from environment settings over verified HTTPS. |
| `L2-054` | `L1-009` | Tutti jobs must be able to discover the same mail tools over stdio and stateless HTTPS. |

**Acceptance criteria** · [L2-013](../../../specs/L2.md#l2-013-shared-sign-in-limits) · [L2-053](../../../specs/L2.md#l2-053-connection-settings-and-trust) · [L2-054](../../../specs/L2.md#l2-054-tutti-connection-and-discovery) · [Design index](../../README.md)

## Diagrams

### System context

The operator gives a program a token. The program reaches the server on the home network.

![System context for connect a program](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

A job starts the program on its own computer or calls the server's MCP address.

![Containers for connect a program](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The program and the server share the tool definitions and the verified client.

![Components for connect a program](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`MailException` names why a connection failed.

![Class structure for connect a program](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Start the stdio tools

A settings, certificate or token problem ends the program before it serves any tool.

![Behaviour — Start the stdio tools for connect a program](diagrams/sequence-start-the-stdio-tools.png)

[PlantUML source](diagrams/sequence-start-the-stdio-tools.puml)

### Behaviour — Use the tools over HTTPS

Every request is checked against its own token.

![Behaviour — Use the tools over HTTPS for connect a program](diagrams/sequence-use-the-tools-over-https.png)

[PlantUML source](diagrams/sequence-use-the-tools-over-https.puml)
