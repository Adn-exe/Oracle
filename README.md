# Oracle

Oracle is an event management dashboard and Discord delivery worker built for Ascend Society. A single Node.js process serves the React and TypeScript frontend, persists state in SQLite, runs a scheduled job queue over the Discord REST API, and maintains bot presence over the Discord Gateway.

It runs in two modes: a local demo mode with simulated deliveries and sample data, and a live mode backed by a separate database that posts embeds, banners, reminders, updates, and competition results directly to Discord channels.

## Notable techniques

- **Persistent job queue with idempotency and rate-limit backoff** ([worker.mjs](./worker.mjs), [store.mjs](./store.mjs)): Jobs live in SQLite with a partial unique index to prevent duplicate reminders. Outgoing requests include a job-derived `nonce` with `enforce_nonce: true`, honor Discord `429` `Retry-After` headers, and check whether Discord returned an empty `embeds` array (which happens silently when a bot lacks `Embed Links` in a channel with attachments).
- **Multipart uploads without third-party HTTP libraries** ([worker.mjs](./worker.mjs)): Event banners stored in SQLite are attached directly via [`FormData`](https://developer.mozilla.org/en-US/docs/Web/API/FormData) and [`Blob`](https://developer.mozilla.org/en-US/docs/Web/API/Blob) and referenced inside the embed with `attachment://` URLs. Requests use [`AbortSignal.timeout()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static) to avoid hanging the queue worker.
- **Hardened Discord lookups** ([members.mjs](./members.mjs), [discover.mjs](./discover.mjs)): Helper calls to Discord's REST API pass `redirect: "error"` to [`fetch()`](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) so credentials are never forwarded across unexpected redirects.
- **Zero-dependency Gateway presence** ([presence.mjs](./presence.mjs)): Connects to `wss://gateway.discord.gg/?v=10&encoding=json` using Node's native [`WebSocket`](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) implementation with `intents: 0` (no privileged intents required), manages heartbeats and sequence numbers, handles fatal close codes cleanly, and reconnects with exponential backoff.
- **Password hashing and session protection** ([account.mjs](./account.mjs), [server.mjs](./server.mjs)): Admin and viewer passwords are hashed with `crypto.scryptSync` and checked with `crypto.timingSafeEqual`. Sessions use `HttpOnly`, `SameSite=Strict` cookies (with `Secure` enabled outside local HTTP), same-origin `POST` validation, basic per-IP login throttling, and a restrictive [`Content-Security-Policy`](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP) header.
- **Browser-native time zone list** ([src/main.tsx](./src/main.tsx)): The event editor populates time zone options dynamically via [`Intl.supportedValuesOf('timeZone')`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf) instead of shipping a hardcoded dataset.
- **Inline image encoding** ([src/main.tsx](./src/main.tsx)): Event banners and result photos are read client-side with [`FileReader`](https://developer.mozilla.org/en-US/docs/Web/API/FileReader), uploaded inside JSON payloads, and served back from SQLite through `/media/<id>`.
- **Popover overflow control with `:has()`** ([src/style.css](./src/style.css)): Cards and dialogs keep `overflow: hidden` for clean rounded corners and switch to `overflow: visible` via the CSS [`:has()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:has) selector whenever a custom dropdown or calendar popover is open.
- **Dark-mode typography and alignment** ([src/style.css](./src/style.css)): Uses [`color-scheme: dark`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme) for native dark surfaces and [`font-variant-numeric: tabular-nums`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric) inside numeric reminder and time-picker inputs so digits don't shift while editing.
- **Safe module imports for testing** ([server.mjs](./server.mjs), [discover.mjs](./discover.mjs)): Entrypoint startup code is gated behind [`import.meta.main`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import.meta), allowing [`oracle.test.mjs`](./oracle.test.mjs) to invoke HTTP handlers directly without binding a port or opening a WebSocket.
- **Shared validation and domain logic** ([common.mjs](./common.mjs), [podium.mjs](./podium.mjs)): Event lifecycle status, reminder scheduling, embed packet assembly, and result normalization are shared between the browser bundle and the Node worker.

## Libraries and runtime features of interest

- **[Node.js built-in SQLite (`node:sqlite`)](https://nodejs.org/api/sqlite.html)**: Uses `DatabaseSync` with WAL mode (`PRAGMA journal_mode=WAL`) and a 5-second busy timeout—no native addons like `better-sqlite3` required.
- **[Node.js test runner (`node:test`)](https://nodejs.org/api/test.html)**: Runs isolated SQLite and mocked Discord tests in [`oracle.test.mjs`](./oracle.test.mjs) with `node:assert/strict` and zero test frameworks.
- **Node `--env-file-if-exists=.env`**: Loads environment variables directly in the [`package.json`](./package.json) start script without `dotenv`.
- **[Luxon](https://moment.github.io/luxon/)**: Handles timezone-aware ISO parsing, relative timestamps, and calendar math for both the UI and scheduler.
- **[Inter Variable](https://fonts.google.com/specimen/Inter) via [`@fontsource-variable/inter`](https://fontsource.org/fonts/inter)**: Self-hosted variable font bundled locally into the build so the app avoids external font requests and satisfies its strict CSP.
- **[Lucide React](https://lucide.dev/guide/packages/lucide-react)**: Provides tree-shakable SVG icons across the dashboard.
- **[React 19](https://react.dev/)**, **[TypeScript](https://www.typescriptlang.org/)**, and **[Vite 8](https://vite.dev/)**: Power the frontend build and type checking.

## Project structure

```text
Oracle/
├── branding/
├── data/
├── dist/
├── public/
├── src/
├── .gitignore
├── account.mjs
├── artwork.mjs
├── common.mjs
├── discover.mjs
├── index.html
├── members.mjs
├── oracle.test.mjs
├── package-lock.json
├── package.json
├── podium.mjs
├── presence.mjs
├── seed.mjs
├── server.mjs
├── store.mjs
├── tsconfig.json
└── worker.mjs
```

- [`branding/`](./branding/): High-resolution brand images (logos and banners) kept outside the frontend bundle.
- [`data/`](./data/): Persistent runtime directory containing the SQLite databases (`demo.sqlite` and `oracle.sqlite`) and WAL files. Created automatically and excluded from version control.
- [`dist/`](./dist/): Production frontend output generated by Vite and served directly by [`server.mjs`](./server.mjs). Excluded from version control.
- [`public/`](./public/): Static SVG artwork and logo assets copied verbatim into the build, including fallback category art used when an event has no uploaded banner.
- [`src/`](./src/): React/TypeScript frontend source, custom dropdown and calendar components, Discord preview card, podium editor, and stylesheet.
