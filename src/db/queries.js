// src/db/queries.js
// All PouchDB reads and writes go through this module. Components and hooks never
// call db.* directly — they call these functions. This isolates the PouchDB API
// from the UI layer (Section 4.7).
import { localDB } from './pouchdb.js';
import { migrateIfNeeded, seedDatabase } from './schema.js';

// ── Read ─────────────────────────────────────────────────────────────────────

// Date-descending comparator (ISO YYYY-MM-DD sorts lexicographically).
const byDateDesc = (a, b) => b.date.localeCompare(a.date);

// NOTE: sorting is done in JS rather than via find()'s `sort` option. pouchdb-find's
// query planner refuses to sort on `date` when a competing single-field `['type']`
// index exists ("Cannot sort on field(s) ... using the default index"), so we filter
// with the index and order the (personal-logbook-sized) result in memory — matching
// the in-JS sort already used by getAllAircraft/getAllAirports/getAllLicenses.
export async function getAllFlights() {
  const result = await localDB.find({ selector: { type: 'flight' } });
  return result.docs.sort(byDateDesc);
}

export async function getFlightsByYear(year) {
  // The date range is served by the ['type','date'] index; sort in JS.
  const result = await localDB.find({
    selector: {
      type: 'flight',
      date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
    },
  });
  return result.docs.sort(byDateDesc);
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

// ── Write ──────────────────────────────────────────────────────────────────--

export async function upsertDocument(doc) {
  if (doc._id && !doc._rev) {
    // Try to fetch current _rev to avoid 409 on updates.
    try {
      const existing = await localDB.get(doc._id);
      doc = { ...doc, _rev: existing._rev };
    } catch (e) {
      if (e.status !== 404) throw e; // 404 = new document, that is fine
    }
  }
  return localDB.put(doc);
}

export async function deleteDocument(doc) {
  // Always fetch the latest _rev before deleting.
  const latest = await localDB.get(doc._id);
  return localDB.remove(latest);
}

// ── Indexes (call once at startup) ───────────────────────────────────────────

export async function createIndexes() {
  await localDB.createIndex({ index: { fields: ['type'] } });
  await localDB.createIndex({ index: { fields: ['type', 'date'] } });
}

// ── Startup orchestration ─────────────────────────────────────────────────────
// Runs once at app start (called from main.jsx, before render). Order matters:
// indexes first (find() needs them), then migrate stale docs, then seed licenses.
// Resilient by design — a failure here must not block the app from rendering, so
// the caller wraps this in .catch (offline-first; IndexedDB is always available).
export async function initDatabase() {
  await createIndexes();
  await migrateIfNeeded(localDB);
  await seedDatabase(localDB);
}
