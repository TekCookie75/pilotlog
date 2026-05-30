// src/components/settings/LicenseSettings.jsx
// Licenses are seeded at startup and largely read-only: requirement fields are shown
// as key/value pairs and must NOT be editable (that would break compliance logic).
// Only `notes` can be edited (Section 11.3).
import { useState } from 'react';
import { useSettings } from '../../hooks/useSettings.js';

// Friendly labels for the requirement keys.
const REQ_LABELS = {
  picHours24m:        'PIC hours / 24m',
  totalHours24m:      'Total hours / 24m',
  picHoursOfTotal24m: 'thereof PIC / 24m',
  landings24m:        'Landings / 24m',
  upfCount24m:        'ÜPF count / 24m',
  upfMustBeOnUL:      'ÜPF must be on UL',
};

function formatReq(value) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function LicenseCard({ license, onSaveNotes }) {
  const [notes, setNotes] = useState(license.notes ?? '');
  const [saved, setSaved] = useState(false);
  const dirty = notes !== (license.notes ?? '');

  async function save() {
    await onSaveNotes(license, notes);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="border-t border-[#2A3F52] p-4">
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h4 className="text-white font-semibold">{license.name}</h4>
        <span className="text-[#8A9BB0] text-xs font-mono">{license.legalBasis}</span>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 mb-4">
        {Object.entries(license.requirements ?? {}).map(([k, v]) => (
          <div key={k}>
            <dt className="text-[#8A9BB0] text-xs">{REQ_LABELS[k] ?? k}</dt>
            <dd className="text-[#E8EDF2] font-mono text-sm">{formatReq(v)}</dd>
          </div>
        ))}
      </dl>

      <label className="flex flex-col gap-1">
        <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">Notes</span>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white
                     font-mono text-sm focus:outline-none focus:border-[#3B82F6] transition-colors w-full"
        />
      </label>
      <div className="flex items-center gap-3 mt-2">
        <button
          onClick={save}
          disabled={!dirty}
          className="px-3 py-1.5 bg-[#2A3F52] hover:bg-[#344f66] disabled:opacity-40
                     text-white rounded-lg text-sm font-medium transition-colors"
        >
          Save notes
        </button>
        {saved && <span className="text-[#22C55E] text-xs font-mono">✓ saved</span>}
      </div>
    </div>
  );
}

export default function LicenseSettings() {
  const { licenses, upsertLicense } = useSettings();
  const saveNotes = (license, notes) => upsertLicense({ ...license, notes });

  return (
    <section className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl">
      <div className="p-4 border-b border-[#2A3F52]">
        <h3 className="text-white font-semibold">Licenses</h3>
        <p className="text-[#8A9BB0] text-xs mt-0.5">
          Requirements are fixed (drive compliance). Only notes are editable.
        </p>
      </div>
      {licenses.length === 0 ? (
        <p className="text-[#8A9BB0] text-sm font-mono p-4">No licenses.</p>
      ) : (
        licenses.map((l) => <LicenseCard key={l._id} license={l} onSaveNotes={saveNotes} />)
      )}
    </section>
  );
}
