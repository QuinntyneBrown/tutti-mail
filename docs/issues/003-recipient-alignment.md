# 003 — Check recipient alignment during motion

**Status:** Completed · **Type:** Test · **Journey:** J03 · **Effort:** 30 minutes

## Goal

Detect a misplaced recipient chip even while the phone composer moves into view.
[CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52210235287) reported a 30.6 px offset.

## Requirements

[L2-046](../specs/L2.md#l2-046-responsive-mailbox-and-settings) · [TM-042](../requirements.md#tm-042-responsive-and-accessible-p)

## Design

[Adapt the mailbox to the screen](../detailed-designs/web/adapt-the-layout/README.md)

## Definition of done

- [x] 1. Clarify the existing phone check under L1-008 and L2-046.
- [x] 2. Record [J03](../journeys.md#j03-address-a-message-on-a-phone).
- [x] 3–5. Magic Patterns, mocks and design system — N/A. Only the test changes.
- [x] 6. Describe how to compare positions during motion.
- [x] 7. Reproduce the timing failure and retain the original threshold.
- [x] 8. Update the journey and issue index.

## Notes

Finishing the opening animation between the original measurements produced a
32 px difference. In both frames the two centers were actually level. The
same-frame check measured 0 px in each position and failed when the chip
alone moved 10 px in a temporary browser test.
