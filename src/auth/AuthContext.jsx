// src/auth/AuthContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { useMode } from '../mode/ModeContext.jsx';
import { getCouchDbUrl } from '../db/pouchdb.js';

const AuthContext = createContext(null);

// The configured CouchDB URL points at the database (e.g. http://host:5984/pilotlog),
// but the session endpoint lives at the server root (http://host:5984/_session).
// Derive the origin so cookie-auth calls hit the right path regardless of the db suffix.
function sessionEndpoint() {
  const url = getCouchDbUrl();
  if (!url) return null;
  try {
    return `${new URL(url).origin}/_session`;
  } catch {
    return null;
  }
}

// GET /_session — returns the userCtx if a valid CouchDB session cookie exists,
// otherwise null. Fails silently (returns null) when CouchDB is unreachable so the
// app can start in offline mode (Section 5.5).
export async function checkCouchDbSession() {
  const endpoint = sessionEndpoint();
  if (!endpoint) return null;
  const res = await fetch(endpoint, { credentials: 'include' });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.userCtx?.name ? data.userCtx : null;
}

export function AuthProvider({ children }) {
  const { mode, MODES } = useMode();
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Local mode: no login needed — inject a synthetic session (Section 21.5).
    if (mode === MODES.LOCAL) {
      setSession({ name: 'local', roles: [] });
      return;
    }

    // No mode chosen yet (SetupScreen showing): nothing to check.
    if (mode == null) {
      setSession(null);
      return;
    }

    // Sync mode: check the CouchDB session cookie.
    checkCouchDbSession().then(setSession).catch(() => setSession(null));
  }, [mode, MODES.LOCAL]);

  // POST /_session — exchange credentials for a session cookie. Credentials are
  // never stored beyond this submission (Section 5.4).
  async function login(name, password) {
    const endpoint = sessionEndpoint();
    if (!endpoint) {
      throw new Error('No CouchDB URL configured — set it in Settings first');
    }
    const res = await fetch(endpoint, {
      method:      'POST',
      credentials: 'include',
      headers:     { 'Content-Type': 'application/json' },
      body:        JSON.stringify({ name, password }),
    });
    if (!res.ok) {
      throw new Error('Login failed — check your credentials and the CouchDB URL');
    }
    const data = await res.json();
    const userCtx = { name: data.name ?? name, roles: data.roles ?? [] };
    setSession(userCtx);
    return userCtx;
  }

  // DELETE /_session — clears the cookie server-side. Used by Sign Out (Phase 9).
  async function logout() {
    const endpoint = sessionEndpoint();
    if (endpoint) {
      try {
        await fetch(endpoint, { method: 'DELETE', credentials: 'include' });
      } catch {
        // Ignore network errors on sign-out — clearing local state is what matters.
      }
    }
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, setSession, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
