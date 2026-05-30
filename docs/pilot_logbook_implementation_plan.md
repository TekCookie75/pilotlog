# Pilot Logbook PWA — Implementation Plan
> **Target model:** Claude Opus 4.6 via Claude Code  
> **Purpose:** Generate a complete, production-ready codebase based on this specification.  
> Read this document fully before writing a single line of code.

---

## 1. Project Overview

Build a **Progressive Web App (PWA)** for personal aviation pilot logbook management. The app runs in Safari on iPhone, iPad, and MacBook. All data is stored locally via **PouchDB** (IndexedDB) and synchronised to a self-hosted **CouchDB** instance running in Docker on the user's MacBook. No third-party cloud service stores any data.

### Core Features
- **Overview tab** — live compliance dashboard for LAPL(A) and SPL (UL) licenses with traffic-light indicators, annual summary, and current-year extrapolation
- **Flight Log tab** — scrollable year selector, per-year log table, inline monthly bar charts (Chart.js)
- **Settings tab** — CRUD management for Aircraft, Airports, and Licenses
- **Session-based authentication** — credentials never stored in code; managed entirely by Safari / iCloud Keychain
- **Offline-first** — app works fully without a network connection; sync resumes automatically

---

## 2. Technology Stack

| Layer | Technology | Version / Notes |
|-------|-----------|-----------------|
| Frontend framework | React | 18.x, functional components only |
| Build tool | Vite | 5.x |
| Styling | Tailwind CSS | 3.x — utility classes only, no custom CSS files except global reset |
| Local database | PouchDB | 8.x — runs in browser IndexedDB |
| Charts | Chart.js | 4.x via `react-chartjs-2` wrapper |
| Icons | Lucide React | 0.383.0 — pin; do not use `latest` |
| Date handling | Day.js | lightweight, no moment.js |
| Backend database | CouchDB | 3.x in Docker |
| Container orchestration | Docker Compose | v2 |
| PWA | Vite PWA Plugin | `vite-plugin-pwa` |
| Selector queries | pouchdb-find | 4.x — required for `db.find()` in seeding |

Commit `package-lock.json` to the repository and use `npm ci` everywhere (not `npm install`).

**Do not add any other dependencies** without explicit justification. Keep the bundle lean.

---

## 3. Repository Structure

```
pilot-logbook/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions — build + deploy to Pages
├── .gitignore                  # CRITICAL — see Section 19
├── docker/
│   ├── .env.example            # Template committed to git (no real values)
│   ├── docker-compose.yml
│   ├── couchdb-config/
│   │   └── local.ini
│   └── README.md               # Setup instructions for CouchDB
├── public/
│   ├── icons/                  # PWA icons (192, 512px)
│   └── manifest.webmanifest
├── src/
│   ├── main.jsx
│   ├── App.jsx                 # Root: auth gate + tab router
│   ├── db/
│   │   ├── pouchdb.js          # PouchDB instance + sync setup
│   │   ├── schema.js           # Document type constants + factory functions
│   │   └── queries.js          # All database query functions
│   ├── auth/
│   │   ├── AuthContext.jsx     # Session state context
│   │   └── LoginScreen.jsx     # Login form (Safari Keychain compatible)
│   ├── hooks/
│   │   ├── useCompliance.js    # 24-month rolling compliance calculations
│   │   ├── useFlightLog.js     # Flight log queries per year
│   │   └── useSettings.js      # Aircraft / Airport / License CRUD
│   ├── components/
│   │   ├── layout/
│   │   │   ├── TabBar.jsx
│   │   │   ├── SyncStatus.jsx     # Connection + sync indicator
│   │   │   ├── ErrorBoundary.jsx  # Per-tab error boundary (class component)
│   │   │   └── AppShell.jsx
│   │   ├── overview/
│   │   │   ├── OverviewTab.jsx
│   │   │   ├── ComplianceTable.jsx
│   │   │   ├── TrafficLight.jsx
│   │   │   ├── AnnualSummary.jsx
│   │   │   └── Extrapolation.jsx
│   │   ├── log/
│   │   │   ├── LogTab.jsx
│   │   │   ├── YearSelector.jsx
│   │   │   ├── FlightTable.jsx
│   │   │   ├── FlightRow.jsx
│   │   │   ├── FlightForm.jsx  # Add / edit modal
│   │   │   └── MonthlyChart.jsx
│   │   └── settings/
│   │       ├── SettingsTab.jsx
│   │       ├── AircraftSettings.jsx
│   │       ├── AirportSettings.jsx
│   │       ├── LicenseSettings.jsx
│   │       ├── ConnectionSettings.jsx  # Sync mode: URL, test, reconnect, sign-out
│   │       ├── DataManagement.jsx      # Export / Import card (Mode 2)
│   │       └── EntityForm.jsx          # Reusable add/edit form modal
│   ├── utils/
│   │   ├── time.js             # Duration arithmetic (hh:mm ↔ decimal)
│   │   ├── compliance.js       # Pure compliance calculation functions
│   │   ├── data-transfer.js    # Export / Import functions (Mode 2)
│   │   └── uuid.js             # crypto.randomUUID() wrapper (no npm package)
│   └── mode/
│       ├── ModeContext.jsx     # Global mode state ('sync' | 'local')
│       └── SetupScreen.jsx     # First-run mode selection screen
├── scripts/
│   └── smoke-test.sh           # CouchDB health checks (Section 22.10)
├── index.html
├── vite.config.js
├── tailwind.config.js
└── package.json
```

**Files that must NOT exist in the repository** (enforced by `.gitignore`):
- `docker/.env` — contains CouchDB password
- `docker/data/` — CouchDB database files (flight data)
- `docker/certs/` — TLS certificates and private keys
- `dist/` — build output (GitHub Actions rebuilds from source)
- `node_modules/`

---

## 4. Database Schema (PouchDB Documents)

All documents follow CouchDB conventions: `_id`, `_rev`, and a `type` discriminator field.

### 4.1 Aircraft

```json
{
  "_id": "aircraft::uuid-v4",
  "type": "aircraft",
  "schemaVersion": 1,
  "registration": "D-EEXX",
  "name": "Cessna C-150",
  "aircraftType": "SEP",
  "notes": ""
}
```

- `aircraftType`: `"SEP"` | `"UL"` — drives which time column auto-populates in the log form

### 4.2 Airport

```json
{
  "_id": "airport::uuid-v4",
  "type": "airport",
  "schemaVersion": 1,
  "icao": "EDDF",
  "displayName": "Frankfurt Main",
  "address": "Hugo-Eckener-Ring 1, 60549 Frankfurt"
}
```

### 4.3 License

```json
{
  "_id": "license::uuid-v4",
  "type": "license",
  "schemaVersion": 1,
  "name": "LAPL(A)",
  "legalBasis": "FCL.140.A (EASA)",
  "requirements": {
    "picHours24m": 12.0,
    "totalHours24m": null,
    "picHoursOfTotal24m": null,
    "landings24m": 12,
    "upfCount24m": 1,
    "upfMustBeOnUL": false
  },
  "notes": ""
}
```

Pre-seed two license documents on first run:

**LAPL(A)**
```json
{
  "requirements": {
    "picHours24m": 12.0,
    "totalHours24m": null,
    "picHoursOfTotal24m": null,
    "landings24m": 12,
    "upfCount24m": 1,
    "upfMustBeOnUL": false
  }
}
```

**SPL (UL-Dreiachs)**
```json
{
  "requirements": {
    "picHours24m": null,
    "totalHours24m": 12.0,
    "picHoursOfTotal24m": 6.0,
    "landings24m": 12,
    "upfCount24m": 1,
    "upfMustBeOnUL": true
  }
}
```

### 4.4 Flight Entry

```json
{
  "_id": "flight::2025-06-15::uuid-v4",
  "type": "flight",
  "schemaVersion": 1,
  "date": "2025-06-15",
  "aircraftId": "aircraft::uuid-v4",
  "registration": "D-EEXX",
  "departureId": "airport::uuid-v4",
  "departureIcao": "EDDF",
  "departureTime": "09:15",
  "destinationId": "airport::uuid-v4",
  "destinationIcao": "EDHE",
  "landingTime": "10:24",
  "durationMinutes": 69,
  "landings": 2,
  "sepMinutes": 69,
  "ulMinutes": 0,
  "picMinutes": 69,
  "dualMinutes": 0,
  "isUPF": false,
  "notes": ""
}
```

**Time storage convention:** All durations are stored as **integer minutes** (never decimal hours, never strings). Display layer converts to `h:mm` format. This avoids floating-point errors and simplifies all arithmetic.

**Duration auto-calculation:** `durationMinutes` is computed from `landingTime - departureTime` in the form. If the user does not enter times, the field can also be entered directly.

**Denormalized `registration` field:** Intentional logbook design — the registration
stored on a flight record is the one that was valid at the time of the flight, not
the aircraft's current registration. `aircraftId` is the stable foreign-key reference.
If a registration changes in Settings, existing flights are unaffected by design.

**Mutual credit rule** (critical for compliance):
- `sepMinutes > 0` means this flight counts as SEP time
- `ulMinutes > 0` means this flight counts as UL time
- SEP flights count toward SPL currency (`totalHours24m`)
- UL flights count toward LAPL(A) currency (`picHours24m` if also PIC)
- The form should auto-populate `sepMinutes` or `ulMinutes` from the selected aircraft's `aircraftType`, set equal to `durationMinutes`

---

## 4.5 `src/utils/uuid.js` — UUID Generation

No npm package needed. The Web Crypto API is available in all modern browsers and Node.js 19+.

```javascript
// src/utils/uuid.js
export function randomUUID() {
  // crypto.randomUUID() produces RFC 4122 version 4 UUIDs
  return crypto.randomUUID();
}
```

---

## 4.6 `src/db/schema.js` — Document Factories

All document creation goes through these factory functions. They enforce required fields,
apply defaults, and embed `schemaVersion` for future migrations.

```javascript
// src/db/schema.js
import { randomUUID } from '../utils/uuid.js';

export const TYPES = Object.freeze({
  FLIGHT:   'flight',
  AIRCRAFT: 'aircraft',
  AIRPORT:  'airport',
  LICENSE:  'license',
});

export function createFlight(fields = {}) {
  if (!fields.date) throw new Error('createFlight: date is required');
  if (fields.durationMinutes != null && fields.durationMinutes < 0)
    throw new Error('createFlight: durationMinutes must be >= 0');
  return {
    _id:             `flight::${fields.date}::${randomUUID()}`,
    type:            TYPES.FLIGHT,
    schemaVersion:   1,
    date:            fields.date,
    aircraftId:      fields.aircraftId      ?? null,
    registration:    fields.registration    ?? '',
    departureId:     fields.departureId     ?? null,
    departureIcao:   fields.departureIcao   ?? '',
    departureTime:   fields.departureTime   ?? null,
    destinationId:   fields.destinationId   ?? null,
    destinationIcao: fields.destinationIcao ?? '',
    landingTime:     fields.landingTime     ?? null,
    durationMinutes: fields.durationMinutes ?? 0,
    landings:        fields.landings        ?? 1,
    sepMinutes:      fields.sepMinutes      ?? 0,
    ulMinutes:       fields.ulMinutes       ?? 0,
    picMinutes:      fields.picMinutes      ?? 0,
    dualMinutes:     fields.dualMinutes     ?? 0,
    isUPF:           fields.isUPF           ?? false,
    notes:           fields.notes           ?? '',
  };
}

export function createAircraft(fields = {}) {
  if (!fields.registration) throw new Error('createAircraft: registration is required');
  if (!['SEP', 'UL'].includes(fields.aircraftType))
    throw new Error('createAircraft: aircraftType must be "SEP" or "UL"');
  return {
    _id:          `aircraft::${randomUUID()}`,
    type:         TYPES.AIRCRAFT,
    schemaVersion: 1,
    registration: fields.registration,
    name:         fields.name         ?? '',
    aircraftType: fields.aircraftType,
    notes:        fields.notes        ?? '',
  };
}

export function createAirport(fields = {}) {
  if (!fields.icao) throw new Error('createAirport: icao is required');
  return {
    _id:          `airport::${randomUUID()}`,
    type:         TYPES.AIRPORT,
    schemaVersion: 1,
    icao:         fields.icao.toUpperCase(),
    displayName:  fields.displayName  ?? fields.icao,
    address:      fields.address      ?? '',
  };
}

// Used internally for first-run seeding — not for user-created licenses
export function createLicense(fields = {}) {
  return {
    _id:          `license::${randomUUID()}`,
    type:         TYPES.LICENSE,
    schemaVersion: 1,
    name:         fields.name         ?? '',
    legalBasis:   fields.legalBasis   ?? '',
    requirements: fields.requirements ?? {},
    notes:        fields.notes        ?? '',
  };
}
```

**Schema migration on startup** — detects and upgrades documents missing `schemaVersion`:

```javascript
// Call once at app start, before rendering anything
export async function migrateIfNeeded(db) {
  const result = await db.allDocs({ include_docs: true });
  const stale = result.rows
    .map(r => r.doc)
    .filter(d => d._id && !d._id.startsWith('_') && !d.schemaVersion);
  if (stale.length === 0) return 0;
  const upgraded = stale.map(d => ({ ...d, schemaVersion: 1 }));
  await db.bulkDocs(upgraded);
  return stale.length;
}
```

---

## 4.7 `src/db/queries.js` — Database Query Interface

All PouchDB reads and writes go through this module. Components and hooks never call
`db.*` directly — they call these functions. This isolates the PouchDB API from the UI layer.

```javascript
// src/db/queries.js
import { localDB } from './pouchdb.js';

// ── Read ────────────────────────────────────────────────────────────────────

export async function getAllFlights() {
  const result = await localDB.find({
    selector: { type: 'flight' },
    sort:     [{ date: 'desc' }],
  });
  return result.docs;
}

export async function getFlightsByYear(year) {
  const result = await localDB.find({
    selector: {
      type: 'flight',
      date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
    },
    sort: [{ date: 'desc' }],
  });
  return result.docs;
}

export async function getAllAircraft() {
  const result = await localDB.find({ selector: { type: 'aircraft' } });
  return result.docs.sort((a, b) => a.registration.localeCompare(b.registration));
}

export async function getAllAirports() {
  const result = await localDB.find({ selector: { type: 'airport' } });
  return result.docs.sort((a, b) => a.icao.localeCompare(b.icao));
}

export async function getAllLicenses() {
  const result = await localDB.find({ selector: { type: 'license' } });
  return result.docs;
}

// ── Write ───────────────────────────────────────────────────────────────────

export async function upsertDocument(doc) {
  if (doc._id && !doc._rev) {
    // Try to fetch current _rev to avoid 409 on updates
    try {
      const existing = await localDB.get(doc._id);
      doc = { ...doc, _rev: existing._rev };
    } catch (e) {
      if (e.status !== 404) throw e;  // 404 = new document, that is fine
    }
  }
  return localDB.put(doc);
}

export async function deleteDocument(doc) {
  // Always fetch the latest _rev before deleting
  const latest = await localDB.get(doc._id);
  return localDB.remove(latest);
}

// ── Indexes (call once at startup) ──────────────────────────────────────────

export async function createIndexes() {
  await localDB.createIndex({ index: { fields: ['type'] } });
  await localDB.createIndex({ index: { fields: ['type', 'date'] } });
}
```

---

## 4.8 Hook Signatures

These hooks wrap `queries.js` with React state, loading flags, and live PouchDB change listeners.

### `useFlightLog(year)` — `src/hooks/useFlightLog.js`

```javascript
// Returns for a given year:
{
  flights:      Flight[],   // sorted by date descending
  loading:      boolean,
  error:        Error|null,
  addFlight:    (fields) => Promise<void>,
  updateFlight: (doc)    => Promise<void>,
  deleteFlight: (doc)    => Promise<void>,
}
// Implementation: call getFlightsByYear(year) on mount and on every
// PouchDB change event (localDB.changes({ live: true, since: 'now' })).
// Cancel the changes listener on unmount.
```

### `useSettings()` — `src/hooks/useSettings.js`

```javascript
// Returns:
{
  aircraft:       Aircraft[],
  airports:       Airport[],
  licenses:       License[],
  loading:        boolean,
  upsertAircraft: (fields) => Promise<void>,
  deleteAircraft: (doc)    => Promise<void>,
  upsertAirport:  (fields) => Promise<void>,
  deleteAirport:  (doc)    => Promise<void>,
  // Licenses are read-only from the UI (seeded at startup)
}
```

### `useCompliance()` — `src/hooks/useCompliance.js`

```javascript
// Returns:
{
  lapl:          ReturnType<computeLAPLCompliance>,
  spl:           ReturnType<computeSPLCompliance>,
  annualSummary: AnnualSummary[],  // one entry per year, start year derived dynamically
  extrapolation: ReturnType<computeExtrapolation>,
  loading:       boolean,
}
// Implementation: loads ALL flights once, then subscribes to live changes.
// All computation is pure (no side effects) — passes flight array to
// the functions in src/utils/compliance.js.
```

---

## 4.9 `ErrorBoundary.jsx` Specification

```javascript
// src/components/layout/ErrorBoundary.jsx
// React error boundaries MUST be class components — there is no hook equivalent.
//
// Usage: wrap each tab individually so one broken tab cannot crash the whole app:
//   <ErrorBoundary key="overview"><OverviewTab /></ErrorBoundary>
//   <ErrorBoundary key="log"><LogTab /></ErrorBoundary>
//   <ErrorBoundary key="settings"><SettingsTab /></ErrorBoundary>
//
// The key prop forces a fresh boundary instance per tab, so a recovered
// error in one tab does not affect the others.
//
// Fallback UI: dark card with "Something went wrong in this section"
// message, the error.message, and a "Reload" button that calls
// window.location.reload().

class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('ErrorBoundary caught:', error, info); }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="p-6 bg-[#1C2B3A] border border-[#EF4444] rounded-xl m-4">
        <p className="text-[#EF4444] font-semibold mb-2">Something went wrong in this section</p>
        <p className="text-[#8A9BB0] text-sm font-mono mb-4">{this.state.error?.message}</p>
        <button onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#2A3F52] text-white rounded-lg text-sm">
          Reload
        </button>
      </div>
    );
  }
}
export default ErrorBoundary;
```


---

## 5. Authentication & Security

### 5.1 Login Screen

The login screen must use standard HTML `<form>` with proper `autocomplete` attributes so Safari recognises it as a credential form and offers to save to iCloud Keychain:

```html
<form>
  <input type="text"     name="username" autocomplete="username"         />
  <input type="password" name="password" autocomplete="current-password" />
  <button type="submit">Connect</button>
</form>
```

**Critical:** The form must be a real HTML `<form>` element with a `submit` event. Safari only triggers the Keychain save dialog on a genuine form submission.

### 5.2 Session Flow

1. **App start** → call `GET /couchdb/_session` with `credentials: 'include'`
2. If `userCtx.name` is set → valid session → skip login
3. If not → show `LoginScreen`
4. On login submit → `POST /couchdb/_session` with `{name, password}` and `credentials: 'include'`
5. CouchDB returns `AuthSession` cookie (valid 10 minutes by default, configurable to 7 days)
6. All subsequent PouchDB sync calls include the cookie automatically

### 5.3 Session Timeout Configuration

Configure CouchDB to use a 7-day session timeout in `local.ini`:

```ini
[couch_httpd_auth]
timeout = 604800
```

### 5.4 What Never Happens

- Credentials are **never** stored in `localStorage`, `sessionStorage`, or any JavaScript variable beyond the login form submission
- Credentials are **never** hardcoded anywhere in the source code
- The PouchDB remote URL contains **no** username/password (uses cookie auth exclusively)

### 5.4.1 Known Network Security Limitation

When the CouchDB URL uses plain `http://`, the session cookie and sync traffic are
transmitted unencrypted over the local network. For a trusted home WiFi this is an
accepted risk. To eliminate it: generate TLS certs with `mkcert` (Section 22.8),
reverse-proxy CouchDB via nginx, and use `https://macbook.local:5984`. Tailscale
users can alternatively use Tailscale HTTPS certificates which are trusted
automatically on all enrolled devices.

### 5.5 Offline Handling

When CouchDB is unreachable (e.g., iPhone away from home network):
- Session check fails silently
- App starts in **offline mode** using only local PouchDB data
- A `SyncStatus` component shows a persistent "Offline — local data only" indicator
- All CRUD operations work normally against local PouchDB
- When connectivity resumes, PouchDB live sync automatically catches up

---

## 6. PouchDB Setup (`src/db/pouchdb.js`)

```javascript
import PouchDB from 'pouchdb';

const LOCAL_DB_NAME   = 'pilotlog';
const STORAGE_KEY_URL = 'pilotlog_couchdb_url';
// Empty string forces the user to configure the URL via Settings on each new device.
// 'localhost' would point to the device itself on iPhone/iPad, not the MacBook.
const DEFAULT_URL     = '';

// CouchDB URL is stored in localStorage — never in source code or the build.
// The user configures it once via the Settings tab.
// localStorage survives app restarts but is device-local (never synced).
export function getCouchDbUrl() {
  return localStorage.getItem(STORAGE_KEY_URL) ?? DEFAULT_URL;
}

export function setCouchDbUrl(url) {
  localStorage.setItem(STORAGE_KEY_URL, url);
}

export const localDB = new PouchDB(LOCAL_DB_NAME);

let syncHandler = null;

export function startSync(onStatusChange) {
  if (syncHandler) syncHandler.cancel();

  const remoteUrl = getCouchDbUrl();

  syncHandler = PouchDB.sync(localDB, new PouchDB(remoteUrl, {
    fetch: (url, opts) => {
      opts.credentials = 'include';
      return PouchDB.fetch(url, opts);
    }
  }), {
    live: true,
    retry: true,
  })
  .on('change',   () => onStatusChange('syncing'))
  .on('paused',   () => onStatusChange('idle'))
  .on('error',    () => onStatusChange('error'))
  .on('denied',   () => onStatusChange('denied'));

  return syncHandler;
}

export function stopSync() {
  if (syncHandler) {
    syncHandler.cancel();
    syncHandler = null;
  }
}
```

**Why localStorage, not an env variable:**
The app is deployed as a static bundle on GitHub Pages. A build-time env variable (`VITE_COUCHDB_URL`) would bake the CouchDB server address into the public bundle — fine for a URL, but it also means rebuilding and redeploying whenever the address changes (e.g., switching from home IP to Tailscale). localStorage is runtime-configurable, device-local, never transmitted, never in Git, and survives service worker updates.

---

## 7. Compliance Calculation Logic (`src/utils/compliance.js`)

This is the core business logic. Implement as pure functions with no side effects.

### 7.1 Rolling Window Helper

```javascript
import dayjs from 'dayjs';

// Returns a Date representing exactly N months ago from today.
// IMPORTANT: must use Day.js — JavaScript's native Date.setMonth() overflows
// on month-end dates (e.g. 31 Mar − 1 month = 3 Mar, not 28 Feb), which would
// incorrectly exclude edge-case flights from the compliance window.
function monthsAgo(n) {
  return dayjs().subtract(n, 'month').toDate();
}
```

### 7.2 Flight Filter

```javascript
// Filter flights within the last N months
function flightsInWindow(flights, months) {
  const cutoff = monthsAgo(months);
  return flights.filter(f => new Date(f.date) >= cutoff);
}
```

### 7.3 LAPL(A) Compliance — FCL.140.A

```javascript
function computeLAPLCompliance(flights) {
  const f24 = flightsInWindow(flights, 24);
  const f18 = flightsInWindow(flights, 18);

  const picMinutes24  = f24.reduce((s, f) => s + f.picMinutes, 0);
  const landings24    = f24.reduce((s, f) => s + f.landings,   0);
  const upfCount24    = f24.filter(f => f.isUPF && f.dualMinutes > 0).length;

  const picMinutes18  = f18.reduce((s, f) => s + f.picMinutes, 0);
  const landings18    = f18.reduce((s, f) => s + f.landings,   0);
  const upfCount18    = f18.filter(f => f.isUPF && f.dualMinutes > 0).length;

  const valid24 = picMinutes24 >= 720 && landings24 >= 12 && upfCount24 >= 1;
  const valid18 = picMinutes18 >= 720 && landings18 >= 12 && upfCount18 >= 1;

  return {
    picHours24:  picMinutes24 / 60,
    landings24,
    upfCount24,
    picHours18:  picMinutes18 / 60,
    landings18,
    upfCount18,
    status: !valid24 ? 'INVALID' : !valid18 ? 'WARNING' : 'VALID',
    // Per-requirement pass/fail for table rows
    rows: [
      { label: 'PIC Flight Hours',          value24: picMinutes24/60, min: 12,  value18: picMinutes18/60,  unit: 'h',  pass: picMinutes24 >= 720 },
      { label: 'Starts & Landings',         value24: landings24,      min: 12,  value18: landings18,       unit: '',   pass: landings24 >= 12    },
      { label: 'Refresher ÜPF (with FI)', value24: upfCount24,      min: 1,   value18: upfCount18,       unit: '',   pass: upfCount24 >= 1     },
    ]
  };
}
```

### 7.4 SPL (UL) Compliance — §45 LuftPersV

```javascript
function computeSPLCompliance(flights) {
  const f24 = flightsInWindow(flights, 24);
  const f18 = flightsInWindow(flights, 18);

  // SEP and UL both count for SPL total hours
  const totalMinutes24 = f24.reduce((s, f) => s + f.durationMinutes, 0);
  const picMinutes24   = f24.reduce((s, f) => s + f.picMinutes,      0);
  const landings24     = f24.reduce((s, f) => s + f.landings,        0);
  const upfUL24        = f24.filter(f => f.isUPF && f.ulMinutes > 0 && f.dualMinutes > 0).length;

  const totalMinutes18 = f18.reduce((s, f) => s + f.durationMinutes, 0);
  const picMinutes18   = f18.reduce((s, f) => s + f.picMinutes,      0);
  const landings18     = f18.reduce((s, f) => s + f.landings,        0);
  const upfUL18        = f18.filter(f => f.isUPF && f.ulMinutes > 0 && f.dualMinutes > 0).length;

  const valid24 = totalMinutes24 >= 720 && picMinutes24 >= 360 && landings24 >= 12 && upfUL24 >= 1;
  const valid18 = totalMinutes18 >= 720 && picMinutes18 >= 360 && landings18 >= 12 && upfUL18 >= 1;

  return {
    totalHours24:   totalMinutes24 / 60,
    picHours24:     picMinutes24   / 60,
    landings24,
    upfCount24:     upfUL24,
    totalHours18:   totalMinutes18 / 60,
    picHours18:     picMinutes18   / 60,
    landings18,
    upfCount18:     upfUL18,
    status: !valid24 ? 'INVALID' : !valid18 ? 'WARNING' : 'VALID',
    rows: [
      { label: 'Total Flight Hours (SEP+UL)', value24: totalMinutes24/60, min: 12, value18: totalMinutes18/60, unit: 'h', pass: totalMinutes24 >= 720 },
      { label: 'thereof as PIC',              value24: picMinutes24/60,   min: 6,  value18: picMinutes18/60,  unit: 'h', pass: picMinutes24 >= 360   },
      { label: 'Starts & Landings',           value24: landings24,        min: 12, value18: landings18,       unit: '',  pass: landings24 >= 12      },
      { label: 'ÜPF on UL with FI',          value24: upfUL24,           min: 1,  value18: upfUL18,          unit: '',  pass: upfUL24 >= 1           },
    ]
  };
}
```

### 7.5 Annual Summary

```javascript
function computeAnnualSummary(flights, year) {
  const yearFlights = flights.filter(f => f.date.startsWith(String(year)));
  return {
    year,
    totalHours:  yearFlights.reduce((s, f) => s + f.durationMinutes, 0) / 60,
    sepHours:    yearFlights.reduce((s, f) => s + f.sepMinutes,      0) / 60,
    ulHours:     yearFlights.reduce((s, f) => s + f.ulMinutes,       0) / 60,
    picHours:    yearFlights.reduce((s, f) => s + f.picMinutes,      0) / 60,
    dualHours:   yearFlights.reduce((s, f) => s + f.dualMinutes,     0) / 60,
    landings:    yearFlights.reduce((s, f) => s + f.landings,        0),
  };
}
```

### 7.6 Current Year Extrapolation

```javascript
function computeExtrapolation(flights) {
  const year    = new Date().getFullYear();
  const ytd     = flights.filter(f => f.date.startsWith(String(year)));
  const jan1    = new Date(year, 0, 1);
  const today   = new Date();
  const elapsed = Math.max(1, Math.floor((today - jan1) / 86400000) + 1);

  const hoursYTD   = ytd.reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const landingsYTD = ytd.reduce((s, f) => s + f.landings, 0);

  return {
    year,
    hoursYTD,
    landingsYTD,
    daysElapsed:        elapsed,
    dailyRateHours:     hoursYTD   / elapsed,
    projectedHours:     Math.round((hoursYTD   / elapsed) * 365 * 10) / 10,
    projectedLandings:  Math.round((landingsYTD / elapsed) * 365),
  };
}
```

---

## 8. UI Specification

### 8.1 Visual Design Direction

- **Aesthetic:** Clean aviation instrument panel — dark navy base, crisp white typography, accent colours that mirror instrument readouts (green/amber/red for status)
- **Font:** `JetBrains Mono` for all data values (times, hours, numbers) — aviation instruments use monospace; `Inter` for labels and prose
- **Colour palette:**
  - Background: `#0F1923` (deep cockpit navy)
  - Surface: `#1C2B3A`
  - Border: `#2A3F52`
  - Text primary: `#E8EDF2`
  - Text muted: `#8A9BB0`
  - Green (VALID): `#22C55E` / bg `#052E16`
  - Amber (WARNING): `#F59E0B` / bg `#2D1B00`
  - Red (INVALID): `#EF4444` / bg `#2D0707`
  - Blue accent: `#3B82F6`
  - SEP colour: `#60A5FA` (blue)
  - UL colour: `#34D399` (green)
- **Spacing:** 8px grid system via Tailwind
- **Border radius:** `rounded-lg` (8px) on cards, `rounded-full` on badges

### 8.2 App Shell

```
┌─────────────────────────────────────────┐
│  ✈ PilotLog          [sync indicator]  │  ← AppShell header
├─────────────────────────────────────────┤
│                                         │
│           [active tab content]          │  ← scrollable content area
│                                         │
├─────────────────────────────────────────┤
│  [Overview]   [Log]   [Settings]        │  ← TabBar (bottom, iOS-style)
└─────────────────────────────────────────┘
```

The TabBar is fixed to the bottom on mobile. On MacBook (wide viewport, ≥1024px) it moves to the left side as a vertical nav.

### 8.3 Sync Status Indicator

A small dot in the header:
- 🟢 Pulsing green dot: actively syncing
- ⚪ Static grey dot: idle (in sync)
- 🔴 Red dot: error / unreachable
- ⚫ Dark dot with "Offline" label: no CouchDB connection

### 8.4 Login Screen

Full-screen centred form, dark background. Logo/title at top.
Two fields (username, password) with proper `autocomplete` attributes.
Submit button. Below: small text "Credentials managed by iCloud Keychain — never stored in the app".

---

## 9. Tab 1: Overview

### 9.1 Layout

```
┌─ Overview ──────────────────────────────────────────────┐
│                                                          │
│  ┌─ 24-Month Compliance ──────────────────────────────┐  │
│  │  LAPL(A) FCL.140.A    [per-row table]   ● VALID   │  │
│  │  SPL (UL) §45 LuftPV  [per-row table]   ● WARNING │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌─ Annual Summary ───────────────────────────────────┐  │
│  │  Year  Total  SEP   UL   PIC  Dual  Landings       │  │
│  │  2022  ...                                         │  │
│  │  ...                                               │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  ┌─ Current Year Extrapolation ───────────────────────┐  │
│  │  Hours YTD / Days elapsed / Projected annual       │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

### 9.2 Compliance Table Component (`ComplianceTable`)

Props: `{ title, legalBasis, rows, status, licenseColor }`

Each row:
```
| License   | Requirement        | 24m Value | Min  | 18m Value | Status |
|-----------|-------------------|-----------|------|-----------|--------|
| LAPL(A)   | PIC Flight Hours  | 8.5 h     | 12 h | 6.2 h     |   ✗   |
```

Row status cell: green ✓ or red ✗ based on `row.pass`.

### 9.3 Traffic Light Component (`TrafficLight`)

Props: `{ status: 'VALID' | 'WARNING' | 'INVALID', label }`

Render a large coloured badge with:
- `VALID` → green background, `● VALID` text
- `WARNING` → amber background, `● WARNING — Expiring within 6 months` text
- `INVALID` → red background, `● INVALID` text

### 9.4 Annual Summary Table

Shows all years from the **oldest flight in the database** to current year.
Do NOT hardcode a start year — derive it dynamically:
```javascript
const startYear = flights.length > 0
  ? Math.min(...flights.map(f => parseInt(f.date.slice(0, 4))))
  : new Date().getFullYear();
const years = Array.from(
  { length: new Date().getFullYear() - startYear + 1 },
  (_, i) => startYear + i
);
```
Current year row is highlighted in blue and labeled `★ YTD`. All hour values formatted as `h:mm`. Landings as integer.

### 9.5 Extrapolation Card

Shows: Hours YTD, Landings YTD, Days Elapsed, Daily Rate, **Projected Hours/yr** (large), **Projected Landings/yr** (large).

---

## 10. Tab 2: Flight Log

### 10.1 Layout

```
┌─ Flight Log ────────────────────────────────────────────┐
│                                                          │
│  ← 2022  2023  2024  2025  [2026]  →                    │  ← YearSelector
│                                                          │
│  ┌─ 2026 ─────────────────┐  ┌─ Monthly Chart ────────┐ │
│  │ [+ Add Flight]         │  │  Bar: Hours | Landings  │ │
│  │                        │  │  Jan Feb ... Dec        │ │
│  │ [flight table rows]    │  └────────────────────────┘ │
│  │                        │                             │
│  │ ─── TOTALS ───────     │                             │
│  └────────────────────────┘                             │
└──────────────────────────────────────────────────────────┘
```

On mobile: chart appears below the table. On desktop (≥1024px): side-by-side layout.

### 10.2 Year Selector (`YearSelector`)

Horizontal scrollable pill-buttons for each year (2022–current). Selected year is highlighted. Years are derived from distinct years present in the flight database plus current year.

### 10.3 Flight Table Columns

| # | Column | Display | Notes |
|---|--------|---------|-------|
| 1 | Date | DD.MM.YYYY | |
| 2 | Aircraft | registration + name | from lookup |
| 3 | Route | DEP – DEST | ICAO codes |
| 4 | Start | hh:mm | departure time |
| 5 | Land | hh:mm | landing time |
| 6 | Dur. | h:mm | auto-computed |
| 7 | Ldg. | integer | |
| 8 | SEP | h:mm | zero shown as `—` |
| 9 | UL | h:mm | zero shown as `—` |
| 10 | PIC | h:mm | zero shown as `—` |
| 11 | Dual | h:mm | zero shown as `—` |
| 12 | ÜPF | ✓ or blank | |
| 13 | Notes | truncated | |
| — | Actions | ✏️ 🗑️ | edit / delete icons |

SEP column header has blue tint background, UL has green tint, PIC and Dual have amber tint.

On mobile: columns 8–11 collapse into a single summary chip (`SEP 1:09` or `UL 0:45`). Route collapses to departure only. A horizontal swipe reveals actions.

### 10.4 Totals Row

Pinned at the bottom of the table. Shows SUM of Dur., Ldg., SEP, UL, PIC, Dual. ÜPF column shows count.

### 10.5 Add / Edit Flight Form (`FlightForm`)

Modal dialog (bottom sheet on mobile, centred modal on desktop).

Fields:
1. **Date** — date picker, defaults to today
2. **Aircraft** — searchable dropdown from `aircraft` documents; selecting auto-populates SEP/UL field based on `aircraftType`
3. **Departure** — searchable dropdown from `airport` documents
4. **Departure Time** — time input (`hh:mm`), `autocomplete="off"`
5. **Destination** — searchable dropdown from `airport` documents
6. **Landing Time** — time input (`hh:mm`), auto-calculates Duration
7. **Duration** — read-only computed field (`h:mm`); editable if times not set
8. **Landings** — number input, default 1
9. **SEP Time** — pre-filled from Duration if aircraft is SEP; editable
10. **UL Time** — pre-filled from Duration if aircraft is UL; editable
11. **PIC Time** — pre-filled from Duration; editable
12. **Dual Time** — default 0:00; editable
13. **ÜPF** — checkbox; only enabled when `dualMinutes > 0`
14. **Notes** — textarea

**Validation rules:**
- Date is required
- `sepMinutes + ulMinutes` should equal `durationMinutes` (show warning if not)
- `picMinutes + dualMinutes` should equal `durationMinutes` (show warning if not)
- `isUPF` can only be `true` when `dualMinutes > 0`

### 10.6 Monthly Bar Chart (`MonthlyChart`)

Using Chart.js via `react-chartjs-2`. Two datasets:
1. **Flight Hours** (decimal, e.g. 1.15 for 1:09) — blue bars
2. **Landings** — green bars

X-axis: Jan–Dec. Y-axis: auto-scaled. Legend below chart. Tooltip shows `h:mm` for hours.

Compute monthly aggregates in a **single O(n) pass** wrapped in `useMemo`.
Do NOT use a nested `.filter()` per month — that is O(n×12) and re-runs on every render.
```javascript
import { useMemo } from 'react';

const monthlyData = useMemo(() => {
  const buckets = Array.from({ length: 12 }, () => ({ hours: 0, landings: 0 }));
  for (const f of flights) {
    const m = new Date(f.date).getMonth();  // 0 = Jan, 11 = Dec
    buckets[m].hours    += f.durationMinutes / 60;
    buckets[m].landings += f.landings;
  }
  return buckets;
}, [flights]);  // recalculates only when flights array reference changes
```

---

## 11. Tab 3: Settings

Three sub-sections, each as a card with list + add button.

### 11.1 Aircraft Settings

List of all aircraft documents. Each row: registration badge, name, type chip (SEP/UL).
Edit and delete inline. Add button opens `EntityForm` modal.

### 11.2 Airport Settings

List of all airports. Each row: ICAO badge, display name, address (truncated).
Same CRUD pattern.

### 11.3 License Settings

List of license documents (pre-seeded with LAPL and SPL). Show requirements as read-only key-value pairs. Allow editing of `notes`. Do not expose requirement fields for editing to avoid breaking compliance logic.

### 11.4 Connection Settings Card

Additional card at the bottom of Settings:

- Field: **CouchDB URL** — editable text input, reads from and writes to `localStorage` via `getCouchDbUrl()` / `setCouchDbUrl()`. Default: `http://localhost:5984/pilotlog`. Changing this field takes effect immediately on the next sync attempt — no app restart needed.
- Button: **Test Connection** — calls `GET <url>/_session` with `credentials: 'include'` and shows a success/error badge
- Button: **Reconnect** — stops current sync, calls `startSync()` with the updated URL
- Button: **Sign Out** — calls `DELETE <url>/_session`, calls `stopSync()`, clears React auth state, shows login screen

**Important:** The CouchDB URL field must NOT be pre-populated from any source other than `localStorage`. There must be no fallback to any hardcoded IP address in the UI layer — the `getCouchDbUrl()` helper in `pouchdb.js` already handles the default.

---

## 12. Time Utility Functions (`src/utils/time.js`)

```javascript
// "09:15" + "10:24" → 69 (minutes)
export function timesToMinutes(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const minutes = (eh * 60 + em) - (sh * 60 + sm);
  return minutes < 0 ? minutes + 1440 : minutes; // handle midnight crossing
}

// 69 → "1:09"
export function minutesToHHMM(minutes) {
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

// "1:09" → 69   |   empty/null → null (NOT 0)
// Callers must distinguish 'no time entered' from 'zero-duration flight'.
// Returning 0 for empty input caused silent form validation failures.
export function hhmmToMinutes(hhmm) {
  if (!hhmm || hhmm.trim() === '') return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

// 69 → 1.15 (decimal hours, rounded to 2dp)
export function minutesToDecimal(minutes) {
  return Math.round(minutes / 60 * 100) / 100;
}
```

---

## 13. Docker Setup

### `docker/docker-compose.yml`

```yaml
services:
  couchdb:
    image: couchdb:3
    container_name: pilotlog-couchdb
    restart: unless-stopped
    ports:
      - "5984:5984"
    environment:
      COUCHDB_USER: ${COUCHDB_USER:-pilot}
      COUCHDB_PASSWORD: ${COUCHDB_PASSWORD}
    volumes:
      - ./data:/opt/couchdb/data
      - ./couchdb-config/local.ini:/opt/couchdb/etc/local.d/local.ini
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:5984/"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### `docker/couchdb-config/local.ini`

```ini
[httpd]
enable_cors = true

[cors]
# REQUIRED: specify exact origins — wildcard (*) must not be used when Tailscale
# is active, as it disables CORS protection entirely from any network origin.
# Replace YOUR_GITHUB_USERNAME with your actual username.
origins = http://localhost:5173,https://YOUR_GITHUB_USERNAME.github.io
credentials = true
methods = GET, PUT, POST, HEAD, DELETE
headers = accept, authorization, content-type, origin, referer, cookie

[couch_httpd_auth]
timeout = 604800

[chttpd]
bind_address = 0.0.0.0
```

### `.env` file (not committed to git)

```
COUCHDB_PASSWORD=choose_a_strong_password_here
```

### Backup Strategy (include in `docker/README.md`)

CouchDB data is in `docker/data/` (gitignored). Add a daily automated backup:

```bash
# crontab -e  — replace PASSWORD with your actual CouchDB password
0 2 * * * curl -sf 'http://pilot:PASSWORD@localhost:5984/pilotlog/_all_docs?include_docs=true' \
  > "$HOME/backups/pilotlog-$(date +\%Y-\%m-\%d).json"
```

Alternatively: Settings → Export monthly and save to iCloud Drive.
Restore: Settings → Import on any device.

---

### Setup Instructions (include as `docker/README.md`)

```bash
# 1. Start CouchDB
cd docker
cp .env.example .env
# edit .env and set COUCHDB_PASSWORD
docker compose up -d

# 2. Create the pilotlog database (one-time)
curl -X PUT http://pilot:PASSWORD@localhost:5984/pilotlog

# 3. Verify
curl http://localhost:5984/pilotlog
```

---

## 14. PWA Configuration

### `vite.config.js`

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import fs from 'fs'

// Base path differs between local development and the GitHub Pages production build.
// - dev:   base '/'          → http://localhost:5173/
// - build: base '/pilotlog/' → https://user.github.io/pilotlog/
// The command argument ('serve' | 'build') is injected by Vite automatically.
export default defineConfig(({ command }) => {
  const isDev  = command === 'serve';
  const base   = isDev ? '/' : '/pilotlog/';

  // Optional: local HTTPS for mobile PWA testing (see Section 22.8)
  // Generate certs with: mkcert localhost 192.168.x.x
  // Add certs/ to .gitignore — never commit private keys.
  const httpsConfig = (() => {
    try {
      return {
        cert: fs.readFileSync('./certs/localhost+1.pem'),
        key:  fs.readFileSync('./certs/localhost+1-key.pem'),
      };
    } catch { return undefined; }   // certs absent → plain HTTP in dev
  })();

  return {
    base,
    server: {
      host:  true,        // bind to 0.0.0.0 → reachable from iPhone/iPad on LAN
      https: httpsConfig, // HTTPS when certs present, HTTP otherwise
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        base,
        includeAssets: ['icons/*.png'],
        // Disable the Service Worker during development to allow Vite HMR
        // to work unobstructed. Enable only when explicitly testing PWA behaviour.
        devOptions: { enabled: false },
        manifest: {
          name: 'PilotLog',
          short_name: 'PilotLog',
          description: 'Personal aviation pilot logbook',
          theme_color: '#0F1923',
          background_color: '#0F1923',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: `${base}`,
          scope:     `${base}`,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallback: `${base}index.html`,
          navigateFallbackAllowlist: isDev ? [] : [/^\/pilotlog/],
          runtimeCaching: [{
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
          }]
        }
      })
    ]
  };
})
```

**Why the dynamic `base` matters:** In development, Vite serves from `/` — visiting `http://localhost:5173/pilotlog/` would 404 without this change. In production (GitHub Pages), the sub-path `/pilotlog/` is required. The conditional handles both without maintaining separate config files.

**Service Worker in dev is disabled** (`devOptions: { enabled: false }`) because an active SW during development intercepts HMR WebSocket connections, breaking live reload. To test the offline PWA experience, build and preview the production bundle instead (see Section 22.7).

### iOS Safari PWA Notes

Add these meta tags to `index.html` for proper iOS standalone behaviour:

```html
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="PilotLog">
<link rel="apple-touch-icon" href="/pilotlog/icons/icon-192.png">
```

**Note:** The icon href uses the full `/pilotlog/` prefix (not a relative path) to ensure Safari resolves it correctly both when loaded directly and when installed as a PWA from the home screen.

---

## 15. First-Run Database Seeding

On app start, if the `license` documents don't exist, automatically create them:

```javascript
async function seedDatabase(db) {
  const licenseCount = await db.find({
    selector: { type: 'license' }
  });
  if (licenseCount.docs.length === 0) {
    await db.bulkDocs([LAPL_LICENSE_DOC, SPL_LICENSE_DOC]);
  }
}
```

Install the PouchDB `find` plugin (`pouchdb-find`) for selector-based queries. Create indexes on `type` and `date` fields at startup.

---

## 16. Implementation Sequence

Implement strictly in this order. Each phase must be fully working before starting the next.

**Phase 1 — Foundation + Mode Gate**
1. Project scaffold: `npm create vite@latest` with React template
2. Install all dependencies from Section 2 (including `pouchdb-find`); commit `package-lock.json`
3. Tailwind config with custom colour palette from Section 8.1
4. `src/utils/uuid.js` — `crypto.randomUUID()` wrapper
5. Docker + CouchDB setup from Section 13; run `bash scripts/smoke-test.sh`
6. `pouchdb.js` — local DB + sync (DEFAULT_URL = empty string)
7. **Mode System foundation (Sections 21.1–21.5 — build this before any UI):**
   `ModeContext.jsx` (with `syncState`) → `SetupScreen.jsx` → `App.jsx` with full gate
   Rationale: the mode gate is the entry point of the app — all other phases build inside it.
   Do NOT build a temporary App.jsx stub that will be rewritten in Phase 9.
8. `AuthContext` + `LoginScreen` — session auth with proper `autocomplete` attributes
9. `SyncStatus` reading `syncState` from `useMode()` (no prop)
10. Verify: SetupScreen appears on first run; Sync mode → login; Local mode → bypasses login

**Phase 2 — Core Logic**
8. `schema.js` — document factories
9. `time.js` — time utility functions with full test coverage (write tests inline as comments)
10. `compliance.js` — all calculation functions
11. `queries.js` — all database queries (flights by year, all aircraft, etc.)
12. `useCompliance` hook wiring calculations to live PouchDB data
13. `useFlightLog` hook

**Phase 3 — UI Shell**
14. `AppShell` + `TabBar` — responsive (bottom on mobile, side on desktop)
15. `SyncStatus` component

**Phase 4 — Overview Tab**
16. `ComplianceTable` with row-level pass/fail
17. `TrafficLight` badge
18. `AnnualSummary` table
19. `Extrapolation` card
20. Wire all to `useCompliance` hook

**Phase 5 — Log Tab**
21. `YearSelector`
22. `FlightTable` with `FlightRow` (responsive)
23. `MonthlyChart` (Chart.js)
24. `FlightForm` modal — all fields, validation, auto-calculations
25. Wire add/edit/delete to PouchDB

**Phase 6 — Settings Tab**
26. `AircraftSettings` + `EntityForm`
27. `AirportSettings`
28. `LicenseSettings` (read-only requirements)
29. Connection settings card with sign-out

**Phase 7 — PWA**
30. Service worker + manifest via `vite-plugin-pwa`
31. iOS meta tags
32. Test "Add to Home Screen" on iPhone simulator
33. Verify offline mode: kill CouchDB, confirm app still works

**Phase 8 — GitHub Pages Deployment**
34. Create `.gitignore` exactly as specified in Section 19
35. Create `docker/.env.example` with placeholder values (no real password)
36. Create `.github/workflows/deploy.yml` exactly as specified in Section 20
37. Verify `vite.config.js` has `base: '/pilotlog/'`
38. Commit everything **except** gitignored files; push to `main`
39. In repository Settings → Pages → set source to `gh-pages` branch
40. Confirm the app loads at `https://username.github.io/pilotlog/`
41. On iPhone: open the URL in Safari → Share → Add to Home Screen → confirm PWA install

**Phase 9 — Mode System: Data Transfer & Settings wiring**
(Mode System foundation completed in Phase 1; only data-transfer and Settings UI remain.)
42. `data-transfer.js` — export + upsert-safe import (Section 21.7)
43. `DataManagement.jsx` — export/import card with file size validation (Section 21.8)
44. `ConnectionSettings.jsx` — CouchDB URL, Test, Reconnect, Sign Out
45. `SettingsTab` — conditional render `ConnectionSettings` vs `DataManagement`
46. `ModeSwitchCard` with confirmation step (Section 21.10)
47. Verify: local mode works with no CouchDB running
48. Verify: local → sync replicates all local data automatically (no manual step)
49. Verify: export then re-import on same device → zero 409 errors
50. Verify: import on a second device merges correctly

---

## 17. Non-Functional Requirements

| Requirement | Specification |
|-------------|---------------|
| Offline capability | All tabs must function fully with no network |
| Responsive breakpoints | Mobile ≥320px, Tablet ≥768px, Desktop ≥1024px |
| No credentials in code | Zero hardcoded usernames/passwords; enforced by code review |
| Single HTML file deploy | `npm run build` produces a `dist/` folder serveable by any static host |
| Bundle size | < 500 kB gzipped |
| Accessibility | All interactive elements keyboard-navigable; ARIA labels on icon buttons |
| Error boundaries | React error boundary wraps each tab to prevent cascading failures |
| No TypeScript | Plain JavaScript only — keep the stack simple |
| Tailwind only | No additional CSS frameworks or CSS-in-JS |

---

## 18. What This Prompt Does NOT Ask You To Do

- Do not implement multi-user support (single user only)
- Do not implement app distribution / App Store publishing
- Do not add tests beyond inline validation comments
- Do not add analytics or telemetry of any kind
- Do not add any CI checks beyond the single deploy workflow in Section 20
- Do not use any state management library (Redux, Zustand, etc.) — React context and local state are sufficient

---

## 19. Git Security — What Must Never Be Committed

This section is non-negotiable. Violating any rule below puts credentials or private data in a public repository.

### 19.1 `.gitignore` (root)

Create this file exactly:

```gitignore
# Dependencies
node_modules/

# Build output — GitHub Actions rebuilds from source
dist/

# Local environment files — contain real passwords, never commit
.env
.env.local
.env.*.local
docker/.env

# CouchDB data files — contain all flight log data, never commit
docker/data/

# TLS certificates and private keys — never commit
docker/certs/
certs/
*.pem
*.key
*.crt
*.p12

# macOS
.DS_Store

# Editor
.vscode/
.idea/
```

### 19.2 `docker/.env.example` (committed — no real values)

```bash
# Copy this file to .env and fill in your values.
# NEVER commit .env — it contains your real CouchDB password.
COUCHDB_USER=pilot
COUCHDB_PASSWORD=replace_with_a_strong_password
```

### 19.3 Audit Checklist Before First Push

Before `git push`, run:

```bash
git status              # must show NO .env, NO docker/data/, NO certs/
git diff --cached       # scan for any string resembling a password
grep -r "password" src/ # must return zero results
grep -r "COUCHDB" src/  # must return zero results
```

### 19.4 Why Flight Data Is Safe

Flight data is stored in two places, neither of which is ever in Git:

1. **Browser IndexedDB** (each device) — browser-local storage, inaccessible to other origins, never leaves the device unless synced
2. **CouchDB `docker/data/`** — explicitly gitignored; only on the MacBook's local disk; backed up via Time Machine

The GitHub repository contains only application code. A person with full read access to the repo learns nothing about your flights.

### 19.5 Secret Scanning

Enable GitHub's built-in secret scanning on the repository:  
Repository Settings → Security → Secret scanning → Enable.  
This adds a server-side check that alerts if a credential pattern is accidentally committed.

---

## 20. GitHub Pages Deployment

### 20.1 Repository Setup

```
Repository name:  pilotlog
Visibility:       Public (GitHub Pages is free for public repos)
Default branch:   main
```

GitHub Pages will serve from a separate `gh-pages` branch. The GitHub Actions workflow creates and updates this branch automatically on every push to `main`.

### 20.2 `.github/workflows/deploy.yml`

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:        # allow manual trigger from GitHub UI

permissions: {}             # deny all at workflow level

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: write       # minimum required, scoped to this job only
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Build
        run: npm run build
        # No env variables needed — CouchDB URL is configured at runtime
        # by the user in the Settings tab (stored in localStorage)

      - name: Deploy to GitHub Pages
        uses: peaceiris/actions-gh-pages@v4
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          publish_dir: ./dist
          # Retains gh-pages history for rollback capability
          # force_orphan removed — it destroyed all deployment history
```

**What the workflow does NOT do:**
- It does not receive or inject any secrets
- It does not connect to CouchDB
- It does not handle any user data
- The build artifact contains zero credentials

### 20.3 Repository Settings After First Push

1. Go to repository Settings → Pages
2. Source: `Deploy from a branch`
3. Branch: `gh-pages` / `/ (root)`
4. Save

The app will be live at: `https://YOUR_GITHUB_USERNAME.github.io/pilotlog/`

### 20.4 First-Time Device Setup

**On each device (once):**

```
1. Open Safari → https://YOUR_GITHUB_USERNAME.github.io/pilotlog/
2. The app loads — Service Worker installs silently in background
3. Tap Share → "Add to Home Screen" → "Add"
4. Open from Home Screen — Safari launches it as a standalone PWA
5. Settings tab → CouchDB URL → enter your MacBook's address:
      Home:       http://macbook.local:5984/pilotlog
      Tailscale:  http://100.x.x.x:5984/pilotlog
6. Tap "Test Connection" → confirm green ✓
7. Login screen appears → enter credentials
   → Safari asks "Save to iCloud Keychain?" → tap "Save"
8. Done — all future logins are one tap
```

### 20.5 Updating the App

```bash
# Make code changes locally
git add .
git commit -m "feat: add something"
git push origin main
# → GitHub Actions builds and deploys automatically (~60 seconds)
# → All devices receive the update on next app open via Service Worker
```

### 20.6 CORS Configuration for GitHub Pages Origin

When the PWA is served from `https://YOUR_GITHUB_USERNAME.github.io`, requests to CouchDB come from that origin. Update `docker/couchdb-config/local.ini` to explicitly allow it:

```ini
[cors]
origins = https://YOUR_GITHUB_USERNAME.github.io,http://localhost:5173
credentials = true
methods = GET, PUT, POST, HEAD, DELETE
headers = accept, authorization, content-type, origin, referer, cookie
```

Replace `YOUR_GITHUB_USERNAME` with the actual GitHub username. Restart CouchDB after changing this file: `docker compose restart couchdb`.

---

## 21. Mode System

The app operates in one of two mutually exclusive modes, chosen by the user on first run and changeable at any time in Settings.

| | Mode 1: Sync | Mode 2: Local |
|--|--|--|
| CouchDB required | Yes | No |
| Login screen | Yes | No — skipped entirely |
| PouchDB sync | Live bidirectional | Disabled |
| Data persistence | IndexedDB + CouchDB | IndexedDB only |
| Multi-device | Automatic | Manual export/import |
| Internet required | No (sync needs LAN/VPN) | No |

---

### 21.1 Mode Constants and Storage

```javascript
// src/mode/ModeContext.jsx  — top of file
export const MODES = {
  SYNC:  'sync',
  LOCAL: 'local',
};

const STORAGE_KEY = 'pilotlog_mode';

// Returns null if mode has never been chosen (triggers SetupScreen)
export function getStoredMode() {
  return localStorage.getItem(STORAGE_KEY); // 'sync' | 'local' | null
}

export function persistMode(mode) {
  localStorage.setItem(STORAGE_KEY, mode);
}
```

---

### 21.2 ModeContext

```javascript
// src/mode/ModeContext.jsx
import { createContext, useContext, useState } from 'react';
import { MODES, getStoredMode, persistMode } from './ModeContext.js';
import { startSync, stopSync } from '../db/pouchdb.js';

const ModeContext = createContext(null);

export function ModeProvider({ children }) {
  const [mode, setMode]           = useState(getStoredMode); // null | 'sync' | 'local'
  const [syncState, setSyncState] = useState('idle');        // owned here, read via context

  function selectMode(newMode) {
    persistMode(newMode);
    setMode(newMode);
    if (newMode === MODES.SYNC) {
      // setSyncState IS the onStatusChange callback — directly updates context state
      startSync(setSyncState);
    } else {
      stopSync();
      setSyncState('idle');
    }
  }

  // syncState exposed via context so SyncStatus needs no prop drilling
  return (
    <ModeContext.Provider value={{ mode, selectMode, MODES, syncState }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside ModeProvider');
  return ctx;
}
```

---

### 21.3 App.jsx — Startup Gate

```
App starts
    │
    ▼
getStoredMode()
    │
    ├── null  ──────────────────► SetupScreen
    │                              User picks mode → selectMode()
    │                              → App restarts gate
    │
    ├── 'local' ────────────────► skip AuthContext login check
    │                              → render TabBar directly
    │
    └── 'sync' ─────────────────► AuthContext session check
                                    ├── valid session → TabBar
                                    └── no session   → LoginScreen
```

```javascript
// src/App.jsx  (simplified)
import { useMode } from './mode/ModeContext.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import SetupScreen   from './mode/SetupScreen.jsx';
import LoginScreen   from './auth/LoginScreen.jsx';
import AppShell      from './components/layout/AppShell.jsx';

export default function App() {
  const { mode, MODES } = useMode();
  const { session }     = useAuth();

  // First run: no mode chosen yet
  if (mode === null) return <SetupScreen />;

  // Sync mode: require CouchDB login
  if (mode === MODES.SYNC && !session) return <LoginScreen />;

  // Local mode OR authenticated sync mode: show the app
  return <AppShell />;
}
```

---

### 21.4 SetupScreen

Full-screen first-run screen. Shown exactly once — never again once a mode is persisted.

```javascript
// src/mode/SetupScreen.jsx
import { useMode } from './ModeContext.jsx';

export default function SetupScreen() {
  const { selectMode, MODES } = useMode();

  return (
    <div className="min-h-screen bg-[#0F1923] flex flex-col
                    items-center justify-center p-8 gap-8">

      <div className="text-center">
        <p className="text-5xl mb-4">✈</p>
        <h1 className="text-white text-2xl font-bold tracking-wide">PilotLog</h1>
        <p className="text-[#8A9BB0] text-sm mt-2">How would you like to use the app?</p>
      </div>

      {/* Local mode card */}
      <button
        onClick={() => selectMode(MODES.LOCAL)}
        className="w-full max-w-sm bg-[#1C2B3A] border border-[#2A3F52]
                   rounded-xl p-6 text-left hover:border-[#3B82F6]
                   transition-colors group"
      >
        <div className="text-2xl mb-3">📱</div>
        <h2 className="text-white font-semibold text-lg">Local Only</h2>
        <p className="text-[#8A9BB0] text-sm mt-1">
          Data stays on this device. No server needed.
          Export and import via file to move data between devices.
        </p>
        <p className="text-[#3B82F6] text-xs mt-3 font-mono">
          No login required · Works fully offline
        </p>
      </button>

      {/* Sync mode card */}
      <button
        onClick={() => selectMode(MODES.SYNC)}
        className="w-full max-w-sm bg-[#1C2B3A] border border-[#2A3F52]
                   rounded-xl p-6 text-left hover:border-[#3B82F6]
                   transition-colors group"
      >
        <div className="text-2xl mb-3">🔄</div>
        <h2 className="text-white font-semibold text-lg">Sync Mode</h2>
        <p className="text-[#8A9BB0] text-sm mt-1">
          Connects to a self-hosted CouchDB server. Automatic
          sync across iPhone, iPad, and MacBook.
        </p>
        <p className="text-[#3B82F6] text-xs mt-3 font-mono">
          Requires CouchDB in Docker on MacBook
        </p>
      </button>

      <p className="text-[#8A9BB0] text-xs text-center max-w-xs">
        This choice can be changed at any time in Settings
      </p>
    </div>
  );
}
```

---

### 21.5 AuthContext Changes

In local mode, `AuthContext` must not attempt a session check against CouchDB — it would fail silently or show an error. The session state is simply set to a synthetic "authenticated" object:

```javascript
// src/auth/AuthContext.jsx  — relevant excerpt
import { useMode } from '../mode/ModeContext.jsx';

export function AuthProvider({ children }) {
  const { mode, MODES } = useMode();
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Local mode: no login needed — inject a synthetic session
    if (mode === MODES.LOCAL) {
      setSession({ name: 'local', roles: [] });
      return;
    }

    // Sync mode: check CouchDB session as before
    checkCouchDbSession().then(setSession).catch(() => setSession(null));
  }, [mode]);

  // ... rest of AuthContext unchanged
}
```

---

### 21.6 SyncStatus Changes

```javascript
// src/components/layout/SyncStatus.jsx
import { useMode } from '../../mode/ModeContext.jsx';

// No prop — syncState comes from ModeContext. Render as: <SyncStatus />
export default function SyncStatus() {
  const { mode, MODES, syncState } = useMode();

  // Local mode: static indicator — no sync activity to show
  if (mode === MODES.LOCAL) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[#8A9BB0]" />
        <span className="text-[#8A9BB0] text-xs font-mono">Local</span>
      </div>
    );
  }

  // Sync mode: existing dynamic indicator (syncing / idle / error / denied)
  const states = {
    syncing: { color: 'bg-[#22C55E] animate-pulse', label: 'Syncing' },
    idle:    { color: 'bg-[#22C55E]',               label: 'In sync' },
    error:   { color: 'bg-[#EF4444]',               label: 'Error'   },
    denied:  { color: 'bg-[#F59E0B]',               label: 'Auth'    },
  };
  const s = states[syncState] ?? states.idle;

  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${s.color}`} />
      <span className="text-[#8A9BB0] text-xs font-mono">{s.label}</span>
    </div>
  );
}
```

---

### 21.7 Export / Import Functions (`src/utils/data-transfer.js`)

```javascript
// src/utils/data-transfer.js

const EXPORT_VERSION = 1;

/**
 * Export — downloads all user documents as a JSON file.
 * Excludes internal PouchDB/CouchDB design documents.
 */
export async function exportDatabase(db) {
  const result = await db.allDocs({ include_docs: true });

  const docs = result.rows
    .map(row => row.doc)
    .filter(doc =>
      !doc._id.startsWith('_design/') &&
      !doc._id.startsWith('_local/')
    );

  const payload = {
    version:     EXPORT_VERSION,
    exportedAt:  new Date().toISOString(),
    deviceNote:  'PilotLog export — import into any PilotLog instance',
    docCount:    docs.length,
    docs,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `pilotlog-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);

  return docs.length;  // number of exported documents
}

/**
 * Import — merges documents from a JSON file into the local database.
 *
 * Strategy: strip _rev from every incoming document and bulkDocs with
 * new_edits: true. This means:
 *   - New documents (_id not in local DB) are inserted
 *   - Existing documents (_id already present) are updated to the
 *     imported version (last-write-wins by import date)
 *
 * No data is deleted. The import is additive and non-destructive.
 */
export async function importDatabase(db, file) {
  // S-3: guard against accidentally loading a huge or wrong file
  if (file.size > 50 * 1024 * 1024) {
    throw new Error('File too large (max 50 MB). Is this the right file?');
  }

  const text = await file.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error('Invalid file — not valid JSON');
  }

  if (!payload.docs || !Array.isArray(payload.docs)) {
    throw new Error('Invalid file — missing docs array');
  }
  if (payload.version !== EXPORT_VERSION) {
    throw new Error(`Unsupported export version: ${payload.version}`);
  }

  // S-3: reject internal CouchDB docs and unknown document types
  const VALID_TYPES = new Set(['flight', 'aircraft', 'airport', 'license']);
  const cleaned = payload.docs
    .filter(d => d._id && !d._id.startsWith('_'))  // no internal docs
    .filter(d => VALID_TYPES.has(d.type));         // known types only

  // S-4: upsert pattern — without _rev, PouchDB returns 409 Conflict for every
  // document that already exists. Fetch current _rev values in a single batch.
  const existing = await db.allDocs({ keys: cleaned.map(d => d._id) });
  const revMap = {};
  existing.rows.forEach(row => {
    if (!row.error && row.value && !row.value.deleted)
      revMap[row.id] = row.value.rev;
  });

  const toWrite = cleaned.map(({ _rev: _ignored, ...d }) => ({
    ...d,
    ...(revMap[d._id] ? { _rev: revMap[d._id] } : {}),  // attach if exists
  }));

  const results  = await db.bulkDocs(toWrite);
  const errors   = results.filter(r => r.error).length;
  const inserted = results.filter(r => !r.error).length;
  return { inserted, errors, total: cleaned.length };
}
```

---

### 21.8 DataManagement Component (`src/components/settings/DataManagement.jsx`)

```javascript
// src/components/settings/DataManagement.jsx
import { useRef, useState } from 'react';
import { localDB } from '../../db/pouchdb.js';
import { exportDatabase, importDatabase } from '../../utils/data-transfer.js';

export default function DataManagement() {
  const fileInputRef   = useRef(null);
  const [status, setStatus] = useState(null); // { type: 'success'|'error', msg }

  async function handleExport() {
    try {
      const count = await exportDatabase(localDB);
      setStatus({ type: 'success', msg: `Exported ${count} documents` });
    } catch (e) {
      setStatus({ type: 'error', msg: e.message });
    }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { inserted, errors, total } = await importDatabase(localDB, file);
      setStatus({
        type: errors > 0 ? 'error' : 'success',
        msg:  `Imported ${inserted}/${total} documents${errors > 0 ? `, ${errors} errors` : ''}`,
      });
    } catch (e) {
      setStatus({ type: 'error', msg: e.message });
    } finally {
      // Reset file input so the same file can be re-imported
      e.target.value = '';
    }
  }

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-6">
      <h3 className="text-white font-semibold mb-1">Data Management</h3>
      <p className="text-[#8A9BB0] text-sm mb-5">
        Export your data as a JSON file to back it up or transfer it
        to another device. Import merges data — nothing is deleted.
      </p>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleExport}
          className="flex items-center justify-center gap-2 px-4 py-2.5
                     bg-[#3B82F6] hover:bg-blue-500 text-white rounded-lg
                     text-sm font-medium transition-colors"
        >
          ↓ Export to file
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-4 py-2.5
                     bg-[#2A3F52] hover:bg-[#344f66] text-white rounded-lg
                     text-sm font-medium transition-colors"
        >
          ↑ Import from file
        </button>

        {/* Hidden file input — triggered by Import button */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImport}
        />
      </div>

      {status && (
        <p className={`mt-4 text-sm font-mono ${
          status.type === 'success' ? 'text-[#22C55E]' : 'text-[#EF4444]'
        }`}>
          {status.type === 'success' ? '✓' : '✗'}  {status.msg}
        </p>
      )}
    </div>
  );
}
```

---

### 21.9 SettingsTab — Conditional Rendering

```javascript
// src/components/settings/SettingsTab.jsx  — relevant excerpt
import { useMode }          from '../../mode/ModeContext.jsx';
import ConnectionSettings   from './ConnectionSettings.jsx'; // Mode 1
import DataManagement       from './DataManagement.jsx';     // Mode 2

export default function SettingsTab() {
  const { mode, MODES } = useMode();

  return (
    <div className="p-4 space-y-6">
      <AircraftSettings />
      <AirportSettings />
      <LicenseSettings />

      {/* Conditionally render the correct data panel */}
      {mode === MODES.SYNC
        ? <ConnectionSettings />
        : <DataManagement />
      }

      <ModeSwitchCard />
    </div>
  );
}
```

---

### 21.10 ModeSwitchCard

A card at the very bottom of Settings allowing the user to change mode:

```javascript
// Part of SettingsTab or its own component
function ModeSwitchCard() {
  const { mode, selectMode, MODES } = useMode();
  const [confirm, setConfirm] = useState(false);

  const otherMode  = mode === MODES.SYNC ? MODES.LOCAL : MODES.SYNC;
  const otherLabel = mode === MODES.SYNC ? 'Local Only' : 'Sync Mode';

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-6">
      <h3 className="text-white font-semibold mb-1">Mode</h3>
      <p className="text-[#8A9BB0] text-sm mb-4">
        Currently: <span className="text-white font-mono">
          {mode === MODES.SYNC ? 'Sync Mode' : 'Local Only'}
        </span>
      </p>

      {!confirm
        ? <button
            onClick={() => setConfirm(true)}
            className="text-[#8A9BB0] text-sm hover:text-white
                       underline underline-offset-2 transition-colors"
          >
            Switch to {otherLabel}
          </button>
        : <div className="space-y-2">
            <p className="text-[#F59E0B] text-sm">
              {otherMode === MODES.LOCAL
                ? 'Sync will stop. Local data is kept. You can re-enable sync at any time.'
                : 'You will be prompted to log in to CouchDB. Local data is kept.'}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => { selectMode(otherMode); setConfirm(false); }}
                className="px-4 py-2 bg-[#F59E0B] text-black rounded-lg
                           text-sm font-medium"
              >
                Confirm switch
              </button>
              <button
                onClick={() => setConfirm(false)}
                className="px-4 py-2 bg-[#2A3F52] text-white rounded-lg
                           text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
      }
    </div>
  );
}
```

---

### 21.11 Mode Switch Behaviour

| Transition | What happens to data | What happens to auth |
|------------|---------------------|---------------------|
| Local → Sync | Nothing — IndexedDB untouched; PouchDB starts syncing existing local data to CouchDB automatically | LoginScreen shown; after login, CouchDB receives all local documents |
| Sync → Local | `stopSync()` called; local IndexedDB unchanged | Session cleared; login screen no longer shown |

**Important:** Switching from Local → Sync for the first time effectively performs an initial replication: all locally created documents are pushed to CouchDB. This is the correct behaviour and requires no special handling — PouchDB's normal sync protocol handles it.

---

### 21.12 Export File Format

The export file is a human-readable JSON with this top-level structure:

```json
{
  "version": 1,
  "exportedAt": "2026-05-30T14:23:11.000Z",
  "deviceNote": "PilotLog export — import into any PilotLog instance",
  "docCount": 47,
  "docs": [
    { "_id": "flight::2025-06-15::abc123", "type": "flight", ... },
    { "_id": "aircraft::def456",           "type": "aircraft", ... },
    ...
  ]
}
```

The `_rev` field is included in the export (for transparency) but stripped on import. The file is safe to inspect, version-control (as a manual backup), or send via AirDrop / iCloud Drive.

---

## 22. Local Development & Testing

The complete development cycle runs in a **Fedora Linux VM**. No push to GitHub is required to test any feature. Claude Code runs inside this VM and generates all application code directly from this specification.

The VM must have **Bridged network adapter** configured if you want to reach the Vite dev server from iPhone/iPad on the same WiFi network. For development and logic testing, NAT is sufficient.

---

### 22.1 Prerequisites

```bash
# Update system
sudo dnf update -y

# Node.js v20 via NodeSource (dnf package is often outdated)
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo dnf install -y nodejs

# Verify
node -v   # → v20.x.x
npm  -v   # → 10.x.x

# Docker Engine + Compose plugin
sudo dnf install -y dnf-plugins-core
sudo dnf config-manager --add-repo   https://download.docker.com/linux/fedora/docker-ce.repo
sudo dnf install -y docker-ce docker-ce-cli containerd.io                     docker-buildx-plugin docker-compose-plugin

# Start Docker and enable at boot
sudo systemctl enable --now docker

# Add yourself to the docker group (avoids sudo for every docker command)
sudo usermod -aG docker $USER
newgrp docker          # apply group without logout/login

# Verify Docker
docker run --rm hello-world   # → "Hello from Docker!"
docker compose version        # → Docker Compose version v2.x.x

# git (usually pre-installed on Fedora)
sudo dnf install -y git

# mkcert — download binary directly (no brew on Linux)
MKCERT_VERSION=$(curl -s https://api.github.com/repos/FiloSottile/mkcert/releases/latest   | grep tag_name | cut -d '"' -f 4)
curl -Lo mkcert   "https://github.com/FiloSottile/mkcert/releases/download/${MKCERT_VERSION}/mkcert-${MKCERT_VERSION}-linux-amd64"
chmod +x mkcert && sudo mv mkcert /usr/local/bin/
mkcert --version              # → v1.x.x
```

---

### 22.2 First-Time Local Setup

```bash
# 1. Clone repository
git clone https://github.com/YOUR_USERNAME/pilotlog.git
cd pilotlog

# 2. Install Node dependencies
npm install

# 3. Configure CouchDB credentials
cd docker
cp .env.example .env
nano .env          # set COUCHDB_PASSWORD=something_strong
cd ..

# 4. Start CouchDB
docker compose -f docker/docker-compose.yml up -d

# 5. Create the pilotlog database (one-time)
#    Replace PASSWORD with what you set in docker/.env
curl -s -X PUT http://pilot:PASSWORD@localhost:5984/pilotlog
# → {"ok":true}

# 6. Smoke test — verify CouchDB is healthy (see Section 22.11)
bash scripts/smoke-test.sh

# 7. Start Vite dev server
npm run dev
# → App running at:
#   Local:    http://localhost:5173/
#   Network:  http://VM_IP:5173/     ← visible when host=true in vite.config.js
```

---

### 22.3 Daily Development Workflow

Three terminal tabs:

```
Tab 1 — Docker (start once, leave running)
──────────────────────────────────────────
docker compose -f docker/docker-compose.yml up

Tab 2 — Vite dev server
──────────────────────────────────────────
npm run dev

Tab 3 — Free (git, curl, smoke tests)
──────────────────────────────────────────
```

Open `http://localhost:5173` in Firefox or Chromium. Changes to `src/` trigger instant hot reload.

**Get the VM's network IP (needed for mobile testing):**

```bash
hostname -I | awk '{print $1}'
# → 192.168.1.42  (example — your VM's IP in the bridged network)
```

---

### 22.4 Testing Mode 1 (Sync) Locally

```
CouchDB URL to enter in Settings tab:
  http://localhost:5984/pilotlog

Credentials: as set in docker/.env
```

1. Open `http://localhost:5173`
2. SetupScreen → **Sync Mode**
3. Login with CouchDB credentials
4. SyncStatus → green dot = connected
5. Add a flight → verify in Fauxton:

```bash
# Open CouchDB admin UI in browser
firefox http://localhost:5984/_utils
# Login with pilot / your password
# Navigate: pilotlog database → All Documents → confirm flight document
```

Reset first-run flow for re-testing:

```javascript
// Browser DevTools (F12) → Console:
localStorage.clear(); location.reload();
```

---

### 22.5 Testing Mode 2 (Local Only) Locally

1. Open `http://localhost:5173`
2. SetupScreen → **Local Only**
3. App opens immediately — no login, SyncStatus shows "Local"
4. Add a flight → DevTools → Application → Storage → IndexedDB → `_pouch_pilotlog`
5. Test Export: Settings → Export → `.json` file downloads
6. Test Import: delete a flight, import the file → flight reappears

CouchDB does not need to be running for Mode 2. Confirm:

```bash
docker compose -f docker/docker-compose.yml stop
# App still works → confirms full offline independence
docker compose -f docker/docker-compose.yml start
```

---

### 22.6 Testing Mode Switch Locally

```bash
# In browser console — reset to re-test either mode fresh:
localStorage.clear(); location.reload();
```

**Local → Sync:**
- Settings → Switch to Sync Mode → Confirm
- LoginScreen appears
- After login, verify in Fauxton that locally-created documents were pushed

**Sync → Local:**
- Settings → Switch to Local Only → Confirm
- LoginScreen gone, SyncStatus = "Local"
- Stop CouchDB — app continues working

---

### 22.7 Simulating Offline Mode

**Firefox (recommended):**

```
DevTools (F12) → Network tab → gear icon → "Work Offline"  (or Throttling → "Offline")
```

**Chromium:**

```
DevTools (F12) → Network tab → throttling dropdown → "Offline"
```

**Testing the production Service Worker cache:**

Service Worker is disabled in dev (`devOptions: { enabled: false }`). To test real offline PWA behaviour, use the production preview:

```bash
npm run build            # build production bundle
npm run preview          # serves dist/ at http://localhost:4173/pilotlog/
# Now set browser to Offline → reload → app loads from Service Worker cache
```

---

### 22.8 Mobile Testing Without GitHub Pages

**Requirements:**
- VM network adapter set to **Bridged** (not NAT)
- iPhone/iPad and VM on the same WiFi network

**Step 1 — Confirm Vite is network-accessible:**

```bash
npm run dev
# Terminal should show:
#   Network:  http://192.168.x.x:5173/
```

If "Network" line is missing, confirm `server: { host: true }` is in `vite.config.js`.

**Step 2 — Open on iPhone / iPad:**

Safari → `http://192.168.x.x:5173`

Over plain HTTP: UI, data entry, and compliance logic work. Service Worker and PWA install require HTTPS.

**Step 3 — Enable HTTPS with mkcert (for full PWA testing):**

```bash
# Generate certs for both localhost and the VM's LAN IP
mkdir -p certs && cd certs
mkcert -install                      # installs root CA in system trust store
mkcert localhost 192.168.x.x         # replace with your actual VM IP
# → creates: localhost+1.pem  localhost+1-key.pem
cd ..
```

Vite picks up the certs automatically (the `vite.config.js` looks for `./certs/localhost+1.pem`).

**Install the mkcert CA on iPhone/iPad (one-time per device):**

```bash
# Find the CA root certificate
mkcert -CAROOT
# → /home/user/.local/share/mkcert  (typical Fedora path)
ls $(mkcert -CAROOT)
# → rootCA-key.pem  rootCA.pem
```

Transfer `rootCA.pem` to iPhone:
- Email it to yourself and open on iPhone, OR
- Copy it to a web-accessible path temporarily: `cp $(mkcert -CAROOT)/rootCA.pem ./public/ca.pem` → visit `http://192.168.x.x:5173/ca.pem` in Safari

On iPhone:
1. Tap the downloaded `.pem` file → **Profile Downloaded** → Settings → **Install Profile**
2. Settings → General → About → **Certificate Trust Settings** → enable the mkcert CA

After this, `https://192.168.x.x:5173` is trusted by Safari and Service Workers register correctly.

---

### 22.9 Compliance Calculation Testing

Pure functions — testable directly in the browser console without any test framework:

```javascript
// DevTools Console (F12):

// Import the module (works in Vite dev server)
const { computeLAPLCompliance } =
  await import('/src/utils/compliance.js');

// Build 12 mock PIC flights spread over the last 20 months
const flights = Array.from({ length: 12 }, (_, i) => ({
  date:            new Date(Date.now() - i * 52 * 86400000)
                     .toISOString().slice(0, 10),
  picMinutes:      60,
  dualMinutes:     i === 0 ? 60 : 0,  // first flight = ÜPF
  landings:        1,
  durationMinutes: 60,
  ulMinutes:       0,
  isUPF:           i === 0,
}));

console.table(computeLAPLCompliance(flights));
// → status: "VALID", picHours24: 12, landings24: 12, upfCount24: 1

// Test WARNING (18m threshold): make 3 flights older than 18 months
flights.slice(0, 3).forEach(f => {
  f.date = new Date(Date.now() - 20 * 30 * 86400000)
             .toISOString().slice(0, 10);
});
console.table(computeLAPLCompliance(flights));
// → status: "WARNING"
```

---

### 22.10 Docker Smoke Tests

Create `scripts/smoke-test.sh` — run after every `docker compose up` to confirm CouchDB is healthy before starting development:

```bash
#!/usr/bin/env bash
# scripts/smoke-test.sh
# Usage: bash scripts/smoke-test.sh
# Requires: COUCHDB_PASSWORD set in docker/.env

set -euo pipefail

# Load password from docker/.env
source <(grep -v '^#' docker/.env | sed 's/^/export /')

BASE="http://pilot:${COUCHDB_PASSWORD}@localhost:5984"
PASS=0
FAIL=0

check() {
  local desc="$1" expected="$2"
  shift 2
  local actual
  actual=$("$@" 2>/dev/null) || actual="ERROR"
  if echo "$actual" | grep -q "$expected"; then
    echo "  ✓  $desc"
    ((PASS++))
  else
    echo "  ✗  $desc"
    echo "     expected: $expected"
    echo "     got:      $actual"
    ((FAIL++))
  fi
}

echo ""
echo "═══════════════════════════════════════"
echo "  PilotLog — CouchDB Smoke Tests"
echo "═══════════════════════════════════════"

check "CouchDB is running"   '"couchdb":"Welcome"'   curl -sf "${BASE}/"

check "pilotlog database exists"   '"db_name":"pilotlog"'   curl -sf "${BASE}/pilotlog"

check "CORS enabled"   "access-control-allow-origin"   curl -sf -I -H "Origin: http://localhost:5173" "${BASE}/pilotlog"

check "Session endpoint reachable"   '"ok":true'   curl -sf -X POST "${BASE}/_session"     -H "Content-Type: application/json"     -d "{"name":"pilot","password":"${COUCHDB_PASSWORD}"}"

check "Write a test document"   '"ok":true'   curl -sf -X PUT "${BASE}/pilotlog/_smoke_test"     -H "Content-Type: application/json"     -d '{"type":"smoke_test","ts":"'"$(date -Iseconds)"'"}'

check "Read back the test document"   '"type":"smoke_test"'   curl -sf "${BASE}/pilotlog/_smoke_test"

check "Delete the test document"   '"ok":true'   curl -sf -X DELETE     "${BASE}/pilotlog/_smoke_test?rev=$(curl -sf ${BASE}/pilotlog/_smoke_test | python3 -c 'import sys,json; print(json.load(sys.stdin)["_rev"])')"

echo ""
echo "───────────────────────────────────────"
echo "  Results: ${PASS} passed, ${FAIL} failed"
echo "═══════════════════════════════════════"
echo ""

[[ $FAIL -eq 0 ]] && exit 0 || exit 1
```

Make it executable:

```bash
chmod +x scripts/smoke-test.sh
```

Run it:

```bash
bash scripts/smoke-test.sh

# Expected output:
# ═══════════════════════════════════════
#   PilotLog — CouchDB Smoke Tests
# ═══════════════════════════════════════
#   ✓  CouchDB is running
#   ✓  pilotlog database exists
#   ✓  CORS enabled
#   ✓  Session endpoint reachable
#   ✓  Write a test document
#   ✓  Read back the test document
#   ✓  Delete the test document
#
# ───────────────────────────────────────
#   Results: 7 passed, 0 failed
# ═══════════════════════════════════════
```

Add `scripts/` to the repository structure (Section 3). The smoke test file is safe to commit — it contains no credentials (reads them from `docker/.env` at runtime).

---

### 22.11 Pre-Push Checklist

Run before every `git push`:

```bash
# 1. Production build succeeds with zero errors
npm run build

# 2. Preview the production build at the correct sub-path
npm run preview
# → open http://localhost:4173/pilotlog/ in Firefox/Chromium
# → verify: SetupScreen appears, both modes work, compliance tab loads

# 3. Smoke test CouchDB
bash scripts/smoke-test.sh

# 4. No secrets in staged files
git diff --cached | grep -iE "password|secret|token|COUCHDB"
# → must return no output

# 5. No data, cert, or env files staged
git status --short | grep -E "^[AM].*(\.env$|data/|certs/|\.pem|\.key)"
# → must return no output

# 6. CORS must not be wildcard (critical before enabling Tailscale)
grep 'origins = \*' docker/couchdb-config/local.ini \
  && echo 'FAIL: restrict CORS origins' && exit 1 \
  || echo 'CORS: OK'

# 6. Run smoke test one final time against the production preview
#    (catches any regression in the build that the dev server hid)
bash scripts/smoke-test.sh && echo "Safe to push ✓"
```
