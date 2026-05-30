// src/hooks/useCompliance.js
// Loads ALL flights once, subscribes to live changes, and feeds them to the pure
// calculation functions in utils/compliance.js (Section 4.8).
import { useEffect, useMemo, useState } from 'react';
import { localDB } from '../db/pouchdb.js';
import { getAllFlights } from '../db/queries.js';
import {
  computeLAPLCompliance,
  computeSPLCompliance,
  computeAnnualSummary,
  computeExtrapolation,
} from '../utils/compliance.js';

export function useCompliance() {
  const [flights, setFlights] = useState(null); // null = not yet loaded

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const docs = await getAllFlights();
      if (!cancelled) setFlights(docs);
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

    return {
      lapl:          computeLAPLCompliance(list),
      spl:           computeSPLCompliance(list),
      annualSummary: years.map(y => computeAnnualSummary(list, y)),
      extrapolation: computeExtrapolation(list),
      loading,
    };
  }, [flights, loading]);
}
