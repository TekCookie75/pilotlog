// src/components/settings/ModeSwitchCard.jsx
// Lets the user change mode at any time, with a confirmation step (Section 21.10).
import { useState } from 'react';
import { useMode } from '../../mode/ModeContext.jsx';

export default function ModeSwitchCard() {
  const { mode, selectMode, MODES } = useMode();
  const [confirm, setConfirm] = useState(false);

  const otherMode  = mode === MODES.SYNC ? MODES.LOCAL : MODES.SYNC;
  const otherLabel = mode === MODES.SYNC ? 'Local Only' : 'Sync Mode';

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-6">
      <h3 className="text-white font-semibold mb-1">Mode</h3>
      <p className="text-[#8A9BB0] text-sm mb-4">
        Currently: <span className="text-white font-mono">
          {mode === MODES.SYNC ? 'Sync Mode' : 'Local Only'}
        </span>
      </p>

      {!confirm ? (
        <button
          onClick={() => setConfirm(true)}
          className="text-[#8A9BB0] text-sm hover:text-white underline underline-offset-2 transition-colors"
        >
          Switch to {otherLabel}
        </button>
      ) : (
        <div className="space-y-2">
          <p className="text-[#F59E0B] text-sm">
            {otherMode === MODES.LOCAL
              ? 'Sync will stop. Local data is kept. You can re-enable sync at any time.'
              : 'You will be prompted to log in to CouchDB. Local data is kept.'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => { selectMode(otherMode); setConfirm(false); }}
              className="px-4 py-2 bg-[#F59E0B] text-black rounded-lg text-sm font-medium"
            >
              Confirm switch
            </button>
            <button
              onClick={() => setConfirm(false)}
              className="px-4 py-2 bg-[#2A3F52] text-white rounded-lg text-sm font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
