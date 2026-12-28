# 005 — Draw the new logo everywhere

**Status:** Completed · **Type:** Slice · **Journey:** — · **Effort:** 2 hours

## Goal

The app, its installed icons, the browser tab, the mocks and the project page show the current Tutti Mail logo
from Magic Patterns, and no earlier one.

## Requirements

- [L2-045](../specs/L2.md#l2-045-local-resources-and-product-identity) — criterion 3, the current logo and tab icons

## Design

- [Install and reconnect the web app](../detailed-designs/web/install-the-app/README.md)
- [Identity](../design/README.md#identity)

## Definition of done

See [the definition of done](../definition-of-done.md).

- [x] 1. L1/L2 requirements added or updated
- [ ] 2. Journeys updated at start — N/A: no journey gains or loses a step
- [x] 3. Magic Patterns design confirmed (UI)
- [x] 4. HTML mocks match the design (UI)
- [x] 5. Design system updated (UI)
- [x] 6. Detailed design written
- [x] 7. Acceptance tests written and failing, then passing. Applicable checks pass.
- [x] 8. Requirement statuses, journeys and this issue's status updated. Changes pushed to `main`

## Notes

- Source: "Logo and Wordmark" (`nVFaeoNvvkdterZSkwrvfi`) and `shared/Brand.tsx` in the Magic Patterns project.
- The inbox-zero and setup drawings of the earlier mark became the new mark, as the app frames draw them.
- The five small dots on mail a program sent are Tutti's mark, not this product's logo, and stay.
- `favicon.ico` under 32 px is the small mark in one colour, so it shows on light and dark browser chrome.
