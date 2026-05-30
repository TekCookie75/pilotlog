// src/db/schema.js
// All document creation goes through these factory functions. They enforce required
// fields, apply defaults, and embed schemaVersion for future migrations (Section 4.6).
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

// Schema migration on startup — detects and upgrades documents missing schemaVersion.
// Call once at app start, before rendering anything.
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
