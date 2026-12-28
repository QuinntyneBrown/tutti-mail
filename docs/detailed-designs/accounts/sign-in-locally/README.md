# Sign in locally

## Overview

Tutti Mail serves the web app and its API from one HTTPS address. A loopback connection
starts and ends on the server computer. A fresh browser has no session cookie or sign-out
marker for that host. After setup, a fresh browser on loopback opens the owner's mail.

The server trusts local users and programs while `LocalAutoSignIn` is enabled.
[Local sign-in](../../../operations.md#local-sign-in) describes how to disable that trust.

## Description

1. The Angular route guard waits for `SessionStore.start()`. Its shared promise keeps
   the app and router from starting separate sign-ins.
2. `GET /api/v1/setup` returns `canSignInLocally` after setup for an eligible request.
   First run keeps the setup flow. An existing cookie or a direct visit to `/signin`
   uses the ordinary session check.
3. For an eligible startup, `SessionStore` calls `POST /api/v1/session/local`.
   `AccountEndpoints` repeats the checks against the connection address, host, configuration,
   authorization header and cookies. The POST also requires an exact HTTPS origin match.
   The checks use the connection peer even when forwarded headers are present.
   A block from `RateLimiter` applies to local sign-in until it expires: 429 with
   `Retry-After`.
4. `AccountStore` selects the enabled owner by role. The server audits the sign-in and
   `SignedIn` creates the usual session. The web app stores the CSRF token in memory and
   opens the requested route. A refusal, 403 or 429, falls back to the ordinary session check.
5. Sign-out ends the session and sets a secure browser-session cookie that suppresses
   automatic sign-in. A revoked session cookie also prevents automatic sign-in.

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| [L2-071](../../../specs/L2.md#l2-071-local-sign-in) | [L1-003](../../../specs/L1.md#l1-003-protect-sessions-and-limit-app-access) | The web app shall sign a fresh local browser into the owner's account by default after setup. |

## Diagrams

Local and network users reach the same service through different addresses.

![Local and network access](diagrams/c4-context.png)

The browser receives a cookie. The server stores a hash of its secret.

![Web app, server and session database](diagrams/c4-container.png)

The account endpoints decide whether to issue a session.

![Server components involved in automatic sign-in](diagrams/c4-component.png)

The session store uses the setup response to choose its request.

![Types used for local sign-in](diagrams/classes.png)

Startup resolves the account before the router opens the requested view.

![First run, automatic sign-in and fallback](diagrams/startup.png)
