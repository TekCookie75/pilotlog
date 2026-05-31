// src/components/settings/DataManagement.jsx
// Export / Import card for Local Only mode (Section 21.8).
import { useRef, useState } from 'react';
import { localDB } from '../../db/pouchdb.js';
import { exportDatabase, importDatabase } from '../../utils/data-transfer.js';

export default function DataManagement() {
  const fileInputRef = useRef(null);
  const [status, setStatus] = useState(null); // { type: 'success'|'error', msg }

  async function handleExport() {
    try {
      const count = await exportDatabase(localDB);
      setStatus({ type: 'success', msg: `Exported ${count} documents` });
    } catch (e) {
      setStatus({ type: 'error', msg: e.message });
    }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { inserted, errors, invalid, overwritten, total } = await importDatabase(localDB, file);
      const extra = [
        overwritten > 0 ? `${overwritten} overwritten` : null,
        invalid > 0 ? `${invalid} skipped (invalid)` : null,
        errors > 0 ? `${errors} errors` : null,
      ].filter(Boolean).join(', ');
      setStatus({
        type: errors > 0 || invalid > 0 ? 'error' : 'success',
        msg:  `Imported ${inserted}/${total} documents${extra ? ` — ${extra}` : ''}`,
      });
    } catch (e) {
      setStatus({ type: 'error', msg: e.message });
    } finally {
      // Reset file input so the same file can be re-imported.
      e.target.value = '';
    }
  }

  return (
    <div className="panel p-6">
      <h3 className="font-display text-white font-semibold mb-1">Data Management</h3>
      <p className="text-[#8A9BB0] text-sm mb-5">
        Export your data as a JSON file to back it up or transfer it to another device.
        Import merges data — nothing is deleted.
      </p>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleExport}
          className="flex items-center justify-center gap-2 px-4 py-2.5
                     btn-amber rounded-lg
                     text-sm font-medium transition-colors"
        >
          ↓ Export to file
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 px-4 py-2.5
                     bg-[#2A3F52] hover:bg-[#344f66] text-white rounded-lg
                     text-sm font-medium transition-colors"
        >
          ↑ Import from file
        </button>

        {/* Hidden file input — triggered by the Import button. */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImport}
        />
      </div>

      {status && (
        <p className={`mt-4 text-sm font-mono ${
          status.type === 'success' ? 'text-[#22C55E]' : 'text-[#EF4444]'
        }`}>
          {status.type === 'success' ? '✓' : '✗'}  {status.msg}
        </p>
      )}
    </div>
  );
}
