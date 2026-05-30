// src/components/overview/TrafficLight.jsx
// Legal-currency status as a glass-cockpit annunciator lamp (Section 9.3).
// Props: { status: 'VALID'|'WARNING'|'INVALID', label }.
const STYLES = {
  VALID:   { color: '#22C55E', bg: 'bg-[#052E16]', ring: 'shadow-lamp-green', msg: 'VALID' },
  WARNING: { color: '#F59E0B', bg: 'bg-[#2D1B00]', ring: 'shadow-lamp-amber', msg: 'WARNING — Expiring within 6 months' },
  INVALID: { color: '#EF4444', bg: 'bg-[#2D0707]', ring: 'shadow-lamp-red',   msg: 'INVALID' },
};

export default function TrafficLight({ status, label }) {
  const s = STYLES[status] ?? STYLES.INVALID;
  return (
    <span
      role="status"
      aria-label={`${label ? label + ': ' : ''}${s.msg}`}
      className={`lamp text-[11px] rounded-full px-3 py-1 border border-bezel ${s.bg} ${s.ring}`}
      style={{ color: s.color }}
    >
      <span className="lamp-dot" />
      <span>{s.msg}</span>
    </span>
  );
}
