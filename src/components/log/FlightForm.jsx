// src/components/log/FlightForm.jsx
// Add / edit flight modal (Section 10.5). Bottom sheet on mobile, centred on desktop.
// Time-valued fields (Duration, SEP, UL, PIC, Dual) are held as "h:mm" strings and
// converted to integer minutes on submit; departure/landing use native time inputs.
import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { timesToMinutes, minutesToHHMM, hhmmToMinutes } from '../../utils/time.js';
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
      duration:      minutesToHHMM(flight.durationMinutes),
      landings:      flight.landings ?? 1,
      sep:           minutesToHHMM(flight.sepMinutes),
      ul:            minutesToHHMM(flight.ulMinutes),
      pic:           minutesToHHMM(flight.picMinutes),
      dual:          minutesToHHMM(flight.dualMinutes),
      isUPF:         flight.isUPF ?? false,
      notes:         flight.notes ?? '',
      pilotIds:      Array.isArray(flight.pilotIds) ? flight.pilotIds : [],
      passengers:    flight.passengers ?? '',
    };
  }
  return {
    date: todayISO(), aircraftId: '', departureId: '', destinationId: '',
    departureTime: '', landingTime: '', duration: '0:00', landings: 1,
    sep: '0:00', ul: '0:00', pic: '0:00', dual: '0:00', isUPF: false, notes: '',
    pilotIds: [], passengers: '',
  };
}

const m = (s) => hhmmToMinutes(s) ?? 0; // h:mm string -> minutes (empty -> 0)

export default function FlightForm({ flight, aircraft, airports, pilots, onSubmit, onClose }) {
  const [v, setV] = useState(() => initialState(flight));
  const set = (patch) => setV((prev) => ({ ...prev, ...patch }));

  const selectedAircraft = aircraft.find((a) => a._id === v.aircraftId) ?? null;

  // Populate SEP/UL/PIC defaults from a duration in minutes + the aircraft type.
  function applyDefaults(durMin, acType) {
    const dur = minutesToHHMM(durMin);
    const patch = { pic: dur };
    if (acType === 'SEP')      { patch.sep = dur; patch.ul = '0:00'; }
    else if (acType === 'UL')  { patch.ul = dur; patch.sep = '0:00'; }
    set(patch);
  }

  function handleTime(field, value) {
    const next = { ...v, [field]: value };
    if (next.departureTime && next.landingTime) {
      const durMin = timesToMinutes(next.departureTime, next.landingTime);
      next.duration = minutesToHHMM(durMin);
      const acType = selectedAircraft?.aircraftType;
      next.pic = next.duration;
      if (acType === 'SEP') { next.sep = next.duration; next.ul = '0:00'; }
      else if (acType === 'UL') { next.ul = next.duration; next.sep = '0:00'; }
    }
    setV(next);
  }

  function handleAircraft(id) {
    const ac = aircraft.find((a) => a._id === id) ?? null;
    set({ aircraftId: id });
    applyDefaults(m(v.duration), ac?.aircraftType);
  }

  function handleDuration(value) {
    set({ duration: value });
    applyDefaults(m(value), selectedAircraft?.aircraftType);
  }

  // Live validation warnings (non-blocking) — Section 10.5.
  const durMin = m(v.duration);
  const warnings = useMemo(() => {
    const w = [];
    if (m(v.sep) + m(v.ul) !== durMin) w.push('SEP + UL should equal Duration');
    if (m(v.pic) + m(v.dual) !== durMin) w.push('PIC + Dual should equal Duration');
    return w;
  }, [v.sep, v.ul, v.pic, v.dual, durMin]);

  const dualMin = m(v.dual);
  const canUPF = dualMin > 0;

  function handleSubmit(e) {
    e.preventDefault();
    if (!v.date) return; // date is the only hard requirement

    const dep  = airports.find((a) => a._id === v.departureId) ?? null;
    const dest = airports.find((a) => a._id === v.destinationId) ?? null;

    const fields = {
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
      sepMinutes:      m(v.sep),
      ulMinutes:       m(v.ul),
      picMinutes:      m(v.pic),
      dualMinutes:     dualMin,
      isUPF:           canUPF ? v.isUPF : false,
      notes:           v.notes,
      pilotIds:        v.pilotIds,
      passengers:      v.passengers,
    };
    onSubmit(fields);
  }

  const inputCls = 'bg-[#0F1923] border border-[#2A3F52] rounded-lg px-3 py-2 text-white ' +
    'font-mono text-sm focus:outline-none focus:border-[#3B82F6] transition-colors w-full';
  const labelCls = 'text-[#8A9BB0] text-xs uppercase tracking-wide';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-lg max-h-[90vh] overflow-y-auto
                   bg-[#1C2B3A] border border-[#2A3F52] rounded-t-2xl sm:rounded-2xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-semibold text-lg">{flight ? 'Edit Flight' : 'Add Flight'}</h2>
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
            <span className={labelCls}>Aircraft</span>
            <select className={inputCls} value={v.aircraftId}
                    onChange={(e) => handleAircraft(e.target.value)}>
              <option value="">— select —</option>
              {aircraft.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.registration}{a.name ? ` — ${a.name}` : ''} ({a.aircraftType})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Departure</span>
            <select className={inputCls} value={v.departureId}
                    onChange={(e) => set({ departureId: e.target.value })}>
              <option value="">— select —</option>
              {airports.map((a) => (
                <option key={a._id} value={a._id}>{a.icao}{a.displayName ? ` — ${a.displayName}` : ''}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Destination</span>
            <select className={inputCls} value={v.destinationId}
                    onChange={(e) => set({ destinationId: e.target.value })}>
              <option value="">— select —</option>
              {airports.map((a) => (
                <option key={a._id} value={a._id}>{a.icao}{a.displayName ? ` — ${a.displayName}` : ''}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Departure Time</span>
            <input type="time" autoComplete="off" className={inputCls}
                   value={v.departureTime} onChange={(e) => handleTime('departureTime', e.target.value)} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Landing Time</span>
            <input type="time" autoComplete="off" className={inputCls}
                   value={v.landingTime} onChange={(e) => handleTime('landingTime', e.target.value)} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Duration (h:mm)</span>
            <input type="text" inputMode="numeric" placeholder="0:00" className={inputCls}
                   value={v.duration} onChange={(e) => handleDuration(e.target.value)} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Landings</span>
            <input type="number" min="0" className={inputCls}
                   value={v.landings} onChange={(e) => set({ landings: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>SEP (h:mm)</span>
            <input type="text" placeholder="0:00" className={inputCls}
                   value={v.sep} onChange={(e) => set({ sep: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>UL (h:mm)</span>
            <input type="text" placeholder="0:00" className={inputCls}
                   value={v.ul} onChange={(e) => set({ ul: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>PIC (h:mm)</span>
            <input type="text" placeholder="0:00" className={inputCls}
                   value={v.pic} onChange={(e) => set({ pic: e.target.value })} />
          </label>

          <label className="flex flex-col gap-1">
            <span className={labelCls}>Dual (h:mm)</span>
            <input type="text" placeholder="0:00" className={inputCls}
                   value={v.dual}
                   onChange={(e) => set({ dual: e.target.value, isUPF: (hhmmToMinutes(e.target.value) ?? 0) > 0 ? v.isUPF : false })} />
          </label>

          <label className="flex items-center gap-2 col-span-2 mt-1">
            <input type="checkbox" disabled={!canUPF} checked={canUPF && v.isUPF}
                   onChange={(e) => set({ isUPF: e.target.checked })}
                   className="w-4 h-4 accent-[#3B82F6] disabled:opacity-40" />
            <span className={`text-sm ${canUPF ? 'text-[#E8EDF2]' : 'text-[#8A9BB0]'}`}>
              ÜPF (refresher with FI) — requires Dual time
            </span>
          </label>

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Notes</span>
            <textarea rows={2} className={inputCls}
                      value={v.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>

          <div className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Crew (max 2)</span>
            <PilotSelector
              value={v.pilotIds}
              onChange={(ids) => set({ pilotIds: ids })}
              pilots={pilots ?? []}
            />
          </div>

          <label className="flex flex-col gap-1 col-span-2">
            <span className={labelCls}>Passengers</span>
            <input type="text" autoComplete="off" className={inputCls}
                   placeholder="e.g. Familie Müller, 3 Vereinsmitglieder"
                   value={v.passengers} onChange={(e) => set({ passengers: e.target.value })} />
          </label>
        </div>

        {warnings.length > 0 && (
          <ul className="mt-3 space-y-1">
            {warnings.map((w) => (
              <li key={w} className="text-[#F59E0B] text-xs font-mono">⚠ {w}</li>
            ))}
          </ul>
        )}

        <div className="flex gap-3 mt-5">
          <button type="submit"
                  className="flex-1 px-4 py-2.5 bg-[#3B82F6] hover:bg-blue-500 text-white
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
