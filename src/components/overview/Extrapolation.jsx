// src/components/overview/Extrapolation.jsx
// Current-year projection card (Section 9.5).
// Props: { data } — useCompliance().extrapolation:
//   { year, hoursYTD, landingsYTD, daysElapsed, dailyRateHours,
//     projectedHours, projectedLandings }
import { decimalHoursToHHMM } from '../../utils/time.js';

function Stat({ label, value, sub }) {
  return (
    <div>
      <p className="text-[#8A9BB0] text-xs uppercase tracking-wide">{label}</p>
      <p className="text-[#E8EDF2] font-mono text-lg">{value}</p>
      {sub && <p className="text-[#8A9BB0] text-xs font-mono">{sub}</p>}
    </div>
  );
}

export default function Extrapolation({ data }) {
  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-4 sm:p-5">
      <h3 className="text-white font-semibold mb-1">Current Year Extrapolation</h3>
      <p className="text-[#8A9BB0] text-xs font-mono mb-4">
        {data.year} · {data.daysElapsed} days elapsed
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-5">
        <Stat label="Hours YTD"   value={decimalHoursToHHMM(data.hoursYTD)} />
        <Stat label="Landings YTD" value={data.landingsYTD} />
        <Stat label="Daily Rate"  value={`${decimalHoursToHHMM(data.dailyRateHours)}/d`} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-[#0F1923] border border-[#2A3F52] rounded-lg p-4 text-center">
          <p className="text-[#8A9BB0] text-xs uppercase tracking-wide mb-1">Projected Hours/yr</p>
          <p className="text-[#3B82F6] font-mono text-3xl font-semibold">{data.projectedHours}</p>
        </div>
        <div className="bg-[#0F1923] border border-[#2A3F52] rounded-lg p-4 text-center">
          <p className="text-[#8A9BB0] text-xs uppercase tracking-wide mb-1">Projected Landings/yr</p>
          <p className="text-[#3B82F6] font-mono text-3xl font-semibold">{data.projectedLandings}</p>
        </div>
      </div>
    </div>
  );
}
