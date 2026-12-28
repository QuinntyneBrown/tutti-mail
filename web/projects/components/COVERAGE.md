# Component library coverage

One row for each component in the [design system catalog](../../../docs/design-system/src/catalog.mjs).
[`scripts/check-components.mjs`](../../../scripts/check-components.mjs) compares the two in `npm test`.

## Rules

- **Source:** `docs/design-system/`: `src/catalog.mjs` (variants, states, anatomy, keyboard, common mistake,
  layout constraint), `src/specimens.mjs` (markup), `assets/components.css` (styles), `tokens/tokens.css`
  (tokens), `components/<id>.html` (guide). Behaviour: `docs/requirements.md` (TM-040 to TM-047) and
  `docs/specs/L2.md` (L2-038 to L2-049). Do not change the design system to suit the code.
- **Code:** standalone, signal inputs and outputs, OnPush, no zone.js assumptions. One folder per component in
  `src/lib/<id>/` with `<id>.ts`, `.html`, `.scss` and `.spec.ts`. Selector prefix `tm`. Export from
  `src/public-api.ts`.
- **Look:** BEM class names on the design tokens. No hard-coded colours, utility classes, token copies or
  remote fonts, images or scripts. Same as the guide in both themes from 360 px up.
- **Behaviour:** prefer native elements. Form controls work with Angular forms. Presentational only: inputs,
  outputs and content slots; no HTTP, router state, storage or session. Never bypass Angular's sanitiser.
  Sender HTML stays in the sandboxed frame.
- **Identity:** never Google's or Gmail's name, icons, colours or artwork.

## Working on the library

The library has its own Angular workspace in this folder, so the app's build and budgets are not affected.
Run `npx ng test components`, `npx ng test gallery` or `npx ng build components` here; `npm test` at the
repository root runs them all. `npm run gallery --workspace web` serves the gallery on a loopback address:
`?story=<id>/<name>` or `?story=<id>/state-<name>`, with `&theme=dark` for Night. A story is ready when
`main[data-ready]` is in the page.

## Marking a row done

Never mark a row done without evidence. A row is done when:

1. Every catalog variant and state exists, follows the keyboard rules, and has accessible names and roles.
2. `src/lib/<id>/<id>.spec.ts` tests the behaviour and names the requirement (`TM-041`, `L2-048`).
3. It is exported from `src/public-api.ts`.
4. `gallery/src/stories/<id>/` has `<id>.stories.ts`, its template and `stories.json`, and
   `gallery/src/registry.ts` lists it. Story names are the catalog's names as addresses
   (`Label left` is `label-left`).
5. It was compared with the guide in both themes at 360 px and wider, and axe found no violations.

In the row, name the spec and the number of tests under Tests, and link the stories under Story. The check
reads the first and last cell of each row. The guides also show hover, focus, active and, for interactive
components, disabled: cover those in the component's styles and tests, with a story where it cannot be
reached by hovering or tabbing.

## Components

| Component | Variants | States | Keyboard | Tests | Story | Status |
| --- | --- | --- | --- | --- | --- | --- |
| button | Primary, Secondary, Ghost, Link, Danger, Leading icon, Trailing icon, Icon only, Block | loading, pressed, expanded | Enter or Space fires once. Tab advances to the next action. | `src/lib/button/button.spec.ts` (9) | [stories](gallery/src/stories/button/button.stories.html) | done |
| button-group | Segmented, Toolbar | pressed | Tab reaches each button. Space or Enter presses it; what it changes is the host's (open question 19). | `src/lib/button-group/button-group.spec.ts` (6) | [stories](gallery/src/stories/button-group/button-group.stories.html) | done |
| link | Inline, Standalone, External | visited | Enter follows the link. The browser owns history and visited styling. | `src/lib/link/link.spec.ts` (7) | [stories](gallery/src/stories/link/link.stories.html) | done |
| menu | Icons, Shortcuts, Sections, Danger, Checkable | open, checked | Enter opens. Arrows and type-ahead move through items. Escape returns to More. | `src/lib/menu/menu.spec.ts` (9) | [stories](gallery/src/stories/menu/menu.stories.html) | done |
| text-field | Text, Email, Password, Number, Search, Prefix, Icon, Counter | required, invalid, readonly | Tab enters. Home and End move within text. Preserve paste and password managers. | `src/lib/text-field/text-field.spec.ts` (10) | [stories](gallery/src/stories/text-field/text-field.stories.html) | done |
| textarea | Grow, Counter | invalid, readonly | Enter inserts a line. Tab leaves the editor. Ctrl or Command and Enter sends in the composer. With `sendKey` on, as `send` (open question 40). | `src/lib/textarea/textarea.spec.ts` (11) | [stories](gallery/src/stories/textarea/textarea.stories.html) | done |
| select | Native, Placeholder | invalid | Type to match an option. Use arrows to change the native selection. | `src/lib/select/select.spec.ts` (11) | [stories](gallery/src/stories/select/select.stories.html) | done |
| combobox | Single, Multiple, Async | open, loading, no results | Arrows move the active option. Enter accepts. Escape closes suggestions without clearing the query. | `src/lib/combobox/combobox.spec.ts` (7) | [stories](gallery/src/stories/combobox/combobox.stories.html) | done |
| checkbox | Single, Group, Description | checked, indeterminate, invalid | Space changes one permission. Tab reaches the next one. | `src/lib/checkbox/checkbox.spec.ts` (12) | [stories](gallery/src/stories/checkbox/checkbox.stories.html) | done |
| radio-group | Vertical, Horizontal, Cards | checked, invalid | Tab enters the checked option. Arrows move and select within the group. | `src/lib/radio-group/radio-group.spec.ts` (10) | [stories](gallery/src/stories/radio-group/radio-group.stories.html) | done |
| switch | Label left, Label right, Description | on, off | Space changes the checked state. The accessible name stays constant. | `src/lib/switch/switch.spec.ts` (10) | [stories](gallery/src/stories/switch/switch.stories.html) | done |
| file-upload | Button, Drop zone, File list | dragging, uploading, failed | Tab reaches the chooser. Enter opens the native picker. Remove acts on one file (open question 47). | `src/lib/file-upload/file-upload.spec.ts` (6) | [stories](gallery/src/stories/file-upload/file-upload.stories.html) | done |
| form-field | Help, Error, Counter | invalid, required | The label focuses its input. Tab skips the description. | `src/lib/form-field/form-field.spec.ts` (11) | [stories](gallery/src/stories/form-field/form-field.stories.html) | done |
| form-layout | Single, Two columns, Inline, Actions, Error summary | submitting, invalid | Tab follows the reading order. Enter submits. Focus the error summary on failure. | `src/lib/form-layout/form-layout.spec.ts` (7) | [stories](gallery/src/stories/form-layout/form-layout.stories.html) | done |
| top-bar | Search, Actions, Tabs, Compact | expanded | Tab goes from menu to search to account. Slash focuses search outside text fields. | – | – | open |
| sidebar | Grouped, Collapsible, Badges, Icons | current, expanded | Tab follows the links. Enter opens the mailbox. Escape closes the phone drawer. | – | – | open |
| tabs | Underline, Pill, Counts, Scrollable | selected | Arrows move and activate adjacent tabs. Home and End jump to the ends. | – | – | open |
| breadcrumb | Full, Collapsed | current | Tab visits ancestors. Enter follows a link. The current page is plain text. | – | – | open |
| pagination | Numbers, Previous and next, Page size | current | Tab visits available links. Enter loads the requested range. | – | – | open |
| stepper | Horizontal, Vertical, Description | current, complete, error | Reading order follows the list. Tab stops only at actions. | – | – | open |
| skip-link | Main content | focused | First Tab reveals the link. Enter moves focus to the main landmark. | `src/lib/skip-link/skip-link.spec.ts` (6) | [stories](gallery/src/stories/skip-link/skip-link.stories.html) | done |
| command-palette | Commands | open, loading, no results | Ctrl or Command and K opens. Arrows choose. Enter runs. Escape returns. | – | – | open |
| card | Default, Interactive, Header and footer, Media, Selected | selected | Tab reaches the action only. Enter follows its link. | `src/lib/card/card.spec.ts` (7) | [stories](gallery/src/stories/card/card.stories.html) | done |
| accordion | Single, Multiple, Icon | expanded | Enter or Space on the summary toggles its details. | – | – | open |
| dialog | Default, Destructive, Form, Scrollable, Full screen | busy, invalid, failed | Focus the safest action on open. Tab cycles inside. Escape closes and restores the opener. | `src/lib/dialog/dialog.spec.ts` (9) | [stories](gallery/src/stories/dialog/dialog.stories.html) | done |
| drawer | Left, Right, Bottom | open, busy | Move focus inside on open. Tab stays within the panel. Escape returns to Menu. | – | – | open |
| popover | Title, Actions, Form | open | Enter opens. Escape dismisses and returns to the anchor. | `src/lib/popover/popover.spec.ts` (7) | [stories](gallery/src/stories/popover/popover.stories.html) | done |
| tooltip | Text, Shortcut | visible | Focus reveals the hint. Escape dismisses it without leaving the control. | `src/lib/tooltip/tooltip.spec.ts` (6) | [stories](gallery/src/stories/tooltip/tooltip.stories.html) | done |
| divider | Horizontal, Vertical, Label | – | A separator stays outside the tab sequence. | `src/lib/divider/divider.spec.ts` (5) | [stories](gallery/src/stories/divider/divider.stories.html) | done |
| container | Container, Grid, Stack, Cluster | – | Preserve DOM order through every grid change. | `src/lib/container/container.spec.ts` (8) | [stories](gallery/src/stories/container/container.stories.html) | done |
| table | Default, Dense, Sortable, Selectable, Actions, Sticky, Expandable, Responsive | loading, empty, error, selected | Tab reaches sort and row controls. Arrows scroll the labelled region. | – | – | open |
| list | Simple, Two lines, Avatar, Interactive, Dividers | selected | Tab visits actions. J and K move through messages when shortcuts are enabled. With `shortcuts` on, and only while focus is in the list (open question 35). | `src/lib/list/list.spec.ts` (11) | [stories](gallery/src/stories/list/list.stories.html) | done |
| description-list | Horizontal, Vertical | – | Read each term before its value. Tab reaches copy actions only. | `src/lib/description-list/description-list.spec.ts` (7) | [stories](gallery/src/stories/description-list/description-list.stories.html) | done |
| avatar | Image, Initials, Icon, Group, Status | – | Keep decorative portraits outside the tab order. | `src/lib/avatar/avatar.spec.ts` (11), `avatar-group.spec.ts` (2) | [stories](gallery/src/stories/avatar/avatar.stories.html) | done |
| badge | Neutral, Info, Success, Warning, Danger, Solid, Count | – | Expose the status as text without adding a tab stop. | `src/lib/badge/badge.spec.ts` (4) | [stories](gallery/src/stories/badge/badge.stories.html) | done |
| chip | Filter, Removable, Static | selected | Space toggles a filter. Enter on Remove deletes that recipient and returns focus. | `src/lib/chip/chip.spec.ts` (8) | [stories](gallery/src/stories/chip/chip.stories.html) | done |
| code-block | Inline, Block, Copy | copied | Tab reaches Copy. Enter copies exactly the visible value and announces success. | `src/lib/code-block/code-block.spec.ts` (10) | [stories](gallery/src/stories/code-block/code-block.stories.html) | done |
| timeline | Activity, Unread | read | Read events as an ordered list. Tab reaches linked events only. | – | – | open |
| toast | Info, Success, Warning, Danger, Action, Stacked | leaving | Keep focus on the original task. Tab reaches Undo. Z reverses an archive. | – | – | open |
| alert | Info, Success, Warning, Danger, Persistent, Action, Dismissible | – | Leave focus where it was. Tab reaches Retry or Dismiss. | – | – | open |
| inline-message | Hint, Error, Success | – | Associate the message through aria-describedby. Focus the control from the error link. | `src/lib/inline-message/inline-message.spec.ts` (5), `error-link.spec.ts` (4) | [stories](gallery/src/stories/inline-message/inline-message.stories.html) | done |
| progress-bar | Determinate, Indeterminate, Label, Success, Danger | – | Expose progress as a value. Keep focus on the current action. | `src/lib/progress-bar/progress-bar.spec.ts` (8) | [stories](gallery/src/stories/progress-bar/progress-bar.stories.html) | done |
| spinner | Standalone, Inline | – | Announce the pending action once and keep keyboard focus stable. | `src/lib/spinner/spinner.spec.ts` (5) | [stories](gallery/src/stories/spinner/spinner.stories.html) | done |
| skeleton | Text, Title, Circle, Rectangle, Row | – | Mark the region busy. Decorative bones stay hidden from assistive technology. | `src/lib/skeleton/skeleton.spec.ts` (7) | [stories](gallery/src/stories/skeleton/skeleton.stories.html) | done |
| empty-state | First run, No results, Permission, Error | – | Tab reaches the single recovery action. Announce changed search counts politely. | – | – | open |
| error-page | 404, 403, 500, Offline, Maintenance | – | Focus the page heading on navigation. Tab reaches the recovery link. | – | – | open |
| conversation-row | Unread, Read, Compact, Starred | selected | J and K move. X selects. S stars. E archives. Z restores. | – | – | open |
| message | Expanded, Collapsed, Automated | expanded | Enter expands the summary. Tab reaches attachments and Reply. | – | – | open |
| composer | New, Reply, Forward, Minimised | saving, invalid, failed | Tab visits recipients, subject and body. Escape closes. Ctrl or Command and Enter sends. | – | – | open |
| attachment | Document, Image, Spreadsheet | uploading, failed | Tab reaches the named file. Enter opens it when available. | – | – | open |
| search | Query, Filter, Suggestions | open, loading, no results | Slash focuses the field. Enter runs a search. Escape closes suggestions. | `src/lib/search/search.spec.ts` (9) | [stories](gallery/src/stories/search/search.stories.html) | done |
| setting | Switch, Select, Action | changed | Tab reaches the control after its explanation. Preserve focus after saving. | `src/lib/setting/setting.spec.ts` (10) | [stories](gallery/src/stories/setting/setting.stories.html) | done |
| shortcut | Single, Sequence, Chord | – | Question mark shows shortcuts. Escape closes the sheet. The keys and the sheet are the host's (open question 12). | `src/lib/shortcut/shortcut.spec.ts` (7) | [stories](gallery/src/stories/shortcut/shortcut.stories.html) | done |

## Shared

| Part | Where | Tests |
| --- | --- | --- |
| Design tokens | `docs/design-system/tokens/tokens.css`, loaded once by the host; never copied | `tests/design.test.mjs` |
| Base styles and mixins | `src/styles/` | gallery build |
| Icon (`svg[tmIcon]`) | `src/lib/icon/`, generated from `docs/design/icons` | `src/lib/icon/icon.spec.ts` |
| In-page links | `src/lib/shared/follow-in-page.ts`, used by the skip link and the error link | their specs |
| Delayed status words | `src/lib/shared/announced.ts`, used by the spinner and skeleton | their specs |
| Test helpers | `src/testing/` | `src/testing/testing.spec.ts` |
| Gallery | `gallery/` | `gallery/src/app/app.spec.ts` |

## Open items

- The components above that are marked open.
- A loading button does not announce itself: the page puts the pending action in its own status region, as the
  form specimens do. A `tm-spinner` beside the button is one (the `spinner/with-action` story).
- A button's `loadingLabel` that is longer than its words widens it while it waits, against the spinner's "Keep
  the original action width". Leave the label off and put it in the spinner until the button is revisited.
- `tm-shortcut` draws the caps on the surface colour. The toast and compose button put caps on
  other surfaces; the round that builds each decides whether the cap needs an inherited-colour form.
- `tm-text-field` repeats the form field's label, message and counter markup around its own row, so change the
  two together. The form layout's error summary takes its links from `a[tmErrorLink]`. The inline message stories
  still style a native input of their own.
- The composer's message is borderless and fills the sheet (`.composer__body`), which the catalog's textarea does
  not draw. The composer round uses `textarea[tmTextarea]` with `sendKey` and decides that look; if the whole
  composer also listens for Ctrl or Command and Enter, it must leave a handled key alone.
- `tm-container` offers only the gaps and alignment the catalog draws. `components.css` also has `.stack--sm` and
  `--lg` and `.cluster--between` and `--end`; the round that needs one adds it.
- The composer's recipients in the app (`.person`, with a portrait and an outside-address warning) are
  not chip variants in the catalog. The composer round decides whether `tmChipRemove` covers them.
- `components.css` also has `.code`, a filled row with an inline Copy button, which the mocks' connection pages
  use and the app copies for its one-time token. The catalog's code block does not draw it; the round that builds
  the connection or settings screens decides whether `tm-code-block` needs that form.
- The compose mock and the app draw an upload as an unnamed or separately named rail along the bottom of the
  file tile (`.file__progress`), not as the catalog's progress bar. The attachment round decides whether
  `tm-progress-bar` goes in the tile or the tile keeps its own.
- Using the library in `web/src/app` is separate work. The app still has its own components and icon.

## Open questions

Where the design system disagrees with itself, the specs or WCAG 2.2 AA. Implement the reading given here.

1. **Appearance swatches use literal colours.** `.swatch--light`, `--dark` and `--system` in
   `components.css` hard-code values, against the no-hard-coded-colours rule. Reading: draw each swatch from
   the tokens inside a `data-theme="light"` or `data-theme="dark"` element.
2. **Single-key shortcuts.** The list, conversation row and toast rules name J, K, X, S, E and Z, but TM-041
   and WCAG 2.1.4 need them to be able to be turned off, and they must not fire while typing (L2-048).
   Reading: a component handles such keys only while it has focus, or leaves them to the host through outputs.
   It never adds a document-wide single-key listener of its own.
3. **Phone height of primary buttons.** `components.css` asks for 44 px for `.button--primary` and
   `--danger` under 48 rem, but the later `.control--md` on every specimen overrides it, so the guide shows
   36 px with a fine pointer. Reading: 44 px on phones, at every size.
4. **A pressed button differs by a faint fill only**, which fails WCAG 1.4.1 as the sole cue. Reading: the same
   fill with a 2 px accent edge (and an outline in forced colours).
5. **A loading button is `disabled` in the specimens**, which drops keyboard focus, against the spinner's rule
   to keep focus stable. Reading: `aria-disabled` and `aria-busy`, with clicks and submits blocked.
6. **A disabled link looks the same as a working one** in the guide, which leaves no visible sign that it does
   nothing. Reading: dimmed like other disabled controls, with the default cursor (grey in forced colours).
7. **The guide's horizontal and label rules cannot be seen.** `components.css` has no `hr` rule, so the
   browser's automatic margins shrink the line to a 2 px dot inside the specimen's flex column, against the
   guide's "Keep the rule visible". Reading: a full-width 1 px line in `--color-border-strong`, the colour
   `.separator` uses for the vertical one.
8. **The avatar has colours for seven of the nine labels.** `components.css` has no `.avatar--red` or
   `--yellow`, but `docs/design/README.md` says avatars use the label pairs, of which the API has nine, and the
   app picks among all nine. Reading: all nine, from the tokens.
9. **The avatar guide ignores sizes for pictures**: its Image examples, including Md and Lg under Sizes, are
   all `avatar--sm`. Reading: every variant takes every size, and `md` is the default.
10. **A long badge cannot fit a phone.** `.badge` is `white-space: nowrap`, so a label wider than its row
    overflows, against the guide's "Do not clip the optional count at the phone edge". Reading: a badge is never
    squeezed by its row, so short labels stay whole; only a label wider than its container wraps.
11. **A skeleton says nothing.** The guide marks the region busy and hides the bones, so a screen reader hears
    nothing while the mailbox loads, though WCAG 4.1.3 asks that a shown status can be heard. Reading: an
    optional `label`, said once from a status region beside the busy one (inside it, the words may be held
    back), as the app's loading rows do with "Loading mail".
12. **The shortcut guide's keyboard rule is not the key caps'.** "Question mark shows shortcuts. Escape closes
    the sheet." describes the app's shortcut sheet (L2-049), while the component is passive text and the guide's
    own "don't" is to intercept single keys while the reader types. Reading: `tm-shortcut` listens for nothing;
    the host opens the sheet on `?` (not while typing, and not when single keys are off) and a native dialog
    closes it on Escape.
13. **Keys that are only drawn are not read well.** The guide sets a sequence and a chord the same way and the
    mocks use symbols such as ⌘ and ↵. Reading: same look, with hidden words for assistive technology ("G then
    I", "Ctrl plus K", "Command").
14. **The skip link's state matrix shows it in view.** Its CSS keeps the link above the page until it has
    focus, but `ds.css` puts every specimen back in the flow, so the guide's default, hover, active and
    disabled cells all show it. A native link has no disabled state, and a skip link that does nothing helps
    nobody. Reading: hidden until focused, as `components.css` has it, with no disabled state.
15. **The inline message guide gives no announcement, and draws a success like a hint.** The specimens are a bare
    `small`, so a "Name saved." or a new error is never heard unless focus reaches the control again (WCAG
    4.1.3). Reading: `small[tmInlineMessage]` is a polite status region, kept in place while its words change.
    Success keeps the guide's text colour; its words carry it.
16. **The container guide asks for columns its grid does not have.** Its layout rule is four columns on phones,
    eight on tablets and twelve on desktop, as the `--layout-columns` token has, but its Grid is `.mail-grid`,
    which fits as many tiles of 160 px as there is room for. Reading: `variant="grid"` looks as drawn, and
    `columns` gives it the page's 4, 8 or 12, where a child takes 4 unless the page says otherwise, so none is
    squeezed into a single narrow column.
17. **The card guide draws no selected card and no whole-card target.** `components.css` has no selected style
    for `.card`, so the Selected variant is told apart only by its "3 unread" badge, and the Interactive one is a
    card holding a link. Reading: `tm-card` is never clickable itself (Tab, pointer and Enter act on its link),
    and `selected` adds a 2 px accent edge, as `.choice--on` has, with the hidden word "Selected".
18. **The card specimens use none of the card's own classes.** They set the heading in `<strong>` and stretch a
    bare Edit button across the card, while `components.css` and the mocks have `.card__head` and
    `.card__actions`, right aligned. Reading: bare content looks as the specimens do, and `tmCardHeader` and
    `tmCardActions` look as the mocks do. A `tm-badge` in a card keeps its own width, where the specimen's
    stretches.
19. **The button group's keyboard rule names one screen's choice.** "Space toggles the reading density" is not what
    the guide's groups ("All, Unread" and "Archive, Label") do. Reading: Space or Enter presses the focused native
    button and the host decides what that changes; the `button-group/density` story is a density choice. The
    group holds no selection, and both variants are `role="group"`, not `toolbar`, which would promise the arrow
    keys the rule does not give.
20. **The guide draws actions as toggles.** Its Toolbar shows Archive with `aria-pressed`, so it would be read as
    a switch that is on. Reading: only a real toggle or choice sets `pressed`; an action such as Archive does not.
21. **The button group's label is named but never drawn.** Its anatomy has a group label and its tablet rule
    says to keep it visible, but every specimen has only an `aria-label`. Reading: `label` always names the group,
    and `showLabel` draws it too.
22. **The chip guide sets no fill.** `.chip` in `components.css` has no background, so every specimen shows the
    browser's own grey button face, which is no token and differs between browsers, against the guide's "The
    label uses the surrounding surface". Reading: no fill, as the app has it, and `--color-bg-hover` on hover.
    A selected chip also gets the pressed button's 2 px accent edge (question 4).
23. **A disabled chip looks almost the same as a working one** in the guide, like the disabled link (question 6).
    Reading: dimmed, with the default cursor (grey in forced colours).
24. **The chip's keyboard rule does not say where focus returns.** Reading: `button[tmChipRemove]` requires
    `focusTo`, normally the recipient or search field, and moves focus there after `removed`. A selected
    removable chip, which the guide draws but does not explain, is a look with the description "Selected".
25. **The small chip has larger text than the medium one** (13 px against 12 px), because `.control--sm` sets a
    font size after `.chip`. Reading: as drawn.
26. **The code block's look is only in the guide's own stylesheet.** `components.css` gives `code` and `pre` a
    font; the fill, border and padding the guide shows come from `ds.css`, which styles the documentation.
    Reading: draw what the guide shows, from the same tokens. The browser's margin around `pre` in the specimen is
    left out, so the page sets the space around a block.
27. **A long command must scroll, and the keyboard rule names only Copy.** A region that scrolls must be reachable
    by keyboard (WCAG 2.1.1). Reading: a block takes focus, as a region named by `label`, only while its text is
    wider than it is; a long inline literal wraps.
28. **The code block guide says nothing of a refused clipboard, or how long "Copied" stays.** Its script changes the
    button to "Select the address above" and never back. Reading: "Select the text above", since the value need not
    be an address, with the reason in a status region; either word goes back to "Copy" after three seconds or when
    the value changes. Trailing line breaks are neither shown nor copied, so a pasted command does not run itself.
29. **The progress bar is the browser's own in the guide.** `components.css` has no `progress` rule, so each
    specimen is blue or whatever the browser chooses, uses no token and, in Chromium and WebKit, is 130 px wide,
    against its own "Fill the parent track". Reading: a full-width 8 px track with a `--color-border-strong` edge
    and an accent fill, still a native `<progress>`.
30. **Success and Danger look like Determinate** in the guide: only the example's words differ. Reading: the success
    and danger colours as well, with the words still required to say how it ended. Success is always full; danger
    stays where it stopped.
31. **The guide gives no announcement for how a transfer ended** (WCAG 4.1.3). Reading: `tm-progress-bar` says its
    label once from a status region when it changes to success or danger while shown, and nothing for a bar that
    had already ended, or while the value moves.
32. **An unknown total must not look like an amount.** The guide leaves the indeterminate look to the browser.
    Reading: a moving segment; with reduced motion, and for a failed transfer of unknown size, still stripes over
    the whole track.
33. **The description list guide draws terms and values alike**, in one run ("Server M5 Host home.arpa"), and a
    row may break between a term and its value. Its phone rule, "Stack terms over values", is not drawn either.
    Reading: a `<div>` holds each pair, the term takes the muted text colour, and under 768 px the horizontal
    list sets each term over its value, with the pairs still side by side where they fit.
34. **"Values that can be copied" has no copy part** in the guide's anatomy or specimens. Reading: the list only
    places what a value holds; a native button (the mocks' icon button) goes to the end of the row, and
    `tm-code-block` with `copy` may sit in a value. The page does the copying and says how it went.
35. **The list's keyboard rule does not say who listens for J and K.** Reading, as question 2: `ul[tmList]`
    handles them only with `shortcuts` on and focus inside it, moving focus between the items' links or buttons,
    and marks the key with `preventDefault`. A page that also listens on the document, as the app does, must leave
    a handled key alone when it adopts the list. Selecting, opening and archiving stay the page's.
36. **The list guide draws no rows.** `components.css` styles only the dividers: text has no inset, a selected or
    hovered item is shown by tinting the whole specimen, and metadata looks like the primary text. Reading: a
    small inset; selected takes the selected fill, a 2 px accent edge and the hidden word "Selected"; only an item
    with a link or button answers the pointer; metadata is muted. An item has no disabled state of its own (its
    link or button does), actions sit beside the link and never inside it, and two lines become one in a list at
    least 36rem wide, as the layout rule asks.
37. **The form field's Error variant draws an error on a control that is not marked invalid**: red words, a neutral
    edge and no `aria-invalid`, which only the Invalid state has. Reading: any `error` marks the control invalid.
    The counter ("3 of 40") is read with its control through `aria-describedby` and is not announced on each key;
    it stops nothing, so the page sets `maxlength` where the limit is hard.
38. **The text field guide sets the prefix, icon, Show button and count beside the label and input together**,
    because its `.cluster` wraps both, and in the state matrix the Show button drops under the field. Reading: the
    prefix, icon and Show button sit in one row with the input, and the count goes under it, as in the form field.
    The layout rule also names a suffix that no variant draws: `suffix` draws one, as the mocks' `.field__suffix`
    does. A prefix and a suffix are read with the input; an icon is decoration.
39. **The guide's password button says the opposite of what it will do**: its script writes "Show" once the
    password is in view. Reading: "Hide" while it is in view and "Show" while it is not ("Hide password" and "Show
    password" to assistive technology), and it is hidden again when its form is sent, so that a password manager
    still sees a password.
40. **The textarea's keyboard rule is partly the composer's.** A signature or note must not send anything. Reading:
    `textarea[tmTextarea]` hears Ctrl or Command and Enter only with `sendKey` on (not while readonly or composing
    text), emits `send` once and marks the key with `preventDefault`. Plain Enter is always the browser's.
41. **The guide's Grow does not grow.** Its `data-grow` has no style or script, and no limit is named. Reading: with
    `grow` the textarea follows its text, without a resize handle, up to `--textarea-max-height` (40% of the
    window's height unless the page says otherwise) and then scrolls, so that Send is not pushed off screen.
    Without `grow` the reader can drag it taller. It is never fewer than two lines.
42. **The select guide draws its placeholder like a saved choice, and sizes fail in WebKit.** Its `<option value="">`
    uses `--color-fg-default`, against its own "Don't: Make an empty option look like a saved time zone", its
    Invalid specimen leaves `"Choose a time zone."` unstyled and unlinked, `.control` pads `Sm` up to `Md`'s 36 px
    in Chromium, and WebKit ignores `min-height` on a native `select` (drawing 21 px). Reading: `select[tmSelect]`
    adds `placeholder` as a leading empty option and draws the closed control in `--color-fg-muted` while it is
    chosen, `tm-form-field` links and colours the error (question 37), and a single-line `select` uses `height`
    (`--control-height-sm`, `-md`, `-lg`) with zero block padding so all three sizes match across browsers.
43. **The checkbox guide leaves the mark to the browser, and neither links its explanation nor styles its error.**
    `specimens.mjs` omits `.checks` and `.check` from `components.css`, so the guide shows the browser's unthemed
    13 px box (which ignores nested `data-theme` surfaces and shows no invalid border), sets `"Includes
    attachments."` and `"Select a permission."` as bare unlinked text outside `<label>` (concatenated without a
    space in Description's Invalid state), and in `new-token/no-access.html` puts `<small>` inside `<label>` while
    marking only the first input invalid. Reading: `input[type="checkbox"][tmCheckbox]` stays a native checkbox
    drawn at `--icon-size` (18 px, with a 24 px `--target-min` hit area) from the tokens across unchecked, checked,
    indeterminate, invalid and disabled states; `tm-checkbox` keeps `description` outside `<label>` and links it
    through `aria-describedby` so explanations wrap under the label without lengthening the accessible name; and
    `fieldset[tmCheckboxGroup]` (or a standalone `tm-checkbox`) announces `error` through `small[tmInlineMessage]`,
    linking it and marking the permission inputs `aria-invalid="true"` (question 37).
44. **The radio group guide leaves the mark to the browser, neither styles nor announces its error, and leaves cards half-wired.**
    `components.css` has no `input[type="radio"]` rule, so `radio-group.html` draws the browser's unthemed 13 px dot
    (which ignores nested `data-theme` surfaces, sits below the 24 px target minimum, and shows no invalid border or
    error message), and its Cards specimen wraps `<label class="cluster">` inside `.card` in a `.cluster`, leaving
    card padding unclickable, showing no selected card edge (unlike `.choice--on` in `appearance/default.html`), and
    adding no phone stacking rule for its own "Stack cards when their visible names would be cut off". Reading:
    `input[type="radio"][tmRadio]` stays a native radio input drawn as an 18 px (`--icon-size`, with a 24 px
    `--target-min` hit area) circle from the tokens across default, hover, focus, active, checked, invalid and
    disabled states, sharing `fieldset[tmRadioGroup]`'s generated or explicit `name` so Tab enters the checked option
    and arrow keys move and select within the group even when Angular reactive forms omit `name`; `tm-radio` keeps
    `description` outside `<label>` linked through `aria-describedby`, and in `variant="cards"` stretches the native
    label target across the card, thickens the chosen card's edge to 2 px in `--color-accent` (question 17), and
    stacks cards under 768 px; and `fieldset[tmRadioGroup]` (or a standalone `tm-radio`) announces `error` through
    `small[tmInlineMessage]`, linking it and marking the radios `aria-invalid="true"` without clearing the current
    choice (question 37).
45. **The switch guide neither associates its label nor separates or links its description, wraps the switch under long text, and leaves a disabled switch undimmed.**
    `specimens.mjs` sets `"Desktop alerts"` as bare unclickable text beside `<button role="switch" aria-label="Desktop alerts">`
    inside `.cluster` (`flex-wrap: wrap`, which drops the switch below a multi-line label in the state matrix against
    `"Keep the switch beside its own label. Wrap the supporting text first"`), concatenates
    `"Desktop alertsOnly for new mail"` in Description without a space, muted `<small>` or `aria-describedby`, and in
    `components.css` omits `:hover`, `:active`, `:disabled` and `forced-colors` rules on `.switch` (leaving
    `notifications/unsupported.html` undimmed with `button:disabled { cursor: wait }`, like questions 6 and 23).
    Reading: `button[tmSwitch]` stays a native `<button type="button" role="switch">` (44 × 24 px track, 18 px thumb)
    drawn from the tokens across off, on, hover, focus-visible, active, disabled (`opacity: 0.6`, default cursor) and
    forced-colours states, working with Angular forms and `[(checked)]` while leaving the state unchanged when `(click)`
    calls `preventDefault` (for opt-in notification permission); and `tm-switch` keeps the switch beside its `<label>`
    without wrapping onto a second row (`labelPosition` `'left'` or `'right'`, matching DOM and visual order) while
    wrapping `description` outside `<label>` in muted `<small>` linked through `aria-describedby`.
46. **The setting guide neither associates its name nor links its explanation, announces `changed` silently, and leaves narrow-card wrapping in `ds.css` only.**
    `specimens.mjs` sets `<b>Desktop alerts</b>` / `<b>Preferences</b>` and `<small>On this device</small>` as unlinked
    text beside `<button role="switch" aria-label="Desktop alerts">`, `example('select', 'Native')` or `<button>Edit</button>`
    (and `mail/default.html` puts bare `<select aria-label="…">` beside unlinked `.setting__text`), swaps `"On this device"`
    for a bare `<small>Saved</small>` with no `role="status"` when `changed` (so saving while preserving focus says nothing,
    against WCAG 4.1.3), and puts `.setting__text`'s `flex: 1 1 var(--size-144)` narrow-card wrapping basis in `ds.css`
    instead of `components.css`. Reading: `tm-setting` (`tm-setting, [tmSetting]`, with optional `[tmSettingIcon]`)
    provides `SWITCH_ITEM` and `FORM_FIELD` so a direct `button[tmSwitch]` or `FieldControl` (`select[tmSelect]`, sized to
    `width: auto; max-width: 100%`) is labelled by `<label class="setting__name">` and described by an in-place
    `small[tmInlineMessage]` (`role="status"`) that switches politely between `description`, `changedLabel` (`"Saved"`) and
    `error` without moving focus (questions 15 and 37); a nested `tm-form-field` keeps its own `<label>`, a direct action
    button or link keeps its own accessible name while receiving the setting's name and explanation through
    `aria-describedby`, and `.setting__text` keeps `flex: 1 1 var(--size-144)` so controls move below the description on a
    narrow card instead of clipping at the phone edge.
47. **The file upload specimen omits Remove and progress, and clips names.** The catalog requires a wrapping
    filename above progress and room for Remove. The specimen offers Open even during upload, uses a single
    file input labelled “Attach files” even under “Drop files or choose”, and truncates names in `components.css`.
    `tm-file-upload` uses the visible label and a multiple picker, wraps names, shows a named `tm-progress-bar`,
    limits Open to attached files, retains failures for Retry and keeps Remove available per file (L2-043).
    Pending and failed transfers invalidate the Angular control. The host supplies transfer states and guards Send.
48. **Combobox examples lose the active option and typing focus.** The guide calls for
    `aria-activedescendant`, but the specimen gives options no IDs or visible highlight. It disables
    the query during lookup and hides the controlled list while reporting it expanded. `tm-combobox`
    keeps the field editable and the list available, marks the current option with a leading edge and
    selected background, and announces lookup and empty results through the form field. Multiple uses
    removable chips in place of the static example so both pointer and keyboard users can remove an
    entry (L2-042). The host supplies distinct names and owns async lookup and stale reply handling.
49. **Search specimens omit Clear and show stale options.** The guide lists a clear action but hides
    the native cancel button without replacing it. Suggestions keeps the sample list even during
    loading and no results. The flex layout also shrinks the field below its declared height.
    `tm-search` uses the token's 44 px height, a named Clear search button and the raised suggestion
    panel from the design CSS. Query and Filter use native search semantics. With suggestions the
    input controls a listbox and announces pending or empty results. Enter searches the typed text
    until an arrow selects an option (L2-039). The host can project `tmChipRemove` below the field
    for removable filters and retain them on empty results. Navigation links stay links.
50. **Form layout specimens omit the legend and let the grid decide the phone layout.** The guide
    asks for a visible legend and one column below 768 px. `form[tmFormLayout]` names a native form
    from its fieldset legend, stacks fields on phones and keeps short pairs together only when the
    panel has room. The host supplies field errors and handles `attempt`. A failed attempt focuses
    the summary with one `tmErrorLink` per invalid field. Blur and input validation leave focus alone.
    During submission a disabled fieldset locks controls without resetting the draft (TM-041, TM-042).
51. **Tooltip specimens draw the hint in every state.** The catalog asks for hover or focus and Escape.
    Wrap one visibly named `tmTooltipTrigger` in `tm-tooltip`. Its description stays linked at rest.
    The hint stays open while focused or hovered, including over the hint itself. Escape dismisses it
    without moving focus. A disabled button can still explain itself on hover. At an edge the hint can
    move left or above or below its trigger. The guide's Shortcut uses the ordinary surface key cap,
    so `tm-shortcut` needs no colour override (TM-041, TM-042).
52. **Popover shows an expanded default specimen and calls the anchor a disclosure.** The live
    `tm-popover` starts closed. The three variant stories and Open show the named non-modal panel.
    Enter or Space opens it and focuses the first control. Escape and Cancel return to the anchor.
    Moving focus outside closes the panel without taking focus back. Project body content and
    `[tmPopoverAction]` controls, then call `close()` after a successful action. The panel flips
    above the anchor or scrolls when space is short. As in question 3, Save retains the 44 px phone
    target even where the guide draws a 36 px button (TM-041, TM-042, L2-047, L2-048).
53. **Menu shows a visible list while More reports collapsed.** The live default starts closed.
    The five variant stories start open with focus on the first action. More always reports the
    actual state. Sections uses a full-width `tm-divider` where the specimen's rule shrinks to a dot.
    The checked story pairs a visible check with `aria-checked` on Starred. The host updates
    `checked` on `chosen` and owns any global shortcut. The surface cap from `tm-shortcut` works in
    both themes. Disabled items remain reachable by arrow and type-ahead but cannot run. Escape
    returns to More. A short viewport flips or scrolls the list (TM-041, TM-042, L2-047, L2-048).
54. **Dialog specimens show an inline panel even for Full screen and disable both actions while busy.**
    The live native modal follows the catalog and the scrim styles. Below 640 px it becomes a bottom
    sheet, except Full screen which fills the viewport at every width. Only the body scrolls. Cancel
    receives focus first and remains available with Escape while confirmation is disabled or busy.
    Busy announces progress and failed saves keep the body intact. The invalid story associates the
    error with Account. Project body content and optional `[tmDialogAction]` controls, bind `[(open)]`
    and close after a successful `confirmed` action. The shortcuts story shows `tm-shortcut` rows
    and lets the host reopen help with `?` (TM-041, TM-042, L2-046, L2-047, L2-049).
