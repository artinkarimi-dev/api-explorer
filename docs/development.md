# Development guide

High-level overview of how **API Explorer** is structured and how to work in the repository.

## Stack

| Layer        | Choice                                      |
| ------------ | ------------------------------------------- |
| Framework    | Next.js (App Router)                        |
| Language     | TypeScript                                  |
| UI           | React 19, Tailwind CSS 4, shadcn/ui primitives |
| State        | Zustand (persisted explorer store)          |
| Package manager | pnpm                                     |
| Lint         | ESLint (`eslint-config-next`)               |

There is no dedicated `test` or `typecheck` script in `package.json` today. Production type-checking is covered by `pnpm build` (Next.js).

## Repository layout

```text
src/
  app/                         # Next.js routes and root layout
    page.tsx                   # Renders <ApiExplorer />
    api/proxy/route.ts         # Server-side HTTP proxy
    globals.css
  components/
    ui/                        # Shared UI primitives (shadcn-style)
    theme-provider.tsx
  features/
    api-explorer/              # Product feature module
      components/              # Panels, dialogs, sidebar, toolbar, etc.
      hooks/                   # e.g. keyboard shortcuts
      lib/                     # Pure-ish helpers: execute, curl, codegen, env, OpenAPI, …
      mocks/                   # Demo host mocks and seed data
      store/explorer-store.ts  # Zustand store + persistence
      types/                   # Domain types
      index.ts                 # Public exports
  lib/utils.ts                 # Shared utilities (e.g. `cn`)
public/                        # Static assets
docs/                          # Project documentation
```

## Runtime architecture

```text
Browser (ApiExplorer UI + Zustand store)
        │
        ├─ Demo host (api.demo.local / matching local demo paths)
        │     → client-side mocks in features/api-explorer/mocks
        │
        └─ Other hosts
              → POST /api/proxy (Next.js route)
                    → outbound HTTP from the Node runtime
```

1. The home page mounts `ApiExplorer` from `@/features/api-explorer`.
2. Request drafts, collections, environments, history, and UI layout live in `explorer-store` (persisted locally).
3. Before send, drafts are resolved (variables, params, auth, body) via `lib/resolve-request` and executed through `lib/execute`.
4. Demo traffic is answered by mocks; live traffic goes through `/api/proxy`.

## Common workflows

### Install and run

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Quality checks before a PR

```bash
pnpm lint
pnpm build
```

### Where to change what

| Goal                         | Start here |
| ---------------------------- | ---------- |
| Request / response UI        | `src/features/api-explorer/components/` |
| Shortcuts / command palette  | `hooks/use-explorer-shortcuts.ts`, `components/command-palette.tsx` |
| Variable substitution        | `lib/env.ts`, `lib/resolve-request.ts` |
| Sending requests             | `lib/execute.ts`, `app/api/proxy/route.ts` |
| cURL / codegen               | `lib/curl.ts`, `lib/codegen.ts` |
| Collections import/export    | `lib/collection-io.ts` |
| OpenAPI import               | `lib/openapi-import.ts` |
| Demo data / mocks            | `mocks/` |
| Persistable state            | `store/explorer-store.ts` |
| Shared controls              | `src/components/ui/` |

## Coding conventions

- Prefer extending the existing feature module over adding parallel app structures.
- Keep domain helpers in `lib/` testable and side-effect light when possible.
- Follow existing TypeScript types in `types/` rather than inventing parallel models.
- Match the current UI patterns (Tailwind utility classes, existing primitives).
- Avoid drive-by refactors unrelated to the issue you are fixing.

## Configuration files worth knowing

- `package.json` — scripts and dependencies
- `tsconfig.json` — path alias `@/*` → `./src/*`
- `next.config.ts` — Next.js configuration
- `eslint.config.mjs` — lint rules
- `components.json` — shadcn/ui configuration
- `pnpm-lock.yaml` — lockfile (commit changes when dependencies change)

## Further reading

- [CONTRIBUTING.md](../CONTRIBUTING.md) — contribution workflow
- [docs/roadmap.md](./roadmap.md) — product direction
- [README.md](../README.md) — user-facing overview
- [SECURITY.md](../SECURITY.md) — vulnerability reporting
