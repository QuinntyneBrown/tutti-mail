# Tutti Mail design

How the web app looks, moves and speaks. The [requirements](../requirements.md) and
[API contract](../api/openapi.yaml) decide behaviour; this decides look and layout.

Open [`../mocks/index.html`](../mocks/index.html) in a browser. It works from `file://`, loads nothing from
outside, and every screen and state is there in both themes. The mocks are a picture to build from, not code
to copy: build Angular components with their own templates and styles.

| File | What it is |
| --- | --- |
| [Design system](../design-system/index.html) | [Shared tokens](../design-system/tokens/tokens.css), components, patterns and accessibility guidance |
| [`brand/`](brand/) | Mark, lockups, favicon, app icons, social preview, and `make.mjs` that draws the SVGs |
| [`icons/`](icons/) | [Lucide](https://lucide.dev) 1.96.0 SVGs, ISC licence |
| [`fonts/`](fonts/) | Inter and JetBrains Mono (variable WOFF2), SIL Open Font Licence |
| [Component CSS](../design-system/assets/components.css) | Exact measurements of every component, in BEM |

Run from the repository root after `npm ci`. Set `$skill` to the installed `writing-html-mocks` directory.
The [mock inventory](../mocks/README.md) explains the file layout and the coverage matrix.

```sh
node docs/design/check-contrast.mjs          # 152 colour pairs; also run by npm test
node docs/mocks/check.mjs                    # keys, undo, swipe, reduced motion, axe on every screen
node docs/mocks/screenshots.mjs <folder>     # every screen at 360, 768, 1280 and 1920 px, both themes
node docs/design/brand/make.mjs              # redraw the brand SVGs
node web/scripts/app-icons.mjs               # then the PNG icons, favicon.ico and social preview
node docs/mocks/build.mjs                    # regenerate static HTML after template or icon changes
python "$skill/scripts/check_mocks.py" docs/mocks --write  # regenerate the gallery and coverage
```

## Magic Patterns

Project **tutti-mail**: <https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN> (`h83FwYtwtsUHC4iUCHbEZN`). Magic Patterns wins on look and layout, within
WCAG 2.2 AA and without another mail product's name, colours or artwork; the specs win on behaviour. The
[alignment matrix](../alignment.md) maps every screen to its frame and records where they still differ.

| Frame | Kind | ID |
| --- | --- | --- |
| [Page 1](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=hEkdcZYZSkoJej5r9dGhL9) | canvas | `hEkdcZYZSkoJej5r9dGhL9` |
| [Tutti Mail](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=jNU52BagNKSSS36KRnYQ4k) | design | `jNU52BagNKSSS36KRnYQ4k` |
| [Inbox](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=gm1vBfq5c56WB3DR3ZN8gj) | screen | `gm1vBfq5c56WB3DR3ZN8gj` |
| [Conversation](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=eK9p6ieQ9ycFMUYKxd8223) | screen | `eK9p6ieQ9ycFMUYKxd8223` |
| [Compose](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=unsfwr1VJ9Y6eqJBqwky3z) | screen | `unsfwr1VJ9Y6eqJBqwky3z` |
| [Search](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=nNkaRwgun97GQfGykdVQrZ) | screen | `nNkaRwgun97GQfGykdVQrZ` |
| [Profile](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=ms7t2jtPwUp8RDaVFQwWUi) | screen | `ms7t2jtPwUp8RDaVFQwWUi` |
| [Appearance](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=qsRPGCHsXkwMjF7Gk78BZN) | screen | `qsRPGCHsXkwMjF7Gk78BZN` |
| [Mail and keys](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=cbasiXKW8CXUKa4uVtyrKi) | screen | `cbasiXKW8CXUKa4uVtyrKi` |
| [Notifications](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=tAsX6AgrgnpbG5v6Md6F2n) | screen | `tAsX6AgrgnpbG5v6Md6F2n` |
| [Labels](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=mubaffhevd3Vdbhm526U9A) | screen | `mubaffhevd3Vdbhm526U9A` |
| [People](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=mQayw7yEuBZQkBM9ogJ6Hv) | screen | `mQayw7yEuBZQkBM9ogJ6Hv` |
| [Connected apps](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=u38NT6yDhMMJnYwPeB1h4s) | screen | `u38NT6yDhMMJnYwPeB1h4s` |
| [Connection help](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=mG66PJfBrWM6F5i18fDAhy) | screen | `mG66PJfBrWM6F5i18fDAhy` |
| [First-run setup](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=e4M8bZ4tjeSmyomNmgoW4v) | screen | `e4M8bZ4tjeSmyomNmgoW4v` |
| [Sign in](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=hri49MxqDTtXrYDYDLxGu8) | screen | `hri49MxqDTtXrYDYDLxGu8` |
| [Notification centre](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=bvpueDRt76D889rUNEFrCJ) | screen | `bvpueDRt76D889rUNEFrCJ` |
| [Service and access](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=qKvzmexLkJkRWHaNs1FPxB) | screen | `qKvzmexLkJkRWHaNs1FPxB` |
| [About Tutti Mail](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=kbx69uFjnJ7TWpazF83jbt) | screen | `kbx69uFjnJ7TWpazF83jbt` |
| [Brand](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=sPqpPBKP5wZjhCpBdZtWkR) | canvas | `sPqpPBKP5wZjhCpBdZtWkR` |
| [Logo and Wordmark](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=nVFaeoNvvkdterZSkwrvfi) | design | `nVFaeoNvvkdterZSkwrvfi` |
| [Logo Sheet](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=rxuAaHbnna6w7jWCpPu5Ka) | screen | `rxuAaHbnna6w7jWCpPu5Ka` |
| [Lockups](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=tEknBa9ogNpXdXJdq7bGwc) | screen | `tEknBa9ogNpXdXJdq7bGwc` |
| [App Icon](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=g5JQE6kToxCJxgjDm5eN7i) | screen | `g5JQE6kToxCJxgjDm5eN7i` |
| [Logo Usage](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=x82UEx9uffh83XorCBU2Kx) | screen | `x82UEx9uffh83XorCBU2Kx` |
| [Social Preview](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=aGzqnR6bUPzju5NfqtcBcd) | screen | `aGzqnR6bUPzju5NfqtcBcd` |

## Identity

The logo is the Magic Patterns design [Logo and Wordmark](https://www.magicpatterns.com/os/h83FwYtwtsUHC4iUCHbEZN?file=nVFaeoNvvkdterZSkwrvfi).
`brand/make.mjs` copies its drawing exactly; change it there first.

**The mark** is an open envelope in two solid shapes. The open flap is also a roof: mail that stays home.
The roof is Signal and the body takes the text colour.

**The lockup** is the mark beside "tutti mail", drawn as closed outlines, with the roof again as the dots of
both i's. It is a drawing: never type it in a font. The product name in text is **Tutti Mail**.

| Use | File | Smallest |
| --- | --- | --- |
| Sidebar, setup, sign in, documents | `lockup.svg`, `lockup-dark.svg` | 20 px high |
| Square or narrow spaces | `lockup-stacked.svg` | 64 px high |
| Icon rail, idle pane, inbox zero, setup art | `mark.svg` | 16 px |
| Browser tab | `favicon.svg`, the small drawing for 24 px and under, and `favicon.ico` | 16 px |
| Installed app | `app-icon.svg`, `app-icon-maskable.svg` (PNG 192 and 512) | 32 px |
| Link previews | `social-preview.png`, 1200 × 630 | |

- Keep a margin of half the envelope's height on every side.
- The roof is always Signal, or the logo is all one colour.
- No shadows, outlines or gradients outside the app icon. Never close the gap, tilt the mark or stretch it.
- Large marks may open once, the roof rising out of the envelope; one per screen, and not with reduced motion.

`favicon.ico` cannot follow the theme, so under 32 px it is the small mark all in Signal; from 32 px it is
the app icon.

Inside the app, inline the SVG (`brand/inline.js` shows the markup) and set `.lockup__ink` to the text colour
and `.lockup__node` to `--color-brand`.

What makes it ours, beyond the colours:

- **The day rail.** A 1 px line runs down the list. Each conversation is a node on it: a filled Signal
  node when unread, a small hollow one when read. Day headings are ticks on the line.
- **The thread line.** In a conversation a line joins the senders, oldest to newest.
- **The program mark.** Five tiny nodes and the token's name, for mail a program sent.
- **The server is a place.** The sidebar foot says whether M5 is reachable, in words.

## Colour

Semantic tokens only; never a raw value in a component. Light is the base, dark applies when the system
asks or the person chose it. **Set `data-theme` on `<html>` before the first paint** (an inline script or
the server), or the whole page fades from the wrong theme.

| Token | Light | Dark | For |
| --- | --- | --- | --- |
| `--color-bg-canvas` | `#f3efe8` | `#0e0d12` | Sidebar, top bar |
| `--color-bg-surface` | `#fdfcfa` | `#16151b` | List, reading pane, unread rows |
| `--color-bg-raised` | `#ffffff` | `#201f26` | Compose, menus, dialogs, cards |
| `--color-bg-read` | `#f8f6f1` | `#121116` | Read rows, idle pane |
| `--color-bg-selected` | `#f1e7da` | `#302a2a` | Open and selected rows, current section |
| `--color-fg-default` | `#16151a` | `#f4f1ec` | Text |
| `--color-fg-muted` | `#4f4a43` | `#bdb7ae` | Read mail, secondary controls |
| `--color-fg-subtle` | `#69645c` | `#9d978d` | Snippets, times, help |
| `--color-accent` | `#c4321b` | `#c9381f` | Write, primary button, checked |
| `--color-fg-accent` | `#ac2b17` | `#f4806b` | Links, "Draft" |
| `--color-brand` | `#e8432a` | `#e8432a` | Nodes only: logo, unread, program mark |

**Spend Signal carefully.** A screen has one filled accent button. Unread is carried by the node and bold
type, not by red text. The open row has an ink bar, not a red one.

Label colours are the API's nine (`grey` to `pink`), each with `--color-label-<name>-fg` and `-bg`. Text in
a tag uses both; a sidebar dot uses `fg`. Avatars use the same pairs: pick one from a stable hash of the
address. Colour never stands alone: tags show their name, unread is also bold, errors have an icon and words.

## Type

Inter for words. JetBrains Mono for machine facts: times, counts, addresses of computers, file sizes,
tokens, the program mark. Self-host the files in `fonts/`.

| Role | Size token | Weight |
| --- | --- | --- |
| Setup and page titles | `3xl` 32 (phone page title `2xl`) | 600 |
| Conversation subject | `2xl` 24 (phone `xl`) | 600 |
| View title | `lg` 16 | 600 |
| Mail body, composer, inputs | `lg` 16, line 1.65 | 400 |
| Interface, rows | `md` 14 | 400; unread sender and subject 700 |
| Snippet, compact rows | `sm` 13 | 400 |
| Time, file size, program mark, group heading | `2xs` 11 | 400; group headings 600, caps, +0.06em |

Inputs are 16 px so phones do not zoom. Text must survive 200% zoom: use rem.

## Space, shape, elevation

- 4 px grid: `--space-1` 4 to `--space-16` 64.
- Radius: tags and key caps 4, chips of people 6, controls and avatars 8, panels and files 12, the main
  panel, compose and dialogs 16.
- Controls are 32, 36 and 44 px; on touch (`pointer: coarse`) 44, 44 and 48. Nothing to tap is under 24 px.
- Flat by default: 1 px borders separate. `--shadow-1` current nav item and Write, `--shadow-2` hover
  actions and suggestions, `--shadow-3` compose, menus, dialogs, toast.

## Layout

| Width | Shell |
| --- | --- |
| under 768 | Top bar, one column. Sidebar is a drawer; Write is a floating button. A conversation hides the top bar and keeps Reply at the bottom. Compose fills the screen |
| 768 to 1199 | 68 px icon rail. The list, **or** the conversation with a Back button |
| 1200 to 1599 | Sidebar 248, list 416, reading pane |
| 1600 and up | Sidebar 264, list 512; message text stops at 50 rem and is centred |

The list is a CSS container. From 704 px wide a row becomes one line (sender, subject, tags, time); from
960 px the snippet joins it. Settings use a side list from 1200 px, a wrapping row of pills below, and a
scrolling row on a phone.

| Row height | Stacked | One line |
| --- | --- | --- |
| Comfortable | 76 px: sender, subject, tags and snippet | 48 px |
| Compact | 56 px: sender, subject | 34 px |

## Components

Class names as in `ui.css`. Suggested Angular folders are the block names.

| Block | Notes | States |
| --- | --- | --- |
| `sidebar`, `nav` | Folders with unread counts (drafts: total), labels, server status | current, drawer open, server unreachable |
| `topbar`, `search`, `suggest` | Search first. Suggestions: operators, people, subjects (`/search/suggestions`) | focus, open, has query |
| `toolbar` | View title and count; becomes the selection bar. Phone: Archive, Bin, Read, Label, More | normal, selection |
| `row` | One conversation. Avatar is also its checkbox. Third line: program mark or tag, paperclip, snippet. Star at the right | unread, read, hover (archive, bin, read), keyboard cursor, open, selected, arriving, swiping, leaving |
| `thread`, `message` | Older messages are quieter; collapse all but the last and unread ones. HTML mail goes in the sandboxed frame on a white card in both themes | loading, blocked remote images note |
| `composer` | Floating (576 x 608), full screen, minimised to its title bar. Ink title bar; in dark, a raised one. "Draft saved" after each save | saving, saved, conflict, drag over, uploading, refused, sending |
| `file` | Icon tinted by kind, name, size | ready, uploading with bar, failed |
| `palette` | ⌘K or Ctrl K. Actions first, then places, then "Search for…" | filtering, nothing found |
| `toast` | Bottom left; above Write on a phone. One at a time. 10 s bar | with Undo, leaving |
| `banner` | Under the toolbar, stays until the cause goes | info, warning, danger |
| `empty`, `zero`, `idle` | Icon, title, one sentence, at most one button | per view, see below |
| `dialog`, `card`, `field`, `switch`, `choice`, `table`, `tabs`, `steps`, `code` | As in the Tutti design system | focus, invalid, busy, disabled |
| `via` | Program mark: nodes and token name, tooltip "Sent by a program with the token …" (TM-047). Also shown beside the sender in the conversation | — |

The [dialogs](../mocks/index.html#dialogs) include Label, More, adding a person and changing a password.
Write covers Cc and Bcc, minimising and keeping either copy of a conflicting draft.

Where the built app differs from the mocks on purpose: a comfortable row is 76 px and a compact one 65 px,
and a row's actions sit beside the star, clear of the sender and time. Compose lists Attach first, Tab goes
from a recipient straight to the subject, and the empty pane says how much is unread. See the
[design review](review.md).
`node e2e/visual/screens.mjs <folder>` (after `npm test`) captures every screen beside its mock.

## States

| State | What shows |
| --- | --- |
| Loading | Skeleton rows in the shape of rows, after 150 ms; never a spinner over the list. Keep old mail while refreshing |
| New account | "No mail yet" and Write |
| Inbox zero (had mail, now none) | The envelope opens once. "All quiet at home". The pane is hidden |
| Empty view | Its own title and sentence: see `EMPTY` in `../mocks/templates/mail.mjs`. The reading pane is hidden, also when a search finds nothing |
| Error | What happened, that mail is safe on M5, Try again |
| Offline | Banner with the time of the mail shown; sidebar says "Can't reach M5". Reading what is loaded still works; a draft is kept in the browser and saved when M5 is back. Do not claim it was sent |
| Undo | Toast with Undo and Z. Send waits for the person's delay; archive, bin, spam, label and bulk use the `changed` ids from the API to put back exactly those (TM-030) |
| Refused send | Stays in the composer; names the address and what to do |

## The moments

| Moment | Behaviour | Motion |
| --- | --- | --- |
| Instant response | Change the list at once, then call the API. On failure put the row back and say why | Press: scale 0.98, `instant` 90 ms |
| Archive, bin | Row closes up; cursor goes to the next one (previous at the end) | Height and opacity, `base` 220 ms |
| Undo | Row returns to its place | Same, reversed |
| New mail | Slides in at the top; its node pulses twice. If the person has scrolled down, show "New mail" at the top and do not move the list | `slow` 320 ms, spring |
| Compose | Rises from the corner | `slow`, standard ease |
| Swipe (touch only) | Right: Archive (green). Left: Bin (red). Acts past 35% of the width, else springs back. Vertical scrolling wins (`touch-action: pan-y`). Every swipe has a button and a key too (WCAG 2.5.1) | Follows the finger |
| Inbox zero | Lines draw, nodes gather, once | 1.1 s |

With `prefers-reduced-motion: reduce` nothing slides, grows, draws or pulses: changes are immediate, and
the toast's countdown bar is hidden. Never move anything on a timer except the toast bar and skeleton.

## Keyboard

The shortcut sheet (`?`) lists them; `KEYS` in `../mocks/templates/dialogs.mjs` is the list. Single keys can be turned off; ⌘K,
⌘↵ and Esc always work (WCAG 2.1.4). Keys do nothing while typing. The cursor row has the ink bar and
shows its actions, and focus follows it. Esc closes the top layer only. Dialogs, palette and full-screen
compose trap focus and give it back. The examples trap focus within each dialog. F6 reaches the review bar.

## Accessibility

WCAG 2.2 AA. One `h1` per view; landmarks for navigation, search and main; a skip link. Rows are a list
with one link each, plus separate checkbox, star and action buttons. Announce arrivals, undo and errors
politely; never steal focus. Icon buttons have names; the tooltip shows the key. Hover actions also appear on
focus. `prefers-contrast: more` and forced colours are handled in the tokens and `ui.css`.

## Copy

- Plain and short. Sentence case. No exclamation marks, no "Oops", no "please".
- Say **Write** (not compose), **Bin**, **Spam**, **All mail**, **conversation**, **M5** (use the server's
  real computer name).
- Buttons are verbs that name the result: "Revoke token", "Create my mail server".
- Errors: what happened, then what to do. "friend@example.com is outside your home. This server only sends
  to addresses ending in @home.arpa. Remove it to send."
- Times: `07:12` today, "Yesterday" (under a Yesterday heading, the hour), weekday within a week, then `Dec 18`, then `18 Dec 2025`; full date
  and time on hover. Follow the person's locale.
- Say what is true: "Draft saved" only after the server answered; "Sent" only after delivery.
- Mail is data. Never show text from mail as if the app said it. In connection help, keep the warning that
  a message can try to tell an agent what to do.
- Never use another mail product's name, logo, colours or artwork (TM-044).
