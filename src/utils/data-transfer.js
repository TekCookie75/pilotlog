// src/utils/data-transfer.js
// Export / Import for Local Only mode (Section 21.7).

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
    version:    EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    deviceNote: 'PilotLog export — import into any PilotLog instance',
    docCount:   docs.length,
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

  return docs.length; // number of exported documents
}

const VALID_TYPES = new Set(['flight', 'aircraft', 'airport', 'license']);
// Keys that must never be written — guards against prototype-pollution payloads.
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const isNonNegNum = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/**
 * Validates one imported document against the schema (F-05). Returns an error
 * string if the doc must be rejected, or null if it's safe to write. This prevents
 * a crafted/corrupt backup from injecting malformed records or — critically —
 * overwriting `license` docs to falsify the compliance verdict.
 */
export function validateImportedDoc(d) {
  if (!d || typeof d !== 'object') return 'not an object';
  // Reject anything with a tampered prototype (defence in depth vs. prototype pollution).
  const proto = Object.getPrototypeOf(d);
  if (proto !== Object.prototype && proto !== null) return 'unexpected prototype';
  if (typeof d._id !== 'string' || !d._id) return 'missing _id';
  if (d._id.startsWith('_')) return 'internal _id not allowed';
  if (!VALID_TYPES.has(d.type)) return `unknown type "${d.type}"`;
  if (!d._id.startsWith(`${d.type}::`)) return '_id does not match type';
  for (const k of Object.keys(d)) {
    if (DANGEROUS_KEYS.has(k)) return `unsafe key "${k}"`;
  }
  switch (d.type) {
    case 'flight':
      if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return 'flight: bad date';
      for (const f of ['durationMinutes', 'sepMinutes', 'ulMinutes', 'picMinutes', 'dualMinutes', 'landings']) {
        if (d[f] != null && !isNonNegNum(d[f])) return `flight: ${f} must be a non-negative number`;
      }
      if (d.pilotIds != null && !Array.isArray(d.pilotIds)) return 'flight: pilotIds must be an array';
      break;
    case 'aircraft':
      if (typeof d.registration !== 'string' || !d.registration.trim()) return 'aircraft: registration required';
      if (!['SEP', 'UL'].includes(d.aircraftType)) return 'aircraft: aircraftType must be SEP or UL';
      break;
    case 'airport':
      if (typeof d.icao !== 'string' || !d.icao.trim()) return 'airport: icao required';
      break;
    case 'license':
      if (typeof d.name !== 'string' || !d.name) return 'license: name required';
      if (d.requirements != null && typeof d.requirements !== 'object') return 'license: requirements must be an object';
      if (d.proficiency != null && typeof d.proficiency !== 'object') return 'license: proficiency must be an object';
      break;
  }
  return null;
}

/**
 * Import — merges documents from a JSON file into the local database.
 *
 * Every document is validated against the schema (validateImportedDoc) before any
 * write; invalid docs are skipped, not written. Surviving docs are upserted by `_id`
 * (last-write-wins) — existing records with a matching `_id` are OVERWRITTEN, which is
 * reported back to the caller so the UI can warn. Nothing is deleted.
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

  // F-05: validate each document; only schema-valid docs proceed to a write.
  const valid = [];
  let invalid = 0;
  for (const d of payload.docs) {
    if (validateImportedDoc(d) === null) valid.push(d);
    else invalid += 1;
  }

  // S-4: upsert pattern — without _rev, PouchDB returns 409 Conflict for every
  // document that already exists. Fetch current _rev values in a single batch.
  const existing = await db.allDocs({ keys: valid.map(d => d._id) });
  const revMap = {};
  existing.rows.forEach(row => {
    if (!row.error && row.value && !row.value.deleted)
      revMap[row.id] = row.value.rev;
  });
  const overwritten = valid.filter(d => revMap[d._id]).length;

  const toWrite = valid.map(({ _rev: _ignored, ...d }) => ({
    ...d,
    ...(revMap[d._id] ? { _rev: revMap[d._id] } : {}), // attach if exists
  }));

  const results  = await db.bulkDocs(toWrite);
  const errors   = results.filter(r => r.error).length;
  const inserted = results.filter(r => !r.error).length;
  return { inserted, errors, invalid, overwritten, total: valid.length };
}
