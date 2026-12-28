# Tutti Mail mocks

## Cast and catalog

<!-- Fixture shared by all screens. No personal data or usable credentials. -->
Today is Sunday, 27 December 2026 at 07:20 in Toronto. Quinntyne owns the example
server M5 on home.arpa. Avery Chen handles the garden, Sam Okafor sends the thermostat
schedule, Priya Raman shares school dates and Morgan Lee organises the cabin trip.
Tutti sends backups through tutti-jobs and review requests through workflow alerts.
Avery, Sam, Priya, Morgan and Tutti use their first name at home.arpa.

Casey Park is the proposed new member. The inbox starts with twelve conversations and three unread. House, Receipts, School,
Garden, Tutti runs and Travel are personal labels. Sam's two-message thread has
thermostat-weekends.pdf, furnace-filter.jpg and energy-use-2026.csv. The opening
draft is a reply about the weekend schedule. New accounts, disconnected devices
and large mailboxes are separate scenarios.

## Reviewing the screens

Open [index.html](index.html) from disk. Each link opens a complete HTML document.
The bar links to all states of that screen. **T** changes theme. Append
`?theme=dark` or `?theme=light` to force a theme, or `?theme=dark&chrome=0`
to hide review controls and notes. Escape closes a dialog. F6 moves between a dialog and its review bar. J and K move through
mail, E archives and Z undoes. Swipe across a row on touch. The examples never
contact a server. Use fictional input only.

## Open questions and assumptions

- The [L1 matrix](../specs/L1.md#traceability), [L2 criteria](../specs/L2.md),
  [TM requirements](../requirements.md), Angular routes and [design guide](../design/README.md)
  define the inventory. Each folder covers one
  route or overlay. The shared reading pane represents every mailbox's conversation route.
- Should unavailable routes have a dedicated explanation? The service screens, About,
  notification centre, confirmation steps and stacked notices explore possible states.
  The app redirects unknown routes to Inbox and currently shows one toast at a time.
  These examples do not add routes or change the product contract.
  The sign-out confirmation (`signout`) is one of them: Profile, Magic Patterns and the app sign out at once,
  so no mock page opens it.
  The disable confirmation (`disable`) is another: the account menu, Magic Patterns and the app disable at once.
  The notification centre has a Magic Patterns screen, and stays an exploration there too.
- A notification shown by the operating system (sender and subject) is drawn by the browser, so neither design
  has a screen for it.
- Setup creates the owner. The owner adds other people and resets their passwords
  locally. There is no public registration, external verification, invitation service,
  billing, tracking consent or trial. The privacy and use notes describe the local
  session. The sample token and fingerprint are deliberately incomplete.
- Connected apps keeps fictional names, grants and usage in tab storage for each walkthrough.
  Copy simulates feedback. No secret is stored or put on the clipboard.
- In People, each step keeps a snapshot of fictional accounts and recent activity in tab storage.
  Opening a fresh gallery example starts over. Passwords are never saved.
- Mail, settings and device actions illustrate transitions with fixed data. They cannot
  deliver messages, change server data, download certificates or request real permissions.
  Timed states are held for review. The visible timer illustrates the default send delay.

## Maintaining the set

Edit [manifest.json](manifest.json) and the matching templates. The manifest is the
inventory. Generated HTML is checked in so opening a state never requires Node or a server.
Use the installed `writing-html-mocks` skill directory for `$skill` below. Run from
the repository root after `npm ci`.

```powershell
node docs/mocks/build.mjs
python "$skill/scripts/check_mocks.py" docs/mocks --write
python "$skill/scripts/check_mocks.py" docs/mocks
node --test tests/mocks.test.mjs
node docs/mocks/check.mjs
python "$skill/scripts/screenshot_mocks.py" docs/mocks
```

The last command uses Python Playwright and Chromium. Open the local contact sheet
at `docs/mocks/.cache/mocks/index.html`. Keep screenshots out of Git.
The optional `node docs/mocks/screenshots.mjs docs/mocks/.cache/wide` also covers 1920 px.

## Coverage

<!-- coverage:start -->

Legend: ✅ mock exists · ➖ not applicable (reason in manifest) · ❌ missing

### Pages

| Screen | default | loading | empty | error | invalid | bad-domain | submitting | success | already-set-up | forbidden | limited | expired | forgot | signed-out | idle | ungrouped | offline | long | edge | selected | compact | zero | swipe | arrive | suggest | partial | unreachable | confirm | failed | no-results | attachments | blocked | archived | deleted | program | collapsed | password-changed | device-signed-out | unsupported | edit | owner-only | revoked | address | alerts | install | unread | read | not-found | maintenance | privacy | terms | Requirements |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| First-run setup (`setup`) | [✅](pages/setup/default.html) | [✅](pages/setup/loading.html) | ➖ | [✅](pages/setup/error.html) | [✅](pages/setup/invalid.html) | [✅](pages/setup/bad-domain.html) | [✅](pages/setup/submitting.html) | [✅](pages/setup/success.html) | [✅](pages/setup/already-set-up.html) | [✅](pages/setup/forbidden.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-005`, `L2-003`, `TM-010`, `TM-004`, `TM-003`, `TM-012` |
| Sign in (`signin`) | [✅](pages/signin/default.html) | [✅](pages/signin/loading.html) | ➖ | [✅](pages/signin/error.html) | [✅](pages/signin/invalid.html) |  | [✅](pages/signin/submitting.html) | ➖ |  |  | [✅](pages/signin/limited.html) | [✅](pages/signin/expired.html) | [✅](pages/signin/forgot.html) | [✅](pages/signin/signed-out.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-010`, `L2-012`, `L2-011`, `L2-013`, `L2-071`, `TM-012`, `TM-013` |
| Inbox (`inbox`) | [✅](pages/inbox/default.html) | [✅](pages/inbox/loading.html) | [✅](pages/inbox/empty.html) | [✅](pages/inbox/error.html) |  |  |  |  |  |  |  |  |  |  | [✅](pages/inbox/idle.html) | [✅](pages/inbox/ungrouped.html) | [✅](pages/inbox/offline.html) | [✅](pages/inbox/long.html) | [✅](pages/inbox/edge.html) | [✅](pages/inbox/selected.html) | [✅](pages/inbox/compact.html) | [✅](pages/inbox/zero.html) | [✅](pages/inbox/swipe.html) | [✅](pages/inbox/arrive.html) | [✅](pages/inbox/suggest.html) | [✅](pages/inbox/partial.html) | [✅](pages/inbox/unreachable.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-038`, `L2-036`, `L2-037`, `L2-046`, `L2-069`, `L2-031`, `L2-050`, `L2-034`, `L2-032`, `TM-040`, `TM-042`, `TM-023`, `TM-031`, `TM-046`, `TM-047`, `TM-025`, `TM-030` |
| Starred (`starred`) | [✅](pages/starred/default.html) | [✅](pages/starred/loading.html) | [✅](pages/starred/empty.html) | [✅](pages/starred/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/starred/offline.html) | [✅](pages/starred/long.html) | [✅](pages/starred/edge.html) | [✅](pages/starred/selected.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-032`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-040`, `TM-025`, `TM-030` |
| Sent (`sent`) | [✅](pages/sent/default.html) | [✅](pages/sent/loading.html) | [✅](pages/sent/empty.html) | [✅](pages/sent/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/sent/offline.html) | [✅](pages/sent/long.html) | [✅](pages/sent/edge.html) | [✅](pages/sent/selected.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-022`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-023`, `TM-025`, `TM-030` |
| Drafts (`drafts`) | [✅](pages/drafts/default.html) | [✅](pages/drafts/loading.html) | [✅](pages/drafts/empty.html) | [✅](pages/drafts/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/drafts/offline.html) | [✅](pages/drafts/long.html) | [✅](pages/drafts/edge.html) | [✅](pages/drafts/selected.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-024`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-026`, `TM-025`, `TM-030` |
| All mail (`archive`) | [✅](pages/archive/default.html) | [✅](pages/archive/loading.html) | [✅](pages/archive/empty.html) | [✅](pages/archive/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/archive/offline.html) | [✅](pages/archive/long.html) | [✅](pages/archive/edge.html) | [✅](pages/archive/selected.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-032`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-040`, `TM-025`, `TM-030` |
| Spam (`spam`) | [✅](pages/spam/default.html) | [✅](pages/spam/loading.html) | [✅](pages/spam/empty.html) | [✅](pages/spam/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/spam/offline.html) | [✅](pages/spam/long.html) | [✅](pages/spam/edge.html) | [✅](pages/spam/selected.html) |  |  |  |  |  |  |  | [✅](pages/spam/confirm.html) | [✅](pages/spam/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-032`, `L2-038`, `L2-034`, `L2-031`, `L2-046`, `TM-040`, `TM-025`, `TM-030` |
| Bin (`bin`) | [✅](pages/bin/default.html) | [✅](pages/bin/loading.html) | [✅](pages/bin/empty.html) | [✅](pages/bin/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/bin/offline.html) | [✅](pages/bin/long.html) | [✅](pages/bin/edge.html) | [✅](pages/bin/selected.html) |  |  |  |  |  |  |  | [✅](pages/bin/confirm.html) | [✅](pages/bin/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-032`, `L2-038`, `L2-034`, `L2-031`, `L2-046`, `TM-040`, `TM-025`, `TM-030` |
| Mail by label (`label`) | [✅](pages/label/default.html) | [✅](pages/label/loading.html) | [✅](pages/label/empty.html) | [✅](pages/label/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/label/offline.html) | [✅](pages/label/long.html) | [✅](pages/label/edge.html) | [✅](pages/label/selected.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-033`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-040`, `TM-025`, `TM-030` |
| Search mail (`search`) | [✅](pages/search/default.html) | [✅](pages/search/loading.html) | [✅](pages/search/empty.html) | [✅](pages/search/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/search/offline.html) | [✅](pages/search/long.html) | [✅](pages/search/edge.html) | [✅](pages/search/selected.html) |  |  |  |  | [✅](pages/search/suggest.html) |  |  |  |  | [✅](pages/search/no-results.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-035`, `L2-036`, `L2-039`, `L2-038`, `L2-031`, `L2-034`, `L2-046`, `TM-029`, `TM-046`, `TM-025`, `TM-030` |
| Conversation (`conversation`) | [✅](pages/conversation/default.html) | [✅](pages/conversation/loading.html) | ➖ | [✅](pages/conversation/error.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/conversation/offline.html) |  | [✅](pages/conversation/edge.html) |  |  |  |  |  |  | [✅](pages/conversation/partial.html) |  |  |  |  | [✅](pages/conversation/attachments.html) | [✅](pages/conversation/blocked.html) | [✅](pages/conversation/archived.html) | [✅](pages/conversation/deleted.html) | [✅](pages/conversation/program.html) | [✅](pages/conversation/collapsed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-030`, `L2-040`, `L2-041`, `L2-044`, `L2-046`, `TM-024`, `TM-027`, `TM-032`, `TM-040`, `TM-047` |
| Profile and devices (`profile`) | [✅](pages/profile/default.html) | [✅](pages/profile/loading.html) | ➖ | [✅](pages/profile/error.html) | [✅](pages/profile/invalid.html) |  | [✅](pages/profile/submitting.html) | [✅](pages/profile/success.html) |  |  |  |  |  |  |  |  |  |  | [✅](pages/profile/edge.html) |  |  |  |  |  |  | [✅](pages/profile/partial.html) |  |  |  |  |  |  |  |  |  |  | [✅](pages/profile/password-changed.html) | [✅](pages/profile/device-signed-out.html) |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-008`, `L2-012`, `TM-011`, `TM-012` |
| Appearance (`appearance`) | [✅](pages/appearance/default.html) | [✅](pages/appearance/loading.html) | ➖ | [✅](pages/appearance/error.html) |  |  | [✅](pages/appearance/submitting.html) | [✅](pages/appearance/success.html) |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/appearance/compact.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-008`, `L2-047`, `TM-040`, `TM-042` |
| Mail and keys (`mail`) | [✅](pages/mail/default.html) | [✅](pages/mail/loading.html) | ➖ | [✅](pages/mail/error.html) | [✅](pages/mail/invalid.html) |  | [✅](pages/mail/submitting.html) | [✅](pages/mail/success.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-008`, `L2-027`, `L2-048`, `TM-028`, `TM-041`, `TM-029` |
| Notification preferences (`notifications`) | [✅](pages/notifications/default.html) | [✅](pages/notifications/loading.html) | ➖ | [✅](pages/notifications/error.html) |  |  | [✅](pages/notifications/submitting.html) | [✅](pages/notifications/success.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/notifications/blocked.html) |  |  |  |  |  |  | [✅](pages/notifications/unsupported.html) |  |  |  |  |  |  |  |  |  |  |  |  | `L2-008`, `L2-052`, `TM-043` |
| Manage labels (`labels`) | [✅](pages/labels/default.html) | [✅](pages/labels/loading.html) | [✅](pages/labels/empty.html) | [✅](pages/labels/error.html) | [✅](pages/labels/invalid.html) |  | [✅](pages/labels/submitting.html) | [✅](pages/labels/success.html) |  |  |  |  |  |  |  |  |  | [✅](pages/labels/long.html) | [✅](pages/labels/edge.html) |  |  |  |  |  |  |  |  | [✅](pages/labels/confirm.html) |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/labels/edit.html) |  |  |  |  |  |  |  |  |  |  |  | `L2-033`, `TM-025` |
| People and activity (`people`) | [✅](pages/people/default.html) | [✅](pages/people/loading.html) | ➖ | [✅](pages/people/error.html) |  |  |  |  |  | ➖ |  |  |  |  |  |  |  | [✅](pages/people/long.html) | [✅](pages/people/edge.html) |  |  |  |  |  |  | [✅](pages/people/partial.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/people/owner-only.html) |  |  |  |  |  |  |  |  |  |  | `L2-006`, `L2-007`, `L2-009`, `TM-011`, `TM-012`, `TM-015` |
| Connected apps (`apps`) | [✅](pages/apps/default.html) | [✅](pages/apps/loading.html) | [✅](pages/apps/empty.html) | [✅](pages/apps/error.html) |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/apps/long.html) | [✅](pages/apps/edge.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/apps/revoked.html) |  |  |  |  |  |  |  |  |  | `L2-014`, `L2-015`, `TM-014` |
| Connection help (`connect`) | [✅](pages/connect/default.html) | [✅](pages/connect/loading.html) | ➖ | [✅](pages/connect/error.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/connect/address.html) | [✅](pages/connect/alerts.html) | [✅](pages/connect/install.html) |  |  |  |  |  |  | `L2-003`, `L2-018`, `L2-050`, `L2-053`, `L2-054`, `TM-003`, `TM-004`, `TM-022`, `TM-052`, `TM-054` |
| Notification centre (`activity`) | [✅](pages/activity/default.html) | [✅](pages/activity/loading.html) | [✅](pages/activity/empty.html) | [✅](pages/activity/error.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/activity/unread.html) | [✅](pages/activity/read.html) |  |  |  |  | `L2-037`, `L2-052`, `TM-031`, `TM-043` |
| Service and access (`status`) | [✅](pages/status/default.html) | [✅](pages/status/loading.html) | ➖ | [✅](pages/status/error.html) |  |  |  |  |  | [✅](pages/status/forbidden.html) |  |  |  |  |  |  | [✅](pages/status/offline.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/status/unsupported.html) |  |  |  |  |  |  |  |  | [✅](pages/status/not-found.html) | [✅](pages/status/maintenance.html) |  |  | `L2-002`, `L2-004`, `L2-050`, `TM-001`, `TM-002`, `TM-040`, `TM-042` |
| About Tutti Mail (`about`) | [✅](pages/about/default.html) | ➖ | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](pages/about/privacy.html) | [✅](pages/about/terms.html) | `L2-011`, `L2-045`, `TM-002`, `TM-008`, `TM-012`, `TM-045` |

### Dialogs

| Screen | default | busy | invalid | new | failed | full | minimised | copies | attach | attached | drop | upload-failed | too-large | conflict | saving | offline | link | reply | reply-all | forward | scroll | suggest | missing-recipient | unknown-recipient | inline-image | forward-failed | recovered | no-results | owner | disabled | empty | success | no-access | wrong-password | limited | confirm | Requirements |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Write a message (`compose`) | [✅](dialogs/compose/default.html) | [✅](dialogs/compose/busy.html) | [✅](dialogs/compose/invalid.html) | [✅](dialogs/compose/new.html) | [✅](dialogs/compose/failed.html) | [✅](dialogs/compose/full.html) | [✅](dialogs/compose/minimised.html) | [✅](dialogs/compose/copies.html) | [✅](dialogs/compose/attach.html) | [✅](dialogs/compose/attached.html) | [✅](dialogs/compose/drop.html) | [✅](dialogs/compose/upload-failed.html) | [✅](dialogs/compose/too-large.html) | [✅](dialogs/compose/conflict.html) | [✅](dialogs/compose/saving.html) | [✅](dialogs/compose/offline.html) | [✅](dialogs/compose/link.html) | [✅](dialogs/compose/reply.html) | [✅](dialogs/compose/reply-all.html) | [✅](dialogs/compose/forward.html) | [✅](dialogs/compose/scroll.html) | [✅](dialogs/compose/suggest.html) | [✅](dialogs/compose/missing-recipient.html) | [✅](dialogs/compose/unknown-recipient.html) | [✅](dialogs/compose/inline-image.html) | [✅](dialogs/compose/forward-failed.html) | [✅](dialogs/compose/recovered.html) |  |  |  |  |  |  |  |  |  | `L2-016`, `L2-017`, `L2-020`, `L2-024`, `L2-025`, `L2-042`, `L2-043`, `L2-044`, `L2-051`, `TM-006`, `TM-020`, `TM-021`, `TM-023`, `TM-026`, `TM-027`, `TM-028`, `TM-040` |
| Command palette (`palette`) | [✅](dialogs/palette/default.html) | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/palette/no-results.html) |  |  |  |  |  |  |  |  | `L2-049`, `TM-041` |
| Keyboard shortcuts (`shortcuts`) | [✅](dialogs/shortcuts/default.html) | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-048`, `L2-049`, `TM-041` |
| Mailboxes (`drawer`) | [✅](dialogs/drawer/default.html) | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-046`, `L2-047`, `TM-040`, `TM-042` |
| More actions (`more`) | [✅](dialogs/more/default.html) | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-040`, `L2-044`, `L2-032`, `L2-033`, `L2-034`, `TM-025`, `TM-041` |
| Manage a person (`account-menu`) | [✅](dialogs/account-menu/default.html) | ➖ | ➖ |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/account-menu/owner.html) | [✅](dialogs/account-menu/disabled.html) |  |  |  |  |  |  | `L2-007`, `TM-011` |
| Label conversations (`apply-label`) | [✅](dialogs/apply-label/default.html) | ➖ | ➖ |  | [✅](dialogs/apply-label/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/apply-label/scroll.html) |  |  |  |  |  |  |  |  |  | [✅](dialogs/apply-label/empty.html) |  |  |  |  |  | `L2-033`, `L2-034`, `TM-025`, `TM-030` |
| New token (`new-token`) | [✅](dialogs/new-token/default.html) | [✅](dialogs/new-token/busy.html) | [✅](dialogs/new-token/invalid.html) |  | [✅](dialogs/new-token/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/new-token/success.html) | [✅](dialogs/new-token/no-access.html) |  |  |  | `L2-014`, `TM-014` |
| Add a person (`add-person`) | [✅](dialogs/add-person/default.html) | [✅](dialogs/add-person/busy.html) | [✅](dialogs/add-person/invalid.html) |  | [✅](dialogs/add-person/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-006`, `L2-007`, `L2-010`, `TM-011`, `TM-012` |
| Rename a person (`rename`) | [✅](dialogs/rename/default.html) | [✅](dialogs/rename/busy.html) | [✅](dialogs/rename/invalid.html) |  | [✅](dialogs/rename/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-007`, `TM-011` |
| Reset a password (`reset-password`) | [✅](dialogs/reset-password/default.html) | [✅](dialogs/reset-password/busy.html) | [✅](dialogs/reset-password/invalid.html) |  | [✅](dialogs/reset-password/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-007`, `L2-010`, `L2-012`, `TM-011`, `TM-012` |
| Change password (`change-password`) | [✅](dialogs/change-password/default.html) | [✅](dialogs/change-password/busy.html) | [✅](dialogs/change-password/invalid.html) |  | [✅](dialogs/change-password/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/change-password/wrong-password.html) | [✅](dialogs/change-password/limited.html) |  | `L2-010`, `L2-012`, `L2-013`, `TM-012`, `TM-013` |
| Revoke token (`revoke`) | [✅](dialogs/revoke/default.html) | [✅](dialogs/revoke/busy.html) | ➖ |  | [✅](dialogs/revoke/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-014`, `TM-014` |
| Delete account (`delete-account`) | [✅](dialogs/delete-account/default.html) | [✅](dialogs/delete-account/busy.html) | ➖ |  | [✅](dialogs/delete-account/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | `L2-007`, `TM-011` |
| Disable account (`disable`) | [✅](dialogs/disable/default.html) | [✅](dialogs/disable/busy.html) | ➖ |  | [✅](dialogs/disable/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/disable/confirm.html) | `L2-007`, `TM-011` |
| Sign out (`signout`) | [✅](dialogs/signout/default.html) | [✅](dialogs/signout/busy.html) | ➖ |  | [✅](dialogs/signout/failed.html) |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  |  | [✅](dialogs/signout/confirm.html) | `L2-012`, `TM-012` |

### Notifications

| Screen | info | success | warning | danger | with-action | stacked | delivered | undone | already-sent | send-failed | refused | persistent | Requirements |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Mail updates (`mail-toast`) | [✅](notifications/mail-toast/info.html) | [✅](notifications/mail-toast/success.html) | [✅](notifications/mail-toast/warning.html) | [✅](notifications/mail-toast/danger.html) | [✅](notifications/mail-toast/with-action.html) | [✅](notifications/mail-toast/stacked.html) | [✅](notifications/mail-toast/delivered.html) | [✅](notifications/mail-toast/undone.html) | [✅](notifications/mail-toast/already-sent.html) | [✅](notifications/mail-toast/send-failed.html) | [✅](notifications/mail-toast/refused.html) |  | `L2-027`, `L2-028`, `L2-034`, `L2-037`, `L2-044`, `TM-025`, `TM-028`, `TM-030`, `TM-031`, `TM-040` |
| Connection and delivery (`mail-banner`) | [✅](notifications/mail-banner/info.html) | [✅](notifications/mail-banner/success.html) | [✅](notifications/mail-banner/warning.html) | [✅](notifications/mail-banner/danger.html) | [✅](notifications/mail-banner/with-action.html) |  |  |  |  |  |  | [✅](notifications/mail-banner/persistent.html) | `L2-021`, `L2-037`, `L2-050`, `TM-005`, `TM-031`, `TM-040` |
| Desktop notifications (`permission`) | [✅](notifications/permission/info.html) | [✅](notifications/permission/success.html) | [✅](notifications/permission/warning.html) | [✅](notifications/permission/danger.html) | [✅](notifications/permission/with-action.html) |  |  |  |  |  |  |  | `L2-052`, `TM-043` |

<!-- coverage:end -->
