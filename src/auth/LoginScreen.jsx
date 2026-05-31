// src/auth/LoginScreen.jsx
// Full-screen centred login form (Section 5.1, 8.4).
//
// CRITICAL: this must be a real HTML <form> with a genuine submit event and proper
// autocomplete attributes so Safari recognises it as a credential form and offers to
// save to iCloud Keychain.
import { useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { useMode } from '../mode/ModeContext.jsx';

export default function LoginScreen() {
  const { login } = useAuth();
  const { selectMode, MODES } = useMode();
  const [error, setError]   = useState(null);
  const [busy, setBusy]     = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    // Read straight off the form — credentials never live in React state.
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
