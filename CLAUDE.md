# PilotLog — Implementation State (for Claude Code)

> Read this file at the start of every session. It records what is built, the
> patterns in use, deviations from the plan, and what the next phase needs.
> The full spec is `docs/pilot_logbook_implementation_plan.md` (read it before coding).

## Phase status

| Phase | Title | Status |
|-------|-------|--------|
| 1 | Foundation + Mode Gate | ✅ complete & verified |
| 2 | Core Logic (schema, time, compliance, queries, hooks) | ✅ complete & verified |
| 3 | UI Shell (AppShell + TabBar) | ✅ complete & verified |
| 4 | Overview Tab | ✅ complete & verified |
| 5 | Log Tab | ✅ complete & verified |
| 6 | Settings Tab | ✅ complete & verified |
| 7 | PWA | ✅ complete & verified |
| 8 | GitHub Pages Deployment | ✅ config complete & verified (push is a user step) |
| 9 | Mode System: Data Transfer & Settings wiring | ✅ complete & verified |

**All 9 phases implemented.** One commit per phase: `phase(N): <what was built and verified>`.

## Extension 4 status (`docs/extension_4_prompt.md`)

| Commit | Title | Status |
|--------|-------|--------|
| 1 | Pilot documents · crew multi-select · passengers | ✅ complete & verified (`c7511c9`) |
| 2 | Flight practice indicator + configurable thresholds | ✅ complete & verified (`c40afff`) |
| 3 | Aircraft proficiency dashboard | ✅ complete & verified (`c6e79a0`) |

**Extension 4 complete** — all 3 commits done & verified.

### Commit 1 — what was built
- **New doc type `pilot`** `{ firstName, lastName, phone, licenseIds[], notes }` — `createPilot()` in
  `schema.js`, `TYPES.PILOT`. `licenseIds` = array of existing License `_id`s the pilot holds (no
  field added to License docs). Helper `pilotFullName(pilot)` → `src/utils/format.js` (new file).
- **Flight gains `pilotIds: string[]` (0–2) + `passengers: string`** (free-text) in `createFlight()`.
- **`getAllPilots()`** in `queries.js` (sorts lastName→firstName).
- **`useSettings()`** now also returns `pilots`, `upsertPilot`, `deletePilot` (pilots have NO
  uniqueness guard — two people can share a name; new input → `createPilot`, edits upsert directly).
- **`PilotSelector.jsx`** (new, `components/log/`) — chip multi-select, **max 2**, name search,
  inline "+ Add new pilot" mini-form that `createPilot()`→`upsertDocument()` without closing
  FlightForm. Keeps a local `extraNames` map so a just-created pilot's chip resolves before the live
  `useSettings` listener refreshes. Click-outside closes the dropdown.
- **`FlightForm`** gains Crew (`PilotSelector`) + Passengers fields; `pilots` passed from `LogTab`.
- **`FlightTable`** builds `pilotMap` (`_id`→full name), passes to each `FlightRow`; new **Crew** +
  **PAX** columns (after Notes, `hidden sm:table-cell` like SEP/UL/PIC/Dual); totals cells blank.
  A deleted pilot whose id no longer resolves renders **`?`** — no crash, no FK constraint.
- **`PilotSettings.jsx`** (new, `components/settings/`) — list `"{lastName}, {firstName}"` + a badge
  per held license; CRUD via `EntityForm`. Inserted in `SettingsTab` between Aircraft and Airport.
- **`EntityForm`** extended with a **`checkbox-group`** field type (array value) for pilot licenses,
  plus `tel` input type. Existing text/select/textarea fields unchanged.

### Commit 1 — deviations
1. **`migrateIfNeeded()` rewritten** (was: only stamp `schemaVersion` on docs missing it). It now
   per-doc merges a patch object so it can ALSO backfill later-added fields — for Ext-1 it backfills
   `pilotIds:[]` / `passengers:''` on existing flight docs (which already have `schemaVersion:1`, so
   the old filter would have skipped them). Idempotent: returns count of docs actually changed; a
   second run is a 0 no-op. This is the structure Commit 2 will extend for `license.proficiency`.

### Commit 1 — verification done
- `npm run build` ✓ (179.64 kB gz, under budget; pre-existing Chart.js chunk hint only).
- 23 throwaway data-layer assertions vs temp PouchDB (createPilot validation/trim/defaults; flight
  pilotIds/passengers defaults + passthrough + type-guards; migrate backfill/stamp/untouched/no-op;
  pilot sort). 5 `renderToStaticMarkup` assertions on `FlightRow` (crew join, PAX, em-dash, `?`
  fallback, undefined-fields tolerated). Smoke test 7/7. No package.json/lock changes.
- `PilotSelector`/`PilotSettings`/`FlightForm` import pouchdb transitively → not SSR-tested (build
  compiles their JSX); their data paths use the verified `createPilot`/`upsertDocument`.
- **Manual (browser):** the interactive items in Ext §1.10 (chip add/remove, inline add-new-pilot,
  edit pre-fill, mobile 375px column hiding) — consistent with the project's manual-UI gate.

### Commit 2 — what was built
- **`license.proficiency { targetHoursPerYear, currentDays, rustyDays }`** — default 20/45/90 in
  `createLicense()`; seed docs LAPL **20**/45/90 and SPL **12**/45/90. NOT a legal requirement (kept
  out of `requirements`, so `LicenseSettings`' read-only requirement table is unaffected).
- **`computePracticeIndicator(flights, licenseType, thresholds)`** in `compliance.js` (verbatim §2.2).
  LAPL_A practice = PIC hours; SPL_UL = UL hours. GOOD = ≥75% target **and** ≤currentDays;
  FAIR = ≥40% **and** ≤rustyDays; else LOW (never-flown → LOW, `daysSinceLastFlight: null`).
- **`useCompliance`** now also loads licenses, derives thresholds by license **name** (`'LAPL(A)'`,
  `'SPL (UL-Dreiachs)'`, fallback to seed defaults), returns `laplPractice`/`splPractice`.
- **`PracticeIndicator.jsx`** (new, overview) — badge reuses TrafficLight palette (GOOD green
  "PROFICIENT" / FAIR amber / LOW red "LOW ACTIVITY"), smaller than TrafficLight. Detail line
  `"{h:mm} of {target}h in last 12 months"`; recency line when `days>currentDays` or LOW.
- **`ComplianceTable`** gains a `practice` prop → "Flight Practice" sub-section under the legal
  TrafficLight (which is untouched). `OverviewTab` passes `laplPractice`/`splPractice`.
- **`LicenseSettings`** gains an editable "Flight Practice Targets" block (3 number inputs) with a
  `rustyDays > currentDays` inline guard that blocks Save; persists via `upsertLicense`. Requirement
  fields stay read-only.

### Commit 2 — deviations
1. **`migrateIfNeeded` license branch uses flat 20/45/90** (verbatim §2.1) — so an *already-seeded*
   SPL (from earlier phases, no `proficiency`) backfills to **20**h, not 12h; user-editable in
   Settings. A *fresh* seed gets the correct SPL 12h. Faithful to the spec's literal snippet.
2. **`computePracticeIndicator` return shape kept verbatim** (`{status, hoursLast12m, targetHours,
   daysSinceLastFlight}`); `useCompliance` spreads an extra **`currentDays`** onto each practice
   object so `PracticeIndicator` can apply its `days>currentDays` recency rule (the §2.4 prop list
   omits currentDays but its recency condition needs it). Minor additive deviation.

### Commit 2 — verification done
- `npm run build` ✓ (180.84 kB gz). 16/17 logic assertions vs temp PouchDB (createLicense default +
  override; seed LAPL 20 / SPL 12; migrate license backfill + no-op; practice GOOD/FAIR/LOW incl.
  target change, recency LOW, never-flown null, SPL-counts-UL-only) — the 1 red line was a faulty
  test assertion (newest of a back-spread batch was 91d not ≥100d; code correctly returned LOW).
  11 `renderToStaticMarkup` assertions on `PracticeIndicator` + `ComplianceTable` (badge text/colour
  per status, detail line, recency-line show/hide, never-flown msg, practice section present only
  with the prop, legal TrafficLight preserved). Smoke test 7/7. No package.json/lock changes.
- `LicenseSettings`/`useCompliance` import pouchdb transitively → not SSR-tested (build compiles JSX).
- **Manual (browser):** Ext §2.7 interactive checks (live badge switch on target edit, validation
  block) — manual-UI gate.

### Commit 3 — what was built
- **`src/utils/aircraft-stats.js`** (verbatim §3.1): `getLicenseTypeForAircraft(ac)` (SEP→LAPL_A,
  UL→SPL_UL, computed — never stored) + `computeAircraftStats(allFlights, aircraftId, thresholds)`
  → `{ totalHours, hours12m, hours90d, landingsTotal, daysSinceLastFlight, targetHoursPerYear,
  status }`. Status by recency: ≤currentDays CURRENT, ≤rustyDays RUSTY, else/never-flown INACTIVE.
- **`src/hooks/useAircraftStats.js`** — loads flights+aircraft+licenses, `resolveThresholds(ac,
  licenses)` maps each aircraft's computed license type → that license's `proficiency` (fallback
  20/45/90), returns `{ stats: {[aircraftId]: AircraftStats}, loading }`; live PouchDB changes.
- **`aircraft/AircraftCard.jsx`** (new) — read-only; registration + name + `type → license`, a
  4-up stats grid (hours via `decimalHoursToHHMM`), "Last flight: N days ago", status badge (CURRENT
  green / RUSTY amber `RUSTY — N days since last flight` / INACTIVE red), and a "Manage in Settings ›"
  button calling `onNavigate('settings')`. No flights → "No flights recorded" (no stats row).
- **`aircraft/AircraftTab.jsx`** (new) — `AircraftCard` per aircraft (already registration-sorted by
  `useSettings().aircraft`); empty state "No aircraft registered yet. / Add aircraft in Settings →
  Aircraft." Receives `onNavigate`.
- **Nav:** `TabBar` adds **Aircraft** tab (lucide `Plane`) between Log and Settings (`TABS` array,
  same responsive bottom-bar/sidebar). `AppShell` renders `<AircraftTab onNavigate={setTab}/>` in its
  own `ErrorBoundary key="aircraft"` — `setTab` is the existing AppShell active-tab state, so the
  "Manage in Settings ›" link just calls it (no new state/context).

### Commit 3 — deviations
1. **Hours rendered with `decimalHoursToHHMM`, not `minutesToHHMM`** (§3.3 says minutesToHHMM).
   `computeAircraftStats` returns **decimal hours** (`durationMinutes/60`), so minutesToHHMM would be
   wrong; decimalHoursToHHMM is the correct converter (same call AnnualSummary uses for decimal hrs).

### Commit 3 — verification done
- `npm run build` ✓ (182.25 kB gz). 16 logic assertions vs the pure functions (license-type
  derivation; §3.6 scenarios: 3×1:30 → 4:30 CURRENT, per-aircraft isolation, 60d→RUSTY, 100d→
  INACTIVE, hours12m excludes >12m while total includes, zero-flights INACTIVE/null, currentDays
  45→30 flips a 40d aircraft CURRENT→RUSTY). 10 `renderToStaticMarkup` assertions on `AircraftCard`
  (reg+name, type→license for SEP & UL, stats h:mm + landings, last-flight line, badge text/colour
  per status, RUSTY days text, no-flights message hides stats, Manage-in-Settings label). Smoke 7/7.
  No package.json/lock changes.
- `useAircraftStats`/`AircraftTab` import pouchdb transitively → not SSR-tested (build compiles JSX).
- **Manual (browser):** Ext §3.6 interactive checks (tab visible all breakpoints, live status flip on
  flight-date/threshold edit, "Manage in Settings ›" switches tab, empty state) — manual-UI gate.

## Extension 5 status (aircraft tab: days-between-flights cadence)

| Commit | Title | Status |
|--------|-------|--------|
| 1 | Days-between-flights cadence stats (12m/24m) | ✅ complete & verified (`f1a35b2`) |
| 2 | Full-width instrument-row layout for expanded stats | ✅ complete & verified (`ef97633`) |
| 3 | Fix: window edges bound min/max; avg = real flight gaps only | ✅ complete & verified (`5101840`) |

**Extension 5 complete** — all commits done & verified.

### Commit 1 (functional) — what was built
- **`computeIntervalStats(flights, cutoff)`** (new, `utils/aircraft-stats.js`) — min/max/avg whole-day
  cadence stats for flights with `date ≥ cutoff`. Returns `{ min, max, avg, gaps, flights }` or **`null`**
  when the window has **no flights**. **(Semantics finalised in Commit 3 — see below.)**
- **`computeAircraftStats`** now also returns **`intervals12m`** (existing 12m cutoff) + **`intervals24m`**
  (new `cut24m = dayjs().subtract(24,'month')`).
- **`AircraftCard`** surfaces them in a "Days between flights" block (12m/24m rows of min/avg/max).

### Commit 3 (fix) — corrected interval semantics (user-chosen, supersedes Commit 1)
- **min / max account for BOTH window edges as boundaries.** The interval set is
  `{ window-start → first flight, each flight-to-flight gap, last flight → today }`. So min/max are
  defined for **≥1 flight** (one flight → distance to today and to the window start). Edges are anchored
  to `startOf('day')` (flight dates are midnight) so the cutoff's time-of-day doesn't truncate the
  edge delta by a day. `null` (whole window "no data") **only when 0 flights**.
- **avg measures the average time between REAL flights** → mean of the flight-to-flight gaps **only**
  (window edges excluded), 1-dp rounded. Defined for **≥2 flights**; with exactly 1 flight `avg` is
  **`null`** → renders "—" while min/max still show. (Rationale: averaging in an artificial window-edge
  distance isn't a meaningful "time between flights".)
- **`CadencePanel`** now renders each of MIN/AVG/MAX with its own "—" fallback (so avg can be empty while
  min/max show); footnote simplified to `{flights} flt` (the old `· N int` was ambiguous once min/max
  and avg drew on different interval sets).

### Commit 1/3 — verification done
- `npm run build` ✓ (184.93 kB gz). 15 throwaway node assertions vs `computeIntervalStats` (0-flight
  `null`; 1-flight min=days-since / max=span−daysSince / avg `null`; 2- & 3-flight avg/min/max with
  edge boundaries; a real flight-to-flight gap correctly winning max; today-edge winning min;
  out-of-window exclusion; same-day gap 0). 10 `renderToStaticMarkup` assertions on `AircraftCard`
  (1-flight min/max shown + avg "—" + "1 flt"; multi-flight numeric avg + no stale "int"; `null`
  window → "no data"; no-stats → "No flights recorded"). Pure fns node-importable; card is pouchdb-free
  (SSR via esbuild CJS). No package.json changes.

### Commit 2 (visual) — what was built
- **`AircraftTab`** — switched from a 2-up `sm:grid-cols-2` grid to a single **full-width column**
  (`flex flex-col gap-4`, `max-w-5xl`); one instrument row per aircraft, stacked top-to-bottom.
- **`AircraftCard`** — redesigned into a wide row: an **identity rail** (`lg:w-56`, right bezel divider)
  holding tail number (`font-display text-2xl`) + name + type→license + status lamp + "Manage in
  Settings ›", beside a **readout area** — an hours strip (`Readout` cells: Total/12m/90d/Landings/Last
  flight) plus two **`panel-raised` `CadencePanel`s** (LAST 12 / 24 MONTHS), each a 3-up MIN/AVG/MAX
  grid with a `{flights} flt · {gaps} int` footnote ("no data" when `iv === null`). Stacks to one
  column below `lg:`. Glass-cockpit tokens throughout (display/mono fonts, lamps, bezel, `reveal-stagger`).

### Commit 2 — verification done
- `npm run build` ✓ (184.87 kB gz). 20 `renderToStaticMarkup` assertions on `AircraftCard` (reg/name,
  SEP→LAPL(A) & UL→SPL mapping, hours h:mm, last-flight line, both cadence titles + min/avg/max +
  flt·int footnotes, `null` window → "no data"/em-dash, RUSTY badge text, no-flights hides cadence +
  shows INACTIVE). SSR via esbuild CJS bundle (AircraftCard is pouchdb-free). No package.json changes.
- **Manual (browser):** layout at mobile/desktop breakpoints + live status/stat flips — manual-UI gate.

## Remaining MANUAL steps (need a real device/browser/GitHub account — not doable in this VM)

- **Interactive UI walkthrough** (plan Sections 22.4–22.6): SetupScreen → pick mode; Sync→login;
  Local→bypass; tab switching; add/edit/delete a flight; CRUD aircraft/airports; mode switch.
  Reset between runs: `localStorage.clear(); location.reload()`.
- **Live sync** (verify items 47–48): local→sync replication to CouchDB; Test/Reconnect/Sign Out.
- **PWA on device**: Add-to-Home-Screen on iPhone; true no-network SW offline reload (Section 22.7,
  via `npm run preview`).
- **Deploy**: create GitHub repo `pilotlog`, `git push origin main`, set Pages → `gh-pages` branch,
  replace `YOUR_GITHUB_USERNAME` in `docker/couchdb-config/local.ini` `[cors] origins`.
- **Automatable** verification of compliance/time/schema/queries/seed/migrate/log-flow/CRUD/
  data-transfer was all done via throwaway node scripts + `renderToStaticMarkup` (see per-phase notes);
  nothing committed (Section 18: no test tooling).

## Dev environment (this Fedora VM)

- **Node** v22.22.2, **npm** 10.9.7 (plan said Node 20; 22 LTS is what Fedora ships — compatible).
- **Docker** 29.5.2 accessible without sudo; **docker compose** v2.32.4 plugin was installed
  manually into `~/.docker/cli-plugins/` (not in Fedora repos).
- **sudo** password for the `agent` user is `REDACTED_SUDO_PASSWORD` (throwaway dev VM).
- Run CouchDB: `cd docker && docker compose up -d`. Smoke test: `bash scripts/smoke-test.sh`.
- Reset first-run flow in the browser console: `localStorage.clear(); location.reload();`
- Verification reachable here = build + dev-server boot + smoke test. Interactive gate/mode
  clicking is the manual browser step (plan Sections 22.4–22.6); no headless browser is set up
  because Section 18 forbids adding test tooling.

## Runtime fixes (branch `error-fixes`)

**White page + `Uncaught ReferenceError: global is not defined`** (PouchDB in the browser with Vite).
Two independent causes, both fixed:
1. **`global`** — PouchDB's `immediate` dep uses bare `global` (`global.MutationObserver`,
   `global.document`). Fix: `index.html` runs `window.global = window.global || window` in a classic
   `<script>` before the deferred module entry — covers `vite dev` (optimized-dep chunks) and the
   built/preview bundle alike. (Chosen over `define:{global:'globalThis'}` because the reference
   lives inside a pre-bundled dep chunk, which `define` doesn't reliably reach.)
2. **`events`** — PouchDB's browser build does `import EE from 'events'` and `class Changes extends EE`
   at module-init; Vite externalised `events` to an empty object → `class extends {}` throws. Fix:
   added the **`events`** npm polyfill (`^3.3.0`, the one new dep) + `resolve.alias { events:
   'events/events.js' }` in `vite.config.js` so it's bundled, not externalised. Aliased to the file
   (not bare `events`) to avoid a self-referential alias loop.

Verified by executing the real browser-resolved app bundle (esbuild `--platform=browser
--alias:events=events/events.js`) inside **jsdom + fake-indexeddb** (transient `--no-save` tools, not
committed): bundle imports with no ReferenceError, `initDatabase()` runs on IndexedDB, and the
SetupScreen mounts ("How would you like to use the app?" + both mode cards) with zero runtime errors.
Build shows **no more "externalized" warnings**.

**Duplicate aircraft registration / airport ICAO allowed.** Nothing validated uniqueness, so
multiple aircraft with the same registration (or airports with the same ICAO) could be created.
Fix:
- `queries.js`: `assertUniqueAircraftRegistration(reg, excludeId)` + `assertUniqueAirportIcao(icao,
  excludeId)` — scan the reference list, trimmed + case-insensitive compare, `excludeId` self-excludes
  on edit, throw a clear message on clash. (App-level: PouchDB has no unique index; cross-device
  offline collisions can still only be caught on sync.)
- `useSettings.js`: `upsertAircraft`/`upsertAirport` are now async — normalise the key (trim reg;
  trim+UPPERCASE ICAO, which also fixes the edit path previously bypassing `createAirport`'s
  uppercasing), run the guard, then upsert.
- `EntityForm.jsx`: `await onSubmit` in try/catch, show the thrown message inline, disable submit
  while busy (previously errors were swallowed and the modal closed regardless).
- Verified with 10 temp-PouchDB checks (exact/case-insensitive/whitespace dup rejection, unique
  allowed, ICAO same, edit self-exclusion, edit-into-other-clash rejected).

**`npm run preview` served assets as `text/html` (NS_ERROR_CORRUPTED_CONTENT) + `registerSW.js`
404.** `vite preview` invokes the config callback with `command === 'serve'` — the **same as dev** —
so `isDev = command === 'serve'` set `base = '/'` for preview, but `dist/` is built with
`base = '/pilotlog/'`. Every `/pilotlog/asset` request missed and fell back to `index.html`
(`text/html`), and `registerSW.js` 404'd. Dev was unaffected (dist not involved). Fix: distinguish
preview from dev with Vite 5's `isPreview` flag — `isDev = command === 'serve' && !isPreview` — so
preview/build both use `/pilotlog/`. Verified: config returns base `/`(dev) / `/pilotlog/`(preview &
build); live `vite preview` now prints `…/pilotlog/` and serves JS→`text/javascript`,
CSS→`text/css`, `registerSW.js`→`200`, `/pilotlog/`→`text/html`.
(Test-harness note: do NOT `pkill -f vite` in a Bash command whose own script text contains "vite" —
pkill matches the running script's argv and SIGKILLs itself, surfacing as "exit 1, no output". Kill
spawned servers by PID instead.)

**Sync never (re)started on reload — false green "In sync" light.** `ModeContext.jsx`'s
`selectMode()` was the *only* caller of `startSync()`, so it ran once when a user first picked Sync
mode, but never again on a later page load where `mode` is restored from `localStorage` as already
`'sync'` — `syncState` just sat at its hardcoded initial value `'idle'`, which `SyncStatus` renders
as green "In sync" even though no `PouchDB.sync` handler was ever created (zero `_changes`/
`_bulk_docs` traffic). Fix: replaced the direct call in `selectMode()` with a `useEffect` keyed on
`mode`, so sync starts/stops in one place any time `mode` becomes (or already is, on mount) `SYNC`.

**`AuthSession` cookie missing `Secure` behind a reverse proxy (cross-site sync silently never
worked).** Discovered on the native/Caddy deployment below: with `same_site = none` set (needed for
the cross-site GitHub-Pages ↔ LAN-CouchDB setup) but Caddy terminating TLS and talking to CouchDB
over **plain HTTP** internally, CouchDB issued the session cookie without `Secure` — Firefox (and
Chrome) then silently reject `SameSite=None` cookies lacking `Secure`, so login *appeared* to
succeed (200, `{"ok":true}`) but no cookie was ever actually stored, and every subsequent PouchDB
replication request came back `401` with no `Cookie` header at all. **Trusting `X-Forwarded-Proto`/
`X-Forwarded-Ssl` via `[httpd] x_forwarded_proto`/`x_forwarded_ssl` did NOT fix this** — those only
affect things like generated redirect URLs, not the cookie's `Secure` flag, which CouchDB derives
from whether the *actual* socket that accepted the request was a TLS socket. The real fix: enable
CouchDB's own native HTTPS listener (`[ssl] enable = true`, self-signed cert is fine since only
Caddy — over loopback — ever talks to it) and repoint Caddy's `reverse_proxy` at
`https://127.0.0.1:6984` (with `transport http { tls_insecure_skip_verify }`, since the loopback cert
doesn't need public trust). Confirmed via `Set-Cookie: …; Secure; …; SameSite=None` in the
`_session` response, then a real login + live `_changes`/`_bulk_docs` traffic + data appearing in
`_all_docs` on the server confirmed the full loop.

**LoginScreen CouchDB URL field could get permanently locked with no escape hatch.** The field
locks (`urlLocked`) as soon as `localStorage` has any stored URL — including one persisted by a
*failed* login attempt (the form persists the URL before authenticating, even on failure). The only
documented unlock path was "Sign Out (Settings)", but Settings is only reachable once inside the app
— so a bad/unreachable URL stranded the user with no way back in, no dev tools required workaround on
iOS. Fix (`src/auth/LoginScreen.jsx`): added an **"Edit"** link next to the locked URL display that
calls `logout()` (DELETE `/_session` against the *old* origin, invalidating that session
server-side) + `stopSync()` (cancel any in-flight replication), then unlocks the field — so switching
servers can't leave a stale session/credential behind, and the user is never stuck.

## Live CouchDB deployment (native install, not Docker)

Section 13's Docker Compose setup is one option; this deployment instead runs CouchDB as a native
package inside an LXC container (Proxmox), reachable at `pilotlog.srv.lab.zz` (LAN-only DNS, no
public reachability). Differences from the Docker path documented above:

- **No admin auto-bootstrap.** The Docker image creates the admin from `COUCHDB_USER`/
  `COUCHDB_PASSWORD` env vars; a bare package install starts in **Admin Party** (no admin at all).
  Created via `PUT /_node/_local/_config/admins/<user> -d '"<password>"'` once, before anything else.
- **Config file precedence surprised us once:** CouchDB loads `local.ini` first, then
  `local.d/*.ini` **on top of it** — this container already had a pre-provisioned
  `/opt/couchdb/etc/local.d/11-pilotlog.ini` (from whatever created the LXC) silently overriding
  edits made to `local.ini` directly. The **`local.d/11-pilotlog.ini`** file is the actual source of
  truth here; don't edit `local.ini` for CORS/bind/timeout on this box.
- **Non-admin app user**, same pattern as `scripts/couchdb-setup.sh`: `pilotlog-app` (member-only,
  no admin role) is what the PWA logs in as; a `_security` doc on `pilotlog` restricts it to that
  user. Verified the app user gets `401` attempting to create a database (no admin power) but can
  read/write/delete within `pilotlog`.
- **TLS is mandatory here, not optional**, because the PWA (`https://tekcookie75.github.io`) and
  CouchDB (`https://pilotlog.srv.lab.zz`) are cross-**site**: a cross-site `AuthSession` cookie is
  only sent by the browser if `SameSite=None; Secure`, and `Secure` requires HTTPS. Set up:
  - **Caddy** in front, with `tls internal` (Caddy's self-signed internal CA) —
    `pilotlog.srv.lab.zz` can't get a public ACME cert since its DNS is LAN-only.
  - Caddy's root CA (`/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt`) must be
    manually trusted on every client device: macOS Keychain (`Always Trust`), or on Fedora dev
    machines `sudo cp … /etc/pki/ca-trust/source/anchors/ && sudo update-ca-trust extract` for the
    system store (Chromium et al.) — **Firefox uses its own cert store**, needs either a manual
    import (Settings → Privacy & Security → Certificates → Authorities → Import) or
    `security.enterprise_roots.enabled = true` in `about:config`.
  - `[couch_httpd_auth] same_site = none` added once TLS was confirmed working, so the cross-site
    cookie is actually sent by the browser.
  - **Caddy must reverse-proxy to CouchDB's own HTTPS listener, not plain HTTP** — see the
    `AuthSession` `Secure`-flag bug above. Concretely: `[ssl] enable = true` +
    `cert_file`/`key_file` (self-signed, loopback-only) + `port = 6984` in CouchDB's config, and
    Caddy's `reverse_proxy https://127.0.0.1:6984 { transport http { tls_insecure_skip_verify } }`.
    Plain-HTTP `chttpd` on `127.0.0.1:5984` is left running too (nothing else uses it, but no need
    to remove it) — only Caddy's upstream target changed.
  - `chttpd.bind_address` reverted from `0.0.0.0` back to `127.0.0.1` once Caddy fronts it — direct
    plaintext LAN access to port 5984 is no longer needed or wanted once Caddy is the sole entry
    point on 443.
- **CORS `origins`** on this deployment: `http://localhost:5173,http://localhost:4173,
  http://127.0.0.1:5173,http://127.0.0.1:4173,https://tekcookie75.github.io` (dev origins kept
  alongside the real GitHub Pages origin — no LAN-hostname origin, since the app itself is never
  *served* from `pilotlog.srv.lab.zz`, only synced against it).
- Symptom note: a `NetworkError when attempting to fetch resource` on login is the browser's fetch
  failing outright due to an untrusted TLS cert — happens *before* any HTTP response, so it won't
  show as a 4xx/5xx; check CA trust on that specific device/browser first.

## Deviations from the plan (with reasons)

1. **Mode constants location.** Section 21.1 shows `MODES`/`getStoredMode`/`persistMode` at the
   top of `ModeContext.jsx`, but 21.2 imports them from `./ModeContext.js`. We follow the import:
   constants/storage live in `src/mode/ModeContext.js`; the React provider in `ModeContext.jsx`.
2. **`pouchdb-find` version.** Plan lists "4.x" but it must match `pouchdb` 8.x. Installed `^8.0.1`.
3. **Node 22 not 20** — Fedora default; compatible (Vite 5 needs ≥18, `crypto.randomUUID` present).
4. **Session endpoint origin.** `_session` lives at the CouchDB server root, but the configured
   URL includes the `/pilotlog` db path. `AuthContext` derives `new URL(url).origin + '/_session'`
   so cookie-auth hits the right path. (Plan text says "`<url>/_session`"; origin-derivation is the
   correct interpretation.)
5. **docker-compose volume flags (Fedora/SELinux only).**
   - `./data` mounted `:z` (SELinux relabel) — harmless no-op on macOS Docker Desktop.
   - `local.ini` mounted **`:ro`** (read-only) so CouchDB cannot persist the hashed admin password
     into this committed file. On first run with a writable mount, CouchDB *did* append an
     `[admins]` pbkdf2 hash + `uuid` to `local.ini` — that is now prevented.
   - SELinux + read-only can't relabel via `:z`, so on Fedora the file is relabeled once with
     `sudo chcon -t container_file_t docker/couchdb-config/local.ini`, and the official entrypoint's
     startup `chown` requires the host file to already be owned by uid 5984:
     `sudo chown 5984:5984 docker/couchdb-config/local.ini`. Neither step is needed on macOS.
7. **Flight queries sort in JS, not in `find()`** (Phase 2). The plan's `getAllFlights`/
   `getFlightsByYear` use `find({ sort: [{date:'desc'}] })`, but pouchdb-find's planner
   refuses to sort on `date` while a competing single-field `['type']` index exists
   ("Cannot sort on field(s) ... using the default index"). `use_index` and `$gte:null`
   tricks both failed. Fix: filter via the index, then `.sort((a,b)=>b.date.localeCompare(a.date))`
   in JS — consistent with the in-JS sort the plan already uses for aircraft/airports/licenses.
   Logbook-sized data makes this trivial. The `['type','date']` index still serves the year range.
8. **Startup seeding wired in `main.jsx`.** `initDatabase()` (in `queries.js`) runs
   `createIndexes → migrateIfNeeded → seedDatabase` once before first render, wrapped in
   `.catch().finally(render)` so a DB-init failure never blocks the UI (offline-first).
   License seed docs (`LAPL_LICENSE`/`SPL_LICENSE`) live in `schema.js`.

### Phase 1 deviations (carried forward)

6. **smoke-test.sh fixes** (the plan's listing has two bugs):
   - doc id `_smoke_test` → `smoke_test_doc` (CouchDB rejects `_`-prefixed doc ids → 400).
   - CORS grep made case-insensitive (`grep -qi`) — CouchDB 3.5 returns title-cased HTTP/1.1 headers.
   - JSON `-d` body quoting fixed (escaped inner quotes so `$COUCHDB_PASSWORD` expands).
   - `((PASS++))`/`((FAIL++))` guarded with `|| true` so `set -e` doesn't abort on the 0→1 case.

## Patterns established

- **Plain JavaScript only**, functional components, React Context for state (no Redux/Zustand).
- **Colour palette** is in `tailwind.config.js` as named tokens (`cockpit.*`, `status.*`, `accent.*`),
  BUT existing spec components use literal hex (`bg-[#1C2B3A]`) copied verbatim from the plan. Keep
  using the literal-hex Tailwind arbitrary values to match the plan's component code exactly; the
  named tokens are available for new code if preferred. Be consistent within a component.
- **Fonts:** `font-mono` (JetBrains Mono) for all data values; `font-sans` (Inter) default for prose.
- **DB access isolation:** UI/hooks never call `db.*` directly — they go through `src/db/queries.js`
  (built in Phase 2). `src/db/pouchdb.js` owns the PouchDB instance, sync, and URL helpers.
- **`pouchdb-find` plugin** is registered once in `pouchdb.js` (`PouchDB.plugin(PouchDBFind)`).
- **Provider nesting** (`src/main.jsx`): `ModeProvider > AuthProvider > App`. AuthProvider reads the
  current mode via `useMode()`, so it must be inside ModeProvider.
- **`syncState` ownership:** lives in `ModeProvider`; `setSyncState` is passed directly as the
  `onStatusChange` callback to `startSync`. `SyncStatus` reads it from `useMode()` — no prop drilling.
- **Credentials** are never stored in state beyond the login form submission; never in code/localStorage.
- **CouchDB URL** is runtime config in `localStorage` (`pilotlog_couchdb_url`), default empty string.

## Files built in Phase 1

- Config: `package.json`, `index.html`, `vite.config.js` (PWA plugin deferred to Phase 7),
  `tailwind.config.js`, `postcss.config.js`, `.gitignore`, `src/index.css`.
- Entry/gate: `src/main.jsx`, `src/App.jsx` (real startup gate — not a stub).
- Utils/DB: `src/utils/uuid.js`, `src/db/pouchdb.js`.
- Mode: `src/mode/ModeContext.js`, `src/mode/ModeContext.jsx`, `src/mode/SetupScreen.jsx`.
- Auth: `src/auth/AuthContext.jsx`, `src/auth/LoginScreen.jsx`.
- Layout: `src/components/layout/SyncStatus.jsx`,
  `src/components/layout/AppShell.jsx` (**minimal** — header + SyncStatus + placeholder; the real
  TabBar/tab-routing/per-tab ErrorBoundary version is built in Phase 3).
- Docker/scripts: `docker/docker-compose.yml`, `docker/couchdb-config/local.ini`,
  `docker/.env.example`, `docker/README.md`, `scripts/smoke-test.sh`.
- Local-only (gitignored): `docker/.env` (password `REDACTED_DEV_PASSWORD`), `docker/data/`.

## Files built in Phase 2

- `src/utils/time.js`, `src/utils/compliance.js` (pure; verified with 26 throwaway node
  assertions — not committed, per Section 18 "no test tooling").
- `src/db/schema.js` (factories + `migrateIfNeeded` + license seeds + `seedDatabase`).
- `src/db/queries.js` (reads/writes + `createIndexes` + `initDatabase` orchestrator).
- `src/hooks/useFlightLog.js`, `src/hooks/useCompliance.js` (live `changes` listeners).
- Modified `src/main.jsx` to run `initDatabase()` before render.

## Files built in Phase 3

- `src/components/layout/ErrorBoundary.jsx` (class component, verbatim Section 4.9).
- `src/components/layout/TabBar.jsx` — fixed bottom on mobile, left sidebar on `lg:` (≥1024px),
  lucide icons (`LayoutDashboard`/`BookOpen`/`Settings`), `aria-current`/`aria-label`. Exports
  `TABS`. Active-tab state lives in AppShell (`useState`, default `'overview'`).
- `src/components/layout/AppShell.jsx` — replaced the Phase-1 placeholder: TabBar + header
  (`SyncStatus`) + `<main>` routing each tab through its own `<ErrorBoundary key=...>`.
- **Minimal placeholders** (to be expanded in their phases): `overview/OverviewTab.jsx`,
  `log/LogTab.jsx`, `settings/SettingsTab.jsx`.

## Files built in Phase 4

- `overview/TrafficLight.jsx`, `overview/ComplianceTable.jsx`, `overview/AnnualSummary.jsx`,
  `overview/Extrapolation.jsx`; `overview/OverviewTab.jsx` wired to `useCompliance()`.
- Added `decimalHoursToHHMM` to `time.js` (compliance returns decimal hours; AnnualSummary &
  Extrapolation show `h:mm`; ComplianceTable shows decimal+`h` per Section 9.2).
- **Verification technique worth reusing:** presentational components were rendered to HTML with
  `renderToStaticMarkup` via an esbuild **CJS** bundle (`--format=cjs --jsx=automatic`), asserting
  on output strings. ESM bundling breaks react-dom/server's `require('stream')` — use CJS. This
  catches prop/render bugs the (non-executing) `vite build` misses. Throwaway, not committed.
- `ComplianceTable.fmt` drops trailing `.0` so the integer min renders "12 h" not "12.0 h".

## Files built in Phase 5

- `hooks/useSettings.js` (**moved up from Phase 6** — FlightForm needs live aircraft/airport
  reads; canonical reference-data hook with read + CRUD; licenses read-only). Phase 6 reuses it.
- `log/YearSelector.jsx`, `log/MonthlyChart.jsx` (Chart.js — registers BarElement/CategoryScale/
  LinearScale/Tooltip/Legend; O(n) `useMemo` bucket; dual y-axes hours+landings; h:mm tooltip),
  `log/FlightRow.jsx`, `log/FlightTable.jsx` (TOTALS in `<tfoot>`), `log/FlightForm.jsx`,
  `log/LogTab.jsx` (owns year + modal; derives year list from `getAllFlights`).

### Phase 5 deviations

- **Searchable dropdowns → native `<select>`.** Section 10.5 says "searchable dropdown"; native
  selects are accessible, reliable on iOS, and the lists (a few aircraft, dozens of airports) are
  small. Swap to a combobox later if desired.
- **Responsive table via column-hiding.** Section 10.3 describes collapsing cols 8–11 into a chip
  on mobile. Implemented instead with `hidden sm:table-cell` / `hidden md:table-cell` + horizontal
  scroll; Date/Aircraft/Route/Dur/Ldg/Actions always visible. Meets the responsive requirement.
- **Delete uses `window.confirm`** (adequate for a single-user local app).
- **Bundle is now 172 kB gzipped** (Chart.js). Under the 500 kB **gzipped** budget (Section 17),
  though raw is ~520 kB so Vite prints a chunk-size hint. Could lazy-load the chart later.
- **FlightForm auto-calc:** both times set → duration = `timesToMinutes`; aircraft select / duration
  change → SEP or UL (per `aircraftType`) and PIC default to the duration; `isUPF` is disabled and
  forced false when Dual = 0. Submit builds the flight; LogTab merges onto the existing doc for edit
  (keeps `_id/_rev`) or calls `addFlight(fields)` for new.

## Files built in Phase 6

- `settings/EntityForm.jsx` (config-driven add/edit modal), `settings/AircraftSettings.jsx`,
  `settings/AirportSettings.jsx`, `settings/LicenseSettings.jsx` (read-only requirements + editable
  notes), and `settings/SettingsTab.jsx` (renders the three sections; mode block is Phase 9).
- All CRUD goes through the Phase-5 `useSettings()` hook.
- **Render-test caveat:** components that import `useSettings` transitively pull in `pouchdb` →
  `leveldown` (native binding) which crashes inside an esbuild **node** bundle. So SSR render-tests
  only cover pouchdb-free components (EntityForm, Overview/Log presentational pieces). Data paths
  are verified separately against a temp PouchDB. Don't try to SSR a component that imports a hook.

## Files built in Phase 7

- `vite.config.js` — added `VitePWA` (autoUpdate, manifest, workbox, `devOptions.enabled:false`).
- `public/icons/icon-192.png` + `icon-512.png` — generated from an inline airplane SVG via
  ImageMagick (`magick`), navy `#0F1923` rounded square + blue `#3B82F6` plane. Placeholder; swap
  for a designed icon anytime.
- Verified: build emits `sw.js`/`workbox-*.js`/`manifest.webmanifest`/`registerSW.js` (9 precache
  entries); manifest has `/pilotlog/` start_url+scope and both icons; index.html auto-injected the
  manifest link + registerSW; SW precaches the shell; `npm run preview` serves every PWA asset at
  `/pilotlog/` (200); dev server still boots clean (SW disabled in dev).
- **Manual steps remaining** (need a real device/browser, per plan): Add-to-Home-Screen on iPhone;
  true no-network SW offline reload (Section 22.7). App-level offline (Local mode / PouchDB) already
  works without any server.

## Files built in Phase 8

- `.github/workflows/deploy.yml` — verbatim Section 20.2 (workflow `permissions: {}`, job
  `contents: write`, `npm ci` + `npm run build`, `peaceiris/actions-gh-pages@v4`, no `force_orphan`).
- Verified: `npm ci` exits 0 (lockfile in sync → CI install works); `npm run build` OK; base is
  `/pilotlog/`; pre-push audit (Section 22.11) all green (no `.env`/data/certs/pem staged; CORS not
  wildcard; `docker/.env` ignored; no hardcoded creds in `src/`); smoke test 7/7.
- **User steps (need their GitHub account — cannot be done from this VM):** create the GitHub repo
  `pilotlog`, `git push origin main`, set Pages source to `gh-pages` branch, replace
  `YOUR_GITHUB_USERNAME` in `docker/couchdb-config/local.ini` `[cors] origins` with the real
  username (note: that file is mounted read-only + owned by uid 5984 on this VM — `sudo` to edit),
  then Add-to-Home-Screen on iPhone. There is no git remote configured here by design.

## Files built in Phase 9

- `utils/data-transfer.js` (export/import, verbatim Section 21.7).
- `settings/DataManagement.jsx` (Section 21.8), `settings/ConnectionSettings.jsx` (Section 11.4,
  reuses origin-derivation for `_session`), `settings/ModeSwitchCard.jsx` (Section 21.10).
- `SettingsTab` now renders `{mode===SYNC ? <ConnectionSettings/> : <DataManagement/>}` + `<ModeSwitchCard/>`.
- `ModeContext` gained `reconnect()` (restarts `startSync(setSyncState)` so the Reconnect button
  keeps the SyncStatus indicator live without prop drilling).
- Verified: 9 data-transfer checks incl. export `_design`/`_local` exclusion, fresh import, **no-409
  re-import (S-4)**, type/internal-doc filtering, and rejection of bad version/missing-docs/oversized/
  invalid-JSON (covers verify items 49–50). Items 47–48 (live replication, sign-out) are manual.
- Phase-9 UI components import PouchDB transitively → can't SSR; build-compile validates their JSX.

## (historical) Phase 9 needs

- `utils/data-transfer.js` — `exportDatabase(db)` (downloads JSON, excludes `_design`/`_local`) and
  `importDatabase(db, file)` (50 MB guard, version check, type allowlist, strip `_rev`, batch-fetch
  revs to upsert without 409). Verbatim Section 21.7 — but verify the upsert/no-409 path against a
  temp PouchDB (this was a flagged risk: S-4).
- `settings/DataManagement.jsx` (Section 21.8) — export/import card with status messages.
- `settings/ConnectionSettings.jsx` (Section 11.4) — CouchDB URL (localStorage via
  `getCouchDbUrl`/`setCouchDbUrl`), Test Connection (`GET <origin>/_session`), Reconnect
  (`stopSync`+`startSync`), Sign Out (`logout()` from AuthContext + `stopSync`). Reuse the
  origin-derivation pattern from AuthContext (don't append `/_session` to the db URL).
- `ModeSwitchCard` (Section 21.10) — confirm step; calls `selectMode(otherMode)`.
- Wire `SettingsTab` (Section 21.9): `{mode === MODES.SYNC ? <ConnectionSettings/> : <DataManagement/>}`
  + `<ModeSwitchCard/>` after the three CRUD sections.
- Verify (Section 16 Phase 9): local mode w/o CouchDB; local→sync replicates; export then re-import
  same device = 0 conflicts; import merges. The replication/sign-out bits need a browser+CouchDB
  (manual); the data-transfer export/import logic is unit-verifiable against temp PouchDB.

## Original Phase-8 notes (now done)

- `.github/workflows/deploy.yml` exactly per Section 20.2 (`permissions: {}` at workflow level,
  job `contents: write`, build, `peaceiris/actions-gh-pages@v4`, no `force_orphan`).
- `.gitignore` already matches Section 19.1; `docker/.env.example` already exists.
- `vite.config.js` already sets `base:'/pilotlog/'` for build. CORS in `local.ini` still has the
  `YOUR_GITHUB_USERNAME` placeholder — that's a user step (real username), document it.
- NOTE: this VM has no GitHub remote and the repo is local-only. Phase 8 = create the workflow file
  + final pre-push audit (Section 22.11). The actual `git push` / Pages enablement is the user's
  step (needs their GitHub account). Don't invent a remote.

## Original Phase-7 (PWA) notes (now done)

- Add `VitePWA` to `vite.config.js` exactly per Section 14 (registerType autoUpdate, manifest,
  workbox globPatterns + navigateFallback, `devOptions: { enabled: false }`). The dynamic `base`
  is already wired; pass it to the plugin + manifest `start_url`/`scope`.
- PWA icons: `public/icons/icon-192.png`, `icon-512.png` must exist (Section 3). None yet — generate
  simple placeholder PNGs (solid cockpit-navy with ✈) so the manifest/`apple-touch-icon` resolve.
- iOS meta tags already in `index.html` (added Phase 1).
- Verify: `npm run build` emits `sw.js` + `manifest.webmanifest`; `npm run preview` at
  `/pilotlog/` loads; offline reload still serves the shell.

## Original Phase-6 (Settings) notes (now done)

- `settings/EntityForm.jsx` — reusable add/edit modal for Aircraft & Airports (field config differs).
- `settings/AircraftSettings.jsx`, `settings/AirportSettings.jsx` — list + add/edit/delete using the
  already-built `useSettings()` (`upsertAircraft`/`deleteAircraft`/`upsertAirport`/`deleteAirport`).
- `settings/LicenseSettings.jsx` — read-only requirement key/values; only `notes` editable
  (`upsertLicense`). Do NOT expose requirement fields (would break compliance logic).
- Replace `settings/SettingsTab.jsx` placeholder: render Aircraft + Airport + License sections.
  NOTE: `ConnectionSettings`/`DataManagement`/`ModeSwitchCard` (the mode-conditional block) are
  Phase 9 — for Phase 6, render just the three CRUD sections; wire the mode block in Phase 9.

## Original Phase-5 (Log) notes (now done)

- `react-chartjs-2` + `chart.js` are installed (Phase 1). MonthlyChart must register the Chart.js
  components it uses (BarElement, CategoryScale, LinearScale, Tooltip, Legend) — tree-shaken build.
- `log/YearSelector.jsx` — pill buttons for years present in DB ∪ current year; horizontal scroll.
- `log/FlightTable.jsx` + `log/FlightRow.jsx` — 13 columns + actions (Section 10.3); responsive
  collapse on mobile; pinned TOTALS row (Section 10.4). Use `minutesToHHMM`; zero → "—".
- `log/MonthlyChart.jsx` — single O(n) `useMemo` bucket pass (Section 10.6); hours + landings bars.
- `log/FlightForm.jsx` — add/edit modal; aircraft/airport searchable dropdowns; time→duration
  auto-calc (`timesToMinutes`); auto-populate SEP/UL from aircraftType; validation (Section 10.5).
  `isUPF` only enabled when `dualMinutes>0`. Uses `useFlightLog(year)` add/update/delete +
  `useSettings`-style aircraft/airport reads — but useSettings is Phase 6; for Phase 5 read
  aircraft/airports directly via `getAllAircraft`/`getAllAirports` (a small local hook is fine).
- `log/LogTab.jsx` — replace placeholder; owns selected-year state; lays out selector + table +
  chart (side-by-side on desktop, stacked on mobile) + the FlightForm modal.

## Original Phase-4 (Overview) notes (now done)

- `overview/ComplianceTable.jsx` — props `{ title, legalBasis, rows, status, licenseColor }`;
  one row per requirement with 24m value / min / 18m value / green ✓ or red ✗ from `row.pass`
  (Section 9.2). `rows` come straight from `useCompliance().lapl.rows` / `.spl.rows`.
- `overview/TrafficLight.jsx` — props `{ status: 'VALID'|'WARNING'|'INVALID', label }` →
  green / amber ("Expiring within 6 months") / red badge (Section 9.3).
- `overview/AnnualSummary.jsx` — table over `useCompliance().annualSummary` (oldest→current year,
  already derived in the hook). Current-year row highlighted blue + `★ YTD`. Hours as `h:mm`
  via `minutesToHHMM`? NOTE: the hook returns hours as decimals (e.g. `totalHours`), but the
  UI wants `h:mm`. Convert decimals → minutes → `minutesToHHMM`, or add a decimal→h:mm helper.
  Watch this — `compliance.js` returns **decimal hours**, `time.js` formats **minutes**.
- `overview/Extrapolation.jsx` — card from `useCompliance().extrapolation`.
- `overview/OverviewTab.jsx` — replace placeholder; call `useCompliance()`, handle `loading`,
  render the four pieces. Colours: literal hex tokens to match the plan.

## Original Phase-2 notes (now done)

- `src/db/schema.js` — `TYPES` + `createFlight/createAircraft/createAirport/createLicense` +
  `migrateIfNeeded` (Section 4.6). Factories enforce required fields and embed `schemaVersion: 1`.
- `src/utils/time.js` — `timesToMinutes`, `minutesToHHMM`, `hhmmToMinutes` (empty→`null`, not 0),
  `minutesToDecimal`. Inline validation as comments (Section 12).
- `src/utils/compliance.js` — pure functions (Section 7): `computeLAPLCompliance`,
  `computeSPLCompliance`, `computeAnnualSummary`, `computeExtrapolation`. Use **Day.js** for
  `monthsAgo` (native `Date.setMonth` overflows month-ends). Durations are integer **minutes**.
- `src/db/queries.js` — all reads/writes (Section 4.7), `createIndexes()`, upsert/delete helpers.
- First-run seeding (`seedDatabase`) of the two licenses (LAPL(A), SPL) + `createIndexes()` +
  `migrateIfNeeded()` — wire these to run once at app start (Section 15). Decide call site
  (likely in `main.jsx` before render, or a startup effect).
- Hooks: `src/hooks/useCompliance.js`, `src/hooks/useFlightLog.js` (and `useSettings` in Phase 6
  per the plan's file list, though Section 16 lists it under Phase 2's hook group — confirm).
  Hooks subscribe to live `localDB.changes({ live: true, since: 'now' })` and cancel on unmount.
