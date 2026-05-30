// src/components/layout/AppShell.jsx
// Responsive app shell: header (brand + SyncStatus) + tab content + TabBar.
// On mobile the TabBar is fixed to the bottom; on desktop (>=1024px) it is a left
// sidebar. Each tab is wrapped in its own ErrorBoundary so one broken tab cannot
// crash the others (Section 4.9).
import { useState } from 'react';
import SyncStatus from './SyncStatus.jsx';
import TabBar from './TabBar.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';
import OverviewTab from '../overview/OverviewTab.jsx';
import LogTab from '../log/LogTab.jsx';
import AircraftTab from '../aircraft/AircraftTab.jsx';
import SettingsTab from '../settings/SettingsTab.jsx';

export default function AppShell() {
  const [tab, setTab] = useState('overview');

  return (
    <div className="min-h-screen bg-[#0F1923] lg:flex">
      <TabBar active={tab} onChange={setTab} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Header — brand hidden on desktop (shown in the sidebar instead). */}
        <header className="sticky top-0 z-10 flex items-center justify-between
                           px-4 py-3 border-b border-bezel
                           bg-[#0B131C]/85 backdrop-blur">
          <div className="flex items-center gap-2 lg:invisible">
            <span className="text-accent-amber text-xl" aria-hidden="true">✈</span>
            <span className="font-display font-bold tracking-[0.18em] text-[#E8EDF2] text-sm uppercase">
              Pilot<span className="text-accent-amber">Log</span>
            </span>
          </div>
          <SyncStatus />
        </header>

        {/* Content — extra bottom padding on mobile so the fixed TabBar never overlaps. */}
        <main className="flex-1 overflow-y-auto pb-24 lg:pb-0">
          {tab === 'overview' && (
            <ErrorBoundary key="overview"><OverviewTab /></ErrorBoundary>
          )}
          {tab === 'log' && (
            <ErrorBoundary key="log"><LogTab /></ErrorBoundary>
          )}
          {tab === 'aircraft' && (
            <ErrorBoundary key="aircraft"><AircraftTab onNavigate={setTab} /></ErrorBoundary>
          )}
          {tab === 'settings' && (
            <ErrorBoundary key="settings"><SettingsTab /></ErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
