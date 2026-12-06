// T-047 criterion A2: a malformed address (`?%`, `?seed=%E0%A4%A`) never blocks the page. src/sim/seed.js (validated in T-046,
// read-only) lets decodeURIComponent throw; the page only reads the address through src/ui/url.js, which never throws and then
// draws the seed at random. Case 18: ?seed= is read only with ?test=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { data } from './helpers.js';
import { safeQuery, isTestMode, drawSeed } from '../../src/ui/url.js';
import { parseQuery } from '../../src/sim/seed.js';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
const MALFORMED = ['?%', '?seed=%E0%A4%A', '?test=1&seed=%E0%A4%A', '?%E0=1', '?a=%&test=1', '%%%', '?seed=%ZZ'];

test('A2: the simulation parser still throws on a malformed address (the limit that src/ui/url.js guards)', () => {
  assert.throws(() => parseQuery('?%'), URIError);
  assert.throws(() => parseQuery('?seed=%E0%A4%A'), URIError);
});

test('A2: safeQuery never throws; an undecodable pair is left out, the others are kept, the first value wins', () => {
  for (const q of MALFORMED) assert.doesNotThrow(() => safeQuery(q), q);
  assert.deepEqual({ ...safeQuery('?%') }, {});
  assert.deepEqual({ ...safeQuery('?seed=%E0%A4%A') }, {});
  assert.deepEqual({ ...safeQuery('?test=1&seed=%E0%A4%A') }, { test: '1' });
  assert.deepEqual({ ...safeQuery('?a=%&test=1') }, { test: '1' });
  assert.deepEqual({ ...safeQuery('?x=%41&x=2&flag') }, { x: 'A', flag: '' });
  assert.deepEqual({ ...safeQuery('') }, {});
  assert.deepEqual({ ...safeQuery(undefined) }, {});
  assert.equal(safeQuery('?__proto__=1&test=1').test, '1');
});

test('A2: isTestMode reads ?test=1 even next to a malformed pair, and only the exact value 1', () => {
  assert.equal(isTestMode('?test=1&seed=%E0%A4%A'), true);
  assert.equal(isTestMode('?%'), false);
  assert.equal(isTestMode('?test=true'), false);
  assert.equal(isTestMode(''), false);
});

test('A2 and case 18: drawSeed never throws; a malformed address gives a random seed in [graine_min, graine_max]', () => {
  const lo = data.rules.graine_min, hi = data.rules.graine_max;
  for (const q of MALFORMED) {
    for (const r of [0, 0.5, 0.999999]) {
      const s = drawSeed(data, q, () => r);
      assert.ok(Number.isInteger(s) && s >= lo && s <= hi, `${q}: ${s}`);
      assert.equal(s, lo + Math.floor(r * (hi - lo + 1)));
    }
  }
  assert.equal(drawSeed(data, '?test=1&seed=42', () => 0.5), 42, 'test mode: the seed of the address');
  assert.equal(drawSeed(data, '?seed=42', () => 0), lo, 'case 18: ?seed= without ?test=1 is ignored');
});

test('A2: main.js reads the address only through src/ui/url.js; the test hooks exist only in test mode', () => {
  const main = fs.readFileSync(path.join(SRC, 'main.js'), 'utf8');
  assert.ok(!/\b(pickSeed|parseQuery)\b/.test(main), 'main.js never calls the throwing parser');
  assert.ok(!/URLSearchParams/.test(main));
  assert.match(main, /drawSeed\(data, location\.search, Math\.random\)/);
  assert.match(main, /const testMode = isTestMode\(location\.search\)/);
  const hooks = main.split('\n').map((l, i) => [l, i]).filter(([l]) => /window\.__b1\s*=/.test(l));
  assert.equal(hooks.length, 1, 'one assignment of window.__b1');
  const before = main.split('\n').slice(0, hooks[0][1]).reverse().find((l) => /^\S/.test(l));
  assert.equal(before, 'if (testMode) {', 'window.__b1 is assigned inside if (testMode) { ... }');
  for (const f of fs.readdirSync(SRC, { recursive: true }).filter((x) => x.endsWith('.js') && !x.startsWith('sim'))) {
    if (f.endsWith(path.join('ui', 'url.js'))) continue;
    const src = fs.readFileSync(path.join(SRC, f), 'utf8');
    assert.ok(!/\bparseQuery\b|\bpickSeed\b|decodeURIComponent/.test(src), `${f} reads the address without the guard`);
  }
});
