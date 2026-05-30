// src/components/settings/ConnectionSettings.jsx
// Sync-mode connection card (Section 11.4): CouchDB URL, Test, Reconnect, Sign Out.
// The URL field reads/writes ONLY localStorage (getCouchDbUrl/setCouchDbUrl). There is
// no hardcoded fallback in the UI — the placeholder is a hint, not a value.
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
  const [url, setUrl] = useState(getCouchDbUrl());
  const [test, setTest] = useState(null); // { type:'success'|'error', msg }

  function persist() {
    setCouchDbUrl(url.trim());
  }

  async function handleTest() {
    setTest({ type: 'pending', msg: 'Testing…' });
    const endpoint = sessionEndpoint(url.trim());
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
    persist();
    stopSync();
    reconnect();
    setTest({ type: 'success', msg: 'Reconnecting…' });
  }

  async function handleSignOut() {
    persist();
    await logout();   // DELETE /_session + clears auth state (gate shows LoginScreen)
    stopSync();
  }

  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white ' +
    'font-mono text-sm focus:outline-none focus:border-[#3B82F6] transition-colors w-full';

  return (
    <div className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl p-6">
      <h3 className="text-white font-semibold mb-1">Connection</h3>
      <p className="text-[#8A9BB0] text-sm mb-4">
        CouchDB server for sync. Changing the URL takes effect on the next reconnect.
      </p>

      <label className="flex flex-col gap-1 mb-4">
        <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">CouchDB URL</span>
        <input
          type="text"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputCls}
          placeholder="http://localhost:5984/pilotlog"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onBlur={persist}
        />
      </label>

      <div className="flex flex-wrap gap-3">
        <button onClick={handleTest}
                className="px-4 py-2 bg-[#2A3F52] hover:bg-[#344f66] text-white rounded-lg text-sm font-medium transition-colors">
          Test Connection
        </button>
        <button onClick={handleReconnect}
                className="px-4 py-2 bg-[#3B82F6] hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors">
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
