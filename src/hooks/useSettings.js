// src/hooks/useSettings.js
// Aircraft / Airport / License data with live PouchDB updates and CRUD (Section 4.8).
// Brought forward from Phase 6 because the Phase 5 FlightForm needs live aircraft/airport
// reads — this is the canonical reference-data hook; building it once avoids a throwaway.
// Licenses are read-only from the UI (seeded at startup).
import { useCallback, useEffect, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import {
  getAllAircraft, getAllAirports, getAllLicenses,
  upsertDocument, deleteDocument,
} from '../db/queries.js';
import { createAircraft, createAirport } from '../db/schema.js';

export function useSettings() {
  const [aircraft, setAircraft] = useState([]);
  const [airports, setAirports] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [ac, ap, lic] = await Promise.all([
        getAllAircraft(), getAllAirports(), getAllLicenses(),
      ]);
      if (!cancelled) {
        setAircraft(ac);
        setAirports(ap);
        setLicenses(lic);
        setLoading(false);
      }
    }

    load();
    const changes = localDB.changes({ live: true, since: 'now' }).on('change', load);
    return () => { cancelled = true; changes.cancel(); };
  }, []);

  // upsert helpers accept either a fields object (new — no _id) or an existing doc
  // (edit — has _id/_rev). New docs go through the factory for validation/defaults.
  const upsertAircraft = useCallback(
    (input) => upsertDocument(input._id ? input : createAircraft(input)), []);
  const deleteAircraft = useCallback((doc) => deleteDocument(doc), []);
  const upsertAirport  = useCallback(
    (input) => upsertDocument(input._id ? input : createAirport(input)), []);
  const deleteAirport  = useCallback((doc) => deleteDocument(doc), []);
  const upsertLicense  = useCallback((doc) => upsertDocument(doc), []); // notes-only edits

  return {
    aircraft, airports, licenses, loading,
    upsertAircraft, deleteAircraft,
    upsertAirport, deleteAirport,
    upsertLicense,
  };
}
