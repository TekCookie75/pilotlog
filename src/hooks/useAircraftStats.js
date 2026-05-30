// src/hooks/useAircraftStats.js
// Computes per-aircraft proficiency stats (Ext-3 §3.2). Loads all flights + aircraft +
// licenses, resolves each aircraft's license thresholds, and calls computeAircraftStats.
// Subscribes to live PouchDB changes (same pattern as useFlightLog).
import { useEffect, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import { getAllFlights, getAllAircraft, getAllLicenses } from '../db/queries.js';
import { getLicenseTypeForAircraft, computeAircraftStats } from '../utils/aircraft-stats.js';

const DEFAULT_THRESHOLDS = { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 };

// Maps an aircraft to its license's proficiency thresholds (editable in Settings).
function resolveThresholds(aircraft, licenses) {
  const licenseType = getLicenseTypeForAircraft(aircraft);
  const name = licenseType === 'LAPL_A' ? 'LAPL(A)' : 'SPL (UL-Dreiachs)';
  const lic  = licenses.find(l => l.name === name);
  return lic?.proficiency ?? DEFAULT_THRESHOLDS;
}

export function useAircraftStats() {
  const [stats, setStats]     = useState({}); // { [aircraftId]: AircraftStats }
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [flights, aircraft, licenses] = await Promise.all([
        getAllFlights(), getAllAircraft(), getAllLicenses(),
      ]);
      if (cancelled) return;
      const map = {};
      for (const ac of aircraft) {
        map[ac._id] = computeAircraftStats(flights, ac._id, resolveThresholds(ac, licenses));
      }
      setStats(map);
      setLoading(false);
    }

    load();
    const changes = localDB.changes({ live: true, since: 'now' }).on('change', load);
    return () => { cancelled = true; changes.cancel(); };
  }, []);

  return { stats, loading };
}
