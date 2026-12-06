// Reading of the page address (B1_SPEC §2.3 and case 18; T-047 criterion A2). A malformed address (`?%`, `?seed=%E0%A4%A`)
// never blocks the page: src/sim/seed.js (validated in T-046, read-only here) lets decodeURIComponent throw, so every call
// from the page goes through the two guarded functions below. Pure: the caller passes the address and the random source.
import { pickSeed, parseQuery } from '../sim/seed.js';

function decodeOrNull(s) {
  try { return decodeURIComponent(s); } catch { return null; }
}

/** "?a=1&b=2" -> { a: '1', b: '2' }, never throws: an undecodable pair is left out, the others are kept. */
export function safeQuery(search) {
  try { return parseQuery(search); } catch { /* malformed address: tolerant reading below */ }
  const out = Object.create(null);
  for (const part of String(search || '').replace(/^\?/, '').split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = decodeOrNull(i < 0 ? part : part.slice(0, i)), v = i < 0 ? '' : decodeOrNull(part.slice(i + 1));
    if (k === null || v === null) continue;
    if (!(k in out)) out[k] = v;
  }
  return out;
}

/** True when the address asks for the test hooks (?test=1). */
export const isTestMode = (search) => safeQuery(search).test === '1';

/**
 * Seed of the next game (pickSeed of src/sim/seed.js: random, ?seed=N only with ?test=1). If the address cannot be read,
 * the seed is drawn at random, as if there were no address (criterion A2).
 */
export function drawSeed(data, search, random) {
  try { return pickSeed(data, search, random); } catch { return pickSeed(data, '', random); }
}
