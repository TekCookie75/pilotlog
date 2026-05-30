// src/utils/format.js
// Small presentational formatting helpers shared across components.

// Pilot display name — always "{firstName} {lastName}", never abbreviated (Section 1.1).
export function pilotFullName(pilot) {
  return `${pilot.firstName} ${pilot.lastName}`;
}
