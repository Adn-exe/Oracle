<p align="center">
  <img src="./public/oracle.svg" alt="Oracle logo" width="56" height="56" />
</p>

<h1 align="center">Oracle</h1>

<p align="center">
  Event management dashboard and Discord delivery worker for Ascend Society.
</p>

<p align="center">
  <code>Node.js 24.2+</code> &nbsp;·&nbsp;
  <code>React 19</code> &nbsp;·&nbsp;
  <code>TypeScript</code> &nbsp;·&nbsp;
  <code>SQLite</code> &nbsp;·&nbsp;
  <code>Discord API v10</code>
</p>

---

Oracle runs as a single Node.js process that serves the built frontend, persists state in SQLite, executes a scheduled Discord delivery queue, and keeps bot presence online over the Discord Gateway.

It supports a local **demo mode** with sample data and simulated posts, and a **live mode** with a separate database that sends embeds, banners, reminders, updates, and competition results straight to Discord.

---

## Notable techniques

### Backend & Discord delivery

- **Idempotent job queue** — [worker.mjs](./worker.mjs), [store.mjs](./store.mjs)  
  Jobs live in SQLite with a partial unique index to block duplicate reminders. Requests send a job-derived `nonce` with `enforce_nonce: true`, honor `429` `Retry-After` headers, and fail loudly if Discord returns an empty `embeds` array (which happens silently when a bot lacks `Embed Links`).

- **Zero-dependency multipart uploads** — [worker.mjs](./worker.mjs)  
  Banner images stored in SQLite are attached with [`FormData`](https://developer.mozilla.org/en-US/docs/Web/API/FormData) and [`Blob`](https://developer.mozilla.org/en-US/docs/Web/API/Blob) and referenced inside embeds via `attachment://` URLs. Timeouts use [`AbortSignal.timeout()`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static).

- **Hardened API lookups** — [members.mjs](./members.mjs), [discover.mjs](./discover.mjs)  
  Discord REST calls pass `redirect: "error"` to [`fetch()`](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) so bot credentials are never forwarded across unexpected redirects.

- **Native Gateway presence** — [presence.mjs](./presence.mjs)  
  Connects to `wss://gateway.discord.gg/?v=10&encoding=json` using Node's built-in [`WebSocket`](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket) with `intents: 0` (no privileged intents needed). Handles heartbeats, sequence numbers, fatal close codes, and exponential backoff reconnects.

### Security & architecture

- **Password hashing & session hardening** — [account.mjs](./account.mjs), [server.mjs](./server.mjs)  
  Passwords use `crypto.scryptSync` and `crypto.timingSafeEqual`. Sessions set `HttpOnly`, `SameSite=Strict` cookies (`Secure` outside local HTTP), validate `POST` origins, throttle repeated logins per IP, and send a strict [`Content-Security-Policy`](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP).

- **Test-safe entrypoints** — [server.mjs](./server.mjs), [discover.mjs](./discover.mjs)  
  Startup code is gated behind [`import.meta.main`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import.meta), so [oracle.test.mjs](./oracle.test.mjs) can test HTTP handlers directly without binding ports or opening sockets.

- **Shared domain logic** — [common.mjs](./common.mjs), [podium.mjs](./podium.mjs)  
  Event lifecycle status, reminder planning, embed formatting, and result validation are shared between the browser bundle and the Node worker.

### Frontend & CSS

- **Browser-native time zones** — [src/main.tsx](./src/main.tsx)  
  Populates the time zone picker dynamically via [`Intl.supportedValuesOf('timeZone')`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf) with no hardcoded list.

- **Client-side image encoding** — [src/main.tsx](./src/main.tsx)  
  Banners and result photos are read with [`FileReader`](https://developer.mozilla.org/en-US/docs/Web/API/FileReader), sent as base64 data URLs inside JSON payloads, and served back from SQLite at `/media/<id>`.

- **Popover overflow with `:has()`** — [src/style.css](./src/style.css)  
  Cards and dialogs keep `overflow: hidden` for clean corners, then switch to `overflow: visible` via CSS [`:has()`](https://developer.mozilla.org/en-US/docs/Web/CSS/:has) when a dropdown or calendar popover is open.

- **Dark theme & stable digits** — [src/style.css](./src/style.css)  
  Pairs [`color-scheme: dark`](https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme) with [`font-variant-numeric: tabular-nums`](https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric) so numbers stay aligned while editing.

---

## Stack & libraries

| Tool | Role | Why it stands out |
| --- | --- | --- |
| [`node:sqlite`](https://nodejs.org/api/sqlite.html) | Database | Built-in `DatabaseSync` with WAL mode (`PRAGMA journal_mode=WAL`) — no native addons |
| [`node:test`](https://nodejs.org/api/test.html) | Testing | Runs isolated SQLite and mocked Discord tests in [oracle.test.mjs](./oracle.test.mjs) |
| `--env-file-if-exists=.env` | Config | Native Node flag in [package.json](./package.json) — no `dotenv` dependency |
| [Luxon](https://moment.github.io/luxon/) | Dates | Timezone-aware ISO parsing, relative timestamps, and calendar grid math |
| [Inter Variable](https://fonts.google.com/specimen/Inter) | Font | Self-hosted via [`@fontsource-variable/inter`](https://fontsource.org/fonts/inter) to keep fonts local and CSP-safe |
| [Lucide React](https://lucide.dev/guide/packages/lucide-react) | Icons | Lightweight, tree-shakable SVG icons |
| [React 19](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite 8](https://vite.dev/) | Frontend | Fast build pipeline and strict type checking |

---

## Project structure

```text
Oracle/
├── branding/            # High-resolution brand logos and banners
├── data/                # Runtime SQLite databases (gitignored)
├── dist/                # Vite production build output (gitignored)
├── public/              # Static SVG artwork and logo assets
├── src/                 # React & TypeScript dashboard source
│
├── server.mjs           # HTTP server, auth sessions, and API routes
├── worker.mjs           # SQLite job queue and Discord REST delivery
├── store.mjs            # Database schema, queries, and event mutations
├── presence.mjs         # Discord Gateway WebSocket presence client
├── members.mjs          # Discord guild member search and lookup
├── discover.mjs         # Guild channel discovery and icon sync
│
├── common.mjs           # Shared lifecycle, schedule, and embed logic
├── podium.mjs           # Result ranking and mention normalization
├── account.mjs          # CLI helper to hash admin/viewer credentials
├── artwork.mjs          # Category artwork helpers
├── seed.mjs             # Demo-mode sample events and job seeding
│
├── oracle.test.mjs      # Automated tests (node:test)
├── index.html           # Vite HTML entry
├── package.json         # Scripts and dependencies
├── package-lock.json    # Locked dependency tree
├── tsconfig.json        # TypeScript compiler config
├── README.md            # Project documentation
└── .gitignore           # Ignored files and runtime directories
```

| Directory | Purpose |
| --- | --- |
| [`branding/`](./branding/) | High-resolution logos and banners kept outside the frontend bundle. |
| [`data/`](./data/) | Runtime SQLite databases (`demo.sqlite`, `oracle.sqlite`) and WAL files. Created automatically and gitignored. |
| [`dist/`](./dist/) | Production Vite build served directly by [server.mjs](./server.mjs). Gitignored. |
| [`public/`](./public/) | Static SVG artwork and logo assets copied verbatim into the build, including fallback category art. |
| [`src/`](./src/) | React/TypeScript UI, custom dropdown and calendar components, Discord preview card, podium editor, and stylesheet. |
