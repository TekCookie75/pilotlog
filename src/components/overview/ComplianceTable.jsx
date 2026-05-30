// src/components/overview/ComplianceTable.jsx
// Per-requirement compliance table for one license (Section 9.2).
// Props: { title, legalBasis, rows, status, licenseColor }
// Each row: { label, value24, min, value18, unit, pass }.
import TrafficLight from './TrafficLight.jsx';
import PracticeIndicator from './PracticeIndicator.jsx';

// Hour values display with up to one decimal and a 'h' suffix, trailing ".0" dropped
// (e.g. "8.5 h", "12 h"); counts render as plain integers.
function fmt(value, unit) {
  if (unit !== 'h') return `${value}`;
  return `${Number(value.toFixed(1))} h`;
}

export default function ComplianceTable({ title, legalBasis, rows, status, licenseColor, practice }) {
  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: licenseColor }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h3 className="text-white font-semibold leading-tight truncate">{title}</h3>
            <p className="text-[#8A9BB0] text-xs font-mono">{legalBasis}</p>
          </div>
        </div>
        <TrafficLight status={status} label={title} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-[#8A9BB0] text-xs uppercase tracking-wide">
              <th className="text-left font-medium py-2 pr-3">Requirement</th>
              <th className="text-right font-medium py-2 px-3">24 mo</th>
              <th className="text-right font-medium py-2 px-3">Min</th>
              <th className="text-right font-medium py-2 px-3">18 mo</th>
              <th className="text-center font-medium py-2 pl-3">Status</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-[#2A3F52]">
                <td className="py-2 pr-3 text-[#E8EDF2] font-sans">{r.label}</td>
                <td className="py-2 px-3 text-right text-[#E8EDF2]">{fmt(r.value24, r.unit)}</td>
                <td className="py-2 px-3 text-right text-[#8A9BB0]">{fmt(r.min, r.unit)}</td>
                <td className="py-2 px-3 text-right text-[#8A9BB0]">{fmt(r.value18, r.unit)}</td>
                <td className="py-2 pl-3 text-center">
                  {r.pass
                    ? <span className="text-[#22C55E]" aria-label="pass">✓</span>
                    : <span className="text-[#EF4444]" aria-label="fail">✗</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {practice && (
        <div className="mt-4 pt-3 border-t border-[#2A3F52] flex items-start justify-between gap-3">
          <span className="text-[#8A9BB0] text-[11px] font-semibold uppercase tracking-wider pt-1">
            Flight Practice
          </span>
          <PracticeIndicator {...practice} />
        </div>
      )}
    </div>
  );
}
