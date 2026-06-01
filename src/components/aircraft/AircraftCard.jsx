// src/components/aircraft/AircraftCard.jsx
// Read-only proficiency row for one aircraft (Ext-3 §3.3, full-width redesign). No
// edit/delete — the "Manage in Settings ›" label switches the active tab to Settings
// via onNavigate. Laid out as a wide instrument row: an identity rail (tail number +
// status lamp) beside a readout area (hours strip + two days-between-flights cadence
// panels). Stats hours are decimal hours → rendered with decimalHoursToHHMM.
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

// A single instrument readout: small label above a mono value (with optional unit).
function Readout({ label, value, unit }) {
  return (
    <div className="min-w-0">
      <p className="text-[#8A9BB0] text-[10px] uppercase tracking-[0.12em] mb-0.5">{label}</p>
      <p className="font-mono text-[#E8EDF2] text-xl leading-none">
        {value}
        {unit && <span className="text-[#8A9BB0] text-xs ml-0.5">{unit}</span>}
      </p>
    </div>
  );
}

// One window of days-between-flights cadence (min / avg / max) in a raised sub-panel.
// `iv` is null when the window has NO flights → every value reads "—". With a single
// flight, min/max show (distance to the window edges) but avg is null → "—".
function CadencePanel({ title, iv }) {
  const cells = [['MIN', iv?.min], ['AVG', iv?.avg], ['MAX', iv?.max]];
  return (
    <div className="panel-raised p-3">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <p className="font-display text-[#E8EDF2] text-xs tracking-[0.1em]">{title}</p>
        <p className="text-[#8A9BB0] text-[10px] font-mono">
          {iv ? `${iv.flights} flt` : 'no data'}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {cells.map(([k, v]) => (
          <div key={k} className="text-center">
            <p className="text-[#8A9BB0] text-[10px] tracking-[0.1em] mb-0.5">{k}</p>
            <p className="font-mono text-[#E8EDF2] text-lg leading-none">
              {v == null ? '—' : <>{v}<span className="text-[#8A9BB0] text-xs ml-0.5">d</span></>}
            </p>
          </div>
        ))}
      </div>
      <p className="text-[#8A9BB0] text-[10px] mt-2 text-center tracking-[0.08em]">days between flights</p>
    </div>
  );
}

export default function AircraftCard({ aircraft, stats, onNavigate }) {
  const s = STATUS[stats?.status] ?? STATUS.INACTIVE;
  const licenseName = aircraft.aircraftType === 'SEP' ? 'LAPL(A)' : 'SPL (UL-Dreiachs)';
  const noFlights = !stats || stats.daysSinceLastFlight === null || stats.daysSinceLastFlight === undefined;

  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-stretch gap-5">

        {/* Identity rail: tail number, name, type → license, status lamp, manage link */}
        <div className="lg:w-56 lg:shrink-0 lg:border-r lg:border-bezel lg:pr-5 flex flex-col">
          <h3 className="font-display text-white font-bold text-2xl tracking-[0.12em]">{aircraft.registration}</h3>
          {aircraft.name && <p className="text-[#8A9BB0] text-sm mt-0.5">{aircraft.name}</p>}
          <p className="text-[#8A9BB0] text-xs font-mono mt-1">
            {aircraft.aircraftType} <span className="text-accent-amber">→</span> {licenseName}
          </p>

          <div className="mt-3">
            <span
              role="status"
              aria-label={`Aircraft status: ${badgeLabel(stats ?? { status: 'INACTIVE' })}`}
              className={`lamp text-[11px] rounded-full px-3 py-1 border border-bezel ${s.bg} ${s.ring}`}
              style={{ color: s.color }}
            >
              <span className="lamp-dot" />
              {badgeLabel(stats ?? { status: 'INACTIVE' })}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate?.('settings')}
            className="text-[#8A9BB0] text-xs hover:text-accent-amber transition-colors mt-4 lg:mt-auto lg:pt-4 self-start"
          >
            Manage in Settings ›
          </button>
        </div>

        {/* Readout area: hours strip + the two cadence panels */}
        <div className="flex-1 min-w-0">
          {noFlights ? (
            <div className="flex items-center h-full min-h-[3rem]">
              <p className="text-[#8A9BB0] text-sm font-mono">No flights recorded</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-x-7 gap-y-3">
                <Readout label="Total"      value={decimalHoursToHHMM(stats.totalHours)} />
                <Readout label="Last 12m"   value={decimalHoursToHHMM(stats.hours12m)} />
                <Readout label="Last 90d"   value={decimalHoursToHHMM(stats.hours90d)} />
                <Readout label="Landings"   value={stats.landingsTotal} />
                <Readout label="Last flight" value={stats.daysSinceLastFlight} unit=" d ago" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <CadencePanel title="LAST 12 MONTHS" iv={stats.intervals12m} />
                <CadencePanel title="LAST 24 MONTHS" iv={stats.intervals24m} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
