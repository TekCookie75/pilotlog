// src/components/log/LogTab.jsx
// Flight Log tab (Section 10). Owns the selected year and the add/edit modal state.
// Table + chart sit side-by-side on desktop and stack on mobile.
import { useEffect, useState } from 'react';
import { localDB } from '../../db/pouchdb.js';
import { getAllFlights } from '../../db/queries.js';
import { useFlightLog } from '../../hooks/useFlightLog.js';
import { useSettings } from '../../hooks/useSettings.js';
import YearSelector from './YearSelector.jsx';
import FlightTable from './FlightTable.jsx';
import MonthlyChart from './MonthlyChart.jsx';
import FlightForm from './FlightForm.jsx';

const CURRENT_YEAR = new Date().getFullYear();

export default function LogTab() {
  const [year, setYear]   = useState(CURRENT_YEAR);
  const [years, setYears] = useState([CURRENT_YEAR]);
  const [modal, setModal] = useState(null); // null | { flight: doc|null }

  const { flights, addFlight, updateFlight, deleteFlight } = useFlightLog(year);
  const { aircraft, airports, pilots } = useSettings();

  // Distinct years present in the DB plus the current year (Section 10.2).
  useEffect(() => {
    let cancelled = false;
    async function loadYears() {
      const all = await getAllFlights();
      const set = new Set(all.map((f) => parseInt(f.date.slice(0, 4), 10)));
      set.add(CURRENT_YEAR);
      if (!cancelled) setYears([...set].sort((a, b) => a - b));
    }
    loadYears();
    const ch = localDB.changes({ live: true, since: 'now' }).on('change', loadYears);
    return () => { cancelled = true; ch.cancel(); };
  }, []);

  async function handleSubmit(fields) {
    if (modal?.flight) await updateFlight({ ...modal.flight, ...fields });
    else await addFlight(fields);
    setModal(null);
  }

  async function handleDelete(f) {
    if (window.confirm(`Delete flight on ${f.date}?`)) await deleteFlight(f);
  }

  return (
    <div className="p-4 space-y-4 max-w-6xl mx-auto reveal-stagger">
      <YearSelector years={years} selected={year} onSelect={setYear} />

      <div className="grid lg:grid-cols-[2fr_1fr] gap-4 items-start">
        <FlightTable
          flights={flights}
          aircraft={aircraft}
          pilots={pilots}
          onAdd={() => setModal({ flight: null })}
          onEdit={(f) => setModal({ flight: f })}
          onDelete={handleDelete}
        />
        <MonthlyChart flights={flights} />
      </div>

      {modal && (
        <FlightForm
          flight={modal.flight}
          aircraft={aircraft}
          airports={airports}
          pilots={pilots}
          onSubmit={handleSubmit}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
