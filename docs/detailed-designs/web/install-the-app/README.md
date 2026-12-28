# Install and reconnect the web app

## Overview

The installed web app opens Inbox in its own window. Its manifest describes the name, icons and launch address. A service worker runs in the browser and caches the interface so the app can explain a lost connection.

## Description

The Angular production build bundles Tutti Mail assets locally. `angular.json` warns above 360 kB of initial output and fails above 400 kB initially, 700 kB across all scripts or 10 kB for any component stylesheet. Scripts, fonts, styles and images load from no external origin. Repository checks verify that the app uses the Tutti Mail name and current logo everywhere, keeps no earlier logo in the app, mocks or brand files, and never uses Google's or Gmail's name, icons, colours or artwork.

`ServerApp` serves the built files under the app's own origin with `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on `/api`, and a `Content-Security-Policy` that restricts `default-src` to `'self'` and sets `object-src 'none'` and `frame-ancestors 'none'`. `manifest.webmanifest` names `Tutti Mail`, selects `standalone` display starting at `/inbox`, and lists reachable `icon-192.png` (192×192), `icon-512.png` (512×512), maskable `icon-maskable-512.png` (512×512) and `app-icon.svg`. `index.html` also links `favicon.svg` and `favicon.ico` (containing 16, 24, 32, 48, 64 and 256 pixel PNGs, satisfying the 16, 32 and 48 pixel tab sizes); the service worker prefetches both. All icons come from [the brand files](../../../design/brand/).

The Service and access and About screens in the mocks and Magic Patterns are explorations. The app has no such
routes: an unknown address opens Inbox.

The production app registers `ngsw-worker.js` when stable or after five seconds, whichever comes first.
The build uses `ngsw-config.json` to generate the worker manifest. The worker prefetches the application shell (`index.html`, `theme.js`, `manifest.webmanifest`, `favicon.ico`, `favicon.svg`, CSS and JS bundles) and loads media on demand. `navigationUrls` excludes `!/api/**` and `!/mcp`, and the worker caches no `/api/` mail responses in Cache Storage. When `App` cannot load the startup session through `SessionStore.start()`, as on an offline reload, it replaces the window with “Can’t reach your mail server” and a **Try again** button (`App.retry`) that reloads the page. An already open mailbox keeps its loaded rows on screen.

A network failure while fetching or reading an `Api` response, or a browser `offline` event,
calls `Connection.lost`. It marks the app offline and schedules `Connection.check` after three seconds.
A browser `online` event triggers the check immediately. The probe requests `GET /api/v1/health`
with `cache: 'no-store'`. Network failures and non-2xx responses schedule another probe after three seconds.

A successful probe or any complete ordinary API response shows that the service is reachable,
even when the operation itself failed. On the transition back online, `Connection.reached` clears
the timer, records `lastSync` and runs registered `onBack` handlers. With an account, `LiveEvents`
restarts any closed `EventSource` and queues `resync` to refresh the session, open conversation,
active list and label counts in parallel. A session 401 signs the user out and opens `/signin`.
`Compose` independently retries saving any dirty local draft.

**Implementation** · [app.config.ts](../../../../web/src/app/app.config.ts) · [app.ts](../../../../web/src/app/app.ts) · [app.html](../../../../web/src/app/app.html) · [ServerApp.cs](../../../../server/src/TuttiMail.Server/ServerApp.cs) · [manifest.webmanifest](../../../../web/public/manifest.webmanifest) · [ngsw-config.json](../../../../web/ngsw-config.json) · [connection.ts](../../../../web/src/app/core/connection.ts) · [angular.json](../../../../web/angular.json)

**Related checks** · [repository.test.mjs](../../../../tests/repository.test.mjs) · [brand.test.mjs](../../../../tests/brand.test.mjs) · [live-and-installed.spec.ts](../../../../e2e/tests/live-and-installed.spec.ts)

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

The worker caches interface files while excluding `/api/` and `/mcp`. `App` handles offline startup and `Connection` probes the live service independently of the asset cache.

![Components for install and reconnect the web app](diagrams/c4-component.png)

[PlantUML source](diagrams/c4-component.puml)

### Class structure

`App` guards initial startup, `Api` reports reachability to `Connection`, and `LiveEvents` and `Compose` recover account, mail and draft state when the server returns.

![Class structure for install and reconnect the web app](diagrams/class-structure.png)

[PlantUML source](diagrams/class-structure.puml)

### Behaviour — Install a production build

Build budgets bound the shipped files. The worker prefetches the interface and favicons. Other images load on demand.

![Behaviour — Install a production build for install and reconnect the web app](diagrams/sequence-install-a-production-build.png)

[PlantUML source](diagrams/sequence-install-a-production-build.puml)

### Behaviour — Recover the current view

An offline reload shows the unreachable screen without cached mail, while an open offline tab retains its in-memory rows and refreshes on reconnection.

![Behaviour — Recover the current view for install and reconnect the web app](diagrams/sequence-recover-the-current-view.png)

[PlantUML source](diagrams/sequence-recover-the-current-view.puml)
