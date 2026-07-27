# Recommended GitHub labels

This file documents a suggested label set for **API Explorer**. It is a recommendation only — do not apply these automatically via API unless a maintainer chooses to.

Create or adjust labels under **GitHub → Issues → Labels**.

## Type / intent

| Label             | Color (hex) | Description                                      |
| ----------------- | ----------- | ------------------------------------------------ |
| `bug`             | `d73a4a`    | Something isn't working                          |
| `enhancement`     | `a2eeef`    | Improvement to an existing capability            |
| `feature`         | `5319e7`    | Net-new user-facing capability                   |
| `documentation`   | `0075ca`    | Improvements or additions to docs                |
| `discussion`      | `d4c5f9`    | Open-ended design or product conversation        |
| `question`        | `d876e3`    | Further information is requested                 |

## Contributor onboarding

| Label              | Color (hex) | Description                                         |
| ------------------ | ----------- | --------------------------------------------------- |
| `good first issue` | `7057ff`    | Good for newcomers                                  |
| `help wanted`      | `008672`    | Extra attention is needed; contributions welcome    |

## Area

| Label         | Color (hex) | Description                                      |
| ------------- | ----------- | ------------------------------------------------ |
| `frontend`    | `1d76db`    | Client UI / React feature work                   |
| `backend`     | `0e8a16`    | Server routes (for example `/api/proxy`)         |
| `ui/ux`       | `e4e669`    | Visual design, layout, interaction polish        |
| `performance` | `fbca04`    | Speed, responsiveness, bundle or runtime cost    |
| `security`    | `b60205`    | Security-related fixes or hardening              |

## Process (optional)

| Label            | Color (hex) | Description                                |
| ---------------- | ----------- | ------------------------------------------ |
| `duplicate`      | `cfd3d7`    | Already tracked elsewhere                  |
| `wontfix`        | `ffffff`    | Will not be worked on                      |
| `invalid`        | `e4e669`    | Not applicable or not reproducible         |
| `blocked`        | `000000`    | Waiting on a decision or dependency        |
| `needs triage`   | `ededed`    | Maintainer review needed                   |
| `breaking change`| `b60205`    | Introduces incompatible behavior           |

## Usage tips

- Prefer **one type label** (`bug`, `enhancement`, `feature`, `documentation`, `discussion`) plus **area labels** as needed.
- Use `good first issue` only when acceptance criteria and suggested files are clear (see the good-first-issue template).
- Use `security` carefully; actual vulnerability reports should follow [SECURITY.md](../SECURITY.md), not public issues when sensitive.
