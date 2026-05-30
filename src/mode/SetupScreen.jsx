// src/mode/SetupScreen.jsx
// Full-screen first-run screen. Shown exactly once — never again once a mode is
// persisted (Section 21.4).
import { useMode } from './ModeContext.jsx';

export default function SetupScreen() {
  const { selectMode, MODES } = useMode();

  return (
    <div className="min-h-screen bg-[#0F1923] flex flex-col
                    items-center justify-center p-8 gap-8">

      <div className="text-center">
        <p className="text-5xl mb-4">✈</p>
        <h1 className="text-white text-2xl font-bold tracking-wide">PilotLog</h1>
        <p className="text-[#8A9BB0] text-sm mt-2">How would you like to use the app?</p>
      </div>

      {/* Local mode card */}
      <button
        onClick={() => selectMode(MODES.LOCAL)}
        className="w-full max-w-sm bg-[#1C2B3A] border border-[#2A3F52]
                   rounded-xl p-6 text-left hover:border-[#3B82F6]
                   transition-colors group"
      >
        <div className="text-2xl mb-3">📱</div>
        <h2 className="text-white font-semibold text-lg">Local Only</h2>
        <p className="text-[#8A9BB0] text-sm mt-1">
          Data stays on this device. No server needed.
          Export and import via file to move data between devices.
        </p>
        <p className="text-[#3B82F6] text-xs mt-3 font-mono">
          No login required · Works fully offline
        </p>
      </button>

      {/* Sync mode card */}
      <button
        onClick={() => selectMode(MODES.SYNC)}
        className="w-full max-w-sm bg-[#1C2B3A] border border-[#2A3F52]
                   rounded-xl p-6 text-left hover:border-[#3B82F6]
                   transition-colors group"
      >
        <div className="text-2xl mb-3">🔄</div>
        <h2 className="text-white font-semibold text-lg">Sync Mode</h2>
        <p className="text-[#8A9BB0] text-sm mt-1">
          Connects to a self-hosted CouchDB server. Automatic
          sync across iPhone, iPad, and MacBook.
        </p>
        <p className="text-[#3B82F6] text-xs mt-3 font-mono">
          Requires CouchDB in Docker on MacBook
        </p>
      </button>

      <p className="text-[#8A9BB0] text-xs text-center max-w-xs">
        This choice can be changed at any time in Settings
      </p>
    </div>
  );
}
