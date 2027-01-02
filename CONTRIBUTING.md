# Contributing to YP Manager

Thanks for your interest in improving YP Manager, the CRM for the Young Professionals Career Engagement Program (YPCEP).
This document explains how to set up the project, propose changes, and get them reviewed.

By participating, you agree to be respectful and constructive in all project spaces, including issues, pull requests,
and reviews.

## Getting started

1. Read `DEVELOPMENT.md` and follow the setup steps (`make setup`, `make database`, `make seed`).
2. Read `CODE_STYLE.md`. It covers formatting, comments, GraphQL conventions, and documentation style.
3. Install the pre-commit hooks during setup; they run `make format` before each commit.

## Finding work

- Browse the issue tracker, especially issues labeled `good first issue` and `help wanted`.
- Comment on an issue before starting significant work so effort isn't duplicated.
- For a new feature or large change, open a feature request issue first to discuss the approach.

## Branching and commits

Use a branch named `type/short-description`, matching the commit type (for example, `fix/login-redirect`).

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):

`type(scope): short description`

Keep each commit self-contained and avoid unrelated changes in the same commit.
Never commit directly to `main`.

## Pull requests

- Target `staging`, which will deploy to the hosted staging environment on merge. Pushes to `main` triggers prod deployments.
- Fill out the pull request template.
- Keep the change focused; split unrelated work into separate pull requests.
- Ensure `make format` and `make lint` pass locally, and that tests and codegen checks pass in CI.
- Update documentation and tests when your change affects behavior.
- A maintainer review is required before merging.

## Use of AI-assisted code

AI-assisted code is welcome, but you are responsible for it.
Follow `CODE_STYLE.md`, keep generated code clean, and test it.
`AGENTS.md` documents the expectations for AI tools working in this repository.

New contributors must disclose if AI is used, and preferably which providers and frameworks they use.
Your first PR and/or issue description must be written without any use of AI.
The only exception is for translation/refinement by non-native English speakers, which must be declared.

All contributors must be able to describe and explain their work without AI if needed.

If your contribution lacks indication of human involvement, maintainers reserve the right to close without explanation.
Please re-open if you believe this is a mistake.


## Reporting bugs and requesting features

Use the issue templates when opening an issue.
For security concerns, do not open a public issue; report them privately as described below.

## Security

Do not disclose security vulnerabilities publicly.
Use GitHub's private vulnerability reporting on the repository's Security tab, or contact the maintainers directly.
Please include reproduction steps and the potential impact.

## License

YP Manager is released under the [MIT License](LICENSE).
By contributing, you agree that your contributions are licensed under the same terms.

## Funding and sponsorship

YP Manager supports the Young Professionals Career Engagement Program.
If you would like to support the program financially, use the Church donation page for the YPCEP:
<https://give.churchofjesuschrist.org/campaigns/81183/donations/new?designation_id=301501858>
