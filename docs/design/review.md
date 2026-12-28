# Design review

A review of the running web app on 27 December 2026, as someone who is in mail all day would see it.

## How it was looked at

A release build of the server on a temporary folder, filled with an example household's mail: people,
programs, HTML mail, attachments, long threads, a message with no subject and one more than a year old.
Every main journey was captured at 360, 768, 1280 and 1920 px in both themes, before and after, with axe
(WCAG 2.2 AA rules) and a sideways-scroll check on each picture, and recorded at each width (reading,
writing, triage, finding). First-run setup, which was not changed beyond the drawing animation, was
captured afterwards only, with `e2e/visual/screens.mjs`. Recordings were judged from frames and the style rules, not watched live.

## Scores

| | Before | After | Why it stands there |
| --- | --- | --- | --- |
| Hierarchy | 7 | 9 | Unread is a node plus bold; one filled button on a screen; the empty pane now says what is waiting; an empty view takes the whole width |
| Density | 6 | 9 | 8 conversations fit at 1280 × 800 (6½ before); yesterday's rows show the hour instead of repeating the heading; compact rows stay for more |
| Typography | 8 | 9 | Inter for words, mono for facts, a 50 rem reading measure. HTML mail keeps the system font on its white card |
| Colour | 8 | 9 | Signal is spent on Write, unread and the mark. The night compose bar is no longer a white slab; red boxes round typing are gone |
| Motion | 7 | 8 | Archive closes up, compose rises, new mail slides in, the sign-in house draws itself, a conversation settles. Not yet 9: undo has no motion of its own, the pane changes abruptly on a phone, and nobody has watched it live on a slow device |
| Speed | 9 | 9 | 50,000 messages: inbox 118 ms, next row 13 ms, archive 13 ms, longest scroll frame 17 ms. Not 10: nothing was timed on M5 or a phone |
| Delight | 7 | 8 | Undo goes back to where you were, Enter reads what is new, "All quiet at home". Not yet 9: little reward in everyday sending, and no pictures of people |
| Accessibility | 7 | 8 | Keyboard paths below, focus returns after writing, 320 px reflow and 200 % zoom without sideways scrolling, no axe findings. Not 9: no screen reader, phone or Windows high-contrast session has tried it |
| Originality | 8 | 8 | The day rail, thread line, program mark, warm paper and plain words are its own. The three-pane layout and single keys are deliberately familiar, which caps this score |

## What was fixed, weakest first

| Round | Found | Now |
| --- | --- | --- |
| 1 | HTML mail was cut off after a line or two; typing put a red box round fields; Tab after a recipient landed on "Cc Bcc", so the subject was typed into Cc; attaching needed a long Tab walk | The frame is sized from the sanitised letter; a line and a bar mark where you type; To, Subject, words, Send; ⇧⌘A attaches |
| 2 | 88 px rows; "Yesterday" on every row under Yesterday; a focus box round half a row; row buttons over the time | 76 px rows, the hour, the whole row marked, buttons clear of sender, subject and time |
| 3 | E did nothing on arrival; undo left you elsewhere; Enter did nothing after a search; arrows did nothing; sending lost the keyboard's place; Label opened on its Close button | Each is fixed, see below |
| 4 | Key caps on a phone; commands cut short; an empty reading pane beside "No results" | Hidden for touch, whole commands, one pane |
| 5 | A chosen person dropped off the "To" line on a phone; a glaring compose bar at night | Level with To; a raised bar at night |
| 6 | Most of a wide screen said only "Pick a conversation"; the open row's buttons covered its words | How much is unread and from whom, with Enter to read it; buttons on hover or keyboard only |

Each round has a test in `e2e/tests/polish.spec.ts` or the unit tests.

## By keyboard alone

| Task | Keys |
| --- | --- |
| Triage 20 messages | E or # once each. The cursor moves on; Z brings the last one back and goes to it, in the list and the reading pane |
| Reply with an attachment | Enter (or J and Enter), R, words, ⇧⌘A, choose the file, ⌘↵. Z takes it back while it waits |
| Find an old message | /, words, Enter, Enter |

On a fresh inbox an action key first points at a conversation and acts when pressed again, so nothing is
archived unseen. ⇧⌘A and ⌘↵ are Ctrl on Windows.

## Inspired by, not mistaken for

What is familiar is the shape: sidebar, dense list, reading pane, floating compose, search first and
single-letter keys. What is not: the mark and lockup, warm paper and ink with a vermilion accent, a rail
of nodes down the list grouped by day, a line joining the people in a conversation, the program mark on
mail a program sent, "Write", "Bin" and "All mail", and a sidebar that says whether the home server is
there. There are no category tabs, no colourful product artwork and no other mail product's name, icons or
colours in the app. Side by side nobody would take one for the other.

## Still open

- Nothing in the HTML frame may run, so its height is reckoned, not measured. Unusual layouts may leave
  space or need the corner dragged.
- A remote picture in mail written through the app or API is removed when it is sent, so the reader sees a
  broken-picture mark and no "not loaded" note.
- The keyboard's row buttons cover the end of its third line.
- Not tried: a real phone, Safari itself (WebKit was), a screen reader, M5.
- The mocks and Magic Patterns still show 88 px rows, "Yesterday" rows, the old compose tool order and an
  empty pane without the unread line.
