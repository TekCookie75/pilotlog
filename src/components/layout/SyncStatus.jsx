// src/components/layout/SyncStatus.jsx
// No prop — syncState comes from ModeContext. Render as: <SyncStatus /> (Section 21.6).
import { useMode } from '../../mode/ModeContext.jsx';

export default function SyncStatus() {
  const { mode, MODES, syncState } = useMode();

  // Local mode: static indicator — no sync activity to show.
  if (mode === MODES.LOCAL) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[#8A9BB0]" />
        <span className="text-[#8A9BB0] text-xs font-mono">Local</span>
      </div>
    );
  }

  // Sync mode: dynamic indicator (syncing / idle / error / denied).
  const states = {
    syncing: { color: 'bg-[#22C55E] animate-pulse', label: 'Syncing' },
    idle:    { color: 'bg-[#22C55E]',               label: 'In sync' },
    error:   { color: 'bg-[#EF4444]',               label: 'Error'   },
    denied:  { color: 'bg-[#F59E0B]',               label: 'Auth'    },
  };
  const s = states[syncState] ?? states.idle;

  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${s.color}`} />
      <span className="text-[#8A9BB0] text-xs font-mono">{s.label}</span>
    </div>
  );
}
