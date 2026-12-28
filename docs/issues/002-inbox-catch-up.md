# 002 — Catch up when the inbox connects

**Status:** Completed · **Type:** Bug · **Journey:** J02 · **Effort:** 2 hours

## Goal

Show mail delivered between the first inbox read and the start of live updates.
The second tab missed a delivery in [CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52211365444).

## Requirements

- [TM-031 — Live updates](../requirements.md#tm-031-live-updates-p-t)
- [L2-037 — Live updates and catch-up](../specs/L2.md#l2-037-live-updates-and-catch-up)

## Design

[Follow mailbox changes](../detailed-designs/mailbox/follow-changes/README.md)

## Definition of done

- [x] 1. Cover delivery during the initial connection in L1 and L2.
- [x] 2. Record [J02](../journeys.md#j02-receive-mail-while-opening-the-inbox).
- [x] 3. Magic Patterns — N/A. The change concerns when the app reads mail.
- [x] 4. HTML mocks — N/A. Inbox states stay the same.
- [x] 5. Design system — N/A. No visual or component changes.
- [x] 6. Describe the initial connection in the event sequence.
- [x] 7. Reproduce the missed delivery with a real server and pass the full suite.
- [x] 8. Update the status, journey and issue index.

## Notes

The browser tests hold back the event request or the first inbox response. Both
cases lost a row before the fix. Both pass in Chromium, WebKit and Firefox.
