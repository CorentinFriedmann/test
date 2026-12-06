// Determinism across JavaScript engines (T-046): Math.sin, Math.cos and Math.atan2 differ in the last bit between Node and
// Chromium, so src/sim/ uses the IEEE-only versions of src/sim/util.js. The browser test (tests/e2e/b1-core.cjs) checks that the
// bundle plays the same games as Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sin, cos, atan2, hypot, sq } from '../../src/sim/util.js';

const SIM_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'sim');

test('util: sin, cos and atan2 agree with Math to about 1e-15 over the angles of the game', () => {
  let worst = 0;
  for (let i = -20000; i <= 20000; i++) {
    const a = i * 0.00083; // about -16.6 to 16.6 rad
    worst = Math.max(worst, Math.abs(sin(a) - Math.sin(a)), Math.abs(cos(a) - Math.cos(a)));
  }
  assert.ok(worst < 2e-15, `sin/cos worst error ${worst}`);
  let w2 = 0;
  for (let i = 0; i < 4000; i++) {
    const y = Math.sin(i * 1.7) * 150, x = Math.cos(i * 0.9) * 150 - 3;
    w2 = Math.max(w2, Math.abs(atan2(y, x) - Math.atan2(y, x)));
  }
  assert.ok(w2 < 2e-15, `atan2 worst error ${w2}`);
  assert.deepEqual([sin(0), cos(0), atan2(0, 1), atan2(0, 0), atan2(1, 0), atan2(-1, 0)], [0, 1, 0, 0, Math.PI / 2, -Math.PI / 2]);
  assert.ok(Math.abs(atan2(0.5, -1) - Math.atan2(0.5, -1)) < 1e-15 && Math.abs(atan2(-0.5, -1) - Math.atan2(-0.5, -1)) < 1e-15);
  assert.equal(hypot(3, 4), 5);
  assert.equal(sq(-3), 9);
});

test('src/sim/ uses no engine-dependent Math function (sin, cos, atan2, hypot, pow, exp, log...) nor **, outside util.js', () => {
  const forbidden = /\bMath\s*\.\s*(sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|hypot|pow|exp|expm1|log|log1p|log2|log10|cbrt)\b|\*\*/;
  const problems = [];
  for (const f of fs.readdirSync(SIM_DIR).filter((x) => x.endsWith('.js') && x !== 'util.js')) {
    fs.readFileSync(path.join(SIM_DIR, f), 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?(\*\/|$)/g, '').replace(/^\s*\*.*$/, ''); // comments left out
      if (forbidden.test(code)) problems.push(`src/sim/${f}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(problems, []);
});

test('A3 (T-047): util.js itself uses only Math functions that every engine computes exactly (sqrt, round, floor, abs, imul, min, max)', () => {
  const allowed = new Set(['sqrt', 'round', 'floor', 'abs', 'imul', 'min', 'max', 'PI']);
  const src = fs.readFileSync(path.join(SIM_DIR, 'util.js'), 'utf8').split('\n')
    .map((line) => line.replace(/\/\/.*$/, '').replace(/\/\*.*?(\*\/|$)/g, '').replace(/^\s*\*.*$/, '')).join('\n');
  const used = [...src.matchAll(/\bMath\s*\.\s*(\w+)/g)].map((m) => m[1]);
  assert.ok(used.length > 0);
  assert.deepEqual([...new Set(used)].filter((f) => !allowed.has(f)), [], 'Math functions outside the list');
  assert.ok(!/\*\*/.test(src), 'no ** in util.js');
});
