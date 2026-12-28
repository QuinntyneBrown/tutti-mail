# Reach the local mail service

## Overview

Tutti Mail runs on one computer in the home. People open the site over HTTPS. Programs submit messages over SMTP, the protocol for handing mail to a server.

A health check tests whether the service answers. It reveals the running version without exposing the accounts or their mail.

## Description

`ServerOptions.From` reads the listening address and ports. `ServerApp.Build` starts HTTPS on 8443 and registers `SmtpService` for submission on 587 by default. Both support IPv4 and IPv6. One process serves the app, API, live events and MCP over HTTPS.
`Listen` selects the address for both listeners. `Port` and `SmtpPort` select their respective ports.

`PrivateNetwork.Allows` checks the actual peer before HTTP processing or an SMTP greeting. It normalizes mapped IPv4 addresses. Forwarded headers have no effect. `IsOwnHost` checks the HTTP host separately: it accepts `localhost`, the computer
name, its `.local` name and admitted IP addresses, ignoring case and a trailing dot, and rejects other names with 421
`wrong_host`.

The HTTPS port serves no plain HTTP. The service reports no telemetry and calls no other computer; hosted MCP calls
the API at `localhost`.

`GET /api/v1/health` returns `status` (`ok`) and `version` without credentials. An unknown API path returns 404 `not_found` as `application/problem+json`.
Browser navigation to an app route such as `/inbox` falls back to `index.html`.

Every response carries the content policy, `X-Content-Type-Options: nosniff` and
`Referrer-Policy: no-referrer`; API responses add `Cache-Control: no-store`. An authorized `POST /api/v1/send` with an unknown JSON field or
a wrong field type is refused with 400 `invalid_request` before submission. There is no listener on port 25.

`ServerApp.Problem` maps exceptions to stable codes; an I/O failure or full database returns 503 `unavailable`. An exception mapped to 500 or above is logged with the exception type and
stack, never its message. For a routed request that finishes without throwing, request logging records the method, route pattern, status and elapsed time. Search terms, actual paths, mail content, file names, passwords, session cookies, token
values and exception messages stay out of these records. Coverage of thrown refusals remains open (O-38).

The contract tests check that the routes, their session, owner and token scope rules match
[openapi.yaml](../../../api/openapi.yaml).

**Implementation** · [ServerApp.cs](../../../../server/src/TuttiMail.Server/ServerApp.cs) · [ServerOptions.cs](../../../../server/src/TuttiMail.Server/ServerOptions.cs) · [PrivateNetwork.cs](../../../../server/src/TuttiMail.Server/Network/PrivateNetwork.cs)

**Related checks** · [ListenAllTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ListenAllTests.cs) · [journeys.spec.ts](../../../../e2e/system/tests/journeys.spec.ts) · [NetworkAndCertificateTests.cs](../../../../server/tests/TuttiMail.Server.Tests/NetworkAndCertificateTests.cs) · [SmtpTests.cs](../../../../server/tests/TuttiMail.Server.Tests/SmtpTests.cs) · [ContractTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContractTests.cs) · [WalkingSkeletonTests.cs](../../../../server/tests/TuttiMail.Server.Tests/WalkingSkeletonTests.cs) · [ContentTests.cs](../../../../server/tests/TuttiMail.Server.Tests/ContentTests.cs) · [AccountTests.cs](../../../../server/tests/TuttiMail.Server.Tests/AccountTests.cs)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-001` | `L1-001` | One process must serve the app, API, live events and MCP over HTTPS and accept SMTP submission. |
| `L2-002` | `L1-001` | The service must restrict both protocols to the address ranges in TM-002 and check the HTTP host separately. |
| `L2-004` | `L1-001` | API operations must match the documented routes and access rules and give clients machine-readable errors. |
| `L2-061` | `L1-010` | Administrators must be able to check service health and diagnose requests without exposing mail or credentials. |

**Acceptance criteria** · [L2-001](../../../specs/L2.md#l2-001-one-service-on-the-home-network) · [L2-002](../../../specs/L2.md#l2-002-private-peers-and-host-names) · [L2-004](../../../specs/L2.md#l2-004-api-routing-and-errors) · [L2-061](../../../specs/L2.md#l2-061-health-and-private-diagnostics) · [Design index](../../README.md)

## Diagrams

### System context

The operator can check availability before any account exists.

![System context for reach the local mail service](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The browser reaches the same process that accepts local mail. The check reads no mailbox data.

![Containers for reach the local mail service](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

`ServerApp` applies separate checks to the connection address and the requested host.

![Components for reach the local mail service](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`ServerOptions` supplies listener settings. `ApiException` carries an HTTP status and a stable error code.

![Class structure for reach the local mail service](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Check service health

An allowed request returns two fields. The log records the route pattern.

![Behaviour — Check service health for reach the local mail service](diagrams/sequence-check-service-health.png)

[PlantUML source](diagrams/sequence-check-service-health.puml)

### Behaviour — Refuse an invalid request

The peer check runs before routing. An allowed peer can still supply an invalid host, path or body, and storage can fail.

![Behaviour — Refuse an invalid request for reach the local mail service](diagrams/sequence-refuse-an-invalid-request.png)

[PlantUML source](diagrams/sequence-refuse-an-invalid-request.puml)
