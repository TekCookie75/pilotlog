// src/components/aircraft/AircraftCard.jsx
// Read-only proficiency card for one aircraft (Ext-3 §3.3). No edit/delete — the
// "Manage in Settings ›" label switches the active tab to Settings via onNavigate.
// Stats hours are decimal hours → rendered with decimalHoursToHHMM.
import { decimalHoursToHHMM } from '../../utils/time.js';

// Status badge colours reuse the TrafficLight palette.
const STATUS = {
  CURRENT:  { bg: 'bg-[#052E16]', text: 'text-[#22C55E]', dot: 'bg-[#22C55E]' },
  RUSTY:    { bg: 'bg-[#2D1B00]', text: 'text-[#F59E0B]', dot: 'bg-[#F59E0B]' },
  INACTIVE: { bg: 'bg-[#2D0707]', text: 'text-[#EF4444]', dot: 'bg-[#EF4444]' },
};

function badgeLabel(stats) {
  if (stats.status === 'RUSTY')
    return `RUSTY — ${stats.daysSinceLastFlight} days since last flight`;
  return stats.status; // CURRENT | INACTIVE
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-[#8A9BB0] text-xs">{label}</p>
      <p className="text-[#E8EDF2] font-mono text-sm">{value}</p>
    </div>
  );
}

export default function AircraftCard({ aircraft, stats, onNavigate }) {
  const s = STATUS[stats?.status] ?? STATUS.INACTIVE;
  const licenseName = aircraft.aircraftType === 'SEP' ? 'LAPL(A)' : 'SPL (UL-Dreiachs)';
  const noFlights = !stats || stats.daysSinceLastFlight === null || stats.daysSinceLastFlight === undefined;

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-4 sm:p-5">
      {/* Heading: registration + name + type → license */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-4">
        <h3 className="text-white font-semibold font-mono">{aircraft.registration}</h3>
        <p className="text-[#8A9BB0] text-xs font-mono">
          {aircraft.aircraftType} <span className="text-[#2A3F52]">→</span> {licenseName}
        </p>
      </div>
      {aircraft.name && <p className="text-[#8A9BB0] text-sm -mt-3 mb-4">{aircraft.name}</p>}

      {noFlights ? (
        <p className="text-[#8A9BB0] text-sm font-mono mb-4">No flights recorded</p>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2 mb-4">
            <Stat label="Total"    value={decimalHoursToHHMM(stats.totalHours)} />
            <Stat label="Last 12m" value={decimalHoursToHHMM(stats.hours12m)} />
            <Stat label="Last 90d" value={decimalHoursToHHMM(stats.hours90d)} />
            <Stat label="Landings" value={stats.landingsTotal} />
          </div>
          <p className="text-[#8A9BB0] text-xs font-mono mb-4">
            Last flight: {stats.daysSinceLastFlight} days ago
          </p>
        </>
      )}

      <span
        role="status"
        aria-label={`Aircraft status: ${badgeLabel(stats ?? { status: 'INACTIVE' })}`}
        className={`inline-flex items-center gap-2 rounded-full px-3 py-1
                    text-xs font-mono font-semibold ${s.bg} ${s.text}`}
      >
        <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden="true" />
        {badgeLabel(stats ?? { status: 'INACTIVE' })}
      </span>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => onNavigate?.('settings')}
          className="text-[#8A9BB0] text-xs hover:text-[#E8EDF2] transition-colors"
        >
          Manage in Settings ›
        </button>
      </div>
    </div>
  );
}
