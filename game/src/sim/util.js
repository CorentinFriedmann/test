// Small pure helpers of the simulation. Math.sin, Math.cos and Math.atan2 differ in the last bit between JavaScript engines
// (measured in T-046: Node 22 and the preinstalled Chromium disagree on 3 to 18 % of the values), which would let the same seed
// and the same inputs play differently in the browser and in the Node tests. The simulation therefore uses the versions below,
// built only on IEEE basic operations (+, -, *, /, sqrt), which every engine computes exactly the same way. Kernels and
// constants: fdlibm (Sun Microsystems, freely redistributable), as in most libm; accuracy about 1 ulp, enough for a game.
export const hypot = (a, b) => Math.sqrt(a * a + b * b);
export const sq = (v) => v * v;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const round4 = (v) => Math.round(v * 1e4) / 1e4;

const PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11, INV_PIO2 = 6.36619772367581382433e-01;
const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04;
const S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05;
const C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;

function kSin(r) { const z = r * r; return r + z * r * (S1 + z * (S2 + z * (S3 + z * (S4 + z * (S5 + z * S6))))); }
function kCos(r) { const z = r * r; return 1 - (0.5 * z - z * z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))))); }

/** Reduction to [-pi/4, pi/4] (Cody-Waite, exact for |x| up to about 1e6 rad; wrap angles before that). */
function reduce(x) {
  const k = Math.round(x * INV_PIO2);
  return { r: (x - k * PIO2_1) - k * PIO2_1T, q: ((k % 4) + 4) % 4 };
}
export function sin(x) {
  const { r, q } = reduce(x);
  return q === 0 ? kSin(r) : q === 1 ? kCos(r) : q === 2 ? -kSin(r) : -kCos(r);
}
export function cos(x) {
  const { r, q } = reduce(x);
  return q === 0 ? kCos(r) : q === 1 ? -kSin(r) : q === 2 ? -kCos(r) : kSin(r);
}

const ATAN_HI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const ATAN_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
const PI = Math.PI, PI_LO = 1.2246467991473532e-16; // Math.PI is the exact double of fdlibm's pi

/** atan(x) for x >= 0 (fdlibm). */
function atanPos(x) {
  if (x > 1e18) return ATAN_HI[3] + ATAN_LO[3];
  let id;
  if (x < 0.4375) id = -1;
  else if (x < 1.1875) { if (x < 0.6875) { id = 0; x = (2 * x - 1) / (2 + x); } else { id = 1; x = (x - 1) / (x + 1); } } else if (x < 2.4375) {
    id = 2; x = (x - 1.5) / (1 + 1.5 * x);
  } else { id = 3; x = -1 / x; }
  const z = x * x, w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  return ATAN_HI[id] - ((x * (s1 + s2) - ATAN_LO[id]) - x);
}

/** atan2(y, x) in (-pi, pi], deterministic across engines. */
export function atan2(y, x) {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  if (x === 0) return y > 0 ? ATAN_HI[3] + ATAN_LO[3] : y < 0 ? -(ATAN_HI[3] + ATAN_LO[3]) : 0;
  const a = atanPos(Math.abs(y / x));
  if (x > 0) return y < 0 ? -a : a;
  return y < 0 ? (a - PI_LO) - PI : PI - (a - PI_LO);
}
