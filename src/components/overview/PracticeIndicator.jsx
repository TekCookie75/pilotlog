// src/components/overview/PracticeIndicator.jsx
// Personal flight-practice indicator (Ext-2 §2.4). NOT a legal check — sits below the
// legal TrafficLight in each license card. Visually smaller than TrafficLight (smaller
// font, less padding) so both fit in the same column.
//
// Props: { status:'GOOD'|'FAIR'|'LOW', hoursLast12m, targetHours, daysSinceLastFlight, currentDays }
// Badge colours reuse TrafficLight's palette.
import { decimalHoursToHHMM } from '../../utils/time.js';

const STYLES = {
  GOOD: { color: '#22C55E', bg: 'bg-[#052E16]', ring: 'shadow-lamp-green', label: 'PROFICIENT' },
  FAIR: { color: '#F59E0B', bg: 'bg-[#2D1B00]', ring: 'shadow-lamp-amber', label: 'FAIR' },
  LOW:  { color: '#EF4444', bg: 'bg-[#2D0707]', ring: 'shadow-lamp-red',   label: 'LOW ACTIVITY' },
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
        className={`lamp text-[10px] rounded-full px-2.5 py-0.5 border border-bezel ${s.bg} ${s.ring}`}
        style={{ color: s.color }}
      >
        <span className="lamp-dot" />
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
