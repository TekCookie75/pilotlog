// src/mode/ModeContext.jsx
import { createContext, useContext, useEffect, useState } from 'react';
import { MODES, getStoredMode, persistMode } from './ModeContext.js';
import { startSync, stopSync } from '../db/pouchdb.js';

const ModeContext = createContext(null);

export function ModeProvider({ children }) {
  const [mode, setMode]           = useState(getStoredMode); // null | 'sync' | 'local'
  const [syncState, setSyncState] = useState('idle');        // owned here, read via context

  function selectMode(newMode) {
    persistMode(newMode);
    setMode(newMode);
  }

  // Drives sync off `mode` itself (not just the moment selectMode() is called), so a
  // reload that restores mode === SYNC from localStorage actually reconnects — otherwise
  // syncState never leaves its initial 'idle' default, and SyncStatus shows a false
  // "In sync" green light with no PouchDB.sync ever created.
  useEffect(() => {
    if (mode === MODES.SYNC) {
      // setSyncState IS the onStatusChange callback — directly updates context state.
      startSync(setSyncState);
    } else {
      stopSync();
      setSyncState('idle');
    }
    return () => stopSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Restart sync with the current CouchDB URL (used by ConnectionSettings → Reconnect).
  // startSync reads the URL fresh from localStorage and reuses setSyncState as the
  // status callback so the SyncStatus indicator stays live.
  function reconnect() {
    if (mode === MODES.SYNC) startSync(setSyncState);
  }

  // syncState exposed via context so SyncStatus needs no prop drilling.
  return (
    <ModeContext.Provider value={{ mode, selectMode, reconnect, MODES, syncState }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error('useMode must be used inside ModeProvider');
  return ctx;
}
