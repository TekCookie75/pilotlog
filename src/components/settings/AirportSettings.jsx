// src/components/settings/AirportSettings.jsx
// Airport list with inline edit/delete and an Add modal (Section 11.2).
import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useSettings } from '../../hooks/useSettings.js';
import EntityForm from './EntityForm.jsx';

const FIELDS = [
  { name: 'icao',        label: 'ICAO',         type: 'text', required: true, placeholder: 'EDDF' },
  { name: 'displayName', label: 'Display Name', type: 'text', required: true, placeholder: 'Frankfurt Main' },
  { name: 'address',     label: 'Address',      type: 'textarea' },
];

export default function AirportSettings() {
  const { airports, upsertAirport, deleteAirport } = useSettings();
  const [modal, setModal] = useState(null);

  async function handleSubmit(values) {
    if (modal?.doc) await upsertAirport({ ...modal.doc, ...values });
    else await upsertAirport(values);
    setModal(null);
  }
  async function handleDelete(a) {
    if (window.confirm(`Delete airport ${a.icao}?`)) await deleteAirport(a);
  }

  return (
    <section className="panel">
      <div className="flex items-center justify-between p-4 border-b border-[#2A3F52]">
        <h3 className="font-display text-white font-semibold">Airports</h3>
        <button onClick={() => setModal({ doc: null })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 btn-amber rounded-lg text-sm font-medium transition-colors">
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>

      {airports.length === 0 ? (
        <p className="text-[#8A9BB0] text-sm font-mono p-4">No airports yet.</p>
      ) : (
        <ul className="divide-y divide-[#2A3F52]">
          {airports.map((a) => (
            <li key={a._id} className="flex items-start gap-3 p-4">
              <span className="font-mono text-white bg-[#0F1923] border border-[#2A3F52] rounded px-2 py-0.5 text-sm shrink-0">
                {a.icao}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[#E8EDF2] text-sm truncate">{a.displayName}</p>
                {a.address && (
                  <p className="text-[#8A9BB0] text-xs whitespace-pre-line break-words">{a.address}</p>
                )}
              </div>
              <button onClick={() => setModal({ doc: a })} aria-label="Edit airport"
                      className="p-1.5 text-[#8A9BB0] hover:text-accent-amber"><Pencil size={16} aria-hidden="true" /></button>
              <button onClick={() => handleDelete(a)} aria-label="Delete airport"
                      className="p-1.5 text-[#8A9BB0] hover:text-[#EF4444]"><Trash2 size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <EntityForm
          title={modal.doc ? 'Edit Airport' : 'Add Airport'}
          fields={FIELDS}
          initial={modal.doc}
          onSubmit={handleSubmit}
          onClose={() => setModal(null)}
        />
      )}
    </section>
  );
}
