# PilotLog ✈

A personal **aviation pilot logbook** built as an offline-first **Progressive Web App**.
It tracks flights and shows live **currency / compliance** for **LAPL(A)** and **SPL (UL)**
licenses, with a glass-cockpit-inspired instrument UI. All data lives on your own devices —
no third-party cloud.

- **Offline-first** — every tab works with no network; data is stored locally in the browser
  (IndexedDB via PouchDB).
- **Two modes** — **Local** (device-only, JSON export/import to move data) or **Sync**
  (live bidirectional replication to a self-hosted **CouchDB** you run in Docker).
- **Installable** — "Add to Home Screen" on iPhone/iPad/Mac for a standalone app.

> Status: feature-complete personal project. Some steps (real device PWA install, live CouchDB
> sync, GitHub Pages deploy) are inherently manual — see the relevant sections below.

---

## Features

- **Overview** — an at-a-glance annunciator strip (license + per-aircraft currency lamps), the
  24-month legal compliance tables (LAPL(A) · *FCL.140.A*, SPL (UL) · *§45 LuftPersV*) with a
  traffic-light status and a personal **flight-practice** indicator, an annual summary, and a
  current-year extrapolation.
- **Log** — per-year flight table with pinned totals, an inline monthly bar chart (hours +
  landings), and an add/edit flight form. Flight credit times (SEP/UL, PIC/Dual) are **derived
  automatically** from the aircraft type, the departure/landing times, and a "Pilot in Command"
  toggle; the form won't submit until all required data is present.
- **Aircraft** — a read-only proficiency dashboard: total / 12-month / 90-day hours, landings,
  and a recency status (**CURRENT / RUSTY / INACTIVE**) per aircraft.
- **Settings** — CRUD for Aircraft, Pilots, Airports, and Licenses (license legal requirements
  are read-only; practice targets are editable); Connection (Sync mode); Data Management
  (JSON backup/restore, available in **both** modes); and a Mode switch.

---

## Tech stack

| Layer | Choice |
|-------|--------|
| UI | React 18 (functional components, Context — no Redux/Zustand) |
| Build | Vite 5 + `vite-plugin-pwa` |
| Styling | Tailwind CSS 3 (utility classes only) |
| Local DB | PouchDB 8 (IndexedDB) + `pouchdb-find` |
| Charts | Chart.js 4 via `react-chartjs-2` |
| Dates | Day.js |
| Icons | Lucide React (pinned) |
| Fonts | Chakra Petch (display) · Hanken Grotesk (body) · JetBrains Mono (data) |
| Sync backend | CouchDB 3 (Docker) — optional, Sync mode only |

Plain JavaScript (no TypeScript). The whole app builds to a static `dist/` deployable on any
static host.

---

## Prerequisites

- **Node.js ≥ 20** (LTS) and npm.
- **Docker + Docker Compose v2** — only if you want **Sync mode** (Local mode needs nothing else).

---

## Quick start (Local mode — no server)

```bash
npm ci          # install exact dependencies from package-lock.json
npm run dev     # → http://localhost:5173
```

Open the URL, pick **Local Only** on the first-run screen, and start logging. Your data stays in
this browser; use **Settings → Data Management → Export** to back it up to a JSON file (and Import
to restore or move it to another device).

---

## Sync mode (self-hosted CouchDB)

Run CouchDB locally in Docker, then point the app at it.

```bash
# 1. Configure CouchDB credentials
cd docker
cp .env.example .env
#   edit .env and set a COUCHDB_PASSWORD (COUCHDB_USER defaults to "pilot")

# 2. Start CouchDB
docker compose up -d

# 3. Create the database (one-time) — replace PASSWORD with your value
curl -X PUT http://pilot:PASSWORD@localhost:5984/pilotlog

# 4. Health check (reads docker/.env)
cd .. && bash scripts/smoke-test.sh        # → 7 passed, 0 failed
```

Then run the app (`npm run dev`), choose **Sync Mode**, and on the login screen enter:

- **CouchDB URL:** `http://localhost:5984/pilotlog`
- **Username / Password:** the values from `docker/.env`

Safari offers to save the credentials to iCloud Keychain — they're never stored by the app. The
URL is captured once and then shown read-only; to change it later, **Sign Out** (Settings →
Connection), which clears it so the next login can set a new one.

See `docker/README.md` for CouchDB details and a backup cron example.

### CORS note (development)

CouchDB must allow the browser origin you load the app from. `docker/couchdb-config/local.ini`
already allows `http://localhost:5173` and `:4173` (dev + preview) on both `localhost` and
`127.0.0.1`. If you serve from a different origin (e.g. a LAN IP for phone testing), add it to the
`[cors] origins` line and `docker compose restart couchdb`.

---

## Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Vite dev server at `http://localhost:5173` (Service Worker disabled for HMR) |
| `npm run build` | Production build to `dist/` (base path `/pilotlog/`) |
| `npm run preview` | Serve the built bundle at `http://localhost:4173/pilotlog/` (tests the real PWA/Service Worker) |
| `bash scripts/smoke-test.sh` | CouchDB health checks (needs `docker/.env`) |

> Reset the first-run flow in the browser console: `localStorage.clear(); location.reload()`.

---

## Project structure

```
src/
├── main.jsx, App.jsx          # entry + startup gate (mode → auth → app shell)
├── db/                        # pouchdb instance, schema factories, queries (all DB access here)
├── mode/                      # Local vs Sync mode context + first-run SetupScreen
├── auth/                      # CouchDB session auth + LoginScreen (Sync mode)
├── hooks/                     # useFlightLog, useCompliance, useSettings, useAircraftStats
├── utils/                     # time, compliance, aircraft-stats, data-transfer, format
└── components/
    ├── layout/                # AppShell, TabBar, SyncStatus, ErrorBoundary
    ├── overview/              # annunciators, compliance tables, practice/traffic-light, summary
    ├── log/                   # flight table/row/form, monthly chart, year selector, pilot selector
    ├── aircraft/              # proficiency dashboard
    └── settings/              # entity CRUD, connection, data management, mode switch
docker/                        # CouchDB compose + config + setup README
scripts/smoke-test.sh          # CouchDB smoke tests
docs/                          # full implementation plan + UI design review
```

All PouchDB reads/writes go through `src/db/queries.js`; documents are only ever created via the
factory functions in `src/db/schema.js`. Durations are stored as integer **minutes** throughout.

---

## Data & security

- Flight data lives in two places, **neither ever in Git**: the browser's IndexedDB (per device)
  and, in Sync mode, CouchDB's `docker/data/` (gitignored).
- The CouchDB URL is runtime config in `localStorage` (`pilotlog_couchdb_url`) — never hardcoded
  or built into the bundle.
- Credentials are never stored in code, `localStorage`, or app state beyond the login submission;
  Sync uses CouchDB session cookies, managed by the browser / iCloud Keychain.
- `docker/.env` (the real CouchDB password) and `docker/data/` are gitignored — the repo ships only
  `docker/.env.example`.

---

## Deployment (GitHub Pages)

The repo includes `.github/workflows/deploy.yml`, which builds and publishes to a `gh-pages`
branch on every push to `main`.

1. Create a public GitHub repo named **`pilotlog`** and push `main`.
2. Repository **Settings → Pages → Source: `gh-pages` branch**.
3. The app is served at `https://<username>.github.io/pilotlog/` (the Vite `base` is `/pilotlog/`).
4. Replace `YOUR_GITHUB_USERNAME` in `docker/couchdb-config/local.ini` `[cors] origins` with your
   real username, then `docker compose restart couchdb`, so the deployed origin can reach your
   CouchDB.
5. On the device: open the URL in Safari → Share → **Add to Home Screen**.

The build artifact contains zero credentials; the CouchDB address is configured per-device at
runtime in the app.

---

## Development notes

- No test framework is used (by design). Verification is done via `npm run build`, the CouchDB
  smoke test, and throwaway Node/SSR scripts that aren't committed.
- The Service Worker is **disabled in `npm run dev`** so HMR works; test offline/PWA behaviour with
  `npm run preview`. After a rebuild you may need to clear the old Service Worker
  (DevTools → Application → Service Workers → Unregister, then hard reload).

## Further documentation

- `docs/pilot_logbook_implementation_plan.md` — the full architecture specification.
- `CLAUDE.md` — current implementation state, patterns, and deviations.
- `docs/ux_ui_review.md` — the "Glass Cockpit EFB" UI design review and roadmap.
- `docker/README.md` — CouchDB setup, backup, and operations.

---

## License

Personal project — no license is currently specified.
