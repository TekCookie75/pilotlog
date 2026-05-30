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

/**
 * Import — merges documents from a JSON file into the local database.
 *
 * Strategy: strip _rev from every incoming document and bulkDocs. This means:
 *   - New documents (_id not in local DB) are inserted
 *   - Existing documents (_id already present) are updated to the imported
 *     version (last-write-wins by import)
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
    .filter(d => d._id && !d._id.startsWith('_')) // no internal docs
    .filter(d => VALID_TYPES.has(d.type));        // known types only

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
    ...(revMap[d._id] ? { _rev: revMap[d._id] } : {}), // attach if exists
  }));

  const results  = await db.bulkDocs(toWrite);
  const errors   = results.filter(r => r.error).length;
  const inserted = results.filter(r => !r.error).length;
  return { inserted, errors, total: cleaned.length };
}
