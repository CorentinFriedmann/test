// Seed of a game (B1_SPEC §2.3, case 18): always drawn at random between graine_min and graine_max, never chosen; the URL
// value ?seed=N is used only with ?test=1 (automated tests). Pure: the caller (main.js) passes the random source.
import { rule } from '../data/load.js';

/** Parses "?a=1&b=2" into a plain object (no browser global in src/sim). */
export function parseQuery(search) {
  const out = {};
  for (const part of String(search || '').replace(/^\?/, '').split('&')) {
    if (!part) continue;
    const i = part.indexOf('=');
    const k = decodeURIComponent(i < 0 ? part : part.slice(0, i)), v = i < 0 ? '' : decodeURIComponent(part.slice(i + 1));
    if (!(k in out)) out[k] = v;
  }
  return out;
}

/** Seed of the next game: random in [graine_min, graine_max]; ?seed=N only when ?test=1 is present. */
export function pickSeed(data, search, random) {
  const q = parseQuery(search);
  if (q.test === '1' && /^\d+$/.test(q.seed || '')) return Number(q.seed);
  const lo = rule(data, 'graine_min'), hi = rule(data, 'graine_max');
  return lo + Math.floor(random() * (hi - lo + 1));
}
