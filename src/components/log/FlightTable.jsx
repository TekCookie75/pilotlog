// src/components/log/FlightTable.jsx
// Per-year flight table with a pinned TOTALS row (Sections 10.3, 10.4). Column
// header tints: SEP blue, UL green, PIC/Dual amber. Less-critical columns hide
// below `sm` and the table scrolls horizontally.
import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import FlightRow from './FlightRow.jsx';
import { minutesToHHMM } from '../../utils/time.js';
import { pilotFullName } from '../../utils/format.js';

const th = 'py-2 px-2 font-medium text-[#8A9BB0] text-xs uppercase tracking-wide whitespace-nowrap';

export default function FlightTable({ flights, aircraft, pilots = [], onAdd, onEdit, onDelete }) {
  // id -> name lookup for the aircraft column (registration is denormalised on the flight).
  const nameById = useMemo(() => {
    const m = {};
    for (const a of aircraft) m[a._id] = a.name;
    return m;
  }, [aircraft]);

  // id -> "firstName lastName" for the Crew column. A deleted pilot whose _id no longer
  // resolves renders as "?" in FlightRow — no crash, no hard FK constraint.
  const pilotMap = useMemo(
    () => new Map(pilots.map((p) => [p._id, pilotFullName(p)])),
    [pilots]
  );

  const totals = useMemo(() => flights.reduce((t, f) => ({
    duration: t.duration + f.durationMinutes,
    landings: t.landings + f.landings,
    sep:      t.sep + f.sepMinutes,
    ul:       t.ul + f.ulMinutes,
    pic:      t.pic + f.picMinutes,
    dual:     t.dual + f.dualMinutes,
    upf:      t.upf + (f.isUPF ? 1 : 0),
  }), { duration: 0, landings: 0, sep: 0, ul: 0, pic: 0, dual: 0, upf: 0 }), [flights]);

  const tdNum = 'py-2 px-2 font-mono text-right text-[#E8EDF2]';

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl">
      <div className="flex items-center justify-between p-3 border-b border-[#2A3F52]">
        <h3 className="text-white font-semibold">Flights</h3>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3B82F6]
                     hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={16} aria-hidden="true" /> Add Flight
        </button>
      </div>

      {flights.length === 0 ? (
        <p className="text-[#8A9BB0] text-sm font-mono p-6 text-center">
          No flights for this year yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left">
                <th className={th}>Date</th>
                <th className={th}>Aircraft</th>
                <th className={th}>Route</th>
                <th className={`${th} hidden sm:table-cell`}>Start</th>
                <th className={`${th} hidden sm:table-cell`}>Land</th>
                <th className={`${th} text-right`}>Dur.</th>
                <th className={`${th} text-right`}>Ldg.</th>
                <th className={`${th} text-right hidden sm:table-cell bg-[#60A5FA]/10`}>SEP</th>
                <th className={`${th} text-right hidden sm:table-cell bg-[#34D399]/10`}>UL</th>
                <th className={`${th} text-right hidden sm:table-cell bg-[#F59E0B]/10`}>PIC</th>
                <th className={`${th} text-right hidden sm:table-cell bg-[#F59E0B]/10`}>Dual</th>
                <th className={`${th} text-center hidden sm:table-cell`}>ÜPF</th>
                <th className={`${th} hidden md:table-cell`}>Notes</th>
                <th className={`${th} hidden sm:table-cell`}>Crew</th>
                <th className={`${th} hidden sm:table-cell`}>PAX</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {flights.map((f) => (
                <FlightRow
                  key={f._id}
                  flight={f}
                  aircraftName={nameById[f.aircraftId]}
                  pilotMap={pilotMap}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#2A3F52] text-[#E8EDF2] font-semibold bg-[#0F1923]/40">
                <td className="py-2 px-2" colSpan={3}>TOTALS</td>
                <td className="hidden sm:table-cell" />
                <td className="hidden sm:table-cell" />
                <td className={tdNum}>{minutesToHHMM(totals.duration)}</td>
                <td className={tdNum}>{totals.landings}</td>
                <td className={`${tdNum} hidden sm:table-cell`}>{minutesToHHMM(totals.sep)}</td>
                <td className={`${tdNum} hidden sm:table-cell`}>{minutesToHHMM(totals.ul)}</td>
                <td className={`${tdNum} hidden sm:table-cell`}>{minutesToHHMM(totals.pic)}</td>
                <td className={`${tdNum} hidden sm:table-cell`}>{minutesToHHMM(totals.dual)}</td>
                <td className="py-2 px-2 text-center font-mono hidden sm:table-cell">{totals.upf}</td>
                <td className="hidden md:table-cell" />
                <td className="hidden sm:table-cell" />
                <td className="hidden sm:table-cell" />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
