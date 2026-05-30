// src/components/overview/TrafficLight.jsx
// Large status badge (Section 9.3). Props: { status: 'VALID'|'WARNING'|'INVALID', label }.
const STYLES = {
  VALID:   { bg: 'bg-[#052E16]', text: 'text-[#22C55E]', dot: 'bg-[#22C55E]', msg: 'VALID' },
  WARNING: { bg: 'bg-[#2D1B00]', text: 'text-[#F59E0B]', dot: 'bg-[#F59E0B]', msg: 'WARNING — Expiring within 6 months' },
  INVALID: { bg: 'bg-[#2D0707]', text: 'text-[#EF4444]', dot: 'bg-[#EF4444]', msg: 'INVALID' },
};

export default function TrafficLight({ status, label }) {
  const s = STYLES[status] ?? STYLES.INVALID;
  return (
    <span
      role="status"
      aria-label={`${label ? label + ': ' : ''}${s.msg}`}
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1
                  text-xs font-mono font-semibold ${s.bg} ${s.text}`}
    >
      <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.msg}
    </span>
  );
}
