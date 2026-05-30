// src/mode/ModeContext.jsx
import { createContext, useContext, useState } from 'react';
import { MODES, getStoredMode, persistMode } from './ModeContext.js';
import { startSync, stopSync } from '../db/pouchdb.js';

const ModeContext = createContext(null);

export function ModeProvider({ children }) {
  const [mode, setMode]           = useState(getStoredMode); // null | 'sync' | 'local'
  const [syncState, setSyncState] = useState('idle');        // owned here, read via context

  function selectMode(newMode) {
    persistMode(newMode);
    setMode(newMode);
    if (newMode === MODES.SYNC) {
      // setSyncState IS the onStatusChange callback — directly updates context state.
      startSync(setSyncState);
    } else {
      stopSync();
      setSyncState('idle');
    }
  }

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
