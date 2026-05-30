// src/hooks/useSettings.js
// Aircraft / Airport / License data with live PouchDB updates and CRUD (Section 4.8).
// Brought forward from Phase 6 because the Phase 5 FlightForm needs live aircraft/airport
// reads — this is the canonical reference-data hook; building it once avoids a throwaway.
// Licenses are read-only from the UI (seeded at startup).
import { useCallback, useEffect, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import {
  getAllAircraft, getAllAirports, getAllLicenses, getAllPilots,
  upsertDocument, deleteDocument,
  assertUniqueAircraftRegistration, assertUniqueAirportIcao,
} from '../db/queries.js';
import { createAircraft, createAirport, createPilot } from '../db/schema.js';

export function useSettings() {
  const [aircraft, setAircraft] = useState([]);
  const [airports, setAirports] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [pilots, setPilots]     = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [ac, ap, lic, pil] = await Promise.all([
        getAllAircraft(), getAllAirports(), getAllLicenses(), getAllPilots(),
      ]);
      if (!cancelled) {
        setAircraft(ac);
        setAirports(ap);
        setLicenses(lic);
        setPilots(pil);
        setLoading(false);
      }
    }

    load();
    const changes = localDB.changes({ live: true, since: 'now' }).on('change', load);
    return () => { cancelled = true; changes.cancel(); };
  }, []);

  // upsert helpers accept either a fields object (new — no _id) or an existing doc
  // (edit — has _id/_rev). New docs go through the factory for validation/defaults.
  // Each normalises the unique key and rejects duplicates (throws — the form shows it).
  const upsertAircraft = useCallback(async (input) => {
    const registration = String(input.registration ?? '').trim();
    await assertUniqueAircraftRegistration(registration, input._id ?? null);
    const normalized = { ...input, registration };
    return upsertDocument(input._id ? normalized : createAircraft(normalized));
  }, []);
  const deleteAircraft = useCallback((doc) => deleteDocument(doc), []);
  const upsertAirport  = useCallback(async (input) => {
    // Uppercase here so the edit path matches createAirport's normalisation.
    const icao = String(input.icao ?? '').trim().toUpperCase();
    await assertUniqueAirportIcao(icao, input._id ?? null);
    const normalized = { ...input, icao };
    return upsertDocument(input._id ? normalized : createAirport(normalized));
  }, []);
  const deleteAirport  = useCallback((doc) => deleteDocument(doc), []);
  const upsertLicense  = useCallback((doc) => upsertDocument(doc), []); // notes-only edits

  // Pilots have no uniqueness constraint (two people can share a name). New input
  // (no _id) goes through the factory for validation/defaults; edits upsert directly.
  const upsertPilot = useCallback((input) =>
    upsertDocument(input._id ? input : createPilot(input)), []);
  const deletePilot = useCallback((doc) => deleteDocument(doc), []);

  return {
    aircraft, airports, licenses, pilots, loading,
    upsertAircraft, deleteAircraft,
    upsertAirport, deleteAirport,
    upsertLicense,
    upsertPilot, deletePilot,
  };
}
