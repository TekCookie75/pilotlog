// src/components/settings/EntityForm.jsx
// Reusable, config-driven add/edit modal for simple entities (Aircraft, Airport, Pilot).
// Props:
//   title    — heading
//   fields   — [{ name, label, type:'text'|'tel'|'select'|'textarea'|'checkbox-group',
//                 options?, required?, placeholder? }]
//              checkbox-group holds an array of selected option values.
//   initial  — existing doc (edit) or null (add)
//   onSubmit — (values) => void   (values keyed by field name)
//   onClose  — () => void
import { useState } from 'react';
import { X } from 'lucide-react';

export default function EntityForm({ title, fields, initial, onSubmit, onClose }) {
  const [values, setValues] = useState(() => {
    const v = {};
    for (const f of fields) {
      v[f.name] = f.type === 'checkbox-group'
        ? (Array.isArray(initial?.[f.name]) ? initial[f.name] : [])
        : (initial?.[f.name] ?? '');
    }
    return v;
  });
  const set = (name, value) => setValues((p) => ({ ...p, [name]: value }));
  const toggle = (name, optValue) => setValues((p) => {
    const cur = Array.isArray(p[name]) ? p[name] : [];
    return { ...p, [name]: cur.includes(optValue)
      ? cur.filter((x) => x !== optValue)
      : [...cur, optValue] };
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  // Required scalar fields still missing a value — used to disable + explain submit.
  const missingRequired = fields.filter(
    (f) => f.required && f.type !== 'checkbox-group' && !String(values[f.name] ?? '').trim()
  );

  async function handleSubmit(e) {
    e.preventDefault();
    // Required-field guard (only for scalar fields).
    for (const f of fields) {
      if (f.required && f.type !== 'checkbox-group' && !String(values[f.name]).trim()) return;
    }
    setError(null);
    setBusy(true);
    try {
      // onSubmit may reject (e.g. duplicate registration / ICAO) — keep the modal
      // open and show the message instead of closing on a failed write.
      await onSubmit(values);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white ' +
    'font-mono text-sm focus:outline-none focus:border-accent-amber transition-colors w-full';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-md max-h-[90vh] overflow-y-auto
                   panel-raised rounded-t-2xl sm:rounded-2xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-white font-semibold text-lg">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close"
                  className="p-1 text-[#8A9BB0] hover:text-white">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {fields.map((f) => (
            <label key={f.name} className="flex flex-col gap-1">
              <span className="text-[#8A9BB0] text-xs uppercase tracking-wide">
                {f.label}{f.required && ' *'}
              </span>
              {f.type === 'select' ? (
                <select className={inputCls} value={values[f.name]} required={f.required}
                        onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">— select —</option>
                  {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea rows={2} className={inputCls} placeholder={f.placeholder}
                          value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />
              ) : f.type === 'checkbox-group' ? (
                <div className="flex flex-col gap-1.5 pt-0.5">
                  {f.options.length === 0 ? (
                    <span className="text-[#8A9BB0] text-xs font-mono">none available</span>
                  ) : f.options.map((o) => (
                    <label key={o.value} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 accent-[#FFB000]"
                             checked={(values[f.name] ?? []).includes(o.value)}
                             onChange={() => toggle(f.name, o.value)} />
                      <span className="text-[#E8EDF2] text-sm">{o.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input type={f.type === 'tel' ? 'tel' : 'text'} className={inputCls}
                       placeholder={f.placeholder} required={f.required}
                       value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </label>
          ))}
        </div>

        {error && (
          <p className="mt-3 text-sm font-mono text-[#EF4444]" role="alert">✗ {error}</p>
        )}

        <div className="flex gap-3 mt-5">
          <button type="submit" disabled={busy || missingRequired.length > 0}
                  title={missingRequired.length > 0
                    ? `Required: ${missingRequired.map((f) => f.label).join(', ')}`
                    : undefined}
                  className="flex-1 px-4 py-2.5 btn-amber rounded-lg text-sm font-medium transition-colors">
            {busy ? 'Saving…' : (initial ? 'Save changes' : 'Add')}
          </button>
          <button type="button" onClick={onClose}
                  className="px-4 py-2.5 bg-[#2A3F52] hover:bg-[#344f66] text-white
                             rounded-lg text-sm font-medium transition-colors">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
