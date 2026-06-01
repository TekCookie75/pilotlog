// src/components/aircraft/AircraftCard.jsx
// Read-only proficiency card for one aircraft (Ext-3 §3.3). No edit/delete — the
// "Manage in Settings ›" label switches the active tab to Settings via onNavigate.
// Stats hours are decimal hours → rendered with decimalHoursToHHMM.
import { decimalHoursToHHMM } from '../../utils/time.js';

// Annunciator-lamp colours reuse the TrafficLight palette.
const STATUS = {
  CURRENT:  { color: '#22C55E', bg: 'bg-[#052E16]', ring: 'shadow-lamp-green' },
  RUSTY:    { color: '#F59E0B', bg: 'bg-[#2D1B00]', ring: 'shadow-lamp-amber' },
  INACTIVE: { color: '#EF4444', bg: 'bg-[#2D0707]', ring: 'shadow-lamp-red'   },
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

// One window of days-between-flights cadence (min / avg / max). `iv` is null when the
// window has fewer than two flights — then every value reads as an em-dash.
function IntervalRow({ label, iv }) {
  const fmt = (n) => (iv ? `${n} d` : '—');
  return (
    <div className="flex items-baseline gap-3 text-xs">
      <span className="text-[#8A9BB0] w-10 shrink-0">{label}</span>
      <span className="font-mono text-[#E8EDF2]">min {fmt(iv?.min)}</span>
      <span className="font-mono text-[#E8EDF2]">avg {fmt(iv?.avg)}</span>
      <span className="font-mono text-[#E8EDF2]">max {fmt(iv?.max)}</span>
    </div>
  );
}

export default function AircraftCard({ aircraft, stats, onNavigate }) {
  const s = STATUS[stats?.status] ?? STATUS.INACTIVE;
  const licenseName = aircraft.aircraftType === 'SEP' ? 'LAPL(A)' : 'SPL (UL-Dreiachs)';
  const noFlights = !stats || stats.daysSinceLastFlight === null || stats.daysSinceLastFlight === undefined;

  return (
    <div className="panel p-4 sm:p-5">
      {/* Heading: tail number (display readout) + name + type → license */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-4">
        <h3 className="font-display text-white font-bold text-lg tracking-[0.12em]">{aircraft.registration}</h3>
        <p className="text-[#8A9BB0] text-xs font-mono">
          {aircraft.aircraftType} <span className="text-accent-amber">→</span> {licenseName}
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
          <div className="mb-4">
            <p className="text-[#8A9BB0] text-xs mb-1">Days between flights</p>
            <div className="space-y-1">
              <IntervalRow label="12m" iv={stats.intervals12m} />
              <IntervalRow label="24m" iv={stats.intervals24m} />
            </div>
          </div>
        </>
      )}

      <span
        role="status"
        aria-label={`Aircraft status: ${badgeLabel(stats ?? { status: 'INACTIVE' })}`}
        className={`lamp text-[11px] rounded-full px-3 py-1 border border-bezel ${s.bg} ${s.ring}`}
        style={{ color: s.color }}
      >
        <span className="lamp-dot" />
        {badgeLabel(stats ?? { status: 'INACTIVE' })}
      </span>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => onNavigate?.('settings')}
          className="text-[#8A9BB0] text-xs hover:text-accent-amber transition-colors"
        >
          Manage in Settings ›
        </button>
      </div>
    </div>
  );
}
