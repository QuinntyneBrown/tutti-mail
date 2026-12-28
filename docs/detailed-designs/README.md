# Detailed designs

Each feature links [requirements](../specs/L2.md) to the implementation and shows the main decisions in sequence diagrams. The [architecture](../architecture.md) describes the system as a whole.

| Area | Feature | Requirements |
| --- | --- | --- |
| Service | [Reach the local mail service](service/reach-local-mail/README.md) | L2-001, L2-002, L2-004, L2-061 |
| Service | [Verify the server identity](service/verify-server-identity/README.md) | L2-003, L2-067 |
| Service | [Connect a program](service/connect-a-program/README.md) | L2-053, L2-054 |
| Service | [Use mail from a program](service/use-mail-tools/README.md) | L2-055, L2-056, L2-057, L2-058, L2-059, L2-060 |
| Accounts | [Create the first owner](accounts/create-owner/README.md) | L2-005 |
| Accounts | [Manage household members](accounts/manage-members/README.md) | L2-006, L2-007, L2-009 |
| Accounts | [Sign in to web mail](accounts/sign-in/README.md) | L2-010, L2-011, L2-013 |
| Accounts | [Sign in locally](accounts/sign-in-locally/README.md) | L2-071 |
| Accounts | [End access on other devices](accounts/end-sessions/README.md) | L2-012 |
| Accounts | [Grant and revoke app access](accounts/authorize-apps/README.md) | L2-013, L2-014, L2-015 |
| Accounts | [Change profile and mail preferences](accounts/change-preferences/README.md) | L2-008, L2-047 |
| Sending | [Write and recover a draft](sending/save-a-draft/README.md) | L2-024, L2-025, L2-042, L2-051 |
| Sending | [Attach and download files](sending/attach-files/README.md) | L2-026, L2-043 |
| Sending | [Submit a local message](sending/submit-local-mail/README.md) | L2-015, L2-016, L2-017, L2-020 |
| Sending | [Reply or forward a message](sending/respond-to-mail/README.md) | L2-023, L2-044 |
| Sending | [Submit mail over SMTP](sending/submit-by-smtp/README.md) | L2-013, L2-016, L2-017, L2-018, L2-019, L2-020 |
| Sending | [Delay or undo a send](sending/undo-a-send/README.md) | L2-027, L2-028, L2-029 |
| Sending | [Deliver and group local mail](sending/deliver-local-mail/README.md) | L2-021, L2-022, L2-030 |
| Mailbox | [Browse a mailbox](mailbox/browse-mail/README.md) | L2-031, L2-038, L2-068, L2-069 |
| Mailbox | [Search local mail](mailbox/search-mail/README.md) | L2-035, L2-036, L2-039, L2-068 |
| Mailbox | [Read a conversation safely](mailbox/read-conversations/README.md) | L2-040, L2-041 |
| Mailbox | [Organize and remove mail](mailbox/organize-mail/README.md) | L2-032, L2-033, L2-034, L2-069 |
| Mailbox | [Follow mailbox changes](mailbox/follow-changes/README.md) | L2-037, L2-052 |
| Web | [Install and reconnect the web app](web/install-the-app/README.md) | L2-045, L2-050, L2-070 |
| Web | [Adapt the mailbox to the screen](web/adapt-the-layout/README.md) | L2-046, L2-047 |
| Web | [Navigate and act by keyboard](web/use-the-keyboard/README.md) | L2-048, L2-049 |
