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
 * Min / max / average whole-day gaps for flights within a window.
 *
 * The window runs `cutoff`..today. Min and max account for both window edges as
 * boundaries: the interval set is { window-start → first flight, each
 * flight-to-flight gap, last flight → today }. So a single flight still yields a
 * min/max (its distance to today and to the window start). The result is `null`
 * ONLY when the window holds no flights at all.
 *
 * The average instead measures the average time between REAL flights, so it uses
 * the flight-to-flight gaps alone (window edges excluded) and is therefore defined
 * only with ≥2 flights — with a single flight there is no between-flight gap, so
 * `avg` is `null` (rendered "—") while min/max still show.
 *
 * @param {Flight[]} flights  — flights for ONE aircraft (already aircraft-filtered)
 * @param {Date}     cutoff   — window start; only flights with date ≥ cutoff count
 * @returns {{ min: number, max: number, avg: number|null, gaps: number, flights: number } | null}
 */
export function computeIntervalStats(flights, cutoff) {
  const inWindow = flights
    .filter(f => new Date(f.date) >= cutoff)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (inWindow.length === 0) return null; // no flights → no meaningful data

  // Whole-day boundaries: flight dates are midnight, so anchor today and the cutoff
  // to start-of-day too — otherwise the cutoff's time-of-day truncates the window-edge
  // delta down by a day.
  const today     = dayjs().startOf('day');
  const cutoffDay = dayjs(cutoff).startOf('day');
  const first = dayjs(inWindow[0].date);
  const last  = dayjs(inWindow[inWindow.length - 1].date);

  // Flight-to-flight gaps (basis for the average).
  const gaps = [];
  for (let i = 1; i < inWindow.length; i++) {
    gaps.push(dayjs(inWindow[i].date).diff(dayjs(inWindow[i - 1].date), 'day'));
  }
  // Min/max also consider the two window-edge boundaries.
  const spread = [first.diff(cutoffDay, 'day'), today.diff(last, 'day'), ...gaps];

  const avg = gaps.length > 0
    ? Math.round((gaps.reduce((s, g) => s + g, 0) / gaps.length) * 10) / 10
    : null;

  return {
    min: Math.min(...spread),
    max: Math.max(...spread),
    avg,
    gaps: gaps.length,
    flights: inWindow.length,
  };
}
