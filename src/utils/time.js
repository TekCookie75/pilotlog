// src/utils/time.js
// Duration arithmetic. All durations elsewhere are stored as integer MINUTES;
// these helpers convert to/from the "h:mm" display form and decimal hours.

// "09:15" + "10:24" -> 69 (minutes)
export function timesToMinutes(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const minutes = (eh * 60 + em) - (sh * 60 + sm);
  return minutes < 0 ? minutes + 1440 : minutes; // handle midnight crossing
}

// 69 -> "1:09"
export function minutesToHHMM(minutes) {
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

// "1:09" -> 69   |   empty/null -> null (NOT 0)
// Callers must distinguish 'no time entered' from 'zero-duration flight'.
// Returning 0 for empty input caused silent form validation failures.
export function hhmmToMinutes(hhmm) {
  if (!hhmm || hhmm.trim() === '') return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

// 69 -> 1.15 (decimal hours, rounded to 2dp)
export function minutesToDecimal(minutes) {
  return Math.round(minutes / 60 * 100) / 100;
}

// 1.15 (decimal hours) -> "1:09"
// compliance.js sums integer minutes then divides by 60, so multiplying back and
// rounding recovers the exact minute count for h:mm display (Section 9.4).
export function decimalHoursToHHMM(hours) {
  return minutesToHHMM(Math.round(hours * 60));
}

// ── Inline validation (Section 9, "tests as comments") ───────────────────────
// timesToMinutes('09:15', '10:24') === 69
// timesToMinutes('23:30', '00:15') === 45      // crosses midnight
// minutesToHHMM(69)  === '1:09'
// minutesToHHMM(0)   === '0:00'
// minutesToHHMM(600) === '10:00'
// hhmmToMinutes('1:09') === 69
// hhmmToMinutes('')     === null               // NOT 0
// hhmmToMinutes(null)   === null
// hhmmToMinutes('abc')  === null
// minutesToDecimal(69)  === 1.15
