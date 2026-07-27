# Contributing to API Explorer

Thank you for your interest in contributing to **API Explorer**. This guide explains how to set up the project locally, follow our workflow, and submit high-quality contributions.

Please also read our [Code of Conduct](CODE_OF_CONDUCT.md).

## Table of contents

- [How to fork and clone](#how-to-fork-and-clone)
- [Prerequisites](#prerequisites)
- [Local development setup](#local-development-setup)
- [Installing dependencies](#installing-dependencies)
- [Running the project](#running-the-project)
- [Linting](#linting)
- [Tests](#tests)
- [Creating a branch](#creating-a-branch)
- [Branch naming conventions](#branch-naming-conventions)
- [Commit guidelines](#commit-guidelines)
- [Pull request workflow](#pull-request-workflow)
- [Code quality expectations](#code-quality-expectations)
- [Questions and ideas](#questions-and-ideas)

## How to fork and clone

1. Fork the repository on GitHub: [mohsen104/api-explorer](https://github.com/mohsen104/api-explorer).
2. Clone your fork locally:

```bash
git clone https://github.com/<your-username>/api-explorer.git
cd api-explorer
```

3. Add the upstream remote so you can pull the latest changes:

```bash
git remote add upstream https://github.com/mohsen104/api-explorer.git
```

## Prerequisites

- **Node.js** 20 LTS or newer
- **pnpm** 9 or newer (this project uses `pnpm-lock.yaml`)
- A modern browser for manual UI testing
- Git

Install pnpm if needed:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

## Local development setup

1. Fork and clone the repository (see above).
2. Install dependencies.
3. Start the development server.
4. Open [http://localhost:3000](http://localhost:3000).

For architecture and folder layout details, see [docs/development.md](docs/development.md).

## Installing dependencies

From the repository root:

```bash
pnpm install
```

## Running the project

Start the Next.js development server:

```bash
pnpm dev
```

Other useful scripts:

```bash
pnpm build   # production build
pnpm start   # run the production build
pnpm lint    # ESLint
```

## Linting

Run ESLint before opening a pull request:

```bash
pnpm lint
```

Fix reported issues when practical. Do not disable lint rules unless there is a clear, documented reason.

## Tests

This repository does not currently define an automated test suite or `test` script in `package.json`.

Until tests are added:

- Manually verify your changes in the browser (`pnpm dev`).
- Exercise the flows you touched (request builder, collections, environments, import/export, proxy, etc.).
- Note what you tested in the pull request template.

## Creating a branch

Keep `main` clean and work on a feature branch:

```bash
git fetch upstream
git checkout main
git merge upstream/main
git checkout -b feat/short-description
```

## Branch naming conventions

Use a short prefix and a descriptive kebab-case name:

| Prefix     | Use for                          | Example                    |
| ---------- | -------------------------------- | -------------------------- |
| `feat/`    | New features                     | `feat/response-search`     |
| `fix/`     | Bug fixes                        | `fix/proxy-timeout`        |
| `docs/`    | Documentation only               | `docs/contributing-guide`  |
| `refactor/`| Internal cleanup (no behavior change) | `refactor/url-helpers` |
| `chore/`   | Tooling, CI, dependencies        | `chore/ci-workflow`        |
| `ui/`      | Visual or UX-only changes        | `ui/sidebar-spacing`       |

## Commit guidelines

Write clear, focused commits:

- Prefer the imperative mood: `Add environment variable highlighting`, not `Added...`.
- Keep commits reasonably small and related to one concern.
- Explain *why* in the body when the change is non-obvious.
- Do not commit secrets, `.env` files, or local IDE/settings noise.

Example:

```text
fix: preserve custom headers when switching auth type

Bearer auth was clearing unrelated headers on toggle. Keep user-defined
headers intact and only manage the Authorization header.
```

## Pull request workflow

1. Ensure your branch is up to date with `upstream/main`.
2. Run `pnpm lint` and `pnpm build` locally.
3. Push your branch to your fork.
4. Open a pull request against `main` using the PR template.
5. Fill in description, related issue, type of change, testing notes, and checklist.
6. Link related issues with `Closes #123` when applicable.
7. Respond to review feedback promptly.

PRs should generally:

- Stay focused on a single concern
- Avoid unrelated refactors of application source
- Include screenshots or short clips for UI changes
- Pass CI checks

## Code quality expectations

- Match existing TypeScript, React, and Tailwind patterns in the codebase.
- Prefer changes under `src/features/api-explorer/` for product logic and `src/components/ui/` for shared UI primitives.
- Keep types accurate; avoid `any` unless unavoidable and justified.
- Do not change unrelated features or invent behavior that is out of scope for the issue.
- Preserve accessibility basics (keyboard access, labels, focus) for interactive UI.
- Client state lives in the Zustand store; keep persistence and seed-data behavior intact unless the issue requires otherwise.

## Questions and ideas

- **Bug reports, feature requests, and docs gaps:** open a [GitHub Issue](https://github.com/mohsen104/api-explorer/issues/new/choose) using the appropriate template.
- **Beginner-friendly tasks:** look for issues labeled `good first issue`.
- **Design or scope discussion:** open an issue with the `discussion` label before large changes.
- **Security vulnerabilities:** follow [SECURITY.md](SECURITY.md) — do not open a public issue for sensitive reports.

We appreciate every contribution, from typo fixes to substantial features. Welcome aboard!
