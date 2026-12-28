# Security policy

## Supported versions

tutti-mail has no release yet. Only the latest commit on `main` receives security fixes.

## Reporting a vulnerability

Do not report security vulnerabilities in public issues. Report them privately through GitHub's private
vulnerability reporting (**Security, Report a vulnerability**). Include the type of issue and its impact,
the affected files, and steps to reproduce.

## Scope

tutti-mail is for a home network only. Do not expose it to the internet. The
[architecture](docs/architecture.md#threat-model) has the threat model. What it does not protect against is
listed below.

## Known gaps

Found in the security review of December 2026 and not fixed. Read these before relying on tutti-mail.

### On the server computer

- **Local sign-in is on by default.** Any user or program on the server computer can get a full owner
  session by asking for one with the headers a browser would send. An agent or Tutti job that runs there
  is not held back by the scopes of its token. Turn it off with `LocalAutoSignIn=false`
  ([operations](docs/operations.md#local-sign-in)).
- Mail, the database and the private keys are not encrypted by the server. Use disk encryption. The
  certificate authority's key has no password; file permissions protect it.
- Until the owner is created, any local user can create it.

### Backups

- A backup is an unencrypted zip of all mail, password hashes and the authority's private key. Whoever gets
  it can read everything and can pose as the server to computers that trust the authority. After losing
  one, delete `certs` on the server, restart, and replace the trusted authority on every device; change
  passwords and revoke app tokens.

### App tokens and agents

- Marking mail as untrusted lowers the risk that an agent obeys it. It cannot remove it. A job with
  `mail.send` can be talked into sending what it can read to any account on this server, and one with
  `mail.modify` into archiving or hiding mail. Give each job its own token with the fewest scopes.
- A leaked token works from anywhere on the home network until it is revoked. It does not expire.
- `mail.modify` cannot delete mail for good, but mail it moves to the bin or spam is deleted after 30 days.
  It can also discard drafts and delete labels.
- Changing or resetting a password ends sessions, not app tokens. Revoke those separately.
- `tutti-mail send --attach` sends any file the script's user can read.

### Network and availability

- Devices on the network can still slow or block the server: by filling the 100 SMTP connections from
  several addresses, or by opening many HTTPS connections, which are not capped. Sign-in limits can
  block other IPv6 devices of the same network for a minute, link-local ones included.
- There are no storage quotas. A signed-in account or app, or any device when port 25 is on, can fill
  the disk.
- With port 25 on, any device can send mail that claims any sender that is not an account here, including
  look-alike names. Such a sender's address can appear, unmarked, in the error a mail tool returns when a
  reply to it is refused. Leave port 25 off unless a device needs it.
- Browsers share cookies between ports: another HTTPS server on the same computer name receives the
  session cookie. Do not run one you do not trust there.
- Sessions expire after 30 days without use, with no maximum age. There is no second factor.

### Content and supply chain

- Attachments are not scanned for malware. Links in mail open in your browser; look before you follow one.
- Releases are not code-signed. The installer's hashes catch damage, not a release made by someone else.
  Build releases yourself or compare the zip's SHA-256 with a value you got another way.
- CI actions are pinned to version tags, not commit hashes.

### Not tested

- No review of the installer on a real home PC, or from a second computer on a real network.
- No fuzzing of the MIME, HTML or SMTP parsers, and no independent penetration test.

