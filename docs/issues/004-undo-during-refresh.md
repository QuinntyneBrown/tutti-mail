# 004 — Keep keyboard Undo in sync with live mail

**Status:** Completed · **Type:** Bug · **Journey:** J20 · **Effort:** 1 day

## Goal

When Undo brings a row back into the inbox, return the keyboard and reading pane to it
unless the reader has moved on. [Windows CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52226895098)
lost the original conversation during keyboard triage.

## Requirements

- [L2-048 — Keyboard navigation and actions](../specs/L2.md#l2-048-keyboard-navigation-and-actions) · TM-041
- [L2-034 — Atomic bulk actions](../specs/L2.md#l2-034-atomic-bulk-actions) · TM-025
- [L2-037 — Live updates and catch-up](../specs/L2.md#l2-037-live-updates-and-catch-up) · TM-031

## Design

[Organize and remove mail](../detailed-designs/mailbox/organize-mail/README.md)

## Definition of done

- [x] 1. Clarify the existing keyboard requirement under L1-008 and L2-048.
- [x] 2. Update [J20](../journeys.md) for Undo during a refresh.
- [x] 3–5. Magic Patterns, mocks and design system — N/A. Only the order of applying responses changes.
- [x] 6. Document the archive and Undo sequence.
- [x] 7. Reproduce the missed return, check the opposite response order and run the suite.
- [x] 8. Update the issue, requirement, journey and index.

## Notes

The keyboard test also failed on Windows at `749ab94` and passed on rerun.
The [regression test](../../e2e/tests/keyboard.spec.ts) delays the real Undo request,
delivers another message and lets the two inbox reads overlap. The first response
restores the row while the second is in flight. The [live mail test](../../e2e/tests/live-and-installed.spec.ts)
checks the reverse order. Both pass in Chromium, WebKit and Firefox.
