// src/components/log/FlightForm.jsx
// Add / edit flight modal (Section 10.5). Bottom sheet on mobile, centred on desktop.
//
// Credit times are DERIVED, not hand-entered (issue 3):
//   • Duration   = landingTime − departureTime (read-only readout).
//   • SEP vs UL  = from the selected aircraft's aircraftType (SEP→sep, UL→ul).
//   • PIC vs Dual= the "Pilot in Command" checkbox (default on → PIC; off → Dual).
//   • ÜPF        = only available on a Dual flight (it feeds the legal refresher count).
//
// Submit is gated (issue 2): disabled until every required field is present, with a
// visible hint listing what's missing. All durations are integer minutes; the document
// is still built by the caller via createFlight (writes go through queries.js).
import { useState } from 'react';
import { X } from 'lucide-react';
import { timesToMinutes, minutesToHHMM } from '../../utils/time.js';
import PilotSelector from './PilotSelector.jsx';

const todayISO = () => new Date().toISOString().slice(0, 10);

function initialState(flight) {
  if (flight) {
    return {
      date:          flight.date,
      aircraftId:    flight.aircraftId ?? '',
      departureId:   flight.departureId ?? '',
      destinationId: flight.destinationId ?? '',
      departureTime: flight.departureTime ?? '',
      landingTime:   flight.landingTime ?? '',
      landings:      flight.landings ?? 1,
      // PIC unless the stored flight carried Dual time.
      isPIC:         !(flight.dualMinutes > 0),
      isUPF:         flight.isUPF ?? false,
      notes:         flight.notes ?? '',
      pilotIds:      Array.isArray(flight.pilotIds) ? flight.pilotIds : [],
      passengers:    flight.passengers ?? '',
    };
  }
  return {
    date: todayISO(), aircraftId: '', departureId: '', destinationId: '',
    departureTime: '', landingTime: '', landings: 1,
    isPIC: true, isUPF: false, notes: '', pilotIds: [], passengers: '',
  };
}

export default function FlightForm({ flight, aircraft, airports, pilots, onSubmit, onClose }) {
  const [v, setV] = useState(() => initialState(flight));
  const set = (patch) => setV((prev) => ({ ...prev, ...patch }));

  const selectedAircraft = aircraft.find((a) => a._id === v.aircraftId) ?? null;
  const acType = selectedAircraft?.aircraftType ?? null;

  // ── Derived credit times (integer minutes) ─────────────────────────────────
  const durMin = (v.departureTime && v.landingTime)
    ? timesToMinutes(v.departureTime, v.landingTime)
    : 0;
  const sepMin  = acType === 'SEP' ? durMin : 0;
  const ulMin   = acType === 'UL'  ? durMin : 0;
  const picMin  = v.isPIC ? durMin : 0;
  const dualMin = v.isPIC ? 0 : durMin;
  const canUPF  = !v.isPIC && durMin > 0;

  // ── Required-data gate (issue 2) ───────────────────────────────────────────
  const missing = [];
  if (!v.date)                                  missing.push('Date');
  if (!v.aircraftId)                            missing.push('Aircraft');
  if (v.pilotIds.length < 1)                    missing.push('At least one crew member');
  if (!v.departureId)                           missing.push('Departure airport');
  if (!v.destinationId)                         missing.push('Destination airport');
  if (!v.departureTime)                         missing.push('Departure time');
  if (!v.landingTime)                           missing.push('Landing time');
  if (!(Number(v.landings) >= 1))               missing.push('Landings (at least 1)');
  if (v.departureTime && v.landingTime && !(durMin > 0))
    missing.push('Duration must be greater than zero');
  const valid = missing.length === 0;

  function handleSubmit(e) {
    e.preventDefault();
    if (!valid) return; // gate — should already be reflected by the disabled button

    const dep  = airports.find((a) => a._id === v.departureId) ?? null;
    const dest = airports.find((a) => a._id === v.destinationId) ?? null;

    onSubmit({
      date:            v.date,
      aircraftId:      v.aircraftId || null,
      registration:    selectedAircraft?.registration ?? '',
      departureId:     v.departureId || null,
      departureIcao:   dep?.icao ?? '',
      departureTime:   v.departureTime || null,
      destinationId:   v.destinationId || null,
      destinationIcao: dest?.icao ?? '',
      landingTime:     v.landingTime || null,
      durationMinutes: durMin,
      landings:        Number(v.landings) || 0,
      sepMinutes:      sepMin,
      ulMinutes:       ulMin,
      picMinutes:      picMin,
      dualMinutes:     dualMin,
      isUPF:           canUPF ? v.isUPF : false,
      notes:           v.notes,
      pilotIds:        v.pilotIds,
      passengers:      v.passengers,
    });
  }

  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white ' +
    'font-mono text-sm focus:outline-none focus:border-accent-amber transition-colors w-full';
  const readoutCls = 'bg-[#0F1923]/60 border border-dashed border-[#2A3F52] rounded-lg px-3 py-2 ' +
    'font-mono text-sm w-full';
  const labelCls = 'text-[#8A9BB0] text-xs uppercase tracking-wide';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-lg max-h-[90vh] overflow-y-auto
                   panel-raised rounded-t-2xl sm:rounded-2xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-white font-semibold text-lg">{flight ? 'Edit Flight' : 'Add Flight'}</h2>
          <button type="button" onClick={onClose} aria-label="Close"
                  className="p-1 text-[#8A9BB0] hover:text-white">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Date *</span>
            <input type="date" required className={inputCls}
                   value={v.date} onChange={(e) => set({ date: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Aircraft *</span>
            <select className={inputCls} value={v.aircraftId}
                    onChange={(e) => set({ aircraftId: e.target.value })}>
              <option value="">— select —</option>
              {aircraft.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.registration}{a.name ? ` — ${a.name}` : ''} ({a.aircraftType})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Departure *</span>
            <select className={inputCls} value={v.departureId}
                    onChange={(e) => set({ departureId: e.target.value })}>
              <option value="">— select —</option>
              {airports.map((a) => (
                <option key={a._id} value={a._id}>{a.icao}{a.displayName ? ` — ${a.displayName}` : ''}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Destination *</span>
            <select className={inputCls} value={v.destinationId}
                    onChange={(e) => set({ destinationId: e.target.value })}>
              <option value="">— select —</option>
              {airports.map((a) => (
                <option key={a._id} value={a._id}>{a.icao}{a.displayName ? ` — ${a.displayName}` : ''}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Departure Time *</span>
            <input type="time" autoComplete="off" className={inputCls}
                   value={v.departureTime} onChange={(e) => set({ departureTime: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Landing Time *</span>
            <input type="time" autoComplete="off" className={inputCls}
                   value={v.landingTime} onChange={(e) => set({ landingTime: e.target.value })} />
          </label>

          {/* Duration is computed from the times — read-only. */}
          <div className="flex flex-col gap-1">
            <span className={labelCls}>Duration (auto)</span>
            <div className={`${readoutCls} ${durMin > 0 ? 'text-[#E8EDF2]' : 'text-[#8A9BB0]'}`}
                 aria-readonly="true" title="Calculated from departure & landing time">
              {durMin > 0 ? minutesToHHMM(durMin) : '—'}
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Landings *</span>
            <input type="number" min="1" step="1" className={inputCls}
                   value={v.landings} onChange={(e) => set({ landings: e.target.value })} />
          </label>

          {/* PIC vs Dual — the only manual choice for how the time is credited. */}
          <label className="flex items-center gap-2 col-span-2 mt-1">
            <input type="checkbox" checked={v.isPIC}
                   onChange={(e) => set({ isPIC: e.target.checked, isUPF: e.target.checked ? false : v.isUPF })}
                   className="w-4 h-4 accent-[#FFB000]" />
            <span className="text-sm text-[#E8EDF2]">
              Pilot in Command (PIC) <span className="text-[#8A9BB0]">— unticked logs the time as Dual</span>
            </span>
          </label>

          <label className="flex items-center gap-2 col-span-2">
            <input type="checkbox" disabled={!canUPF} checked={canUPF && v.isUPF}
                   onChange={(e) => set({ isUPF: e.target.checked })}
                   className="w-4 h-4 accent-[#FFB000] disabled:opacity-40" />
            <span className={`text-sm ${canUPF ? 'text-[#E8EDF2]' : 'text-[#8A9BB0]'}`}>
              ÜPF (refresher with FI) — only on a Dual flight
            </span>
          </label>

          {/* Transparency: how the derived duration is credited. */}
          {durMin > 0 && acType && (
            <p className="col-span-2 text-[#8A9BB0] text-xs font-mono">
              Credited as <span className="text-[#E8EDF2]">{acType} {minutesToHHMM(durMin)}</span>
              {' · '}<span className="text-[#E8EDF2]">{v.isPIC ? 'PIC' : 'Dual'} {minutesToHHMM(durMin)}</span>
            </p>
          )}

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Crew (max 2) *</span>
            <PilotSelector
              value={v.pilotIds}
              onChange={(ids) => set({ pilotIds: ids })}
              pilots={pilots ?? []}
            />
          </label>

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Passengers</span>
            <input type="text" autoComplete="off" className={inputCls}
                   placeholder="e.g. Familie Müller, 3 Vereinsmitglieder"
                   value={v.passengers} onChange={(e) => set({ passengers: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Notes</span>
            <textarea rows={2} className={inputCls}
                      value={v.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
        </div>

        {/* Required-data hint — explains why submit is disabled. */}
        {!valid && (
          <div className="mt-4 rounded-lg border border-[#F59E0B]/40 bg-[#2D1B00]/40 p-3">
            <p className="text-[#F59E0B] text-xs font-semibold uppercase tracking-wide mb-1">
              Add the following to save this flight
            </p>
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5">
              {missing.map((mLabel) => (
                <li key={mLabel} className="text-[#F59E0B] text-xs font-mono">• {mLabel}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-3 mt-5">
          <button type="submit" disabled={!valid}
                  title={valid ? undefined : `Missing: ${missing.join(', ')}`}
                  aria-disabled={!valid}
                  className="flex-1 px-4 py-2.5 btn-amber disabled:opacity-50 disabled:cursor-not-allowed
                             rounded-lg text-sm font-medium transition-colors">
            {flight ? 'Save changes' : 'Add flight'}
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
