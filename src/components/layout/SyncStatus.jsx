// src/components/layout/SyncStatus.jsx
// No prop — syncState comes from ModeContext. Render as: <SyncStatus /> (Section 21.6).
// Styled as an annunciator lamp: a glowing instrument indicator + Chakra-Petch label.
import { useMode } from '../../mode/ModeContext.jsx';

function Lamp({ color, label, live }) {
  return (
    <div className={`lamp ${live ? 'lamp-live' : ''} text-[11px]`} style={{ color }}>
      <span className="lamp-dot" />
      <span className="text-[#8A9BB0]">{label}</span>
    </div>
  );
}

export default function SyncStatus() {
  const { mode, MODES, syncState } = useMode();

  // Local mode: static indicator — no sync activity to show.
  if (mode === MODES.LOCAL) {
    return <Lamp color="#8A9BB0" label="Local" />;
  }

  // Sync mode: dynamic indicator (syncing / idle / error / denied).
  const states = {
    syncing: { color: '#22C55E', label: 'Syncing', live: true },
    idle:    { color: '#22C55E', label: 'In sync', live: false },
    error:   { color: '#EF4444', label: 'Error',   live: false },
    denied:  { color: '#F59E0B', label: 'Auth',    live: false },
  };
  const s = states[syncState] ?? states.idle;
  return <Lamp color={s.color} label={s.label} live={s.live} />;
}
