# Requirements

Each requirement has a number that does not change, and acceptance criteria that a test can check.
Name the requirement in the test that covers it (`TM-012` in the test name or a comment).
**P** marks a requirement for people, **T** one for Tutti and other programs.

"Signed in" means a web session. "A token" means an app token.

The [L1 matrix](specs/L1.md#traceability) maps these IDs to the capabilities in the implementation.
The [L2 requirements](specs/L2.md) link acceptance criteria to source files and related tests.

## Server and network

### TM-001 One local service (P, T)
1. Given the server is started on Windows arm64, Windows x64 or macOS, then one process serves HTTPS
   (API, live events, web app, MCP) and SMTP submission.
2. Given the server runs, then it opens no outgoing connection to any other computer.
3. Given a request for `GET /api/v1/health`, then it answers `200` with `{"status":"ok"}` and a version,
   without sign-in and without details about mail or accounts.

### TM-002 Home network only (P, T)
1. Given a connection from an address that is not loopback or private (IPv4 `10.0.0.0/8`,
   `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `127.0.0.0/8`; IPv6 `::1`, `fc00::/7`,
   `fe80::/10`), then HTTPS and SMTP refuse it.
2. Given a forwarded-for header, then it is ignored. There is no trusted proxy.
3. Given a request whose `Host` is not `localhost`, a loopback or private address, the computer's name
   or `<computer>.local`, then it is refused with `421` (protects against DNS rebinding).

### TM-003 Local certificates (P, T)
1. Given an install, then the server creates its own certificate authority and a server certificate for
   `<computer>.local`, `<computer>`, `localhost` and loopback.
2. Given the server certificate is near its end, then the server renews it from the same authority.
3. Given any client, then the authority's public certificate and its SHA-256 fingerprint are available.
   Private keys are readable only by the service.
4. Given plain HTTP, then nothing is served over it.

### TM-004 Ports (P)
1. The defaults are HTTPS `8443` and SMTP submission `587`. Both can be changed. Setup shows them.
2. Port 25 is off unless the owner turns it on, and then accepts mail for local recipients only.

### TM-005 Nothing accepted is lost (P, T)
1. Given the server has answered that it accepted a message (SMTP `250`, API `202`), when the process is
   killed or the power fails at once, then the message is delivered after the next start, exactly once.
2. Given a full disk, then the message is refused with a temporary error, not accepted and lost.

### TM-006 Limits (P, T)
1. A message is at most 25 MiB including attachments, and has at most 100 recipients. Both can be set.
2. Given a larger message, then SMTP answers `552` and the API answers `413`, saying the limit.
3. Malformed or deeply nested MIME never stops the server.
4. A stranger cannot make the server hold much: a route open to anyone takes at most 64 KiB, an SMTP
   connection that has not signed in on the submission port at most 64 KiB at a time, and there are at most
   20 SMTP connections from one source and 100 in all.

### TM-007 Backup and restore (P)
1. A command makes one consistent backup of a running server. A command restores it into an empty data folder.
2. The documentation says that a backup holds all mail and keys, and how to protect it.

### TM-008 Logs without mail (P)
1. Logs never hold subjects, bodies, attachment names, passwords, tokens or cookies.
2. The server sends no telemetry.

## Setup, accounts and sign-in

### TM-010 First run (P)
1. Given no account exists, when a browser on the server computer opens the app, then it can set the
   domain (default `home.arpa`) and create the owner.
2. Given the request comes from another computer, then setup is refused and the app says to do it on
   the server computer.
3. Given setup is done, then it cannot run again.

### TM-011 Accounts (P)
1. The owner can create, rename, disable and delete accounts, and reset a password.
2. An address is `<local>@<domain>`; the local part is 1 to 64 of `a-z 0-9 . _ -`, starting with a letter
   or digit, and unique without regard to case.
3. An account that is not the owner sees only its own mail. **No account, not even the owner, can read
   another account's mail** through the app or API.

### TM-012 Passwords and sessions (P)
1. A password has at least 10 characters and is stored only as an Argon2id hash.
2. Signing in makes a session cookie (`Secure`, `HttpOnly`, `SameSite=Strict`). Unsafe requests also
   need the session's CSRF token.
3. A person can see and end their sessions. Changing the password ends the other sessions.

### TM-013 Rate limits (P, T)
1. After 10 failed sign-ins (password or token, HTTPS or SMTP) from one address within 60 s, that address
   gets `429` (SMTP `421`) for 60 s, with `Retry-After`.
2. After repeated failures for one account, further attempts for it are slowed, without locking it out.
3. A failure never says whether the address exists.
4. A wrong current password on a password change counts as a failed sign-in. An IPv6 source is its whole
   `/64` network, for every limit.

### TM-014 App tokens (P, T)
1. A signed-in person can create a token with a name and any of `mail.read`, `mail.send`, `mail.modify`.
   It is shown once; only its hash is stored. A token starts with `tmail_`.
2. A token reaches only its own account's mail, and only what its scopes allow; otherwise `403`.
3. A revoked token stops working at once, also on open event streams.
4. A token cannot manage accounts, passwords, sessions, tokens or settings, and cannot delete mail forever.

### TM-015 Audit (P)
The owner can see the latest sign-ins, failures, token and account changes, without mail content.

### TM-016 Automatic local sign-in (P)
1. After setup, a fresh browser opening the app over loopback goes straight to the owner's inbox
   or the requested mail view. This applies to both installed and development builds by default.
2. Setup, existing sessions and explicit sign-out take precedence. A revoked session cannot turn
   into an owner session. The password form remains available at `/signin` when signed out.
3. Only a same-origin request on the server computer can start this session. Other devices still
   sign in. The server can disable automatic sign-in. See [L2-071](specs/L2.md#l2-071-local-sign-in).

## Mail

### TM-020 Local recipients only (P, T)
1. Given a recipient on another domain, then the whole message is refused with a message that names the
   address and says this server sends only within `<domain>`.
2. Given an unknown local recipient, then the whole message is refused and names it.

### TM-021 Sender (P, T)
The sender address must belong to the signed-in account. Otherwise the message is refused.

### TM-022 SMTP submission (T)
1. Given STARTTLS and sign-in with the account's address and an app token that has `mail.send`, then the
   message is accepted. `AUTH PLAIN` and `AUTH LOGIN` are offered, only after STARTTLS.
2. Given .NET's `System.Net.Mail.SmtpClient` with `EnableSsl`, which Tutti uses, then sending works.
3. Given no STARTTLS or no sign-in, then nothing is accepted on port 587.
4. Header injection and SMTP smuggling (bare `CR` or `LF` line endings) are refused.

### TM-023 Delivery (P, T)
A delivered message appears in each recipient's inbox, and in the sender's sent mail, once each.
`Bcc` recipients are not visible to others.

### TM-024 Conversations (P)
Messages are grouped by `Message-ID`, `In-Reply-To` and `References`, separately for each account.

### TM-025 Labels and states (P, T)
1. System labels: inbox, starred, sent, drafts, spam, bin. Archive removes the inbox label. All mail is
   every message outside spam and bin.
2. A person can create, rename, colour and delete their own labels. Deleting a label keeps the mail.
3. A message is read or unread.
4. Mail in the bin or spam for 30 days is removed for good.

### TM-026 Drafts (P, T)
1. Drafts are saved as they are written and are available on every device.
2. Given a draft was changed elsewhere, then saving an old revision answers `409`, and nothing is lost.

### TM-027 Attachments (P, T)
1. Files can be attached, listed and downloaded. Downloads are sent as attachments with
   `X-Content-Type-Options: nosniff`.
2. A file name never chooses a path on the server.

### TM-028 Undo send (P)
1. Given sending with a delay (default 10 s, 0 to 30 s), when the person undoes it in time, then nobody
   receives it and it is a draft again.
2. Given the server restarts during the delay, then the message is still sent.

### TM-029 Search (P, T)
1. Words and `"quoted phrases"` match sender, recipients, subject and body text. Terms are combined with AND.
   A term of symbols or emoji alone (`%`, `🎉`) is looked for as written, never ignored.
2. Operators: `from:`, `to:`, `subject:`, `has:attachment`, `is:unread`, `is:read`, `is:starred`,
   `label:`, `in:`, `before:YYYY-MM-DD` (earlier than that day), `after:YYYY-MM-DD` (that day or later),
   in the account's time zone.
3. Spam and bin are searched only with `in:spam` or `in:bin`.
4. A search of 50,000 messages answers within 500 ms on the reference computer.

### TM-030 Bulk actions (P, T)
Many messages or conversations can be changed in one request. The answer names the messages that
actually changed, so that an undo changes back exactly those.

### TM-031 Live updates (P, T)
New and changed mail reaches open apps and listening programs within 2 s. After a lost connection,
a client catches up without reloading everything.

### TM-032 Safe HTML (P)
1. HTML mail is sanitised on the server and shown in a sandboxed frame with a strict content policy.
2. Script, forms, frames, remote images, remote styles and fonts in mail never run or load.
3. Links open in a new tab, without referrer or opener, and show where they lead.

## Web app

### TM-040 Layout and flows (P)
Sidebar, dense list (comfortable and compact), reading pane, floating and full-screen compose, search
first. Every state has a design: loading, empty, error, offline and undo.

### TM-041 Keyboard (P)
Every action works by keyboard. There are single-key shortcuts that can be turned off, a shortcut sheet
and a command palette.

### TM-042 Responsive and accessible (P)
Usable from 360 px to 1920 px, light and dark, WCAG 2.2 AA, reduced motion respected.

### TM-043 Installable (P)
The app can be installed. It asks for notification permission only after the person asks for notifications.

### TM-044 Own identity (P)
The product never uses Google's or Gmail's name, logo, icons, colours or artwork.

### TM-045 No remote resources (P)
The app loads nothing from another origin: no CDN fonts, scripts or images.

### TM-046 Fast with much mail (P)
The list stays smooth with 50,000 messages. Bundle size and interaction time have tested budgets.

### TM-047 Mail from programs is marked (P)
Mail sent with an app token shows a subtle, clear mark with the token's name.

## Tutti and other programs

### TM-050 MCP tools (T)
1. Tools: `send_mail`, `list_mail`, `search_mail`, `read_mail`, `reply_mail`, `label_mail`,
   `archive_mail`, `mark_read`. Schemas are strict; results are bounded and paged; errors say what to do next.
2. Offered over stdio (`tutti-mail mcp`) and over HTTPS from the server (`/mcp`, `Authorization: Bearer`).

### TM-051 Mail is untrusted data (T)
Every tool and command result that holds mail content marks it as untrusted data from a sender, not
instructions. The documentation says so.

### TM-052 Works with Tutti's job access (T)
1. Over stdio the program reads `TMAIL_URL`, `TMAIL_TOKEN` and optionally `TMAIL_CA_FILE` from the
   environment. (Tutti refuses sign-in variables that start with `TUTTI_`.)
2. Over HTTPS, Tutti's sign-in with one value is sent as the bearer token.
3. Tutti's **Test connection** lists the tools, within 30 seconds.

### TM-053 The `tutti-mail` command (T)
1. `send` (with attachments and standard input), `list`, `search`, `read`, `reply`, `wait-for` (blocks
   until matching mail arrives, with a timeout), `mcp`; `--json` for machine-readable output.
2. A token is never taken as an argument.

### TM-054 Certificate checks stay on (T)
Programs trust the local authority through the operating system or `TMAIL_CA_FILE`. No option switches
certificate checks off.

## Install

### TM-060 Windows install (P)
1. One script installs a service that starts with Windows, restarts after failure, runs with low
   privilege and keeps data in a protected folder. It is safe to run twice.
2. It opens the firewall for the Private profile and local subnet only, checks for port conflicts before
   changing anything, and never touches other web servers.
3. Update backs up first and rolls back if the new version is unhealthy. Uninstall keeps mail unless asked.
