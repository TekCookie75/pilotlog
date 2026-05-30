// src/components/settings/SettingsTab.jsx
// Settings tab (Section 11). Aircraft / Airport / License management.
//
// Phase 9 adds the mode-conditional data panel here:
//   {mode === MODES.SYNC ? <ConnectionSettings /> : <DataManagement />}
//   <ModeSwitchCard />
// For now only the three CRUD sections are rendered.
import AircraftSettings from './AircraftSettings.jsx';
import AirportSettings from './AirportSettings.jsx';
import LicenseSettings from './LicenseSettings.jsx';

export default function SettingsTab() {
  return (
    <div className="p-4 space-y-6 max-w-3xl mx-auto">
      <AircraftSettings />
      <AirportSettings />
      <LicenseSettings />
    </div>
  );
}
