# 006 — Keep focus with the keyboard cursor

**Status:** Completed · **Type:** Bug · **Journey:** J39 · **Effort:** 1 day

## Goal

Move the cursor and focus together so a quick follow-up key acts on the right row.
[macOS CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52237965069)
measured 111 ms to point at the first row of a 50,000-message mailbox. The limit is 100 ms.

## Requirements

- [L2-069 — Browser interaction and scrolling budgets](../specs/L2.md#l2-069-browser-interaction-and-scrolling-budgets) · TM-046
- [L2-048 — Keyboard navigation and actions](../specs/L2.md#l2-048-keyboard-navigation-and-actions) · TM-041

## Design

[Navigate and act by keyboard](../detailed-designs/web/use-the-keyboard/README.md)

## Definition of done

- [x] 1. Clarify the keyboard response under L1-011 and L2-069.
- [x] 2. Update [J39](../journeys.md) for quick moves in a large mailbox.
- [x] 3–5. Magic Patterns, mocks and design system — N/A. The existing cursor and focus styles stay the same. Only timing changes.
- [x] 6. Document the shortcut sequence.
- [x] 7. Reproduce the stale cursor and focus, check rapid moves and run the suite.
- [x] 8. Update the issue, requirement, journey and index.

## Notes

Before the fix, the [keyboard check](../../e2e/tests/keyboard.spec.ts) saw no focused cursor
after any of six consecutive moves in one frame. After the fix all six matched, and Enter
opened the expected conversation. The unchanged [50,000-message test](../../e2e/tests/performance.spec.ts)
measured the first move at 1 ms in Chromium, 1 ms in WebKit and 3 ms in Firefox on a local run.

Rendering the cursor immediately also exposed a race in the existing 20-message triage test.
Two quick archives removed the first two messages while the reading pane stayed on the second.
A separate check now requires the pane and cursor to reach the third together.
