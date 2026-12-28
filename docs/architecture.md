# Architecture

See the [brief](brief.md), [requirements](requirements.md), [API contract](api/openapi.yaml),
[operations](operations.md) and [mail for Tutti](tutti.md).

## Components

```
 Browser (web app)     Tutti job (MCP)      Script / Tutti alerts
        |                 |        |                  |
        | HTTPS    stdio  |        | HTTPS /mcp       | SMTP + STARTTLS (587)
        |        tutti-mail mcp    |                  |
        |                 | HTTPS  |                  |
   +----v-----------------v--------v------------------v----+
   |  TuttiMail.Server (one .NET 10 process)                |
   |  private-network and Host guard                        |
   |  API /api/v1 . events . /mcp . web app . SMTP          |
   |  accounts . mail . search . sanitiser . outbox . certs |
   +-------------------+-------------------+----------------+
                  SQLite (WAL, FTS5)   files (messages, attachments, keys)
```

| Folder | Holds |
| --- | --- |
| `server/` | `TuttiMail.slnx` (all .NET projects), `src/TuttiMail.Server`, `tests/` |
| `web/` | Angular app. The server serves its build from its web root. |
| `tools/` | `TuttiMail.Client` (API client), `TuttiMail.Mcp` (the MCP tools, used by the command and by the server's `/mcp`), `TuttiMail.Cli` (the `tutti-mail` command), tests |
| `installer/` | Windows install, update, uninstall; client trust scripts |
| `e2e/` | Playwright journeys with page objects |
| `docs/` | These documents, the design and the mocks |

The MCP tools call the public API with the caller's token, also when hosted in the server, so that there
is one place where scopes are enforced. `/mcp` takes only an app token, never a browser session, and keeps
no MCP session. `tutti-mail mcp` signs in as it starts, so that Tutti's **Test connection** shows a wrong
token.

## Libraries

ASP.NET Core (Kestrel), Microsoft.Data.Sqlite, MimeKit (MIME), SmtpServer (SMTP), an established HTML
sanitiser (HtmlSanitizer), an Argon2id implementation, and the official C# MCP SDK. Check the licence and
maintenance of a library before adding it.

## Data

The data folder holds `mail.db`, `messages/`, `attachments/`, and `certs/` (the authority and server keys as
PKCS #12 files). Only the account that runs the server, and on Windows also administrators, can read it.

A stored message never carries `Bcc`: who was copied blindly is a database row, added back only to the
sender's copy. A message's date is the time the server accepted it, not what a client claims. Parts of a
delivered message are read from the stored `.eml`; only unsent uploads are separate files. HTML that is too
large or too deeply nested to clean safely is shown as its text.

| Table | Main columns |
| --- | --- |
| `accounts` | id, address, display_name, role (owner, member), password_hash, disabled, settings, signature |
| `sessions` | id, account_id, token_hash, csrf_token, created, last_seen, expires, user_agent |
| `app_tokens` | id, account_id, name, token_hash, scopes, created, last_used, revoked |
| `messages` | id, message_id header, from, subject, date, size, file (the stored `.eml`, immutable), sent_via, app_name |
| `recipients` | message_id, kind (to, cc, bcc), address |
| `entries` | id, account_id, message_id, conversation_id, read, received, trashed_at. One per account that has the message. **The API's message id is the entry id.** |
| `conversations` | id, account_id |
| `labels`, `entry_labels` | id, account_id, name, colour; entry_id, label_id |
| `drafts` | id, account_id, revision, recipients, subject, text, html, reply_to_entry, updated |
| `attachments` | id, account_id, name, content_type, size, file, message or draft, expires when unused |
| `submissions` | id, account_id, draft_id, message file, send_after, state (pending, delivered, cancelled, failed), idempotency_key |
| `events` | seq, account_id, type, payload, created (kept 24 h, for catching up) |
| `audit` | time, account_id, action, address |
| `search` | FTS5 over entry from, recipients, subject and body text |

**Durability (TM-005).** Write the `.eml` to a temporary file, flush it to disk, rename it, then commit
the database rows with `synchronous=FULL`. Only then answer "accepted". On start, remove files no row
refers to and deliver pending submissions. All sending goes through `submissions`, so undo and restart
work the same way for every source.

**Migrations** are numbered SQL scripts applied at start, after a backup of the database.

## Interfaces

- **HTTPS 8443:** `/api/v1` (JSON; errors are `application/problem+json` with a stable `code`),
  `/api/v1/events` (server-sent events), `/mcp` (streamable HTTP), everything else is the web app.
- **SMTP 587:** STARTTLS required, then `AUTH PLAIN` or `AUTH LOGIN` with the account address and an app
  token that has `mail.send`. `SmtpClient` needs `AUTH LOGIN`. Account passwords are not accepted here.
- **SMTP 25:** off by default. Turned on, it needs no sign-in, takes mail for local recipients only, and
  refuses a sender address that is an account here (that account signs in on 587).
- **Name:** `<computer>.local` is answered by the operating system's own mDNS.

## Authentication

| Caller | Proof | Can do |
| --- | --- | --- |
| Web app | Session cookie, plus `X-CSRF-Token` on unsafe methods | Everything for its account; the owner also manages accounts and reads the audit |
| Program | `Authorization: Bearer tmail_…` | What the token's scopes allow, on its account's mail |

`mail.read`: list, search, read, download, events. `mail.send`: send, upload attachments, undo, SMTP.
`mail.modify`: labels, read state, archive, spam, bin, drafts.

[Automatic local sign-in](detailed-designs/accounts/sign-in-locally/README.md) starts an ordinary
owner session through a dedicated same-origin POST. Reading setup or checking a session creates
no session. The other routes keep their existing authentication and scope checks.

## Tutti

In Tutti, **Settings, Job access**:

- **Program:** `tutti-mail mcp`, with a sign-in that gives `TMAIL_URL` and `TMAIL_TOKEN`
  (and `TMAIL_CA_FILE` if the authority is not in the system trust store).
- **Address:** `https://<computer>.local:8443/mcp`, with a sign-in of one value: the token.
- **Workflow alerts:** SMTP host `<computer>.local`, port 587, username the address, password a token
  with `mail.send`. Tutti checks the certificate against the system trust store, so the authority must be
  trusted on Tutti's computer.

## Threat model

**Assets:** mail and attachments, passwords, tokens, the authority's private key, backups.

**Trusted:** the server computer's administrator. Someone with that access can read all mail; mail is
not encrypted at rest beyond what the operating system gives.

With `LocalAutoSignIn` on (the default), every user and process on the server computer can also
act as the owner. A local process can supply browser headers. Disable this setting on a shared
computer or behind a local reverse proxy. A proxy could make a remote request appear local.

| Threat | Protection |
| --- | --- |
| Someone on the internet reaches the server | Private-address guard, firewall scoped to the Private profile and local subnet, no relay |
| A web page rebinds DNS to the server | `Host` allow list, `SameSite=Strict`, CSRF token, `Origin` check, no CORS |
| Another device on the network listens or poses as the server | TLS only, own authority with a fingerprint to check before trusting it |
| Password or token guessing | Argon2id, 256-bit tokens, rate limits (TM-013) |
| A stranger claims a new server | Setup only from loopback (TM-010) |
| A stolen device or leaked token | Sessions and tokens can be listed and revoked; tokens are scoped, cannot administer or delete forever |
| One account reads another's mail | Every query is filtered by account id; ids are random; tests for every route |
| Hostile HTML mail | Server-side sanitiser, then a sandboxed frame without scripts or same origin, with `default-src 'none'` |
| Hostile attachments | Never stored under their own name, always sent as downloads with `nosniff`, never run or previewed as HTML |
| Hostile MIME or SMTP input | Maintained parsers, size and depth limits, bare line endings refused, header values validated |
| A device that tries to exhaust the server | Small bodies and SMTP buffers before sign-in, a cap on SMTP connections (TM-006) |
| Mail that tells an agent what to do | Results marked as untrusted data, narrow scopes, documentation. **Marking lowers the risk; it cannot remove it.** Give a job only the token and scopes it needs |
| A stolen backup | **Not protected by the software:** it holds all mail and keys, unencrypted; documentation says how to protect it |
| Loss of the authority's key | It is readable only by the service. The authority is limited by name constraints to `.local`, `localhost` and private addresses where the platform allows it |
| Secrets in logs or the public repository | No mail or secrets in logs; a repository check in `npm test` |

What is still open is listed in [SECURITY.md](../SECURITY.md#known-gaps).

## Web app security

The server sends the app with a content policy that allows only its own origin (`default-src 'self'`,
`style-src 'self' 'unsafe-inline'` because Angular adds component styles at run time,
`object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`), plus
`X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. HTML mail is loaded from
`/api/v1/messages/{id}/frame`, which has its own, stricter policy, in an `<iframe sandbox="allow-popups
allow-popups-to-escape-sandbox">`.

## Testing

Acceptance tests run the real server on loopback with a temporary data folder and high ports, and speak
to it as a client does (HTTPS, SMTP, MCP). Unit tests cover rules that are hard to reach that way. Tests
never change the system trust store, firewall or settings of the computer. `npm test` runs every check.
