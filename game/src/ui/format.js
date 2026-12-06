// Formats of the on-screen numbers (B1_SPEC §9): M:SS clocks, whole heat, template slots "{name}" of b1_textes.csv. Pure.

/** Whole seconds -> "M:SS" (minutes are not padded: 4:31, 12:05). */
export function mmss(totalS) {
  const s = Math.max(0, Math.floor(totalS));
  const sec = s % 60;
  return `${(s - sec) / 60}:${sec < 10 ? '0' : ''}${sec}`;
}

// Tolerance of the rounding: a counter decreased tick after tick by 1/30 s carries float noise (299.99999999 or
// 300.0000001 for 300); the noise must never move a displayed second.
const EPS = 1e-6;

/** "{temps}": his time, M:SS rounded up (B1_SPEC §9: a non-zero reserve never reads 0:00). */
export const mmssUp = (s) => mmss(Math.ceil(Math.max(0, s) - EPS));

/** Minute of a game (§11.2): number of steps divided by the frequency, whole seconds rounded down. */
export const minuteOf = (tick, hz) => Math.floor(tick / hz);

/** "{chaleur}": whole heat, rounded up like the counters (a heat above 0 never reads 0). */
export const heatInt = (h) => Math.max(0, Math.ceil(h - EPS));

/** Fills the "{name}" slots of a text of b1_textes.csv; an unknown slot is left as it is (visible in the tests). */
export function fill(template, values) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m));
}
