// src/components/settings/SettingsTab.jsx
// Settings tab (Sections 11, 21.9). Aircraft / Airport / License management, the
// Connection card (Sync mode only), the Data Management export/import card (BOTH modes
// — JSON backup/restore of the local DB works regardless of sync), and the mode switcher.
import { useMode } from '../../mode/ModeContext.jsx';
import AircraftSettings from './AircraftSettings.jsx';
import PilotSettings from './PilotSettings.jsx';
import AirportSettings from './AirportSettings.jsx';
import LicenseSettings from './LicenseSettings.jsx';
import ConnectionSettings from './ConnectionSettings.jsx'; // Mode 1 (Sync)
import DataManagement from './DataManagement.jsx';          // Mode 2 (Local)
import ModeSwitchCard from './ModeSwitchCard.jsx';

export default function SettingsTab() {
  const { mode, MODES } = useMode();

  return (
    <div className="p-4 space-y-6 max-w-3xl mx-auto reveal-stagger">
      <AircraftSettings />
      <PilotSettings />
      <AirportSettings />
      <LicenseSettings />

      {/* Connection is Sync-only; Data Management (export/import) is available in BOTH modes. */}
      {mode === MODES.SYNC && <ConnectionSettings />}
      <DataManagement />

      <ModeSwitchCard />
    </div>
  );
}
