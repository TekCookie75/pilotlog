// src/hooks/useCompliance.js
// Loads ALL flights once, subscribes to live changes, and feeds them to the pure
// calculation functions in utils/compliance.js (Section 4.8).
import { useEffect, useMemo, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import { getAllFlights, getAllLicenses } from '../db/queries.js';
import {
  computeLAPLCompliance,
  computeSPLCompliance,
  computePracticeIndicator,
  computeAnnualSummary,
  computeExtrapolation,
} from '../utils/compliance.js';

// Fallback thresholds if a license doc is missing or pre-migration (matches seed defaults).
const LAPL_DEFAULT = { targetHoursPerYear: 20, currentDays: 45, rustyDays: 90 };
const SPL_DEFAULT  = { targetHoursPerYear: 12, currentDays: 45, rustyDays: 90 };

export function useCompliance() {
  const [flights, setFlights]   = useState(null); // null = not yet loaded
  const [licenses, setLicenses] = useState([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [docs, lic] = await Promise.all([getAllFlights(), getAllLicenses()]);
      if (!cancelled) { setFlights(docs); setLicenses(lic); }
    }

    load();

    const changes = localDB
      .changes({ live: true, since: 'now' })
      .on('change', load);

    return () => {
      cancelled = true;
      changes.cancel();
    };
  }, []);

  const loading = flights === null;

  // All computation is pure — memoised so it only re-runs when the flights array
  // reference changes, not on every render.
  return useMemo(() => {
    const list = flights ?? [];

    // Annual summary spans the oldest flight year through the current year,
    // derived dynamically — never hardcode a start year (Section 9.4).
    const currentYear = new Date().getFullYear();
    const startYear = list.length > 0
      ? Math.min(...list.map(f => parseInt(f.date.slice(0, 4), 10)))
      : currentYear;
    const years = Array.from(
      { length: currentYear - startYear + 1 },
      (_, i) => startYear + i,
    );

    // Practice thresholds come from the license documents (editable in Settings).
    const laplThresholds = licenses.find(l => l.name === 'LAPL(A)')?.proficiency ?? LAPL_DEFAULT;
    const splThresholds  = licenses.find(l => l.name === 'SPL (UL-Dreiachs)')?.proficiency ?? SPL_DEFAULT;

    // computePracticeIndicator returns the spec shape; we spread `currentDays` alongside
    // so PracticeIndicator can apply its recency-line rule without an extra prop chain.
    const laplPractice = { ...computePracticeIndicator(list, 'LAPL_A', laplThresholds), currentDays: laplThresholds.currentDays };
    const splPractice  = { ...computePracticeIndicator(list, 'SPL_UL', splThresholds),  currentDays: splThresholds.currentDays };

    return {
      lapl:          computeLAPLCompliance(list),
      spl:           computeSPLCompliance(list),
      laplPractice,
      splPractice,
      annualSummary: years.map(y => computeAnnualSummary(list, y)),
      extrapolation: computeExtrapolation(list),
      loading,
    };
  }, [flights, licenses, loading]);
}
