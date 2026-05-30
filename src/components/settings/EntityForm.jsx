// src/components/settings/EntityForm.jsx
// Reusable, config-driven add/edit modal for simple entities (Aircraft, Airport).
// Props:
//   title    — heading
//   fields   — [{ name, label, type:'text'|'select'|'textarea', options?, required?, placeholder? }]
//   initial  — existing doc (edit) or null (add)
//   onSubmit — (values) => void   (values keyed by field name)
//   onClose  — () => void
import { useState } from 'react';
import { X } from 'lucide-react';

export default function EntityForm({ title, fields, initial, onSubmit, onClose }) {
  const [values, setValues] = useState(() => {
    const v = {};
    for (const f of fields) v[f.name] = initial?.[f.name] ?? '';
    return v;
  });
  const set = (name, value) => setValues((p) => ({ ...p, [name]: value }));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    // Required-field guard.
    for (const f of fields) {
      if (f.required && !String(values[f.name]).trim()) return;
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
    'font-mono text-sm focus:outline-none focus:border-[#3B82F6] transition-colors w-full';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-md max-h-[90vh] overflow-y-auto
                   bg-[#1C2B3A] border border-[#2A3F52] rounded-t-2xl sm:rounded-2xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-semibold text-lg">{title}</h2>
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
              ) : (
                <input type="text" className={inputCls} placeholder={f.placeholder}
                       required={f.required}
                       value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </label>
          ))}
        </div>

        {error && (
          <p className="mt-3 text-sm font-mono text-[#EF4444]" role="alert">✗ {error}</p>
        )}

        <div className="flex gap-3 mt-5">
          <button type="submit" disabled={busy}
                  className="flex-1 px-4 py-2.5 bg-[#3B82F6] hover:bg-blue-500 disabled:opacity-50
                             text-white rounded-lg text-sm font-medium transition-colors">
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
