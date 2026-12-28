# Install and reconnect the web app

## Overview

The installed web app opens Inbox in its own window. Its manifest describes the name, icons and launch address. A service worker runs in the browser and caches the interface so the app can explain a lost connection.

## Description

The Angular production build bundles Tutti Mail assets locally. `angular.json` warns above 360 kB of initial output. It fails above 400 kB initially, 700 kB across scripts or 10 kB for a single component stylesheet. Repository checks cover the product name and artwork.

`ServerApp` serves the built files under the app's own origin. The content policy limits default resources to that origin and blocks objects and embedding. The manifest selects standalone display, `/inbox` and icons at 192 and 512 pixels, with a maskable 512 and an SVG. The page also links `favicon.ico` (16 to 256 pixels) and `favicon.svg` for the browser tab; the worker keeps both. All are drawn from [the brand files](../../../design/brand/).

The Service and access and About screens in the mocks and Magic Patterns are explorations. The app has no such
routes: an unknown address opens Inbox.

`ngsw-config.json` prefetches the interface and loads media on demand. Navigation fallback excludes API paths and `/mcp`. The worker caches no mail API responses. When the app cannot load the session, as on a reload with no server, `App` replaces the whole window with
“Can’t reach your mail server” and a Try again button that reloads. An open list keeps its loaded rows.

A request that gets no answer, or the browser going offline, calls `Connection.lost`, which schedules a check
after three seconds. `check` requests `GET /api/v1/health` without a cache and schedules another while it fails.
`reached` clears the retry and calls the registered recovery handlers to reload the account, labels and counts,
list and open conversation.

**Implementation** · [app.html](../../../../web/src/app/app.html) · [ServerApp.cs](../../../../server/src/TuttiMail.Server/ServerApp.cs) · [manifest.webmanifest](../../../../web/public/manifest.webmanifest) · [ngsw-config.json](../../../../web/ngsw-config.json) · [connection.ts](../../../../web/src/app/core/connection.ts) · [angular.json](../../../../web/angular.json)

**Related checks** · [repository.test.mjs](../../../../tests/repository.test.mjs) · [live-and-installed.spec.ts](../../../../e2e/tests/live-and-installed.spec.ts)

## Requirements

| L2 ID | Refines (L1) | Requirement |
| --- | --- | --- |
| `L2-045` | `L1-007` | The app must use the Tutti Mail identity and load its own resources locally. |
| `L2-050` | `L1-008` | The installed app must open its interface during an outage and keep mail API responses out of its service worker cache. |
| `L2-070` | `L1-011` | The production web build must enforce size budgets for initial loading, scripts and component styles. |

**Acceptance criteria** · [L2-045](../../../specs/L2.md#l2-045-local-resources-and-product-identity) · [L2-050](../../../specs/L2.md#l2-050-install-and-reconnect) · [L2-070](../../../specs/L2.md#l2-070-production-bundle-budgets) · [Design index](../../README.md)

## Diagrams

### System context

A household member can launch the app while the local server is unavailable and see the connection state.

![System context for install and reconnect the web app](diagrams/c4-context.png)

[PlantUML source](diagrams/c4-context.puml)

### Containers

The installable resources come from the same host as the mailbox API.

![Containers for install and reconnect the web app](diagrams/c4-container.png)

[PlantUML source](diagrams/c4-container.puml)

### Components

The worker handles interface files. `Connection` tests the live service independently of the asset cache.

![Components for install and reconnect the web app](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`LiveEvents` uses `Connection` and coordinates the account and list stores that reload after an outage.

![Class structure for install and reconnect the web app](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Install a production build

Build budgets bound the shipped files. The worker caches the interface separately from mailbox requests.

![Behaviour — Install a production build for install and reconnect the web app](diagrams/sequence-install-a-production-build.png)

[PlantUML source](diagrams/sequence-install-a-production-build.puml)

### Behaviour — Recover the current view

An offline tab can retain its in-memory rows. Recovery fetches fresh server data.

![Behaviour — Recover the current view for install and reconnect the web app](diagrams/sequence-recover-the-current-view.png)

[PlantUML source](diagrams/sequence-recover-the-current-view.puml)
