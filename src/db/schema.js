// src/db/schema.js
// All document creation goes through these factory functions. They enforce required
// fields, apply defaults, and embed schemaVersion for future migrations (Section 4.6).
import { randomUUID } from '../utils/uuid.js';

export const TYPES = Object.freeze({
  FLIGHT:   'flight',
  AIRCRAFT: 'aircraft',
  AIRPORT:  'airport',
  LICENSE:  'license',
  PILOT:    'pilot',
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
    // 0–2 Pilot document _ids. The logbook owner is always one of the pilots but has
    // no special status in the data model — just a regular pilot entry.
    pilotIds:        Array.isArray(fields.pilotIds) ? fields.pilotIds : [],
    // Free-text passengers (changes frequently, not structured), e.g. "Familie Müller".
    passengers:      typeof fields.passengers === 'string' ? fields.passengers : '',
  };
}

// Pilot — crew member that can be attached to flights. `licenseIds` lists which existing
// License document _ids this pilot holds; no field is added to the License document itself.
export function createPilot(fields = {}) {
  if (!fields.firstName?.trim()) throw new Error('createPilot: firstName is required');
  if (!fields.lastName?.trim())  throw new Error('createPilot: lastName is required');
  return {
    _id:           `pilot::${randomUUID()}`,
    type:          TYPES.PILOT,
    schemaVersion: 1,
    firstName:     fields.firstName.trim(),
    lastName:      fields.lastName.trim(),
    phone:         fields.phone ?? '',
    licenseIds:    Array.isArray(fields.licenseIds) ? fields.licenseIds : [],
    notes:         fields.notes ?? '',
  };
}

export function createAircraft(fields = {}) {
  if (!fields.registration) throw new Error('createAircraft: registration is required');
  if (!['SEP', 'UL'].includes(fields.aircraftType))
    throw new Error('createAircraft: aircraftType must be "SEP" or "UL"');
  return {
    _id:           `aircraft::${randomUUID()}`,
    type:          TYPES.AIRCRAFT,
    schemaVersion: 1,
    registration:  fields.registration,
    name:          fields.name         ?? '',
    aircraftType:  fields.aircraftType,
    notes:         fields.notes        ?? '',
  };
}

export function createAirport(fields = {}) {
  if (!fields.icao) throw new Error('createAirport: icao is required');
  return {
    _id:           `airport::${randomUUID()}`,
    type:          TYPES.AIRPORT,
    schemaVersion: 1,
    icao:          fields.icao.toUpperCase(),
    displayName:   fields.displayName ?? fields.icao,
    address:       fields.address     ?? '',
  };
}

// Used internally for first-run seeding — not for user-created licenses.
export function createLicense(fields = {}) {
  return {
    _id:           `license::${randomUUID()}`,
    type:          TYPES.LICENSE,
    schemaVersion: 1,
    name:          fields.name         ?? '',
    legalBasis:    fields.legalBasis   ?? '',
    requirements:  fields.requirements ?? {},
    notes:         fields.notes        ?? '',
    // Personal flight-practice targets (NOT legal requirements). Editable in Settings;
    // drive the proficiency indicator (Ext-2) and the aircraft dashboard (Ext-3).
    proficiency:   fields.proficiency  ?? {
      targetHoursPerYear: 20, // personal annual practice target
      currentDays:        45, // max days since last flight → CURRENT
      rustyDays:          90, // max days since last flight → RUSTY (above = INACTIVE)
    },
  };
}

// ── First-run license seed documents (Section 4.3 / 15) ──────────────────────
// LAPL(A) — FCL.140.A (EASA)
const LAPL_LICENSE = {
  name:       'LAPL(A)',
  legalBasis: 'FCL.140.A (EASA)',
  requirements: {
    picHours24m:        12.0,
    totalHours24m:      null,
    picHoursOfTotal24m: null,
    landings24m:        12,
    upfCount24m:        1,
    upfMustBeOnUL:      false,
  },
  notes: '',
  proficiency: { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 },
};

// SPL (UL-Dreiachs) — §45 LuftPersV
const SPL_LICENSE = {
  name:       'SPL (UL-Dreiachs)',
  legalBasis: '§45 LuftPersV',
  requirements: {
    picHours24m:        null,
    totalHours24m:      12.0,
    picHoursOfTotal24m: 6.0,
    landings24m:        12,
    upfCount24m:        1,
    upfMustBeOnUL:      true,
  },
  notes: '',
  proficiency: { targetHoursPerYear: 12, currentDays: 45, rustyDays: 90 },
};

// On app start, if no license documents exist, create them (Section 15).
export async function seedDatabase(db) {
  const existing = await db.find({ selector: { type: TYPES.LICENSE } });
  if (existing.docs.length === 0) {
    await db.bulkDocs([createLicense(LAPL_LICENSE), createLicense(SPL_LICENSE)]);
    return 2;
  }
  return 0;
}

// Schema migration on startup — stamps schemaVersion on stale docs AND backfills
// fields added by later extensions onto existing documents. Call once at app start,
// before rendering anything. Each doc is patched only with the keys it is missing, so
// re-running is a no-op once migrated (returns the number of docs actually changed).
export async function migrateIfNeeded(db) {
  const result = await db.allDocs({ include_docs: true });
  const patched = [];
  for (const row of result.rows) {
    const d = row.doc;
    if (!d._id || d._id.startsWith('_')) continue;
    const patch = {
      ...(!d.schemaVersion ? { schemaVersion: 1 } : {}),
      // Ext-1: crew + passengers on flights (Section 1.3 of the extension).
      ...(d.type === 'flight' && d.pilotIds   === undefined ? { pilotIds:   [] } : {}),
      ...(d.type === 'flight' && d.passengers === undefined ? { passengers: '' } : {}),
      // Ext-2: practice targets on licenses (Section 2.1). Flat default per the spec;
      // an already-seeded SPL backfills to 20h here (not 12) and is user-editable.
      ...(d.type === 'license' && !d.proficiency
        ? { proficiency: { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 } } : {}),
    };
    if (Object.keys(patch).length > 0) patched.push({ ...d, ...patch });
  }
  if (patched.length === 0) return 0;
  await db.bulkDocs(patched);
  return patched.length;
}
