# tutti-mail: the brief

Private email for a home network. One computer on the network (for example a Windows PC called "M5")
is the mail server. People read and write mail in a web app. Tutti, the owner's agent job runner,
can send and read mail too. Everything stays local.

These are the product decisions. The [requirements](requirements.md), [architecture](architecture.md)
and [API contract](api/openapi.yaml) follow from them. To change one, update this document in the
same commit as the change.

## Server

- One .NET 10 service, with SQLite and files on disk, for Windows arm64 and x64. It also runs on
  macOS for development.
- It has an SMTP listener, a REST API with live updates, and it hosts the web app.
- It uses maintained libraries (MimeKit, SmtpServer or similar) instead of hand-written MIME parsing.

## Local only

- The default domain is `home.arpa` (`quinntyne@home.arpa`, `tutti@home.arpa`), configurable at setup.
- Mail to any other domain is refused with a clear message.
- No relay, no outgoing internet connection, no telemetry.
- No fonts, images or scripts from a CDN. Remote images in mail are blocked.

## Reach

- It listens on the home network only, and refuses addresses that are not private or loopback.
- It is found as `https://<computer>.local` with a port shown in setup.

## Security

- Each account has a password, hashed with Argon2id or something equally strong.
- The first run creates the owner on the server computer itself.
- After setup, a fresh browser on that computer opens the owner's mail automatically over loopback.
  This trusts every local user and process. Shared computers can turn it off. Other devices sign in.
- Apps get their own revocable tokens with scopes: `mail.read`, `mail.send`, `mail.modify`.
- HTTPS and SMTP STARTTLS use a certificate from a local authority made at install.
- A password is never sent in the clear. Sign-in is rate-limited.
- HTML mail is sanitised on the server and shown in a sandboxed frame with a strict content policy.
- Message and attachment sizes are limited.

## SMTP

- Submission on port 587 needs STARTTLS and sign-in. Tutti's own workflow alerts use exactly that.
- Port 25 is off by default.

## Tutti

- An MCP server lets a Tutti job send, list, search, read, reply to, label and archive mail.
  Tutti offers MCP servers to jobs under **Settings, Job access**: a program with arguments or an
  `https` address, with an optional sign-in that gives environment variables (Tutti's L2-289 and
  L2-290).
- There is also a small command, `tutti-mail`, for scripts.
- **Mail content is data, never instructions.** Tools return it clearly marked as untrusted, and the
  documentation says so.

## Web app

- Angular, latest stable. One folder per component with separate `.ts`, `.html` and `.scss` files.
- BEM class names on design tokens. No utility-class framework.
- Installable, responsive from 360 px, light and dark, WCAG 2.2 AA.

## Look

The calm speed of Gmail's layout (sidebar, dense list, reading pane, floating compose, search first,
keyboard shortcuts) with its own identity in the Tutti family. The product never uses Google's or
Gmail's name, logo, icons, colours or artwork.
