// src/components/log/PilotSelector.jsx
// Crew multi-select (extension Section 1.6). Maximum 2 pilots (1–2 crew on a light
// aircraft). Selected pilots show as removable chips; a search input filters the
// remaining pilots in a dropdown whose last item ("+ Add new pilot") opens an inline
// mini-form that creates a Pilot document without closing the parent FlightForm.
//
// Writes go through queries.upsertDocument (the DB layer) — never db.put directly.
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createPilot } from '../../db/schema.js';
import { upsertDocument } from '../../db/queries.js';
import { pilotFullName } from '../../utils/format.js';

const MAX = 2;

export default function PilotSelector({ value, onChange, pilots }) {
  const [query, setQuery]   = useState('');
  const [open, setOpen]     = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm]     = useState({ firstName: '', lastName: '', phone: '' });
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState(null);
  // Names of pilots created inline this session, so chips resolve immediately even
  // before the live useSettings() change listener refreshes the `pilots` prop.
  const [extraNames, setExtraNames] = useState({});
  const rootRef = useRef(null);

  // Close the dropdown when clicking outside the component.
  useEffect(() => {
    function onDown(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setAdding(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const nameFor = (id) => {
    const p = pilots.find((x) => x._id === id);
    return p ? pilotFullName(p) : (extraNames[id] ?? '?');
  };

  const atMax = value.length >= MAX;

  const candidates = pilots
    .filter((p) => !value.includes(p._id))
    .filter((p) => pilotFullName(p).toLowerCase().includes(query.trim().toLowerCase()));

  function addPilot(id) {
    if (value.includes(id) || value.length >= MAX) return; // max enforced silently
    onChange([...value, id]);
    setQuery('');
  }

  function removePilot(id) {
    onChange(value.filter((x) => x !== id));
  }

  async function confirmNew() {
    setError(null);
    try {
      setBusy(true);
      const doc = createPilot(form); // throws if first/last name missing
      await upsertDocument(doc);
      setExtraNames((m) => ({ ...m, [doc._id]: pilotFullName(doc) }));
      if (value.length < MAX) onChange([...value, doc._id]);
      setForm({ firstName: '', lastName: '', phone: '' });
      setAdding(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const chipCls = 'inline-flex items-center gap-1 bg-[#0F1923] border border-[#2A3F52] ' +
    'rounded-full pl-3 pr-1 py-1 text-sm text-[#E8EDF2]';
  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white ' +
    'font-mono text-sm focus:outline-none focus:border-accent-amber transition-colors w-full';

  return (
    <div ref={rootRef} className="relative">
      {/* Selected pilots as removable chips */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {value.map((id) => (
            <span key={id} className={chipCls}>
              {nameFor(id)}
              <button type="button" aria-label={`Remove ${nameFor(id)}`}
                      onClick={() => removePilot(id)}
                      className="p-0.5 text-[#8A9BB0] hover:text-[#EF4444]">
                <X size={14} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search input — hidden once the max of 2 pilots is reached */}
      {!atMax && (
        <input
          type="text"
          autoComplete="off"
          className={inputCls}
          placeholder="Search pilots by name…"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        />
      )}

      {/* Dropdown */}
      {open && !atMax && (
        <div className="absolute z-10 mt-1 w-full panel-raised
                        rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {candidates.map((p) => (
            <button key={p._id} type="button"
                    onClick={() => addPilot(p._id)}
                    className="w-full text-left px-3 py-2 text-sm text-[#E8EDF2]
                               hover:bg-[#0F1923] transition-colors">
              {pilotFullName(p)}
            </button>
          ))}
          {candidates.length === 0 && !adding && (
            <p className="px-3 py-2 text-xs font-mono text-[#8A9BB0]">No matching pilots</p>
          )}

          {/* Inline "+ Add new pilot" — always the last item */}
          {!adding ? (
            <button type="button"
                    onClick={() => { setAdding(true); setError(null); }}
                    className="w-full text-left px-3 py-2 text-sm font-medium text-accent-amber
                               border-t border-[#2A3F52] hover:bg-[#0F1923] transition-colors">
              + Add new pilot
            </button>
          ) : (
            <div className="p-3 border-t border-[#2A3F52] flex flex-col gap-2">
              <input type="text" className={inputCls} placeholder="First name *"
                     value={form.firstName}
                     onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
              <input type="text" className={inputCls} placeholder="Last name *"
                     value={form.lastName}
                     onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
              <input type="tel" className={inputCls} placeholder="Phone (optional)"
                     value={form.phone}
                     onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              {error && <p className="text-xs font-mono text-[#EF4444]" role="alert">✗ {error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={confirmNew}
                        disabled={busy || !form.firstName.trim() || !form.lastName.trim()}
                        title={(!form.firstName.trim() || !form.lastName.trim())
                          ? 'Required: First name, Last name'
                          : undefined}
                        className="flex-1 px-3 py-1.5 btn-amber rounded-lg text-sm font-medium transition-colors">
                  {busy ? 'Adding…' : 'Add pilot'}
                </button>
                <button type="button" onClick={() => { setAdding(false); setError(null); }}
                        className="px-3 py-1.5 bg-[#2A3F52] hover:bg-[#344f66] text-white
                                   rounded-lg text-sm font-medium transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
