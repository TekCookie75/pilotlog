// src/components/overview/AnnualSummary.jsx
// One row per year, oldest (derived from the data) through current year (Section 9.4).
// The current-year row is highlighted blue and labelled "★ YTD". Hours as h:mm.
// Props: { rows } — array from useCompliance().annualSummary (decimal hours).
import { decimalHoursToHHMM } from '../../utils/time.js';

const CURRENT_YEAR = new Date().getFullYear();

export default function AnnualSummary({ rows }) {
  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-4 sm:p-5">
      <h3 className="text-white font-semibold mb-4">Annual Summary</h3>

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="text-[#8A9BB0] text-xs uppercase tracking-wide">
              <th className="text-left  font-medium py-2 pr-3">Year</th>
              <th className="text-right font-medium py-2 px-3">Total</th>
              <th className="text-right font-medium py-2 px-3">SEP</th>
              <th className="text-right font-medium py-2 px-3">UL</th>
              <th className="text-right font-medium py-2 px-3">PIC</th>
              <th className="text-right font-medium py-2 px-3">Dual</th>
              <th className="text-right font-medium py-2 pl-3">Ldg.</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {rows.map((r) => {
              const isCurrent = r.year === CURRENT_YEAR;
              return (
                <tr
                  key={r.year}
                  className={`border-t border-[#2A3F52] ${
                    isCurrent ? 'bg-[#3B82F6]/10 text-[#E8EDF2]' : 'text-[#E8EDF2]'
                  }`}
                >
                  <td className={`py-2 pr-3 ${isCurrent ? 'text-[#3B82F6] font-semibold' : ''}`}>
                    {r.year}{isCurrent && <span className="ml-1 text-xs">★ YTD</span>}
                  </td>
                  <td className="py-2 px-3 text-right">{decimalHoursToHHMM(r.totalHours)}</td>
                  <td className="py-2 px-3 text-right">{decimalHoursToHHMM(r.sepHours)}</td>
                  <td className="py-2 px-3 text-right">{decimalHoursToHHMM(r.ulHours)}</td>
                  <td className="py-2 px-3 text-right">{decimalHoursToHHMM(r.picHours)}</td>
                  <td className="py-2 px-3 text-right">{decimalHoursToHHMM(r.dualHours)}</td>
                  <td className="py-2 pl-3 text-right">{r.landings}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
