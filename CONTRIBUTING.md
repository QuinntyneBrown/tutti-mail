# Contributing to Tutti Mail

Thank you for your interest in contributing. This guide explains how work is
planned, built and shipped in this repository.

## Code of conduct

This project follows the [code of conduct](CODE_OF_CONDUCT.md).

## Tracking work

All work is tracked as numbered Markdown issues in [`docs/issues/`](docs/issues/README.md).
Do not use GitHub Issues. Create a new issue from
[`docs/issues/TEMPLATE.md`](docs/issues/TEMPLATE.md) and add it to the [issue index](docs/issues/README.md).

## Definition of done

Follow the [definition of done](docs/definition-of-done.md) for each software issue.

1. Update the requirements in [`docs/specs/`](docs/specs/), then the [journeys](docs/journeys.md).
2. For UI work, confirm the Magic Patterns designs, then the HTML mocks in
   [`docs/mocks/`](docs/mocks/), then the [design system](docs/design-system/).
3. Write the detailed design in [`docs/detailed-designs/`](docs/detailed-designs/).
4. Implement with ATDD, starting from a failing acceptance test.

## Coding conventions

- Use one folder for each Angular component with separate `.ts`, `.html` and `.scss` files.
- CSS class names follow BEM and use the design tokens. Avoid utility-class frameworks.
- The specs decide behaviour. The [design system](docs/design-system/README.md) defines the shared styles and controls.

## Testing

Use Node.js 24 and the .NET 10 SDK. Run the full suite before pushing software changes.

```bash
npm test
```

For design-only changes, follow the [mock checks](docs/mocks/README.md) and [design-system checks](docs/design-system/README.md).

## Committing

Work in a separate Git worktree. Keep commits small and use a GitHub `noreply`
address. Start issue commits with the issue number, such as `001: Local sign-in`.
Fetch and rebase onto `origin/main`, run the applicable checks and push directly
to `main`. Verify the remote commit and remove your worktree. Never force-push.

This repository is public. Use fictional addresses such as `quinntyne@home.arpa`.
Keep real mail, credentials, certificates and personal details out of commits
and screenshots. Follow [SECURITY.md](SECURITY.md) for private reports.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
