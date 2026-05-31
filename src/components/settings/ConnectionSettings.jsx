// src/components/settings/ConnectionSettings.jsx
// Sync-mode connection card (Section 11.4): CouchDB URL (read-only), Test, Reconnect,
// Sign Out. The URL is set once at first login and is NOT editable here. To change it,
// Sign Out — which clears the stored URL so the next login can enter a fresh one.
import { useState } from 'react';
import { getCouchDbUrl, setCouchDbUrl, stopSync } from '../../db/pouchdb.js';
import { useMode } from '../../mode/ModeContext.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';

// _session lives at the server root, while the configured URL includes the db path.
function sessionEndpoint(url) {
  try { return `${new URL(url).origin}/_session`; } catch { return null; }
}

export default function ConnectionSettings() {
  const { reconnect } = useMode();
  const { logout } = useAuth();
  const url = getCouchDbUrl();              // fixed — set at first login, read-only here
  const [test, setTest] = useState(null);   // { type:'success'|'error'|'pending', msg }

  async function handleTest() {
    setTest({ type: 'pending', msg: 'Testing…' });
    const endpoint = sessionEndpoint(url);
    if (!endpoint) {
      setTest({ type: 'error', msg: 'Invalid URL' });
      return;
    }
    try {
      const res = await fetch(endpoint, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTest({
        type: 'success',
        msg: data?.userCtx?.name ? `Connected as ${data.userCtx.name}` : 'Reachable (not logged in)',
      });
    } catch (e) {
      setTest({ type: 'error', msg: `Unreachable — ${e.message}` });
    }
  }

  function handleReconnect() {
    stopSync();
    reconnect();
    setTest({ type: 'success', msg: 'Reconnecting…' });
  }

  async function handleSignOut() {
    // Reset path for a wrong URL: clear it so the next login can set a new one.
    setCouchDbUrl('');
    await logout();   // DELETE /_session + clears auth state (gate shows LoginScreen)
    stopSync();
  }

  return (
    <div className="panel p-6">
      <h3 className="font-display text-white font-semibold mb-1">Connection</h3>
      <p className="text-[#8A9BB0] text-sm mb-4">
        CouchDB server for sync. The URL was set at first login and can't be changed here —
        <span className="text-[#E8EDF2]"> Sign Out</span> to enter a different one.
      </p>

      <div className="flex flex-col gap-1 mb-4">
        <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">CouchDB URL</span>
        <div className="bg-[#0F1923]/60 border border-dashed border-[#2A3F52] rounded-lg px-3 py-2
                        font-mono text-sm text-[#E8EDF2] break-all" aria-readonly="true">
          {url || '— not set —'}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={handleTest}
                className="px-4 py-2 bg-[#2A3F52] hover:bg-[#344f66] text-white rounded-lg text-sm font-medium transition-colors">
          Test Connection
        </button>
        <button onClick={handleReconnect}
                className="px-4 py-2 btn-amber rounded-lg text-sm font-medium transition-colors">
          Reconnect
        </button>
        <button onClick={handleSignOut}
                className="px-4 py-2 bg-[#2D0707] hover:bg-[#3a0a0a] text-[#EF4444] rounded-lg text-sm font-medium transition-colors">
          Sign Out
        </button>
      </div>

      {test && (
        <p className={`mt-4 text-sm font-mono ${
          test.type === 'success' ? 'text-[#22C55E]'
          : test.type === 'error' ? 'text-[#EF4444]' : 'text-[#8A9BB0]'
        }`}>
          {test.type === 'success' ? '✓' : test.type === 'error' ? '✗' : '…'}  {test.msg}
        </p>
      )}
    </div>
  );
}
