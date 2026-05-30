# PilotLog — Extension Prompt: Pilots, Crew, Practice & Aircraft Dashboard

> **Target model:** Claude Opus 4.6 via Claude Code  
> **Starting state:** Implementation plan Phases 1–9 complete. No crew/passenger fields
> exist on flights. No practice indicator exists. No aircraft tab exists.

---

## Session Startup

1. Read `CLAUDE.md` — confirm all 9 phases complete.
2. Run `bash scripts/smoke-test.sh` — must pass 7/7.
3. Read `./docs/pilot_logbook_implementation_plan.md` Sections 4.5–4.9
   (schema factories, `queries.js` interface, hook signatures, `ErrorBoundary` spec).

Do not begin coding until all three steps are complete.

---

## Rules (no exceptions)

- No new npm packages.
- All PouchDB writes go through `queries.js` — never `db.put()` in components.
- Time values are integer minutes.
- Documents constructed only via factory functions in `schema.js`.
- One commit per extension — only after all verification steps pass.
- Update `CLAUDE.md` after every commit.

---

## Commit 1 — Pilot Documents · Crew Multi-Select · Passengers

**Commit message:** `feat(pilots): pilot documents, crew multi-select, passengers field`

---

### 1.1 New Document Type — `pilot`

Add `createPilot()` to `src/db/schema.js`:

```javascript
export function createPilot(fields = {}) {
  if (!fields.firstName?.trim()) throw new Error('createPilot: firstName is required');
  if (!fields.lastName?.trim())  throw new Error('createPilot: lastName is required');
  return {
    _id:          `pilot::${randomUUID()}`,
    type:         'pilot',
    schemaVersion: 1,
    firstName:    fields.firstName.trim(),
    lastName:     fields.lastName.trim(),
    phone:        fields.phone      ?? '',
    licenseIds:   Array.isArray(fields.licenseIds) ? fields.licenseIds : [],
    notes:        fields.notes      ?? '',
  };
}
```

Add `PILOT: 'pilot'` to the `TYPES` constant.

**`licenseIds`** is an array of `_id` strings from existing License documents.
It expresses which license types this pilot holds — e.g., `["license::uuid-lapl"]`.
No new fields are added to the License document itself.

**Helper** — add a display-name utility to `src/utils/time.js` (or a new
`src/utils/format.js`):
```javascript
export function pilotFullName(pilot) {
  return `${pilot.firstName} ${pilot.lastName}`;
}
```

---

### 1.2 Flight Document — Add `pilotIds` and `passengers`

In `createFlight()` in `schema.js`, add two new optional fields:

```javascript
pilotIds:   Array.isArray(fields.pilotIds) ? fields.pilotIds : [],
// 0–2 Pilot document _ids. The logbook owner is always one of the pilots
// but has no special status in the data model — just a regular pilot entry.

passengers: typeof fields.passengers === 'string'
            ? fields.passengers : '',
// Free-text string. Passengers change frequently and are not structured data.
// Examples: "Familie Müller", "Klaus + Peter", "3 Vereinsmitglieder"
```

No other changes to `createFlight()`.

---

### 1.3 Schema Migration — `migrateIfNeeded()`

Extend the existing migration to backfill new fields on existing flight documents:

```javascript
...(d.type === 'flight' && d.pilotIds   === undefined ? { pilotIds:   [] } : {}),
...(d.type === 'flight' && d.passengers === undefined ? { passengers: '' } : {}),
```

---

### 1.4 Queries — `src/db/queries.js`

Add:

```javascript
export async function getAllPilots() {
  const result = await localDB.find({ selector: { type: 'pilot' } });
  return result.docs.sort((a, b) =>
    a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)
  );
}
```

---

### 1.5 `useSettings` Hook — `src/hooks/useSettings.js`

Extend the return value:

```javascript
{
  // existing: aircraft, airports, licenses, loading, upsert/delete for each
  pilots:        Pilot[],
  upsertPilot:   (fields) => Promise<void>,
  deletePilot:   (doc)    => Promise<void>,
}
```

Subscribe `pilots` to the live PouchDB change listener so additions made from the
`PilotSelector` inline form appear immediately in Settings without a page reload.

---

### 1.6 New Component — `src/components/log/PilotSelector.jsx`

Multi-select for crew. **Maximum 2 pilots** (reflecting 1–2 crew on a light aircraft).

**Props:**
```javascript
{
  value:    string[],          // array of pilot _ids (0–2 items)
  onChange: (ids: string[]) => void,
  pilots:   Pilot[],           // from useSettings()
}
```

**Behaviour:**

1. Selected pilots render as removable chips: `"Hans Meier ×"`.
2. Below chips: a text input for searching by name. Hidden when 2 pilots selected (max reached).
3. Dropdown shows filtered pilots not yet selected.
4. Last item in dropdown (always visible): **`+ Add new pilot`**
   - Opens an inline mini-form *within* the dropdown — does not close the parent `FlightForm`.
   - Fields: First Name (required), Last Name (required), Phone (optional).
   - No `licenseIds` in the inline form — add licenses later via Settings.
   - On confirm: `createPilot()` → `upsertDocument()` → add new `_id` to `value`.
   - New pilot appears immediately in the dropdown for future flights.
5. Clicking a pilot in the dropdown adds their `_id` to `value`; max 2 enforced silently
   (item is unclickable when 2 already selected).

**Display name:** always `"{firstName} {lastName}"` — never abbreviated.

---

### 1.7 `FlightForm` Update — `src/components/log/FlightForm.jsx`

Replace nothing — these are entirely new fields. Add after the existing `Notes` field:

**Crew field:**
```jsx
<label>Crew (max 2)</label>
<PilotSelector
  value={form.pilotIds}
  onChange={(ids) => setForm(f => ({ ...f, pilotIds: ids }))}
  pilots={pilots}          // from useSettings()
/>
```

**Passengers field:**
```jsx
<label>Passengers</label>
<input
  type="text"
  value={form.passengers}
  onChange={(e) => setForm(f => ({ ...f, passengers: e.target.value }))}
  placeholder="e.g. Familie Müller, 3 Vereinsmitglieder"
  autoComplete="off"
/>
```

Form initial state:  `pilotIds: [], passengers: ''`.

---

### 1.8 `FlightTable` and `FlightRow` Updates

**New columns** — append after `Notes`:

| Column | Content | Mobile |
|--------|---------|--------|
| Crew | Pilot full names joined with `, `; `—` if none | hidden |
| PAX | `passengers` string; `—` if empty string | hidden |

Mobile collapse rule: same as SEP / UL / PIC / Dual columns.

**Resolving pilot names:** `FlightTable` receives a `pilotMap: Map<string, string>`
prop (`_id → "firstName lastName"`), built from `useSettings().pilots`:

```javascript
const pilotMap = useMemo(
  () => new Map(pilots.map(p => [p._id, pilotFullName(p)])),
  [pilots]
);
```

Pass `pilotMap` to each `FlightRow`. A deleted pilot whose `_id` no longer resolves
displays as `?` — no crash, no constraint.

**Totals row:** both Crew and PAX columns are blank (no meaningful aggregate).

---

### 1.9 New Settings Section — `src/components/settings/PilotSettings.jsx`

Pattern identical to `AircraftSettings.jsx`:

- Card heading: **"Pilots"**
- List: each row shows `"{lastName}, {firstName}"` + optional role indicator (license badges).
  Show a small badge for each held license type, e.g. `LAPL` `SPL`.
- Inline edit (via `EntityForm` modal) and delete per row.
- `"+ Add Pilot"` button opens `EntityForm`.

**EntityForm fields for Pilot:**

| Field | Type | Validation |
|-------|------|-----------|
| First Name | text (required) | non-empty |
| Last Name | text (required) | non-empty |
| Phone | tel (optional) | none |
| Licenses | multi-checkbox | select from all License documents |

The Licenses multi-checkbox renders one checkbox per License document returned by
`getAllLicenses()`. Checked state = `licenseId` present in `pilot.licenseIds`.

On delete: no referential integrity check — allow deletion. Affected flight rows
display `?` for that pilot (handled in 1.8 above).

Add `<PilotSettings />` to `SettingsTab.jsx` between `<AircraftSettings />` and `<AirportSettings />`.

---

### 1.10 Verification — Commit 1

```
☐ Add pilot "Anna Fischer" (role FI, LAPL license checked) via Settings > Pilots
    → Row shows "Fischer, Anna" with LAPL badge

☐ Add pilot "Hans Meier" (no license) via Settings > Pilots
    → Row shows "Meier, Hans" with no badges

☐ Open FlightForm → Crew section: search "Ann"
    → Dropdown shows "Anna Fischer"
    → Select → chip "Anna Fischer ×" appears
    → Search "Hans" → select → chip "Hans Meier ×" appears
    → Input field disappears (max 2 reached)
    → Trying to click a third would be prevented (field hidden)

☐ Use "+ Add new pilot" in PilotSelector dropdown
    → Mini-form opens without closing FlightForm
    → Enter "Klaus" / "Bauer" → confirm
    → Chip "Klaus Bauer ×" added; Klaus Bauer appears in Settings > Pilots

☐ Add passengers text "3 Vereinsmitglieder" → save flight
    → FlightTable row shows crew names and PAX text
    → Totals row: Crew and PAX columns blank

☐ Edit the flight → PilotSelector shows pre-selected chips

☐ Delete "Anna Fischer" from Settings
    → FlightTable row shows "?, Hans Meier" — no crash

☐ Mobile (375px): Crew and PAX columns not visible, no horizontal overflow

☐ bash scripts/smoke-test.sh → 7/7

☐ No new packages in package.json
```

---

## Commit 2 — Flight Practice Indicator + Configurable Thresholds

**Commit message:** `feat(overview): flight practice indicator with configurable thresholds`

Start only after Commit 1 is pushed and working.

---

### 2.1 License Schema — Add `proficiency` Object

In `createLicense()` in `schema.js`:

```javascript
proficiency: fields.proficiency ?? {
  targetHoursPerYear: 20,  // personal annual practice target
  currentDays:        45,  // max days since last flight → CURRENT
  rustyDays:          90,  // max days since last flight → RUSTY (above = INACTIVE)
},
```

Update the two **pre-seeded constants** used by `seedDatabase()`:

```javascript
// LAPL_LICENSE_DOC — pre-seeded
proficiency: { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 }

// SPL_LICENSE_DOC — pre-seeded
proficiency: { targetHoursPerYear: 12, currentDays: 45, rustyDays: 90 }
```

Extend `migrateIfNeeded()`:

```javascript
...(d.type === 'license' && !d.proficiency ? {
  proficiency: { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 }
} : {}),
```

No other changes to the License document.

---

### 2.2 New Pure Function — `computePracticeIndicator`

Add to `src/utils/compliance.js` after `computeSPLCompliance`:

```javascript
/**
 * Personal flight proficiency indicator — NOT a legal compliance check.
 * Measures practice against annual target hours from the license's proficiency config.
 *
 * @param {Flight[]}  flights       — full flight array (all years)
 * @param {'LAPL_A'|'SPL_UL'} licenseType
 * @param {{ targetHoursPerYear: number, currentDays: number, rustyDays: number }} thresholds
 * @returns {{ status, hoursLast12m, targetHours, daysSinceLastFlight }}
 */
export function computePracticeIndicator(flights, licenseType, thresholds) {
  const { targetHoursPerYear, currentDays, rustyDays } = thresholds;
  const window12m = flightsInWindow(flights, 12);

  let hoursLast12m, relevantAll;

  if (licenseType === 'LAPL_A') {
    // LAPL practice = total PIC hours (SEP + UL both count per mutual credit rule)
    hoursLast12m = window12m.reduce((s, f) => s + f.picMinutes, 0) / 60;
    relevantAll  = flights.filter(f => f.picMinutes > 0);
  } else {
    // SPL practice = UL-specific hours only
    hoursLast12m = window12m.reduce((s, f) => s + f.ulMinutes, 0) / 60;
    relevantAll  = flights.filter(f => f.ulMinutes > 0);
  }

  const sorted = [...relevantAll].sort((a, b) => b.date.localeCompare(a.date));
  const daysSinceLastFlight = sorted.length > 0
    ? Math.floor((new Date() - new Date(sorted[0].date)) / 86400000)
    : null;

  const neverFlown = daysSinceLastFlight === null;
  let status;
  if (!neverFlown
      && hoursLast12m >= targetHoursPerYear * 0.75
      && daysSinceLastFlight <= currentDays) {
    status = 'GOOD';
  } else if (!neverFlown
      && hoursLast12m >= targetHoursPerYear * 0.40
      && daysSinceLastFlight <= rustyDays) {
    status = 'FAIR';
  } else {
    status = 'LOW';
  }

  return { status, hoursLast12m, targetHours: targetHoursPerYear, daysSinceLastFlight };
}
```

---

### 2.3 `useCompliance` Hook Update

Load license documents in the hook and pass their thresholds:

```javascript
// Add alongside flight loading:
const licenses = await getAllLicenses();
const laplLic  = licenses.find(l => l.name === 'LAPL(A)');
const splLic   = licenses.find(l => l.name === 'SPL (UL-Dreiachs)');

const laplThresholds = laplLic?.proficiency
  ?? { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 };
const splThresholds  = splLic?.proficiency
  ?? { targetHoursPerYear: 12, currentDays: 45, rustyDays: 90 };

// Extend return value:
return {
  lapl, spl,                               // existing — unchanged
  laplPractice: computePracticeIndicator(allFlights, 'LAPL_A', laplThresholds),
  splPractice:  computePracticeIndicator(allFlights, 'SPL_UL', splThresholds),
  annualSummary, extrapolation, loading,   // existing — unchanged
};
```

---

### 2.4 New Component — `src/components/overview/PracticeIndicator.jsx`

**Props:**
```javascript
{
  status:               'GOOD' | 'FAIR' | 'LOW',
  hoursLast12m:         number,
  targetHours:          number,
  daysSinceLastFlight:  number | null,
}
```

**Status badge — same Tailwind colour classes as `TrafficLight.jsx`:**

| Status | Badge text |
|--------|-----------|
| `GOOD` | `● PROFICIENT` (green bg) |
| `FAIR` | `● FAIR` (amber bg) |
| `LOW`  | `● LOW ACTIVITY` (red bg) |

**Detail line** (always shown, below badge):

```
"{hoursLast12m as h:mm} of {targetHours}h in last 12 months"
```

**Recency line** (shown only when `daysSinceLastFlight > currentDays` OR `status === 'LOW'`):

```
"Last flight: {daysSinceLastFlight} days ago"
```

If `daysSinceLastFlight === null`:

```
"No relevant flights recorded"
```

The component is **visually smaller** than `TrafficLight` — use slightly smaller font and
less padding, so both indicators fit comfortably in the same card column.

---

### 2.5 Overview Layout Update — `src/components/overview/ComplianceTable.jsx`

Add a `"Flight Practice"` sub-section below the existing compliance traffic light
in each license card. The `TrafficLight` (legal) is never moved or replaced.

```
┌─ LAPL(A) ────────────────────────────────────────────────────┐
│  [per-row requirement table]         ● VALID                 │
│                                      ─── Flight Practice ─── │
│                                      ● PROFICIENT            │
│                                      "18:30 of 20h / 12m"   │
└──────────────────────────────────────────────────────────────┘
```

Pass `laplPractice` / `splPractice` from `useCompliance()` down via `OverviewTab.jsx`.

---

### 2.6 License Settings Update — `src/components/settings/LicenseSettings.jsx`

Add an editable **"Flight Practice Targets"** section to each license card.
Requirements fields remain read-only (per original plan Section 11.3).

```
─── Flight Practice Targets ────────────────────────────────
Target hours / year   [20]  h     ← number, min 1, step 1
CURRENT threshold     [45]  days  ← number, min 1
RUSTY threshold       [90]  days  ← number, must be > CURRENT
```

Validation: `rustyDays > currentDays` — show inline error if violated.

Save via `upsertDocument({ ...license, proficiency: { ... } })`.

---

### 2.7 Verification — Commit 2

```
☐ Settings > Licenses: "Flight Practice Targets" visible for LAPL(A) and SPL
    → LAPL shows: 20h / 45d / 90d
    → SPL shows:  12h / 45d / 90d

☐ Overview: both licenses now show TWO indicators:
    - "Compliance" traffic light (legal — unchanged from before)
    - "Flight Practice" badge below it

☐ GOOD state: enter 6 flights in last 20 days, each 2h PIC
    → hoursLast12m = 12h (> 75% of 20h = 15h is NOT met yet — should be FAIR)
    → Enter 4 more flights (8h more) → total 20h → GOOD
    → Badge shows "● PROFICIENT"

☐ Change LAPL targetHoursPerYear to 15 in Settings
    → 12h now meets 75% threshold → badge switches to "● PROFICIENT" immediately

☐ Revert LAPL target back to 20

☐ rustyDays < currentDays validation: set rustyDays = 40, currentDays = 45
    → Inline error shown, save blocked

☐ Compliance traffic light is unaffected — legal 24m check still correct

☐ bash scripts/smoke-test.sh → 7/7

☐ No new packages
```

---

## Commit 3 — Aircraft Proficiency Dashboard

**Commit message:** `feat(aircraft-tab): aircraft proficiency dashboard`

Start only after Commit 2 is pushed and working.

---

### 3.1 New Utility — `src/utils/aircraft-stats.js`

```javascript
import dayjs from 'dayjs';

/**
 * Derives the license type for an aircraft from its aircraftType field.
 * SEP → LAPL_A   |   UL → SPL_UL
 * No field is stored on the aircraft document — this is always computed.
 */
export function getLicenseTypeForAircraft(aircraft) {
  return aircraft.aircraftType === 'SEP' ? 'LAPL_A' : 'SPL_UL';
}

/**
 * Computes proficiency statistics for a single aircraft.
 *
 * @param {Flight[]}  allFlights  — full flight array (all years)
 * @param {string}    aircraftId  — aircraft document _id
 * @param {{ targetHoursPerYear: number, currentDays: number, rustyDays: number }} thresholds
 *   — from the license associated with this aircraft's type
 * @returns {{ totalHours, hours12m, hours90d, landingsTotal,
 *             daysSinceLastFlight, targetHoursPerYear, status }}
 */
export function computeAircraftStats(allFlights, aircraftId, thresholds) {
  const { currentDays, rustyDays, targetHoursPerYear } = thresholds;
  const flights = allFlights.filter(f => f.aircraftId === aircraftId);

  const sorted = [...flights].sort((a, b) => b.date.localeCompare(a.date));
  const daysSinceLastFlight = sorted.length > 0
    ? Math.floor((new Date() - new Date(sorted[0].date)) / 86400000)
    : null;

  const cut12m = dayjs().subtract(12, 'month').toDate();
  const cut90d = dayjs().subtract(90, 'day').toDate();

  const hours12m     = flights.filter(f => new Date(f.date) >= cut12m)
                              .reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const hours90d     = flights.filter(f => new Date(f.date) >= cut90d)
                              .reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const totalHours   = flights.reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const landingsTotal = flights.reduce((s, f) => s + f.landings, 0);

  let status;
  if      (daysSinceLastFlight === null)              status = 'INACTIVE';
  else if (daysSinceLastFlight <= currentDays)        status = 'CURRENT';
  else if (daysSinceLastFlight <= rustyDays)          status = 'RUSTY';
  else                                                status = 'INACTIVE';

  return { totalHours, hours12m, hours90d, landingsTotal,
           daysSinceLastFlight, targetHoursPerYear, status };
}
```

---

### 3.2 New Hook — `src/hooks/useAircraftStats.js`

```javascript
// Returns: { stats: { [aircraftId]: AircraftStats }, loading }
//
// Loads: allFlights + allAircraft + allLicenses.
// For each aircraft, resolves the appropriate license's proficiency thresholds
// and calls computeAircraftStats().
// Subscribes to PouchDB live changes (same pattern as useFlightLog).
```

License resolution per aircraft:

```javascript
function resolveThresholds(aircraft, licenses) {
  const licenseType = getLicenseTypeForAircraft(aircraft);
  const name = licenseType === 'LAPL_A' ? 'LAPL(A)' : 'SPL (UL-Dreiachs)';
  const lic  = licenses.find(l => l.name === name);
  return lic?.proficiency ?? { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 };
}
```

---

### 3.3 New Component — `src/components/aircraft/AircraftCard.jsx`

**Props:** `{ aircraft, stats: ReturnType<computeAircraftStats> }`

Layout:

```
┌─ D-EEXX ──────────────────────────────────────────────────────┐
│  Cessna C-150                 SEP   →   LAPL(A)               │
│                                                                │
│  Total    Last 12m   Last 90d   Landings                       │
│  45:30    8:00       2:30       127                            │
│                                                                │
│  Last flight: 15 days ago                                      │
│                                                                │
│  ● CURRENT                                                     │
│                                                                │
│  Manage in Settings ›                           (muted text)  │
└────────────────────────────────────────────────────────────────┘
```

Status badge colours — same Tailwind classes as `TrafficLight.jsx`:

| Status | Badge | Colour |
|--------|-------|--------|
| `CURRENT` | `● CURRENT` | green |
| `RUSTY` | `● RUSTY — {N} days since last flight` | amber |
| `INACTIVE` | `● INACTIVE` | red |

Hours displayed using `minutesToHHMM()`. If `daysSinceLastFlight === null`:
show "No flights recorded" instead of stats row; status = INACTIVE.

The card is **read-only** — no edit or delete buttons.
"Manage in Settings ›" is a tappable label that switches the active tab to Settings.

---

### 3.4 New Tab — `src/components/aircraft/AircraftTab.jsx`

- Renders one `AircraftCard` per aircraft, sorted alphabetically by `registration`.
- Aircraft data from `useSettings().aircraft`.
- Stats from `useAircraftStats().stats`.
- Empty state (no aircraft registered):
  ```
  No aircraft registered yet.
  Add aircraft in Settings → Aircraft.
  ```

---

### 3.5 Navigation — `TabBar.jsx` and `AppShell.jsx`

Add the **Aircraft** tab as the third item between Log and Settings:

```
[Overview]  [Log]  [Aircraft]  [Settings]
```

Lucide icon: `Plane` or `PlaneTakeoff`.

Follow the identical responsive pattern as the existing tabs:
- Mobile: bottom fixed bar
- Desktop (≥1024px): left sidebar

---

### 3.6 Verification — Commit 3

```
☐ Aircraft tab visible in navigation on all breakpoints

☐ Register "D-EEXX / Cessna C-150 / SEP" in Settings → appears as a card in Aircraft tab

☐ Add 3 flights for D-EEXX in last 10 days, each 1:30 duration
    → Card shows: totalHours = 4:30, hours12m = 4:30, hours90d = 4:30
    → daysSinceLastFlight ≤ 10, status = CURRENT (green)

☐ Edit a flight's date to 60 days ago (LAPL currentDays = 45 by default)
    → If this is the most recent flight: status = RUSTY (amber)

☐ Edit that flight's date to 100 days ago
    → Status = INACTIVE (red)

☐ Aircraft with zero flights: card shows "No flights recorded" and INACTIVE

☐ Change LAPL(A) currentDays to 30 in Settings → Licenses
    → Aircraft card with last flight 40 days ago switches from CURRENT to RUSTY

☐ "Manage in Settings ›" link switches active tab to Settings

☐ Empty state: hide all aircraft in Settings → "No aircraft registered yet" shown

☐ Overview compliance indicator and practice indicator still work correctly

☐ bash scripts/smoke-test.sh → 7/7

☐ No new packages
```

---

## After All Three Commits — Update `CLAUDE.md`

```markdown
### Commit 1 ✅ — Pilot Documents + Crew + Passengers (commit: <hash>)
  - New document type: pilot { firstName, lastName, phone, licenseIds[], notes }
  - licenseIds: array of License document _ids (pilot holds those license types)
  - flight.pilotIds: string[] (0–2 Pilot _ids); flight.passengers: string (freetext)
  - PilotSelector.jsx: chip multi-select, max 2, inline new-pilot creation
  - pilotMap (id → "firstName lastName") built in FlightTable, passed to FlightRow
  - Deleted pilot renders as "?" — no crash, no hard FK constraint
  - useSettings now returns: aircraft, airports, licenses, pilots

### Commit 2 ✅ — Flight Practice Indicator (commit: <hash>)
  - license.proficiency: { targetHoursPerYear, currentDays, rustyDays }
  - LAPL defaults: 20h / 45d / 90d   |   SPL defaults: 12h / 45d / 90d
  - computePracticeIndicator(flights, licenseType, thresholds) — pure function
  - Thresholds come from license document — editable in Settings > Licenses
  - GOOD = 75% target + ≤ currentDays  |  FAIR = 40% + ≤ rustyDays  |  LOW = else
  - Overview: both licenses show compliance + practice indicator simultaneously
  - LicenseSettings: proficiency fields editable, requirements read-only

### Commit 3 ✅ — Aircraft Proficiency Dashboard (commit: <hash>)
  - computeAircraftStats(): status = CURRENT / RUSTY / INACTIVE (recency-based)
  - getLicenseTypeForAircraft(): SEP → LAPL_A, UL → SPL_UL (computed, not stored)
  - useAircraftStats(): loads allFlights + aircraft + licenses, derives thresholds from license
  - AircraftTab: read-only dashboard, 4th tab in navigation
  - AircraftCard: "Manage in Settings ›" navigates to Settings tab
  - Threshold changes in Settings take effect immediately via live hook
```
