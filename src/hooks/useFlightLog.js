// src/hooks/useFlightLog.js
// Per-year flight log with live PouchDB updates and CRUD helpers (Section 4.8).
import { useCallback, useEffect, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import { getFlightsByYear, upsertDocument, deleteDocument } from '../db/queries.js';
import { createFlight } from '../db/schema.js';

export function useFlightLog(year) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const docs = await getFlightsByYear(year);
        if (!cancelled) {
          setFlights(docs);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    // Re-load on every local change (covers local edits and incoming sync).
    const changes = localDB
      .changes({ live: true, since: 'now' })
      .on('change', load);

    return () => {
      cancelled = true;
      changes.cancel();
    };
  }, [year]);

  const addFlight    = useCallback((fields) => upsertDocument(createFlight(fields)), []);
  const updateFlight = useCallback((doc)    => upsertDocument(doc), []);
  const deleteFlight = useCallback((doc)    => deleteDocument(doc), []);

  return { flights, loading, error, addFlight, updateFlight, deleteFlight };
}
