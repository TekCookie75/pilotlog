// src/components/log/FlightRow.jsx
// A single flight row. Less-critical columns are hidden below the `sm` breakpoint
// (the table scrolls horizontally), keeping Date/Aircraft/Route/Dur/Ldg/Actions
// always visible (Section 10.3).
import { Pencil, Trash2 } from 'lucide-react';
import { minutesToHHMM } from '../../utils/time.js';

// Zero durations render as an em dash (Section 10.3).
const dash = (min) => (min > 0 ? minutesToHHMM(min) : '—');

function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

export default function FlightRow({ flight: f, aircraftName, pilotMap, onEdit, onDelete }) {
  // Resolve crew _ids to names; a deleted pilot (id no longer in the map) shows "?".
  const crew = (f.pilotIds ?? []).map((id) => pilotMap?.get(id) ?? '?').join(', ');
  return (
    <tr className="border-t border-[#2A3F52] text-[#E8EDF2]">
      <td className="py-2 px-2 whitespace-nowrap font-mono">{formatDate(f.date)}</td>
      <td className="py-2 px-2 whitespace-nowrap">
        <span className="font-mono text-[#E8EDF2]">{f.registration || '—'}</span>
        {aircraftName && <span className="text-[#8A9BB0] text-xs ml-1">{aircraftName}</span>}
      </td>
      <td className="py-2 px-2 whitespace-nowrap font-mono">
        {f.departureIcao || '—'}<span className="text-[#8A9BB0]"> – </span>{f.destinationIcao || '—'}
      </td>
      <td className="py-2 px-2 whitespace-nowrap font-mono hidden sm:table-cell">{f.departureTime || '—'}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono hidden sm:table-cell">{f.landingTime || '—'}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right">{minutesToHHMM(f.durationMinutes)}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right">{f.landings}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right hidden sm:table-cell bg-[#60A5FA]/5">{dash(f.sepMinutes)}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right hidden sm:table-cell bg-[#34D399]/5">{dash(f.ulMinutes)}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right hidden sm:table-cell bg-[#F59E0B]/5">{dash(f.picMinutes)}</td>
      <td className="py-2 px-2 whitespace-nowrap font-mono text-right hidden sm:table-cell bg-[#F59E0B]/5">{dash(f.dualMinutes)}</td>
      <td className="py-2 px-2 text-center hidden sm:table-cell">{f.isUPF ? '✓' : ''}</td>
      {/* Notes: break ONLY where the user typed a newline — `whitespace-pre` keeps the
          exact line breaks (no width-driven auto-wrap). Bounded + horizontally
          scrollable so a long single line can't blow out the table width. */}
      <td className="py-2 px-2 align-top hidden md:table-cell">
        <div className="max-w-[20rem] overflow-x-auto whitespace-pre text-[#8A9BB0] text-xs">{f.notes}</div>
      </td>
      <td className="py-2 px-2 text-[#E8EDF2] text-xs max-w-[12rem] truncate hidden sm:table-cell" title={crew}>{crew || '—'}</td>
      <td className="py-2 px-2 text-[#8A9BB0] text-xs max-w-[10rem] truncate hidden sm:table-cell" title={f.passengers}>{f.passengers || '—'}</td>
      <td className="py-2 px-2 whitespace-nowrap text-right">
        <button onClick={() => onEdit(f)} aria-label="Edit flight"
                className="p-1.5 text-[#8A9BB0] hover:text-accent-amber transition-colors">
          <Pencil size={16} aria-hidden="true" />
        </button>
        <button onClick={() => onDelete(f)} aria-label="Delete flight"
                className="p-1.5 text-[#8A9BB0] hover:text-[#EF4444] transition-colors">
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
}
