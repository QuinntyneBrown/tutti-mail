# tutti-mail

Private email for a home network: a local mail server, a web app, and mail tools for the
[Tutti](https://github.com/QuinntyneBrown/tutti) agent job runner. Everything stays local.

**In development.** The server works: HTTPS API, SMTP submission, local certificates, backup and restore.
So do the web app, the mail tools for Tutti and scripts ([how to use them](docs/tutti.md)) and the Windows
installer.

- [Brief](docs/brief.md) · [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) ·
  [API contract](docs/api/openapi.yaml) · [Installing](docs/install.md) · [Running the server](docs/operations.md) ·
  [Mail for Tutti](docs/tutti.md) · [Quality](docs/quality.md) · [Design](docs/design/README.md) and [mocks](docs/mocks/index.html)

## How it looks

Example data throughout.

![The inbox with a conversation open](docs/images/inbox-light.png)
![Writing a reply with a file](docs/images/reply-light.png)
![Finding an old message, dark](docs/images/search-dark.png)
![All quiet at home](docs/images/all-quiet-light.png)

<img src="docs/images/phone-inbox-light.png" width="300" alt="The inbox on a phone"> <img src="docs/images/phone-conversation-dark.png" width="300" alt="A conversation on a phone, dark">

## Contributing

See the [contribution guide](CONTRIBUTING.md), [definition of done](docs/definition-of-done.md),
[issues](docs/issues/README.md), [design system](docs/design-system/index.html) and [support guide](SUPPORT.md).

## Build and test

With Node.js 24 and the .NET 10 SDK:

```sh
npm ci
npm test
```

To see the component library's stories, run `npm run gallery --workspace web` and open the printed
loopback address. `?story=icon/all&theme=dark` shows one story in one theme.

| Folder | Holds |
| --- | --- |
| `server/` | The .NET server, and the solution for all .NET projects |
| `web/` | The Angular web app |
| `web/projects/components/` | The Angular component library ([coverage](web/projects/components/COVERAGE.md)) |
| `tools/` | The `tutti-mail` command, the MCP tools and the API client |
| `examples/` | Example Tutti workflows |
| `installer/` | Windows installer |
| `e2e/` | Browser journeys (Playwright) |
