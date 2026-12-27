# tutti-mail

Private email for a home network: a local mail server, a web app, and mail tools for the
[Tutti](https://github.com/QuinntyneBrown/tutti) agent job runner. Everything stays local.

**In development.** So far there is the design of the system and a scaffold; it cannot handle mail yet.

- [Brief](docs/brief.md) · [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) ·
  [API contract](docs/api/openapi.yaml) · [Design](docs/design/README.md) and [mocks](docs/mocks/index.html)

## Build and test

With Node.js 24 and the .NET 10 SDK:

```sh
npm ci
npm test
```

| Folder | Holds |
| --- | --- |
| `server/` | The .NET server, and the solution for all .NET projects |
| `web/` | The Angular web app |
| `tools/` | The `tutti-mail` command and the MCP tools |
| `installer/` | Windows installer |
| `e2e/` | Browser journeys (Playwright) |
