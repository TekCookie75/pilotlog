// src/components/settings/PilotSettings.jsx
// Pilots list with inline edit/delete and an Add modal (extension Section 1.9).
// Pattern mirrors AircraftSettings. Each row shows "{lastName}, {firstName}" plus a
// small badge per held license type. The Licenses field is a multi-checkbox over all
// License documents — checked = licenseId present in pilot.licenseIds.
import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { useSettings } from '../../hooks/useSettings.js';
import EntityForm from './EntityForm.jsx';

export default function PilotSettings() {
  const { pilots, licenses, upsertPilot, deletePilot } = useSettings();
  const [modal, setModal] = useState(null); // null | { doc: doc|null }

  // id -> license name, for rendering held-license badges on each pilot row.
  const licenseName = useMemo(
    () => new Map(licenses.map((l) => [l._id, l.name])),
    [licenses]
  );

  const FIELDS = useMemo(() => [
    { name: 'firstName', label: 'First Name', type: 'text', required: true, placeholder: 'Anna' },
    { name: 'lastName',  label: 'Last Name',  type: 'text', required: true, placeholder: 'Fischer' },
    { name: 'phone',     label: 'Phone',      type: 'tel',  placeholder: '+49 …' },
    { name: 'licenseIds', label: 'Licenses', type: 'checkbox-group',
      options: licenses.map((l) => ({ value: l._id, label: l.name })) },
  ], [licenses]);

  async function handleSubmit(values) {
    if (modal?.doc) await upsertPilot({ ...modal.doc, ...values });
    else await upsertPilot(values);
    setModal(null);
  }
  async function handleDelete(p) {
    if (window.confirm(`Delete pilot ${p.firstName} ${p.lastName}?`)) await deletePilot(p);
  }

  return (
    <section className="bg-[#1C2B3A] border border-[#2A3F52] rounded-xl">
      <div className="flex items-center justify-between p-4 border-b border-[#2A3F52]">
        <h3 className="text-white font-semibold">Pilots</h3>
        <button onClick={() => setModal({ doc: null })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#3B82F6]
                           hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors">
          <Plus size={16} aria-hidden="true" /> Add Pilot
        </button>
      </div>

      {pilots.length === 0 ? (
        <p className="text-[#8A9BB0] text-sm font-mono p-4">No pilots yet.</p>
      ) : (
        <ul className="divide-y divide-[#2A3F52]">
          {pilots.map((p) => (
            <li key={p._id} className="flex items-center gap-3 p-4">
              <span className="text-[#E8EDF2] text-sm flex-1 min-w-0 truncate">
                <span className="font-medium">{p.lastName}, {p.firstName}</span>
              </span>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                {(p.licenseIds ?? []).map((id) => (
                  <span key={id}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full
                                   bg-[#3B82F6]/15 text-[#60A5FA] whitespace-nowrap">
                    {licenseName.get(id) ?? '?'}
                  </span>
                ))}
              </div>
              <button onClick={() => setModal({ doc: p })} aria-label="Edit pilot"
                      className="p-1.5 text-[#8A9BB0] hover:text-[#3B82F6]"><Pencil size={16} aria-hidden="true" /></button>
              <button onClick={() => handleDelete(p)} aria-label="Delete pilot"
                      className="p-1.5 text-[#8A9BB0] hover:text-[#EF4444]"><Trash2 size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}

      {modal && (
        <EntityForm
          title={modal.doc ? 'Edit Pilot' : 'Add Pilot'}
          fields={FIELDS}
          initial={modal.doc}
          onSubmit={handleSubmit}
          onClose={() => setModal(null)}
        />
      )}
    </section>
  );
}
