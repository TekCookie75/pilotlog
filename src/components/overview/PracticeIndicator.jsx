// src/components/overview/PracticeIndicator.jsx
// Personal flight-practice indicator (Ext-2 §2.4). NOT a legal check — sits below the
// legal TrafficLight in each license card. Visually smaller than TrafficLight (smaller
// font, less padding) so both fit in the same column.
//
// Props: { status:'GOOD'|'FAIR'|'LOW', hoursLast12m, targetHours, daysSinceLastFlight, currentDays }
// Badge colours reuse TrafficLight's palette.
import { decimalHoursToHHMM } from '../../utils/time.js';

const STYLES = {
  GOOD: { bg: 'bg-[#052E16]', text: 'text-[#22C55E]', dot: 'bg-[#22C55E]', label: 'PROFICIENT' },
  FAIR: { bg: 'bg-[#2D1B00]', text: 'text-[#F59E0B]', dot: 'bg-[#F59E0B]', label: 'FAIR' },
  LOW:  { bg: 'bg-[#2D0707]', text: 'text-[#EF4444]', dot: 'bg-[#EF4444]', label: 'LOW ACTIVITY' },
};

export default function PracticeIndicator({
  status, hoursLast12m, targetHours, daysSinceLastFlight, currentDays,
}) {
  const s = STYLES[status] ?? STYLES.LOW;
  const neverFlown = daysSinceLastFlight === null || daysSinceLastFlight === undefined;

  // Recency line appears when the last relevant flight is older than the CURRENT
  // threshold, or whenever activity is LOW (Ext-2 §2.4).
  const showRecency = status === 'LOW'
    || (!neverFlown && currentDays != null && daysSinceLastFlight > currentDays);

  return (
    <div className="flex flex-col items-end gap-1">
      <span
        role="status"
        aria-label={`Flight practice: ${s.label}`}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5
                    text-[11px] font-mono font-semibold ${s.bg} ${s.text}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
        {s.label}
      </span>

      <p className="text-[#8A9BB0] text-[11px] font-mono text-right">
        {decimalHoursToHHMM(hoursLast12m)} of {targetHours}h in last 12 months
      </p>

      {showRecency && (
        <p className="text-[#8A9BB0] text-[11px] font-mono text-right">
          {neverFlown
            ? 'No relevant flights recorded'
            : `Last flight: ${daysSinceLastFlight} days ago`}
        </p>
      )}
    </div>
  );
}
