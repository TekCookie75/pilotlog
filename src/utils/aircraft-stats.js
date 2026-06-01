// src/utils/aircraft-stats.js
// Per-aircraft proficiency statistics (Ext-3 §3.1). Pure functions; durations on flights
// are integer minutes, returned here as decimal hours.
import dayjs from 'dayjs';

/**
 * Derives the license type for an aircraft from its aircraftType field.
 * SEP → LAPL_A   |   UL → SPL_UL
 * No field is stored on the aircraft document — this is always computed.
 */
export function getLicenseTypeForAircraft(aircraft) {
  return aircraft.aircraftType === 'SEP' ? 'LAPL_A' : 'SPL_UL';
}

/**
 * Computes proficiency statistics for a single aircraft.
 *
 * @param {Flight[]}  allFlights  — full flight array (all years)
 * @param {string}    aircraftId  — aircraft document _id
 * @param {{ targetHoursPerYear: number, currentDays: number, rustyDays: number }} thresholds
 *   — from the license associated with this aircraft's type
 * @returns {{ totalHours, hours12m, hours90d, landingsTotal,
 *             daysSinceLastFlight, targetHoursPerYear, status,
 *             intervals12m, intervals24m }}
 */
export function computeAircraftStats(allFlights, aircraftId, thresholds) {
  const { currentDays, rustyDays, targetHoursPerYear } = thresholds;
  const flights = allFlights.filter(f => f.aircraftId === aircraftId);

  const sorted = [...flights].sort((a, b) => b.date.localeCompare(a.date));
  const daysSinceLastFlight = sorted.length > 0
    ? Math.floor((new Date() - new Date(sorted[0].date)) / 86400000)
    : null;

  const cut12m = dayjs().subtract(12, 'month').toDate();
  const cut24m = dayjs().subtract(24, 'month').toDate();
  const cut90d = dayjs().subtract(90, 'day').toDate();

  const hours12m     = flights.filter(f => new Date(f.date) >= cut12m)
                              .reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const hours90d     = flights.filter(f => new Date(f.date) >= cut90d)
                              .reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const totalHours   = flights.reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const landingsTotal = flights.reduce((s, f) => s + f.landings, 0);

  let status;
  if      (daysSinceLastFlight === null)              status = 'INACTIVE';
  else if (daysSinceLastFlight <= currentDays)        status = 'CURRENT';
  else if (daysSinceLastFlight <= rustyDays)          status = 'RUSTY';
  else                                                status = 'INACTIVE';

  return { totalHours, hours12m, hours90d, landingsTotal,
           daysSinceLastFlight, targetHoursPerYear, status,
           intervals12m: computeIntervalStats(flights, cut12m),
           intervals24m: computeIntervalStats(flights, cut24m) };
}

/**
 * Min / max / average whole-day gaps between consecutive flights within a window.
 *
 * Gaps are the pairwise day-deltas between date-ordered flights whose date falls in
 * `cutoff`..now (boundary-crossing gaps are NOT counted, and the open gap to today is
 * excluded — completed flight-to-flight intervals only). Fewer than 2 in-window
 * flights means there are no gaps, so the result is `null` (rendered as "—").
 *
 * @param {Flight[]} flights  — flights for ONE aircraft (already aircraft-filtered)
 * @param {Date}     cutoff   — window start; only flights with date ≥ cutoff count
 * @returns {{ min: number, max: number, avg: number, gaps: number, flights: number } | null}
 */
export function computeIntervalStats(flights, cutoff) {
  const inWindow = flights
    .filter(f => new Date(f.date) >= cutoff)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (inWindow.length < 2) return null;

  const gaps = [];
  for (let i = 1; i < inWindow.length; i++) {
    gaps.push(dayjs(inWindow[i].date).diff(dayjs(inWindow[i - 1].date), 'day'));
  }
  const sum = gaps.reduce((s, g) => s + g, 0);
  return {
    min: Math.min(...gaps),
    max: Math.max(...gaps),
    avg: Math.round((sum / gaps.length) * 10) / 10,
    gaps: gaps.length,
    flights: inWindow.length,
  };
}
