// src/mode/ModeContext.js
// Mode constants + localStorage helpers (Section 21.1).
//
// Plan note: Section 21.1 shows these at the top of ModeContext.jsx, but Section 21.2
// imports them from './ModeContext.js'. We follow the import statement and keep the
// constants/storage helpers in this plain-JS module, and the React provider in the
// sibling .jsx file. Both imports are extension-explicit, so there is no ambiguity.

export const MODES = {
  SYNC:  'sync',
  LOCAL: 'local',
};

const STORAGE_KEY = 'pilotlog_mode';

// Returns null if mode has never been chosen (triggers SetupScreen).
export function getStoredMode() {
  return localStorage.getItem(STORAGE_KEY); // 'sync' | 'local' | null
}

export function persistMode(mode) {
  localStorage.setItem(STORAGE_KEY, mode);
}
