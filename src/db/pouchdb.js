// src/db/pouchdb.js
import PouchDB from 'pouchdb';
import PouchDBFind from 'pouchdb-find';

// Register the find plugin so db.find()/db.createIndex() are available
// (required by queries.js and first-run seeding — Section 15).
PouchDB.plugin(PouchDBFind);

const LOCAL_DB_NAME   = 'pilotlog';
const STORAGE_KEY_URL = 'pilotlog_couchdb_url';
// Empty string forces the user to configure the URL via Settings on each new device.
// 'localhost' would point to the device itself on iPhone/iPad, not the MacBook.
const DEFAULT_URL     = '';

// CouchDB URL is stored in localStorage — never in source code or the build.
// The user configures it once via the Settings tab.
// localStorage survives app restarts but is device-local (never synced).
export function getCouchDbUrl() {
  return localStorage.getItem(STORAGE_KEY_URL) ?? DEFAULT_URL;
}

export function setCouchDbUrl(url) {
  localStorage.setItem(STORAGE_KEY_URL, url);
}

export const localDB = new PouchDB(LOCAL_DB_NAME);

let syncHandler = null;

export function startSync(onStatusChange) {
  if (syncHandler) syncHandler.cancel();

  const remoteUrl = getCouchDbUrl();
  // Guard: with no URL configured there is nothing to sync against. Treat as idle
  // rather than spinning up a sync to an empty endpoint.
  if (!remoteUrl) {
    onStatusChange?.('idle');
    return null;
  }

  syncHandler = PouchDB.sync(localDB, new PouchDB(remoteUrl, {
    fetch: (url, opts) => {
      opts.credentials = 'include';
      return PouchDB.fetch(url, opts);
    },
  }), {
    live:  true,
    retry: true,
  })
    .on('change', () => onStatusChange?.('syncing'))
    .on('paused', () => onStatusChange?.('idle'))
    .on('error',  () => onStatusChange?.('error'))
    .on('denied', () => onStatusChange?.('denied'));

  return syncHandler;
}

export function stopSync() {
  if (syncHandler) {
    syncHandler.cancel();
    syncHandler = null;
  }
}
