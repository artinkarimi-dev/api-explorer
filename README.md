# API Explorer

A production-quality API workspace for exploring, documenting, configuring, sending, and inspecting HTTP requests.

Built with Next.js, TypeScript, Tailwind CSS, and shadcn/ui.

## Features

- Request builder (method, URL, params, headers, cookies, auth, body)
- Response inspector (pretty JSON, headers, cookies, search)
- Collections with one-level folders, favorites, and history
- Environments with `{{variable}}` substitution
- Command palette (`Cmd/Ctrl + K`) and keyboard shortcuts
- Code generation (cURL, Fetch, Axios, Python, Go, Java, PHP)
- cURL import/export and native collection JSON import/export
- OpenAPI 3 import (experimental)
- Light / dark theme
- Demo mocks for `api.demo.local` plus live proxy for other hosts

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
pnpm dev      # development server
pnpm build    # production build
pnpm start    # run production build
pnpm lint     # ESLint
```

## How requests work

1. **Demo host** — Requests to `https://api.demo.local` (and matching localhost paths) are answered by client-side mocks.
2. **Other hosts** — Requests are sent through `POST /api/proxy`, which performs the outbound HTTP call server-side.

## Environments

Use `{{baseUrl}}`, `{{accessToken}}`, and other variables in URLs, headers, and bodies. Unresolved variables are highlighted before send.

## OpenAPI import

Import OpenAPI 3 JSON or YAML to generate a collection, folders (by tag), saved requests, and documentation. Labeled experimental — not a full OpenAPI tooling suite.

## Notes

- OAuth 2.0 UI supports pasting an access token only (no redirect/PKCE).
- Multipart form-data file uploads are simulated in the demo path.
- Sharing copies request configuration to the clipboard; shareable links require a backend.
