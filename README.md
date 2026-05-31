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
- **A CouchDB 3.x server** — only for **Sync mode**, deployed via Docker or a Proxmox LXC (see
  [Deploying CouchDB](#sync-mode--deploying-couchdb)). The Docker option needs Docker Compose v2.
  Local mode needs nothing extra.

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

## Sync mode — deploying CouchDB

Sync mode needs a **CouchDB 3.x** server you control. Two deployment strategies are documented
below — pick one. Both finish the same way: [create the database, enable CORS, and connect the
app](#after-couchdb-is-running-both-options).

> Plain `http://` over a trusted home network is the accepted default (see the implementation
> plan, §5.4.1). To expose CouchDB beyond the LAN, front it with TLS — see
> [HTTPS](#https-optional-but-recommended-off-lan).

### Option A — Docker Compose (recommended for local / single-host)

This repo ships a ready compose stack in `docker/` (`docker-compose.yml` +
`couchdb-config/local.ini`).

```bash
cd docker
cp .env.example .env
#   edit .env: set a strong COUCHDB_PASSWORD + a distinct COUCHDB_APP_PASSWORD, and
#   COUCHDB_PUBLISH_IP (default 127.0.0.1 = loopback-only; set a LAN/Tailscale IP for
#   multi-device sync). See docker/.env.example for details.

docker compose up -d                 # start CouchDB (data persists in docker/data/)
docker compose logs -f couchdb       # watch logs
```

- Data is bind-mounted to `docker/data/` (gitignored) and survives `docker compose down`; to wipe
  it, stop the stack and delete `docker/data/`.
- The container uses `restart: unless-stopped`, so it comes back after a host reboot (once Docker
  itself starts on boot).
- Update CouchDB: `docker compose pull && docker compose up -d`.
- CORS / session settings live in `docker/couchdb-config/local.ini` (mounted read-only). After
  editing it, run `docker compose restart couchdb`.

### Option B — LXC container on Proxmox VE

Run CouchDB in its own **LXC** container so it's always-on, isolated, and backed up by Proxmox.
Two flavours — **B1 (native)** is the lightest and recommended.

**Create the container** (Proxmox host shell, or use the web UI):

```bash
pveam update
pveam available | grep debian-12                       # find the current template name
pveam download local debian-12-standard_12.7-1_amd64.tar.zst   # use the latest you see
pct create 110 local:vztmpl/debian-12-standard_12.7-1_amd64.tar.zst \
  --hostname couchdb --cores 1 --memory 1024 --swap 512 \
  --rootfs local-lvm:8 --net0 name=eth0,bridge=vmbr0,ip=dhcp \
  --unprivileged 1 --onboot 1
pct start 110
pct enter 110                                          # get a root shell inside the container
```

Give it a stable address (DHCP reservation or a static `ip=192.168.x.y/24,gw=192.168.x.1`) so the
app's URL doesn't change.

**B1 — CouchDB natively (recommended).** Inside the container, install from the official Apache
repo:

```bash
apt update && apt install -y curl apt-transport-https gnupg
curl https://couchdb.apache.org/repo/keys.asc | gpg --dearmor \
  | tee /usr/share/keyrings/couchdb-archive-keyring.gpg >/dev/null
. /etc/os-release
echo "deb [signed-by=/usr/share/keyrings/couchdb-archive-keyring.gpg] \
https://apache.jfrog.io/artifactory/couchdb-deb/ ${VERSION_CODENAME} main" \
  > /etc/apt/sources.list.d/couchdb.list
apt update && apt install -y couchdb
#   debconf prompts: choose "standalone", bind address 0.0.0.0, and set an admin password
```

Then configure it (file: `/opt/couchdb/etc/local.d/10-pilotlog.ini`):

```ini
[chttpd]
bind_address = 0.0.0.0

[httpd]
enable_cors = true

[cors]
origins = http://localhost:5173,https://YOUR_GITHUB_USERNAME.github.io
credentials = true
methods = GET, PUT, POST, HEAD, DELETE
headers = accept, authorization, content-type, origin, referer, cookie

[couch_httpd_auth]
timeout = 604800
```

```bash
systemctl enable --now couchdb
systemctl restart couchdb
# If the system databases are missing, finish single-node setup once:
curl -X PUT http://admin:PASSWORD@127.0.0.1:5984/_users
curl -X PUT http://admin:PASSWORD@127.0.0.1:5984/_replicator
```

**B2 — Docker inside the LXC.** If you'd rather reuse this repo's compose stack, the container
needs container-nesting enabled. Recreate (or reconfigure) it with:

```bash
pct set 110 --features nesting=1,keyctl=1     # required for Docker-in-LXC; reboot the CT after
```

Then inside the container install Docker and run the stack as in **Option A**:

```bash
curl -fsSL https://get.docker.com | sh
# copy this repo's docker/ folder into the container (scp/git), then:
cd docker && cp .env.example .env   # set COUCHDB_PASSWORD
docker compose up -d
```

If Docker misbehaves on an unprivileged CT, make the container **privileged** (`--unprivileged 0`)
or consult the Proxmox "Docker in LXC" notes.

### After CouchDB is running (both options)

1. **Create the database + a non-admin app user** (one-time, recommended). For the Docker
   option run the setup script — it creates the `pilotlog` (and system) databases, a
   dedicated **non-admin** user, and a `_security` doc restricting the DB to that user so
   the PWA never logs in as the server admin:
   ```bash
   bash scripts/couchdb-setup.sh
   ```
   (For a non-Docker server, see the manual equivalent in `docker/README.md`.)
2. **CORS** — the `[cors] origins` list must include every origin you open the app from: your dev
   server (`http://localhost:5173`, `:4173` for preview) and, once deployed,
   `https://YOUR_GITHUB_USERNAME.github.io`. Restart CouchDB after changing it
   (`docker compose restart couchdb`, or `systemctl restart couchdb`).
3. **Health check** (Docker option only, from the repo root): `bash scripts/smoke-test.sh` → `7 passed`.
4. **Connect the app:** run/open PilotLog, choose **Sync Mode**, and on the login screen enter:
   - **CouchDB URL:** `http://<couchdb-host>:5984/pilotlog` (e.g. `http://localhost:5984/pilotlog`
     for Docker on the same machine, or `http://192.168.x.y:5984/pilotlog` for the Proxmox CT)
   - **Username / Password:** your **application** user (`COUCHDB_APP_USER`, default
     `pilotlog-app`) — not the server admin

   Safari offers to save the credentials to iCloud Keychain — they're never stored by the app. The
   URL is captured once and then shown read-only; to change it later, **Sign Out** (Settings →
   Connection), which clears it so the next login can set a new one.

#### HTTPS (optional, but recommended off-LAN)

Over plain `http://`, the session cookie and sync traffic are unencrypted. For a trusted home WiFi
this is acceptable; otherwise put CouchDB behind a TLS reverse proxy (nginx/Caddy) and use an
`https://…/pilotlog` URL, or use **Tailscale** (its HTTPS certificates are trusted on all enrolled
devices automatically).

#### CORS troubleshooting

If login fails and the CouchDB log shows `OPTIONS /_session … 405`, the browser's origin isn't in
the allowlist — the preflight is being rejected. Add that exact origin (scheme + host + port) to
`[cors] origins` and restart CouchDB. See `docker/README.md` for more.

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
4. Add `https://<username>.github.io` to your CouchDB `[cors] origins` (replace the
   `YOUR_GITHUB_USERNAME` placeholder in `docker/couchdb-config/local.ini` for the Docker option,
   or the equivalent config on your CouchDB host) and restart CouchDB, so the deployed origin can
   reach it.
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
