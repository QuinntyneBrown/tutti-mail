# 001 — Sign in automatically on the server computer

**Status:** Completed · **Type:** Slice · **Journey:** J01 · **Effort:** 1 day

## Goal

After setup, open local mail directly in development and on an installed server.
Keep password sign-in available for other accounts and devices.

## Requirements

- [TM-012 — Passwords and sessions](../requirements.md#tm-012-passwords-and-sessions-p)
- [TM-016 — Automatic local sign-in](../requirements.md#tm-016-automatic-local-sign-in-p)
- [L2-071 — Local sign-in](../specs/L2.md#l2-071-local-sign-in)

## Design

[Sign in locally](../detailed-designs/accounts/sign-in-locally/README.md)

## Definition of done

- [x] 1. Record requirements and acceptance criteria.
- [x] 2. Describe [J01](../journeys.md#j01-open-mail-on-the-server-computer).
- [x] 3. Magic Patterns — N/A. Only the startup routing decision changes.
- [x] 4. HTML mocks — N/A. Setup, sign-in and inbox keep their existing states.
- [x] 5. Design system — N/A. No component or token changes.
- [x] 6. Document the design and API.
- [x] 7. Start with failing acceptance tests and pass `npm test`.
- [x] 8. Update status, journey and index.

## Notes

The server creates the owner during first run. A browser already signed in as another
person keeps that session. Signing out still lets a person switch accounts.
