// src/components/aircraft/AircraftTab.jsx
// Read-only aircraft proficiency dashboard (Ext-3 §3.4). One AircraftCard per aircraft,
// sorted alphabetically by registration (useSettings().aircraft is already so sorted).
import { useSettings } from '../../hooks/useSettings.js';
import { useAircraftStats } from '../../hooks/useAircraftStats.js';
import AircraftCard from './AircraftCard.jsx';

export default function AircraftTab({ onNavigate }) {
  const { aircraft, loading: acLoading } = useSettings();
  const { stats, loading: statsLoading } = useAircraftStats();

  if (acLoading || statsLoading) {
    return (
      <div className="p-6">
        <p className="text-[#8A9BB0] text-sm font-mono">Loading aircraft…</p>
      </div>
    );
  }

  if (aircraft.length === 0) {
    return (
      <div className="p-4 max-w-4xl mx-auto">
        <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-8 text-center">
          <p className="text-[#E8EDF2] font-medium">No aircraft registered yet.</p>
          <p className="text-[#8A9BB0] text-sm mt-1">Add aircraft in Settings → Aircraft.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="grid gap-4 sm:grid-cols-2">
        {aircraft.map((ac) => (
          <AircraftCard key={ac._id} aircraft={ac} stats={stats[ac._id]} onNavigate={onNavigate} />
        ))}
      </div>
    </div>
  );
}
