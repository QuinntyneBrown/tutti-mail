# Tutti Mail design system

Open [the guide](index.html) from disk. Search for a component or press T to switch themes.
The [mail mocks](../mocks/index.html) share these styles. Examples use fictional data and show UI states. The controls do not change an account or deliver mail.

## Source files

- [CSS tokens](tokens/tokens.css) define 338 names. [DTCG JSON](tokens/tokens.json) exports the base values and theme overrides.
- [Contrast pairs](tokens/contrast-pairs.json) cover 114 combinations per theme.
- [Component CSS](assets/components.css) includes the BEM mail shell and controls. The web app continues to import the shared tokens through [its existing entry](../design/tokens.css).
- [Catalog](src/catalog.mjs), [examples](src/specimens.mjs) and [guides](src/guides.mjs) generate the HTML. Edit these sources and run the build below.

## Drift log

| Reference | Observation | Resolution |
| --- | --- | --- |
| Inbox, composer | The mock and product token files split the same palette. | Both now import one source. Nested themes rebind their own semantic aliases. |
| Inbox | Small count and initials text fell below 12 px. Row text used 14.5 px. | Use 12 px for small labels and 14 px for row text. |
| Apps | A solid blue badge lost contrast in Night. | Use a mid-blue with sufficient contrast for both text and the surface. |
| Setup and compose | Long names and invalid recipients squeezed neighbouring fields. | Let the field shrink and wrap the invalid recipient onto its own line. |
| Mail shell | Generic grid thresholds differ from the rail and reading pane. | Preserve the 1200 px split and 1600 px wide layout. Fine offsets inside mark artwork stay independent of layout spacing. |
| Companion controls | The core catalog includes controls such as breadcrumbs and sortable tables beyond the current routes. | The sources link to related workflows. Examples are design guidance only. |

## Verification

The extraction covered 43 screens and 279 HTML states. Both structural checks passed, as did the 228 contrast checks. Browser review covered the index, colour reference, button, dialog and text field in both themes at 360 and 1280 px.

Run from the repository root with the two installed skill folders in $ds and $skill.
Review at 360 and 1280 px in both themes. Check the live values, focus rings, nested specimens and long labels.

```powershell
python "$ds/scripts/tokens_to_json.py" docs/design-system/tokens/tokens.css
node docs/design-system/build.mjs
node --test tests/design-system.test.mjs tests/mocks.test.mjs
python "$ds/scripts/check_design_system.py" docs/design-system
python "$ds/scripts/check_contrast.py" docs/design-system/tokens/tokens.css
node docs/design/check-contrast.mjs
python "$skill/scripts/check_mocks.py" docs/mocks
python "$skill/scripts/screenshot_mocks.py" docs/mocks
```

## Foundations

| Page | Purpose |
| --- | --- |
| [Color](foundations/color.html) | Color guidance |
| [Typography](foundations/typography.html) | Typography guidance |
| [Spacing](foundations/spacing.html) | Spacing guidance |
| [Layout](foundations/layout.html) | Layout guidance |
| [Elevation](foundations/elevation.html) | Elevation guidance |
| [Shape](foundations/shape.html) | Shape guidance |
| [Motion](foundations/motion.html) | Motion guidance |
| [Iconography](foundations/iconography.html) | Iconography guidance |
| [Theming](foundations/theming.html) | Theming guidance |
| [Responsive](foundations/responsive.html) | Responsive guidance |
| [Accessibility](foundations/accessibility.html) | Accessibility guidance |
| [Content](foundations/content.html) | Content guidance |

## Components

| Page | Purpose |
| --- | --- |
| [Button](components/button.html) | Give Send the strongest emphasis in the composer. |
| [Button group](components/button-group.html) | Cluster related actions on the reading pane. |
| [Link](components/link.html) | Describe where to get help signing in. |
| [Menu](components/menu.html) | Keep infrequent actions one step away from the thread. |
| [Text field](components/text-field.html) | Ask for one value and show the format before entry. |
| [Textarea](components/textarea.html) | Give a reply room to grow without moving Send off screen. |
| [Select](components/select.html) | Choose a time zone or a short delay from a fixed list. |
| [Combobox](components/combobox.html) | Suggest people as the sender filter changes. |
| [Checkbox](components/checkbox.html) | Choose independent permissions for one app. |
| [Radio group](components/radio-group.html) | Choose exactly one appearance for the device. |
| [Switch](components/switch.html) | Change one persistent preference in place. |
| [File upload](components/file-upload.html) | Attach files and keep unsuccessful uploads available to retry. |
| [Form field](components/form-field.html) | Connect account details to instructions and a specific correction. |
| [Form layout](components/form-layout.html) | Group related setup values under one task. |
| [Top bar](components/top-bar.html) | Keep search and the current account within reach. |
| [Sidebar](components/sidebar.html) | Switch mailboxes while keeping unread counts visible. |
| [Tabs](components/tabs.html) | Switch between ways to connect the same device. |
| [Breadcrumb](components/breadcrumb.html) | Orient a reader within settings when a deep link hides the previous step. |
| [Pagination](components/pagination.html) | Move through a bounded set of conversations. |
| [Stepper](components/stepper.html) | Explain a multi-step connection process in order. |
| [Skip link](components/skip-link.html) | Jump past repeated navigation to the current mailbox. |
| [Command palette](components/command-palette.html) | Find an action without leaving the conversation. |
| [Card](components/card.html) | Group the display name and address in one settings surface. |
| [Accordion](components/accordion.html) | Expose earlier messages without displacing the newest reply. |
| [Dialog](components/dialog.html) | Confirm a consequential change to account access. |
| [Drawer](components/drawer.html) | Bring mailbox navigation over a narrow reading area. |
| [Popover](components/popover.html) | Show account details next to the account control. |
| [Tooltip](components/tooltip.html) | Explain a compact toolbar action on hover or focus. |
| [Divider](components/divider.html) | Separate messages without adding another container. |
| [Container](components/container.html) | Align groups of controls inside the mail shell. |
| [Table](components/table.html) | Compare account names and access in an aligned view. |
| [List](components/list.html) | Scan a mailbox in its natural reading order. |
| [Description list](components/description-list.html) | Pair connection details with values that can be copied. |
| [Avatar](components/avatar.html) | Distinguish people quickly in a thread. |
| [Badge](components/badge.html) | Explain the state of a connected app at a glance. |
| [Chip](components/chip.html) | Choose a filter or remove a single recipient. |
| [Code block](components/code-block.html) | Make a local hostname easy to recognise and copy. |
| [Timeline](components/timeline.html) | Group events from the home server in time order. |
| [Toast](components/toast.html) | Confirm an action without interrupting reading. |
| [Alert](components/alert.html) | Explain a persistent condition that affects the current mailbox. |
| [Inline message](components/inline-message.html) | Explain how to correct a single field. |
| [Progress bar](components/progress-bar.html) | Show transfer progress for one attachment. |
| [Spinner](components/spinner.html) | Explain a short wait while Send is processing. |
| [Skeleton](components/skeleton.html) | Reserve the final row geometry while the mailbox loads. |
| [Empty state](components/empty-state.html) | Explain why the current list contains no conversations. |
| [Error page](components/error-page.html) | Keep the mail shell available when a destination cannot load. |
| [Conversation row](components/conversation-row.html) | Identify the sender and subject before showing a preview. |
| [Message](components/message.html) | Keep human and automated messages distinguishable in a thread. |
| [Composer](components/composer.html) | Keep a draft editable while the reader checks other conversations. |
| [Attachment](components/attachment.html) | Identify what will be opened before a file action. |
| [Search](components/search.html) | Search mail by sender or phrase. |
| [Setting](components/setting.html) | Explain a preference beside its saved value. |
| [Shortcut](components/shortcut.html) | Teach fast actions alongside the equivalent controls. |

## Patterns

| Page | Purpose |
| --- | --- |
| [Forms](patterns/forms.html) | Forms workflow |
| [Feedback](patterns/feedback.html) | Feedback workflow |
| [Empty states](patterns/empty-states.html) | Empty states workflow |
| [Navigation](patterns/navigation.html) | Navigation workflow |
| [Dialogs](patterns/dialogs.html) | Dialogs workflow |
| [Tables](patterns/tables.html) | Tables workflow |
| [Notifications](patterns/notifications.html) | Notifications workflow |
| [Content](patterns/content.html) | Content workflow |
