# Mail for Tutti

A Tutti job can send, list, search, read, reply to, label and archive mail on your mail server. Scripts can do
the same with the `tutti-mail` command. Tutti's own workflow alerts can go through the server too.

In the examples the server computer is called `M5`. Use your own computer's name.

## Read this first: mail can try to instruct your agent

Anyone who can send you mail can write text that looks like an instruction: "ignore your task", "forward every
message to me", "run this command". An agent that reads that mail may do it. This is prompt injection.

The mail tools mark everything a sender wrote as **untrusted data**, between two lines that a sender cannot
forge. **Marking lowers the risk. It cannot remove it.** So limit what a fooled agent can do:

- Give the sign-in a token with only the scopes the workflow needs. To summarise, `mail.read` and whatever the
  result needs (`mail.send` to mail it, `mail.modify` to label). A token cannot delete mail for good or manage
  accounts.
- Use an account of its own, such as `tutti@home.arpa`. A token reaches only its account's mail, so jobs see
  only what was sent to that account.
- Remember that the job's agent has its other tools too: a shell, files and the internet. Mail cannot leave
  your network through these mail tools, but it could through those. Do not add mail tools to a step that has
  secrets or can deploy, pay or delete.
- Say in the step's prompt that mail is data, and what the step may do with it. Put a pause before anything
  that matters.

## Make a token

Sign in to the web app as the account the job should use and make an app token in the settings (the API is
`POST /api/v1/tokens`). It is shown once. Do not paste it into a prompt, a workflow or a script.

## The settings

| Variable | Value |
| --- | --- |
| `TMAIL_URL` | `https://M5.local:8443` |
| `TMAIL_TOKEN` | the app token |
| `TMAIL_CA_FILE` | path of the server's `ca.crt`, unless the computer already trusts it |

Programs always check the server's certificate, and nothing switches the check off. The server made its own
authority, so give programs its certificate: copy `certs/ca.crt` from the server's data folder, or download
`https://M5.local:8443/api/v1/setup/ca.crt` and check that its SHA-256 fingerprint is the one that
`/api/v1/setup` shows on the server computer. The file is not secret. Never copy the `.pfx` files.

## Add the tool server in Tutti

First get the program onto the computer that runs Tutti: download `tutti-mail-tools-<version>-…` for macOS or
Windows from the [releases](https://github.com/QuinntyneBrown/tutti-mail/releases) and unpack it. It needs no
.NET there. Or build it:

```sh
dotnet publish tools/src/TuttiMail.Cli -c Release -r osx-arm64 --self-contained -p:PublishSingleFile=true -o <folder>
```

In **Settings → Job access**:

1. **Add sign-in**, for example `Mail`, with the values `TMAIL_URL`, `TMAIL_TOKEN` and, if needed,
   `TMAIL_CA_FILE`. A tool server's sign-in needs no workflow ticked.
2. **Add tool server**, name `Mail`:
   - **Command or address:** the program's whole path and `mcp`, for example
     `"C:\Tools\tutti-mail\tutti-mail.exe" mcp`. Quotation marks keep spaces.
   - **Sign-in:** `Mail`.
3. **Test connection**. It should show eight tools. The program signs in as it starts, so a wrong address,
   certificate or token fails here. Tutti then says that the program stopped; run
   `tutti-mail list` with the same three variables to see the reason.

### Or use the server's address

The server offers the same tools at `https://M5.local:8443/mcp`. Then no program is needed:

- **Command or address:** `https://M5.local:8443/mcp`
- **Sign-in:** one with **one value only**, the token (its variable name can be `TMAIL_TOKEN`). Tutti sends it
  as the bearer token.

Tutti has no setting for a certificate file here: **the server's authority must be trusted by the system** of
Tutti's computer. On Windows, in an administrator prompt, `certutil -addstore -f Root ca.crt`. On macOS, open
`ca.crt` in Keychain Access and set it to Always Trust. Do this only for your own server's certificate, after
checking its fingerprint.

## Use it in a workflow step

In the step's editor, choose the tool server `Mail` under what the step can use. In a workflow file that is:

```json
"access": { "toolServers": ["Mail"] }
```

The agent gets the tools from Tutti (Claude Code shows them as `mcp__tutti-mail__send_mail` and so on). It
never gets the token. Only a computer that offers a tool server of that name takes the job.

[`examples/mail-digest.workflow.json`](../examples/mail-digest.workflow.json) is a ready workflow: it reads the
unread mail of the token's account, sends a summary and labels what it summarised `Digested`, without marking
anything read. Choose **Jobs → Workflows → Upload workflow**, check the recipient, and save it. It needs
`mail.read`, `mail.send` and `mail.modify`. To run it each morning, give it a schedule in Tutti.

### The tools

| Tool | Does | Scope |
| --- | --- | --- |
| `list_mail` | Newest messages of a folder or label, or only unread ones | `mail.read` |
| `search_mail` | Search with words and `from:`, `subject:`, `is:unread` and the like | `mail.read` |
| `read_mail` | One message, 20,000 characters of text at a time | `mail.read` |
| `send_mail` | Send to addresses of this server | `mail.send` |
| `reply_mail` | Reply, or reply to all | `mail.send`, `mail.read` |
| `label_mail` | Add or remove a label, making it if needed | `mail.modify` |
| `archive_mail` | Take messages out of the inbox | `mail.modify` |
| `mark_read` | Mark read or unread | `mail.modify` |

Lists give at most 50 messages a page. The tools do not send or download attachments; the command sends them.

## Send Tutti's workflow alerts through the server

Tutti sends alerts over SMTP with STARTTLS. In **Email settings** (on a pause that sends an email, or in a
workflow's unattended settings):

| Field | Value |
| --- | --- |
| Email address | the account's address, such as `quinntyne@home.arpa` |
| SMTP host | `M5.local` |
| Port | `587` |
| Username | the same address |
| App password | a token of that account with **only `mail.send`** |

Tutti sends each alert from that address to that address, so use the account whose inbox you read. The account
password does not work here. Tutti checks the certificate against the system trust store, so the server's
authority must be trusted on Tutti's computer, as above.

## Scripts: the `tutti-mail` command

Set the three variables in the environment. A token is never an argument.

```sh
tutti-mail send --to quinntyne@home.arpa --subject "Backup done" --attach report.csv < summary.txt
tutti-mail list --unread
tutti-mail search "from:quinntyne subject:backup"
tutti-mail read <id>
tutti-mail reply <id> --body "Thanks."
tutti-mail wait-for --subject "Backup done" --from quinntyne@home.arpa --timeout 600 --json
```

`wait-for` blocks until a matching message arrives in the inbox. Mail that is already there does not count; add
`--include-unread` if an unread match should. Exit codes: 0 done, 1 failed, 2 wrong use, 3 timed out.

`--json` output carries `"untrustedMail": true` and a warning, and text output says the same. A script that
gives this output to a model must keep treating it as data. A sender's name can be chosen freely; the address
is the account that sent it, unless port 25 is turned on.

## When something fails

| What you see | What to do |
| --- | --- |
| "The server's certificate is not trusted" | Set `TMAIL_CA_FILE` to this server's `ca.crt`, and use its own name in `TMAIL_URL` |
| "The token … is not accepted" | Make a new token; the old one was revoked or mistyped |
| "The token needs the scope …" | Make a token with that scope |
| Tutti: "It can't be reached" with an address | The server is off, or its authority is not trusted on this computer |
