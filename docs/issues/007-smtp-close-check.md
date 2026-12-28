# 007 — Verify an early SMTP disconnect

**Status:** Completed · **Type:** Test · **Journey:** J31 · **Effort:** 1 hour

## Goal

Keep checking that SMTP closes an over-limit submission before sign-in, even if the server
closes while the client is writing. On [macOS CI](https://github.com/QuinntyneBrown/tutti-mail/actions/runs/52249094705)
the test asked for a stream on a disconnected client and threw before checking the result.

## Requirements

[L2-018](../specs/L2.md#l2-018-authenticated-smtp-submission) · [TM-006](../requirements.md#tm-006-limits-p-t)

## Design

[Submit mail over SMTP](../detailed-designs/sending/submit-by-smtp/README.md)

## Definition of done

- [x] 1. Clarify the existing submission limit under L1-004 and L2-018.
- [x] 2. Record the check in [J31](../journeys.md).
- [x] 3–5. Magic Patterns, mocks and design system — N/A. Only the test client changes.
- [x] 6. Describe the disconnect during submission.
- [x] 7. Verify the early close, reject a timeout and run the full suite.
- [x] 8. Update the requirement, journey and issue index.

## Notes

Two temporary loopback checks exercised the test client. An already reset connection
reproduced the CI exception. Reusing the write stream let the read detect that close.
With the peer still connected and silent, the check returned false after ten seconds.
The [original test](../../server/tests/TuttiMail.Server.Tests/SecurityTests.cs) still requires
the greeting and the disconnect. The server and its limits are unchanged.
