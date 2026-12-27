# tutti-mail

Private email for a home network: a local mail server, a web app, and mail tools for the
[Tutti](https://github.com/QuinntyneBrown/tutti) agent job runner. Everything stays local.

**In development.** The server works: HTTPS API, SMTP submission, local certificates, backup and restore.
The web app, the Tutti tools and the Windows installer are not finished.

- [Brief](docs/brief.md) · [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) ·
  [API contract](docs/api/openapi.yaml) · [Running the server](docs/operations.md) · [Design](docs/design/README.md) and [mocks](docs/mocks/index.html)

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
