// src/auth/LoginScreen.jsx
// Full-screen centred login form (Section 5.1, 8.4).
//
// CRITICAL: this must be a real HTML <form> with a genuine submit event and proper
// autocomplete attributes so Safari recognises it as a credential form and offers to
// save to iCloud Keychain.
import { useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useMode } from '../mode/ModeContext.jsx';
import { getCouchDbUrl, setCouchDbUrl, stopSync } from '../db/pouchdb.js';

export default function LoginScreen() {
  const { login, logout } = useAuth();
  const { selectMode, MODES } = useMode();
  const [url, setUrl]       = useState(getCouchDbUrl()); // the CouchDB server URL (host:port)
  // Whether a URL was ALREADY stored when this screen mounted. Captured once so a failed
  // first-login attempt (which persists the URL) doesn't lock the field mid-session —
  // the lock only applies on subsequent visits. Reset paths: Sign Out (Settings), or the
  // "Edit" link below (needed since Settings is unreachable if login never succeeds).
  const [urlLocked, setUrlLocked] = useState(() => getCouchDbUrl().trim() !== '');
  const [error, setError]   = useState(null);
  const [busy, setBusy]     = useState(false);

  // Editing the URL means the session tied to the OLD server is no longer relevant —
  // clear it server-side (DELETE /_session against the old origin, before it changes)
  // and cancel any in-flight replication, so no stale credential/session survives the switch.
  async function handleEdit() {
    await logout();
    stopSync();
    setUrlLocked(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    // Persist the server URL to the PWA store BEFORE authenticating — login() and sync
    // both read it from there (localStorage). It is not a credential.
    setCouchDbUrl(url.trim());
    // Read credentials straight off the form — they never live in React state.
    const form = e.currentTarget;
    const name     = form.username.value;
    const password = form.password.value;
    try {
      await login(name, password);
      // On success the gate in App.jsx swaps LoginScreen for AppShell.
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2.5 ' +
    'text-white font-mono text-sm focus:outline-none focus:border-accent-amber transition-colors';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <div className="text-center mb-8">
        <p className="text-5xl mb-4 text-accent-amber drop-shadow-[0_0_18px_rgba(255,176,0,0.45)]">✈</p>
        <h1 className="font-display text-2xl font-bold tracking-[0.2em] uppercase text-[#E8EDF2]">
          Pilot<span className="text-accent-amber">Log</span>
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm panel-raised
                   rounded-xl p-6 flex flex-col gap-4"
      >
        <label className="flex flex-col gap-1">
          <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">CouchDB URL</span>
          {urlLocked ? (
            <>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-[#0F1923]/60 border border-dashed border-[#2A3F52] rounded-lg px-3 py-2.5
                                font-mono text-sm text-[#E8EDF2] break-all" aria-readonly="true">
                  {url}
                </div>
                <button
                  type="button"
                  onClick={handleEdit}
                  className="text-[#8A9BB0] text-xs hover:text-accent-amber underline underline-offset-2 transition-colors shrink-0"
                >
                  Edit
                </button>
              </div>
              <span className="text-[#8A9BB0] text-[10px] font-mono">
                Set at first login. Sign out (Settings) or Edit to change it.
              </span>
            </>
          ) : (
            <>
              <input
                type="text"
                name="couchdbUrl"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                placeholder="http://macbook.local:5984/pilotlog"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className={inputCls}
              />
              <span className="text-[#8A9BB0] text-[10px] font-mono">Server address incl. port and database path.</span>
            </>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">Username</span>
          <input
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            className="bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2.5
                       text-white font-mono text-sm focus:outline-none
                       focus:border-accent-amber transition-colors"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">Password</span>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            className="bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2.5
                       text-white font-mono text-sm focus:outline-none
                       focus:border-accent-amber transition-colors"
          />
        </label>

        {error && (
          <p className="text-[#EF4444] text-sm font-mono" role="alert">
            ✗ {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 px-4 py-2.5 btn-amber disabled:opacity-50 rounded-lg text-sm font-medium transition-colors"
        >
          {busy ? 'Connecting…' : 'Connect'}
        </button>
      </form>

      <p className="text-[#8A9BB0] text-xs text-center max-w-xs mt-4">
        Credentials managed by iCloud Keychain — never stored in the app.
      </p>

      {/* Escape hatch: switch to Local mode without a valid login. Sits OUTSIDE the
          form so it never interferes with Safari's Keychain submit. Sync can be
          re-enabled later from Settings → Mode. */}
      <button
        type="button"
        onClick={() => selectMode(MODES.LOCAL)}
        className="mt-5 text-[#8A9BB0] text-xs hover:text-accent-amber
                   underline underline-offset-2 transition-colors"
      >
        Continue without sync — use Local mode
      </button>
    </div>
  );
}
