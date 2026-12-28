# Quality

What has been tried, what it showed, and what is still open. Every result here comes from a run; what was
not run is listed under [Not tested](#not-tested).

## Release 1.0.0

Built from `7bfd1ad` and published on 27 December 2026.

| Run | Result |
| --- | --- |
| CI (`npm test`) on Windows and macOS runners | pass |
| Installer workflow: x64 and arm64, Windows PowerShell 5.1 and PowerShell 7, with the smoke test | pass |
| `npm test` from a clean clone on macOS (112 server, 24 tool tests, web, components, 31 browser tests) | pass |
| `npm run test:system` there: 11 journeys each in Chromium, WebKit and Firefox | pass |
| `npm run test:system -- load` there: 50,000 messages in 816 s, first inbox page 34 ms, restore 204 s | pass |
| Release check: the published download verified, installed and smoke tested on x64 and arm64; every asset's checksum and the macOS tool on a macOS runner | pass |

On neighbouring commits, macOS CI reported a missing row in a second tab and a recipient chip 30 px from
its label on a phone. [Issue 002](issues/002-inbox-catch-up.md) reproduces two ways an inbox could miss a
delivery and fixes them after 1.0.0. The original run did not record which happened.
[Issue 003](issues/003-recipient-alignment.md) reproduces the phone failure by measuring across two
animation frames. The test now compares both positions in the same frame.

## Earlier result

On 27 December 2026, two full runs in a row passed from a wiped checkout of `5d922ec`, on macOS:

| | Run 1 | Run 2 |
| --- | --- | --- |
| `npm test` (104 server, 23 tool, 6 web unit, 24 browser tests, repository rules) | pass | pass |
| Browser journeys in WebKit, and in Firefox (24 each) | pass | pass |
| System journeys in Chromium, WebKit and Firefox (11 each) | pass | pass |
| 50,000 messages | pass | pass |

Main then moved on with mocks, design documents, a component library and repository checks, without
changing the server, the tools or the web app's source. `npm test` and the system journeys passed again on
`f49fa64`.

## How to run it

```sh
npm test                          # every check; browser journeys in Chromium
E2E_BROWSER=webkit node e2e/run.mjs    # the same browser journeys in WebKit, or firefox (after npm test)
npm run test:system               # the released system in Chromium, WebKit and Firefox
npm run test:system -- load       # 50,000 messages, with timings (about 17 minutes)
```

`test:system` publishes self-contained release builds of the server and the `tutti-mail` command, as
`installer/build.ps1` does but for the computer it runs on, and uses only temporary folders, loopback
addresses and free ports. It is not part of `npm test` or CI.

## Journeys

Run against the released server, in all three browsers (`e2e/system/tests/journeys.spec.ts`):

| Journey | Checked |
| --- | --- |
| Set up | The owner sets up in the browser and adds a second person, who signs in |
| Mail | An attachment arrives in the other person's open tab, byte for byte; reply with a file; one conversation |
| Organise | Label, search (label, operators, phrase, no results), archive, undo, bin, restore |
| Script | `curl` sends by SMTP with STARTTLS and a token; it appears live, marked with the token's name; an account password is refused |
| Tutti | All eight MCP tools over stdio and over `https` `/mcp`, with the official client: send, find, read (marked untrusted), reply, label, mark read, archive. `tutti-mail` send with an attachment, `wait-for`, `read`; refused without the authority's file |
| Revocation | A token revoked in the web app stops at once: MCP both ways, API, SMTP, command, and an open event stream ends |
| Local recipients | Outside and lookalike domains refused by API, SMTP, MCP, command and web app, also mixed with a local one; nothing delivered. A foreign `Host` gets `421` |
| Kill during delivery | Six kills amid 50 API sends and 8 SMTP sends, with a 2 MB attachment and one send inside its undo time. Every accepted message arrived exactly once; unanswered ones, tried again with the same key, too (about 140 per run) |
| Open tab | After a kill and restart, an open tab shows new mail without reloading |
| Backup and restore | Backup while mail flows, restore into an empty folder: messages, attachment bytes, labels, tokens, sessions and the authority are the same; a send still waiting is delivered; restore never writes over data |

## Local only

On macOS, `test:system` runs the server, the `tutti-mail` command and the MCP program under `sandbox-exec`
with a rule that **kills the process at once** if it tries to connect to anything but this computer, name
lookups included. All journeys and the load test pass under it. A control shows the rule bites: `curl`
to a documentation address, and to a name, is killed. As a second witness, the server's open connections
are sampled with `lsof` every half second: only `127.0.0.1` was seen. The browser journeys also fail on
any request to another origin.

Limits of this proof: it covers macOS, loopback use and what the journeys exercise. It does not show what
Windows itself does for the service (such as certificate or update checks). The command ran with
`DOTNET_SYSTEM_NET_DISABLEIPV6=1` and `127.0.0.1`, because the sandbox does not recognise .NET's
IPv4-mapped loopback as this computer.

## 50,000 messages

Each delivered by the released server through its API (one in ten a reply, one in fifty with a file), on
the Mac used for development (18 processors, 24 GB). Times are the median of five; other work may have
been running.

| Measure | Run 1 | Run 2 |
| --- | --- | --- |
| delivered | 50000 messages in 808 s (62 a second) | 50000 messages in 798 s (63 a second) |
| data folder | 260 MB | 261 MB |
| start with this mail | 903 ms | 1122 ms |
| inbox, first page | 28 ms (worst 35) | 47 ms (worst 53) |
| conversations, first page | 64 ms (worst 78) | 82 ms (worst 105) |
| conversations, 20,000 down | 61 ms (worst 62) | 69 ms (worst 80) |
| labels with counts | 135 ms (worst 146) | 148 ms (worst 153) |
| search boiler | 9 ms (worst 10) | 10 ms (worst 11) |
| search report | 52 ms (worst 55) | 58 ms (worst 61) |
| search report 49999 | 8 ms (worst 27) | 8 ms (worst 11) |
| search "household message" | 65 ms (worst 81) | 67 ms (worst 85) |
| search from:robin subject:garden | 14 ms (worst 14) | 13 ms (worst 23) |
| search has:attachment | 76 ms (worst 90) | 74 ms (worst 75) |
| search is:unread invoice | 10 ms (worst 11) | 10 ms (worst 11) |
| search after:2000-01-01 school | 8 ms (worst 13) | 8 ms (worst 27) |
| search nothing-like-this | 5 ms (worst 5) | 5 ms (worst 5) |
| search `%` | 94 ms (worst 99) | 97 ms (worst 105) |
| search conversations, common word | 95 ms (worst 109) | 100 ms (worst 110) |
| suggestions while typing | 0 ms (worst 1) | 0 ms (worst 2) |
| MCP search_mail | 153 ms (worst 180) | 157 ms (worst 177) |
| MCP list_mail | 173 ms (worst 196) | 185 ms (worst 194) |
| archive 200 at once | 15 ms | 16 ms |
| one more message, sent to visible | 83 ms | 91 ms |
| browser: open the inbox | 270 ms | 267 ms |
| browser: open a conversation | 53 ms | 60 ms |
| browser: search | 44 ms | 17 ms |
| backup | 7 s, 74 MB | 9 s, 74 MB |
| restore | 217 s | 221 s |
| start the restored server | 630 ms | 770 ms |

TM-029 asks for a search within 500 ms; the medians here are 100 ms or less.

## Browsers

| | Chromium | WebKit | Firefox |
| --- | --- | --- | --- |
| Browser journeys (`e2e/tests`, includes accessibility, 360 px, keyboard, hostile mail) | pass | pass | pass |
| System journeys | pass | pass | pass |

These are Playwright's builds, told to accept the test authority's certificate. They are not Safari or a
phone.

## Windows installer

CI's Installer workflow passed on x64 and arm64, each with Windows PowerShell 5.1 and PowerShell 7
(install, send, read, restart, update, roll back, uninstall, then `installer/test/smoke.ps1`, which follows
[setup-m5.md](setup-m5.md)). The runners' network is Public, so the
firewall rules are checked by their settings, not by a connection from another computer.

## Fixed by this testing

| Defect | Fix | Regression test |
| --- | --- | --- |
| A search for only symbols or emoji (`🎉`, `%`) listed all mail | The term is looked for in the text itself | `Search_for_symbols_alone_finds_only_mail_that_holds_them` |
| The `wait-for` test failed on a slow Windows runner: it assumed the command was watching after 3 s | It waits until the server has seen the command poll | the test itself |

## Keyboard timing since 1.0.0

Moving to the first row took 102 ms and later 111 ms on two macOS CI runs. The
[100 ms budget](../e2e/tests/performance.spec.ts) still applies to the first press.
[Issue 006](issues/006-keyboard-row-feedback.md) also checks six moves in a single frame.
Each move now renders the cursor and focuses the visible row during the key press.

## Open issues

| Issue | Effect | Suggestion |
| --- | --- | --- |
| Apple's `/usr/bin/python3` (LibreSSL 2.8) rejects the local authority: "unsupported name constraint type" | Python scripts on macOS cannot verify the server. `curl`, Node, .NET and browsers in the tests can | The cause is the IP address limits on the authority, which are there on purpose. Use `curl` or `tutti-mail` |
| Search matches the start of a word only | Text without spaces, such as Japanese, is found only from the start of a run | A trigram index, if wanted |
| Restoring 50,000 messages takes over three minutes, because each file is flushed to disk | Slow, but complete | Leave unless it matters |
| A file name with `"` is stored as `%22`, as browsers encode it in uploads | Cosmetic | Decode on upload |
| `wait-for` notes what is already there as it starts; mail that arrives in that fraction of a second does not count | A script that expects an instant answer can miss it | Use `--include-unread` with a precise query |
| With automatic local sign-in (on by default, TM-016) every user and program on the server computer can act as the owner | Intended; see the [threat model](architecture.md#threat-model) | Set `LocalAutoSignIn=false` on a shared computer |

## Not tested

- M5 or any other real Windows PC; a second computer on a real network; `.local` discovery.
- Restarting Windows, a power cut (only a killed process), a truly full disk (a simulated one is tested).
- A connection from a public address: refusal is tested by a server test that stands in for the address.
- Trusting the certificate on any computer, and so installing the app and notifications on a trusted one.
- Safari, a real phone (swipe), a screen reader.
- Sending from a real Tutti job; Tutti's settings were not changed.
- Outlook, Apple Mail or other mail programs (there is no IMAP; only SMTP submission).
