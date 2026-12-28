# 008 — Check gallery stories one component at a time

**Status:** Completed · **Type:** Test · **Journey:** J43 · **Effort:** 1 day

## Goal

Check every registered gallery address as the library grows. [Windows CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52257938987)
timed out after five seconds while one test tried to render every component's stories.
A failure should identify the component and leave the rest of the gallery testable.

## Requirements

- [L2-047](../specs/L2.md#l2-047-accessible-themes-and-motion) · TM-042
- [Component library coverage](../../web/projects/components/COVERAGE.md#working-on-the-library)

## Design

[Adapt the mailbox to the screen](../detailed-designs/web/adapt-the-layout/README.md)

## Definition of done

- [x] 1. Document the existing gallery check under L1-008 and L2-047.
- [x] 2. Record the contributor's [gallery journey](../journeys.md).
- [x] 3–5. Magic Patterns, mocks and design system — N/A. Only the tests change.
- [x] 6. Describe how gallery addresses are checked.
- [x] 7. Verify coverage by component and run the suite.
- [x] 8. Update the issue, requirement, journey and index.

## Notes

The first local run used a registry of 26 entries with 234 stories. It
reported 26 rendering results and three gallery checks. The index check covered links
in both themes. Temporarily hiding the disabled switch failed only the switch test,
which named `switch/state-disabled`.

For a growth check, eight sets of the same real stories ran under distinct addresses.
The old test timed out. All 211 checks passed with the new grouping, the slowest in
516 ms. Both runs used the default five-second timeout. The extra addresses were temporary.

After the Setting component landed, the next run covered 27 entries and 242 stories.
All 30 tests passed without editing the test list.
