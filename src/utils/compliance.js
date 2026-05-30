// src/utils/compliance.js
// Core business logic — pure functions, no side effects (Section 7).
// Durations are integer minutes throughout; thresholds use minutes (720 = 12h, 360 = 6h).
import dayjs from 'dayjs';

// ── Rolling window helper ────────────────────────────────────────────────────
// Returns a Date representing exactly N months ago from today.
// IMPORTANT: must use Day.js — JavaScript's native Date.setMonth() overflows on
// month-end dates (e.g. 31 Mar - 1 month = 3 Mar, not 28 Feb), which would
// incorrectly exclude edge-case flights from the compliance window.
function monthsAgo(n) {
  return dayjs().subtract(n, 'month').toDate();
}

// Filter flights within the last N months.
function flightsInWindow(flights, months) {
  const cutoff = monthsAgo(months);
  return flights.filter(f => new Date(f.date) >= cutoff);
}

// ── LAPL(A) compliance — FCL.140.A ───────────────────────────────────────────
export function computeLAPLCompliance(flights) {
  const f24 = flightsInWindow(flights, 24);
  const f18 = flightsInWindow(flights, 18);

  const picMinutes24 = f24.reduce((s, f) => s + f.picMinutes, 0);
  const landings24   = f24.reduce((s, f) => s + f.landings,   0);
  const upfCount24   = f24.filter(f => f.isUPF && f.dualMinutes > 0).length;

  const picMinutes18 = f18.reduce((s, f) => s + f.picMinutes, 0);
  const landings18   = f18.reduce((s, f) => s + f.landings,   0);
  const upfCount18   = f18.filter(f => f.isUPF && f.dualMinutes > 0).length;

  const valid24 = picMinutes24 >= 720 && landings24 >= 12 && upfCount24 >= 1;
  const valid18 = picMinutes18 >= 720 && landings18 >= 12 && upfCount18 >= 1;

  return {
    picHours24: picMinutes24 / 60,
    landings24,
    upfCount24,
    picHours18: picMinutes18 / 60,
    landings18,
    upfCount18,
    status: !valid24 ? 'INVALID' : !valid18 ? 'WARNING' : 'VALID',
    // Per-requirement pass/fail for table rows
    rows: [
      { label: 'PIC Flight Hours',          value24: picMinutes24 / 60, min: 12, value18: picMinutes18 / 60, unit: 'h', pass: picMinutes24 >= 720 },
      { label: 'Starts & Landings',         value24: landings24,        min: 12, value18: landings18,        unit: '',  pass: landings24 >= 12    },
      { label: 'Refresher ÜPF (with FI)',  value24: upfCount24,        min: 1,  value18: upfCount18,        unit: '',  pass: upfCount24 >= 1     },
    ],
  };
}

// ── SPL (UL) compliance — §45 LuftPersV ──────────────────────────────────────
export function computeSPLCompliance(flights) {
  const f24 = flightsInWindow(flights, 24);
  const f18 = flightsInWindow(flights, 18);

  // SEP and UL both count for SPL total hours
  const totalMinutes24 = f24.reduce((s, f) => s + f.durationMinutes, 0);
  const picMinutes24   = f24.reduce((s, f) => s + f.picMinutes,      0);
  const landings24     = f24.reduce((s, f) => s + f.landings,        0);
  const upfUL24        = f24.filter(f => f.isUPF && f.ulMinutes > 0 && f.dualMinutes > 0).length;

  const totalMinutes18 = f18.reduce((s, f) => s + f.durationMinutes, 0);
  const picMinutes18   = f18.reduce((s, f) => s + f.picMinutes,      0);
  const landings18     = f18.reduce((s, f) => s + f.landings,        0);
  const upfUL18        = f18.filter(f => f.isUPF && f.ulMinutes > 0 && f.dualMinutes > 0).length;

  const valid24 = totalMinutes24 >= 720 && picMinutes24 >= 360 && landings24 >= 12 && upfUL24 >= 1;
  const valid18 = totalMinutes18 >= 720 && picMinutes18 >= 360 && landings18 >= 12 && upfUL18 >= 1;

  return {
    totalHours24: totalMinutes24 / 60,
    picHours24:   picMinutes24   / 60,
    landings24,
    upfCount24:   upfUL24,
    totalHours18: totalMinutes18 / 60,
    picHours18:   picMinutes18   / 60,
    landings18,
    upfCount18:   upfUL18,
    status: !valid24 ? 'INVALID' : !valid18 ? 'WARNING' : 'VALID',
    rows: [
      { label: 'Total Flight Hours (SEP+UL)', value24: totalMinutes24 / 60, min: 12, value18: totalMinutes18 / 60, unit: 'h', pass: totalMinutes24 >= 720 },
      { label: 'thereof as PIC',              value24: picMinutes24 / 60,   min: 6,  value18: picMinutes18 / 60,   unit: 'h', pass: picMinutes24 >= 360   },
      { label: 'Starts & Landings',           value24: landings24,          min: 12, value18: landings18,          unit: '',  pass: landings24 >= 12      },
      { label: 'ÜPF on UL with FI',          value24: upfUL24,             min: 1,  value18: upfUL18,             unit: '',  pass: upfUL24 >= 1           },
    ],
  };
}

// ── Personal flight-practice indicator (Ext-2) ───────────────────────────────
/**
 * Personal flight proficiency indicator — NOT a legal compliance check.
 * Measures practice against annual target hours from the license's proficiency config.
 *
 * @param {Flight[]}  flights       — full flight array (all years)
 * @param {'LAPL_A'|'SPL_UL'} licenseType
 * @param {{ targetHoursPerYear: number, currentDays: number, rustyDays: number }} thresholds
 * @returns {{ status, hoursLast12m, targetHours, daysSinceLastFlight }}
 */
export function computePracticeIndicator(flights, licenseType, thresholds) {
  const { targetHoursPerYear, currentDays, rustyDays } = thresholds;
  const window12m = flightsInWindow(flights, 12);

  let hoursLast12m, relevantAll;

  if (licenseType === 'LAPL_A') {
    // LAPL practice = total PIC hours (SEP + UL both count per mutual credit rule)
    hoursLast12m = window12m.reduce((s, f) => s + f.picMinutes, 0) / 60;
    relevantAll  = flights.filter(f => f.picMinutes > 0);
  } else {
    // SPL practice = UL-specific hours only
    hoursLast12m = window12m.reduce((s, f) => s + f.ulMinutes, 0) / 60;
    relevantAll  = flights.filter(f => f.ulMinutes > 0);
  }

  const sorted = [...relevantAll].sort((a, b) => b.date.localeCompare(a.date));
  const daysSinceLastFlight = sorted.length > 0
    ? Math.floor((new Date() - new Date(sorted[0].date)) / 86400000)
    : null;

  const neverFlown = daysSinceLastFlight === null;
  let status;
  if (!neverFlown
      && hoursLast12m >= targetHoursPerYear * 0.75
      && daysSinceLastFlight <= currentDays) {
    status = 'GOOD';
  } else if (!neverFlown
      && hoursLast12m >= targetHoursPerYear * 0.40
      && daysSinceLastFlight <= rustyDays) {
    status = 'FAIR';
  } else {
    status = 'LOW';
  }

  return { status, hoursLast12m, targetHours: targetHoursPerYear, daysSinceLastFlight };
}

// ── Annual summary ───────────────────────────────────────────────────────────
export function computeAnnualSummary(flights, year) {
  const yearFlights = flights.filter(f => f.date.startsWith(String(year)));
  return {
    year,
    totalHours: yearFlights.reduce((s, f) => s + f.durationMinutes, 0) / 60,
    sepHours:   yearFlights.reduce((s, f) => s + f.sepMinutes,      0) / 60,
    ulHours:    yearFlights.reduce((s, f) => s + f.ulMinutes,       0) / 60,
    picHours:   yearFlights.reduce((s, f) => s + f.picMinutes,      0) / 60,
    dualHours:  yearFlights.reduce((s, f) => s + f.dualMinutes,     0) / 60,
    landings:   yearFlights.reduce((s, f) => s + f.landings,        0),
  };
}

// ── Current-year extrapolation ───────────────────────────────────────────────
export function computeExtrapolation(flights) {
  const year    = new Date().getFullYear();
  const ytd     = flights.filter(f => f.date.startsWith(String(year)));
  const jan1    = new Date(year, 0, 1);
  const today   = new Date();
  const elapsed = Math.max(1, Math.floor((today - jan1) / 86400000) + 1);

  const hoursYTD    = ytd.reduce((s, f) => s + f.durationMinutes, 0) / 60;
  const landingsYTD = ytd.reduce((s, f) => s + f.landings, 0);

  return {
    year,
    hoursYTD,
    landingsYTD,
    daysElapsed:       elapsed,
    dailyRateHours:    hoursYTD / elapsed,
    projectedHours:    Math.round((hoursYTD / elapsed) * 365 * 10) / 10,
    projectedLandings: Math.round((landingsYTD / elapsed) * 365),
  };
}
