# Security Policy

## Reporting a vulnerability

Do not open a public issue for a security problem.

Use GitHub's private vulnerability reporting on the repository's **Security**
tab. If you cannot use it, contact the maintainers directly.

Please include:

- What the issue is and its impact.
- Steps to reproduce it, ideally with a minimal proof of concept.
- The affected version or commit and the environment where you saw it.

We will acknowledge the report, keep you updated as we work on a fix, and
credit you in the release notes unless you ask us not to.

## Supported versions

Only the latest release is supported. Fixes land on `main` and are released
from there.

## Scope

In scope:

- The API and UI in this repository.
- Authentication, authorization, and session handling.
- File upload and download handling.
- Anything that exposes member data or credentials.

Out of scope:

- Vulnerabilities in third-party services and dependencies. Report those to
  the upstream project. Dependency updates are tracked by Dependabot.
- Scanner findings with no demonstrated impact.
- The development helpers that are disabled outside the development
  environment, such as the developer login endpoint and the `/dev` router.

## Secrets and data

This is a public repository. Never commit real credentials, member data, or
production configuration. `.env` files and the local `dev_data` directory are
ignored, and continuous integration runs a secret scan on every change.
