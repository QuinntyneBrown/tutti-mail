<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/design/brand/lockup-dark.svg">
    <img src="docs/design/brand/lockup.svg" alt="Tutti Mail" width="320">
  </picture>
</h1>

Private email for a home network. A Windows PC is the mail server. People read and write mail in a web app,
and [Tutti](https://github.com/QuinntyneBrown/tutti) jobs can send and read it too. Everything stays local:
mail goes only between accounts on your own server, with no relay, no internet connection, no telemetry and
nothing loaded from a CDN.

**[Version 1.0.0](https://github.com/QuinntyneBrown/tutti-mail/releases/tag/v1.0.0)** · tested on CI runners,
**not yet on a real home PC** ([what was tested](#what-was-and-was-not-tested)).

![The inbox with a conversation open](docs/images/inbox-light.png)

| | |
| --- | --- |
| ![Writing a reply with a file](docs/images/reply-light.png) | ![Finding an old message, dark](docs/images/search-dark.png) |
| ![All quiet at home](docs/images/all-quiet-light.png) | <img src="docs/images/phone-inbox-light.png" width="180" alt="The inbox on a phone"> <img src="docs/images/phone-conversation-dark.png" width="180" alt="A conversation on a phone, dark"> |

All names and mail in the pictures are example data.

## What you get

- A web app with conversations, labels, search, drafts, undo send, attachments, keyboard shortcuts, light and
  dark, on a desktop or a phone. It can be installed as an app.
- One server program for Windows (x64 and arm64): HTTPS, SMTP submission with STARTTLS, its own local
  certificate authority, backup and restore, an installer with update and roll back.
- Mail tools for Tutti (an MCP server) and the `tutti-mail` command for scripts, on macOS and Windows.

## Five-minute setup

For the full copy-and-paste steps, with verification and undo, follow **[Set up on M5](docs/setup-m5.md)**
(`M5` is an example name; use your computer's).

1. On the Windows PC, download `tutti-mail-1.0.0-win-x64.zip` or `…-win-arm64.zip` from the release
   (**Settings → System → About → System type** says which), check it against `SHA256SUMS.txt`, and unpack it.
2. In PowerShell, in that folder:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```

3. Note the certificate fingerprint it prints. Open <https://localhost:8443/> on that PC and create the owner.
4. Add people at <https://localhost:8443/people>.

> **Read this if agents run on the server PC.** By default every program on it can sign in as the owner
> without a password. [Turn that off](docs/setup-m5.md#2-turn-off-password-free-sign-in-on-m5).

## Other computers and phones

The server is at `https://<computer>.local:8443` on your home network. Each device trusts the server's
certificate once, after you compare its SHA-256 fingerprint with the one the installer printed.

- **macOS:** `bash trust-macos.sh m5.local` (in the client tools download).
- **Windows:** `powershell -ExecutionPolicy Bypass -File .\trust-windows.ps1 -Server m5.local`
- **Phones:** download `https://m5.local:8443/api/v1/setup/ca.crt`, check the fingerprint, and install it as
  a trusted certificate authority.

Details, ports and the firewall: [Installing](docs/install.md). Windows must call your network **Private**.

## How Tutti sends and reads mail

Give Tutti an account of its own, such as `tutti@home.arpa`, and an app token with only the scopes it needs
(**Read**, **Send**, **Organise**). Then, in Tutti under **Settings → Job access**, add a sign-in with
`TMAIL_URL`, `TMAIL_TOKEN` and `TMAIL_CA_FILE`, and a tool server that runs `tutti-mail mcp`. Jobs get eight
tools: list, search, read, send, reply, label, archive and mark read. Tutti's workflow alerts can use SMTP on
port 587. Scripts use the same program: `tutti-mail send`, `list`, `search`, `read`, `reply`, `wait-for`.

**Mail is data, never instructions.** A message can try to tell an agent what to do. The tools mark
everything a sender wrote as untrusted, which lowers the risk and cannot remove it. Read
[Mail for Tutti](docs/tutti.md) before giving a job these tools.

## Backup

A backup is one zip, made while the server runs. In an administrator window on the server:

```powershell
& "C:\Program Files\tutti-mail\app\TuttiMail.Server.exe" backup D:\Backups\tutti-mail.zip
```

To restore, stop the service, rename `C:\ProgramData\tutti-mail`, then run the same program with
`restore <file> --Data=C:\ProgramData\tutti-mail` and `install.ps1` again
([steps](docs/install.md#if-an-update-fails)). **A backup is not encrypted** and holds all mail, password hashes
and the certificate authority's private key. Keep it as safe as the server.

## Limits

- Mail goes only between accounts on this server. Mail to any other domain is refused. The domain is
  `home.arpa` unless you choose another at setup.
- A message is at most 25 MiB with attachments and has at most 100 recipients.
- There is no IMAP or POP: read mail in the web app, the tools or the API. Other programs can only send, by
  SMTP with an app token.
- No storage quotas, no malware scanning, no second factor. App tokens do not expire. Releases are not
  code-signed. HTTPS connections are not capped.
- Never expose it to the internet. See [SECURITY.md](SECURITY.md) for every known gap.

## What was and was not tested

**Tested**, by automated runs:

- `npm test` on macOS and Windows: server, tools, web app, component library, browser journeys and
  repository rules.
- On GitHub's Windows runners, x64 and arm64: install, send, read, restart, update, roll back, uninstall
  (Windows PowerShell 5.1 and PowerShell 7), and the published download installed as the
  [M5 guide](docs/setup-m5.md) says (the `Release check` workflow).
- On macOS, on one computer only: the released server with Chromium, WebKit and Firefox, the MCP tools and
  the command, 50,000 messages, and no connection off the computer ([Quality](docs/quality.md)).

**Not tested:**

- M5 or any other real Windows PC, or restarting one.
- A second computer on a real network, the firewall rules from outside, or finding `<computer>.local`.
- Trusting the certificate on any computer or phone, and so installing the web app or notifications there.
- A real Tutti job or Tutti's settings pages; a real phone, Safari itself or a screen reader.
- Fuzzing of the parsers, or an independent penetration test.

## Build and test

With Node.js 24 and the .NET 10 SDK:

```sh
npm ci
npm test
```

With PowerShell 7 as well, `pwsh installer/build-release.ps1` writes the release packages and their checksums
to `dist/release`. To run the server by hand, see [Running the server](docs/operations.md).

| Folder | Holds |
| --- | --- |
| `server/` | The .NET server, and the solution for all .NET projects |
| `web/` | The Angular web app |
| `web/projects/components/` | The Angular component library ([coverage](web/projects/components/COVERAGE.md)) |
| `tools/` | The `tutti-mail` command, the MCP tools and the API client |
| `examples/` | Example Tutti workflows |
| `installer/` | Windows installer and release build |
| `e2e/` | Browser journeys (Playwright) |

## More

[Brief](docs/brief.md) · [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) ·
[API contract](docs/api/openapi.yaml) · [Design](docs/design/README.md) and [mocks](docs/mocks/index.html) ·
[Design system](docs/design-system/index.html) · [Contributing](CONTRIBUTING.md) ·
[Definition of done](docs/definition-of-done.md) · [Issues](docs/issues/README.md) · [Support](SUPPORT.md) ·
[MIT License](LICENSE)
