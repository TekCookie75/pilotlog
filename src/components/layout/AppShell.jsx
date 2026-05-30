// src/components/layout/AppShell.jsx
//
// Phase 1: minimal shell — header with brand + SyncStatus, and a placeholder body.
// The full responsive AppShell (TabBar, tab routing, per-tab ErrorBoundary) is built
// in Phase 3. This is the real shell, not a throwaway App.jsx stub — it grows in place.
import SyncStatus from './SyncStatus.jsx';

export default function AppShell() {
  return (
    <div className="min-h-screen bg-[#0F1923] flex flex-col">
      <header className="flex items-center justify-between px-4 py-3
                         border-b border-[#2A3F52]">
        <div className="flex items-center gap-2">
          <span className="text-xl">✈</span>
          <span className="text-white font-semibold tracking-wide">PilotLog</span>
        </div>
        <SyncStatus />
      </header>

      <main className="flex-1 p-6">
        <p className="text-[#8A9BB0] text-sm font-mono">
          Foundation ready. Tabs arrive in Phase 3.
        </p>
      </main>
    </div>
  );
}
