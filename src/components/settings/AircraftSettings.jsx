// src/components/settings/AircraftSettings.jsx
// Aircraft list with inline edit/delete and an Add modal (Section 11.1).
import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useSettings } from '../../hooks/useSettings.js';
import EntityForm from './EntityForm.jsx';

const FIELDS = [
  { name: 'registration', label: 'Registration', type: 'text', required: true, placeholder: 'D-EEXX' },
  { name: 'name',         label: 'Name',         type: 'text', placeholder: 'Cessna C-150' },
  { name: 'aircraftType', label: 'Type',         type: 'select', required: true,
    options: [{ value: 'SEP', label: 'SEP' }, { value: 'UL', label: 'UL' }] },
  { name: 'notes',        label: 'Notes',        type: 'textarea' },
];

export default function AircraftSettings() {
  const { aircraft, upsertAircraft, deleteAircraft } = useSettings();
  const [modal, setModal] = useState(null); // null | { doc: doc|null }

  async function handleSubmit(values) {
    if (modal?.doc) await upsertAircraft({ ...modal.doc, ...values });
    else await upsertAircraft(values);
    setModal(null);
  }
  async function handleDelete(a) {
    if (window.confirm(`Delete aircraft ${a.registration}?`)) await deleteAircraft(a);
  }

  return (
    <section className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl">
      <div className="flex items-center justify-between p-4 border-b border-[#2A3F52]">
        <h3 className="text-white font-semibold">Aircraft</h3>
        <button onClick={() => setModal({ doc: null })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3B82F6]
                           hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors">
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>

      {aircraft.length === 0 ? (
        <p className="text-[#8A9BB0] text-sm font-mono p-4">No aircraft yet.</p>
      ) : (
        <ul className="divide-y divide-[#2A3F52]">
          {aircraft.map((a) => (
            <li key={a._id} className="flex items-center gap-3 p-4">
              <span className="font-mono text-white bg-[#0F1923] border border-[#2A3F52] rounded px-2 py-0.5 text-sm">
                {a.registration}
              </span>
              <span className="text-[#E8EDF2] text-sm flex-1 min-w-0 truncate">{a.name}</span>
              <span className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                a.aircraftType === 'SEP' ? 'bg-[#60A5FA]/15 text-[#60A5FA]' : 'bg-[#34D399]/15 text-[#34D399]'
              }`}>{a.aircraftType}</span>
              <button onClick={() => setModal({ doc: a })} aria-label="Edit aircraft"
                      className="p-1.5 text-[#8A9BB0] hover:text-[#3B82F6]"><Pencil size={16} aria-hidden="true" /></button>
              <button onClick={() => handleDelete(a)} aria-label="Delete aircraft"
                      className="p-1.5 text-[#8A9BB0] hover:text-[#EF4444]"><Trash2 size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <EntityForm
          title={modal.doc ? 'Edit Aircraft' : 'Add Aircraft'}
          fields={FIELDS}
          initial={modal.doc}
          onSubmit={handleSubmit}
          onClose={() => setModal(null)}
        />
      )}
    </section>
  );
}
