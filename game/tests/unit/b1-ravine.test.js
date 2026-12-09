// T-048: the bottom of the ravine after the snow bridge has given way (B1_SPEC §6.3, §2.2, case 14), found broken during the
// B1 trial (ESSAI_B1 §2). D1: a push off the axis from one bank to the other used to be thrown away without any answer (no
// move, no "bord"). The gully now has a width, the corridor width of b1_regles.csv, and its sides are the soft wall of §2.2.
// What does not change: the way out of the gully (24 m toward the bank, at the walking or duo pace, never running), the
// "danger couloir" events, the bridge draw.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL_INPUT } from '../../src/sim/sim.js';
import { mulberry32, hashStr } from '../../src/sim/rng.js';
import { data, newSim, inp, run, place, walkTo, eventsOf, reachHiker } from './helpers.js';
import { heightGrid, surfaceAt } from '../../src/render/zones.js';
import { LOOK } from '../../src/render/look.js';

const R = data.rules;
const HZ = 30;
const SEED = 87138; // seed of the trial (ESSAI_B1 §2): the bridge gives way under a running player, it holds a walking one
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const bridgeDraws = (seed, n = 2) => { const r = mulberry32((seed ^ hashStr('pont')) >>> 0); return Array.from({ length: n }, () => r()); };
const findSeed = (pred) => { for (let s = 1; s < 5000; s++) if (pred(bridgeDraws(s), s)) return s; throw new Error('no seed'); };
/** Map scale of the gully: 2 x couloir_longueur walked are drawn on the P-Q line. */
const scale = (sim) => Math.hypot(sim.world.nodes.Q.x - sim.world.nodes.P.x, sim.world.nodes.Q.y - sim.world.nodes.P.y) / (2 * R.couloir_longueur);

// The route of the trial from the refuge to P on the west side (crest, fork K, clues G B H), every leg a segment of b1_troncons.csv.
const TO_P = ['S0', 'J8', 'C1', 'C1e', 'C2', 'C2e', 'J5', 'F', 'K', 'G', 'B', 'H', 'P'];

// The ten pushes of the acceptance criterion: forward with the look in eight directions, and side steps looking north.
// Forward is (-sin yaw, cos yaw): north yaw 0, east -pi/2, west pi/2.
const Q8 = Math.PI / 4;
const PUSHES = [
  ['avancer N', { moveF: 1, yaw: 0 }], ['avancer NE', { moveF: 1, yaw: -Q8 }], ['avancer E', { moveF: 1, yaw: -2 * Q8 }],
  ['avancer SE', { moveF: 1, yaw: -3 * Q8 }], ['avancer S', { moveF: 1, yaw: Math.PI }], ['avancer SO', { moveF: 1, yaw: 3 * Q8 }],
  ['avancer O', { moveF: 1, yaw: 2 * Q8 }], ['avancer NO', { moveF: 1, yaw: Q8 }],
  ['pas de côté gauche (Q / A), regard nord', { moveR: -1, yaw: 0 }], ['pas de côté droite (D), regard nord', { moveR: 1, yaw: 0 }],
];

/** Seed 87138, the player put south of the bridge, runs north: the bridge gives way under him (fall alone, way out). */
function fallAlone() {
  const sim = newSim(SEED), st = sim.state;
  place(sim, -4, 139);
  while (!st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0, run: true }));
  return sim;
}
/** A seed whose first draw breaks the bridge under the duo (but not under a walking player): fall at two, return. */
function fallDuo() {
  const sim = newSim(findSeed(([r]) => r < R.pont_proba_duo && r >= R.pont_proba_marche)), st = sim.state;
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  place(sim, -4, 151);
  while (!st.ravine.active) sim.step(inp({ moveF: -1, yaw: 0 }));
  return sim;
}
/** From the edge of the gully (s = 0, the tick the player steps off the bank): 1 s down it (entry) or down to the bottom. */
function descend(sim, bottom) {
  const st = sim.state;
  if (bottom) while (st.ravine.s < R.couloir_longueur) sim.step(inp({ moveF: 1, yaw: Math.PI }));
  else run(sim, HZ, inp({ moveF: 1, yaw: Math.PI }));
  assert.ok(st.ravine.active && st.ravine.s > 1, `in the gully, ${st.ravine.s} m down`);
}
/** Fall alone, climb to Q (stage 4), then still on the way out the player goes back south into the gully. */
function passageOut(bottom) {
  const sim = fallAlone(), st = sim.state;
  while (st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0 }));
  place(sim, -4, 158);
  while (!st.ravine.active) sim.step(inp({ moveF: 1, yaw: Math.PI }));
  descend(sim, bottom);
  return sim;
}
/** Fall alone, climb to Q, the hiker is found and given the thermos, the duo comes back south into the gully. */
function passageBack(bottom) {
  const sim = fallAlone(), st = sim.state;
  while (st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0 }));
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  place(sim, -4, 158);
  while (!st.ravine.active) sim.step(inp({ moveF: 1, yaw: Math.PI }));
  descend(sim, bottom);
  return sim;
}
/** The player against the east side of the gully (looking north, side step to the right until the wall), no push left. */
function againstWall() {
  const sim = fallAlone(), st = sim.state;
  while (st.ravine.u < sim.world.half) sim.step(inp({ moveR: 1, yaw: 0 }));
  sim.step(NEUTRAL_INPUT);
  return sim;
}

const SITUATIONS = [
  ['chute seul (aller), au fond', fallAlone],
  ['chute à deux (retour), au fond', fallDuo],
  ['passage aller après effondrement, à l\'entrée (1 s après le bord)', () => passageOut(false)],
  ['passage aller après effondrement, au fond', () => passageOut(true)],
  ['passage retour après effondrement, à l\'entrée (1 s après le bord)', () => passageBack(false)],
  ['passage retour après effondrement, au fond', () => passageBack(true)],
  ['contre la paroi est du couloir', againstWall],
];

/** First tick (1-based) of the push where the player has moved 0.5 m on the map or a new "bord" is logged; 0 if none in n ticks. */
function answer(sim, input, n) {
  const st = sim.state, x0 = st.player.x, y0 = st.player.y, b0 = eventsOf(sim, 'bord').length;
  for (let i = 1; i <= n; i++) {
    sim.step(input);
    if (Math.hypot(st.player.x - x0, st.player.y - y0) >= 0.5) return { tick: i, how: 'move' };
    if (eventsOf(sim, 'bord').length > b0) return { tick: i, how: 'bord' };
  }
  return { tick: 0, how: 'none' };
}

test(`reproduction (ESSAI_B1 §2): seed ${SEED}, led to P on the trail, the bridge gives way under a running player on the first crossing; walking, it holds`, () => {
  const draw = bridgeDraws(SEED)[0];
  assert.ok(near(draw, 0.5223, 5e-5) && draw >= R.pont_proba_marche && draw < R.pont_proba_course, `first draw ${draw}`);
  const lead = (sim) => {
    const st = sim.state, w = sim.world;
    assert.equal(st.side, -1, 'seed 87138 draws the good trail on the west');
    place(sim, w.nodes.R.x, w.nodes.R.y);
    for (const id of TO_P) {
      walkTo(sim, w.nodes[id].x, w.nodes[id].y, { stop: 0.1, maxTicks: 3000 });
      assert.ok(Math.hypot(st.player.x - w.nodes[id].x, st.player.y - w.nodes[id].y) <= 0.1, `reached ${id}`);
    }
    assert.ok(st.bridge.intact && st.falls === 0 && !st.outcome);
  };
  const running = newSim(SEED);
  lead(running);
  for (let i = 0; i < 900 && !running.state.falls && running.state.player.y < 158; i++) running.step(inp({ moveF: 1, yaw: 0, run: true }));
  assert.equal(running.state.falls, 1, 'running: the bridge gives way');
  assert.ok(running.state.ravine.active && running.state.ravine.to === 'Q' && near(running.state.ravine.s, R.couloir_longueur));
  assert.deepEqual(eventsOf(running, 'danger').filter((e) => ['pont', 'chute', 'couloir'].includes(e.sub)).map((e) => e.sub), ['pont', 'chute', 'couloir']);
  const walking = newSim(SEED);
  lead(walking);
  walkTo(walking, -4, 158, { stop: 0.1, maxTicks: 900 });
  assert.equal(walking.state.falls, 0, 'walking: the bridge holds');
  assert.ok(walking.state.bridge.intact && walking.state.player.y > 157.8);
});

for (const [where, make] of SITUATIONS) {
  test(`D1 (${where}): each of the ten pushes gets an answer within 2.5 s, a move of 0.5 m or "bord"`, (t) => {
    const limit = Math.round(2.5 * HZ), got = [];
    for (const [name, over] of PUSHES) {
      const sim = make();
      assert.ok(sim.state.ravine.active, `${where}: in the gully`);
      const a = answer(sim, inp(over), limit);
      got.push(`${name}: ${a.how}${a.tick ? ' at ' + (a.tick / HZ).toFixed(2) + ' s' : ''}`);
    }
    t.diagnostic(got.join(' | '));
    assert.deepEqual(got.filter((s) => s.includes('none')), [], got.join('\n'));
  });
}

test('D1: the sides of the gully are the soft wall of §2.2: the player stays inside, "bord" once after 2 s of push, then the counter is reset', () => {
  const sim = fallAlone(), st = sim.state, w = sim.world, half = w.half * scale(sim);
  const reach = Math.ceil((w.half / R.vitesse_marche) * HZ - 1e-9), delay = Math.round(R.borne_message_delai * HZ);
  let first = 0;
  for (let i = 1; i <= reach + delay + 60; i++) {
    sim.step(inp({ moveR: 1, yaw: 0 }));
    assert.ok(st.ravine.active && st.ravine.u <= w.half && Math.abs(st.player.x - -4) <= half + 1e-9, `tick ${i}`);
    if (!first && eventsOf(sim, 'bord').length) first = i;
  }
  assert.equal(st.ravine.u, w.half);
  assert.ok(near(st.player.x, -4 + half, 1e-9), `drawn half width ${half}`);
  assert.ok(Math.abs(first - (reach + delay)) <= 1, `"bord" 2 s after reaching the side (tick ${first}, side reached at ${reach})`);
  assert.equal(eventsOf(sim, 'bord').length, 1, 'once');
  sim.step(NEUTRAL_INPUT);
  assert.equal(st.player.pushS, 0);
  run(sim, 3 * HZ, inp({ moveF: 1, yaw: Math.PI / 2 })); // the other way, against the west side
  assert.ok(near(st.ravine.u, w.half - 3 * R.vitesse_marche, 1e-9), `away from the wall, the player moves at once (u ${st.ravine.u})`);
  assert.ok(near(st.ravine.s, R.couloir_longueur), 'a push across does not change the length still to climb');
  assert.equal(eventsOf(sim, 'danger', 'couloir').length, 1, 'no "danger couloir" for a move across');
});

test('exit unchanged: from the bottom, pushing toward the bank leaves after 24 m at the walking pace even running, on the axis', () => {
  for (const runFlag of [false, true]) {
    const sim = fallAlone(), st = sim.state, d0 = st.distance;
    let n = 0;
    while (st.ravine.active) { sim.step(inp({ moveF: 1, yaw: 0, run: runFlag })); n++; }
    assert.equal(n, Math.ceil((R.couloir_longueur / R.vitesse_marche) * HZ - 1e-9));
    assert.ok(near(st.distance - d0, R.couloir_longueur, 1e-6));
    assert.deepEqual([st.player.x, st.player.y], [-4, 156]);
    assert.equal(st.stage, 4);
  }
});

test('exit unchanged: at two, the climb is at the duo pace, Shift held or not', () => {
  for (const runFlag of [false, true]) {
    const sim = fallDuo(), st = sim.state;
    let n = 0;
    while (st.ravine.active) { sim.step(inp({ moveF: 1, yaw: Math.PI, run: runFlag })); n++; }
    assert.equal(n, Math.ceil((R.couloir_longueur / R.vitesse_duo) * HZ - 1e-9));
    assert.deepEqual([st.player.x, st.player.y], [-4, 142]);
  }
});

test('exit with an offset across: the same 24 m toward the bank, the player comes out on walkable ground and walks on', () => {
  const sim = againstWall(), st = sim.state, w = sim.world;
  let n = 0;
  while (st.ravine.active) { sim.step(inp({ moveF: 1, yaw: 0 })); n++; }
  assert.equal(n, Math.ceil((R.couloir_longueur / R.vitesse_marche) * HZ - 1e-9), 'the side step did not lengthen the climb');
  assert.ok(near(st.player.x, -4 + w.half * scale(sim), 1e-9) && st.player.y === 156, `out at ${st.player.x} ${st.player.y}`);
  assert.ok(w.walkable(st.player.x, st.player.y, false, false));
  assert.equal(st.stage, 4);
  const y = st.player.y;
  run(sim, HZ, inp({ moveF: 1, yaw: 0 }));
  assert.ok(st.player.y - y > 0.9 * R.vitesse_marche, 'walks on north');
});

test('"danger couloir" unchanged: two per passage (start of the descent, start of the climb), whatever the pushes across', () => {
  const sim = fallAlone(), st = sim.state;
  while (st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0 }));
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  place(sim, -4, 158);
  const n0 = eventsOf(sim, 'danger', 'couloir').length;
  while (!st.ravine.active) sim.step(inp({ moveF: 1, yaw: Math.PI }));
  // Zigzag down past the bottom, side steps both ways, back up above the bottom and down again, then out on the south bank.
  const steps = (n, over) => { for (let i = 0; i < n; i++) { sim.step(inp(over)); assert.ok(st.ravine.active, 'still in the gully'); } };
  for (let k = 0; st.ravine.s < R.couloir_longueur + 6; k++) sim.step(inp({ moveF: 1, yaw: Math.PI + (Math.floor(k / 20) % 2 ? 0.9 : -0.9) }));
  steps(40, { moveR: 1, yaw: 0 }); steps(80, { moveR: -1, yaw: 0 });
  steps(250, { moveF: 1, yaw: 0 }); // back north, above the bottom (s goes below couloir_longueur again)
  assert.ok(st.ravine.s < R.couloir_longueur - 3, `s ${st.ravine.s}`);
  let n = 0;
  while (st.ravine.active) { sim.step(inp({ moveF: 1, yaw: Math.PI })); assert.ok(++n < 3000, 'the duo gets out'); }
  assert.equal(eventsOf(sim, 'danger', 'couloir').length - n0, 2);
  assert.equal(st.player.y, 142);
  assert.equal(st.choices['6a'], 'pont');
});

// T-048, review of the technical director (B1): the bridge gone, the player comes out on the south bank (P), then walks north
// again through the bottom. The corridor of the rock crossing (T24, P to D1) overlaps the band of the bridge north of P: one
// used to walk there at bank level, up to 6.7 m above the drawn gully, then be taken back 5 m to P.
const gridOf = (w) => ({ x0: w.rect.xMin - 10, y0: w.rect.yMin - 10, step: 1, nx: 141, ny: 261 });
/** Height of the eyes' ground under the player (render/scene.js groundY), above the base slope: bank level, or the gully floor. */
const eyesGround = (st) => (st.ravine.active ? -LOOK.ravineDepth * Math.max(0, Math.min(1, 1 - Math.abs(st.ravine.s - R.couloir_longueur) / R.couloir_longueur)) : 0);

/** Pushes north (yaw 0) until out on the north bank; every tick: jump, step back, bank-level step in the band, eyes vs drawn floor. */
function northFromP(sim) {
  const st = sim.state, w = sim.world, hg = heightGrid(w, st.back, false, gridOf(w), LOOK, R.couloir_longueur);
  const out = { ticks: 0, entry: 0, entryJump: 0, maxStep: 0, maxBack: 0, bankInBand: 0, worstEyes: 0, couloir: eventsOf(sim, 'danger', 'couloir').length };
  let px = st.player.x, py = st.player.y;
  while (out.ticks < 2000 && !(st.player.y >= 156 && !st.ravine.active)) {
    const was = st.ravine.active;
    sim.step(inp({ moveF: 1, yaw: 0 }));
    out.ticks++;
    const d = Math.hypot(st.player.x - px, st.player.y - py);
    if (st.ravine.active && !was && !out.entry) { out.entry = out.ticks; out.entryJump = d; } else out.maxStep = Math.max(out.maxStep, d);
    out.maxBack = Math.max(out.maxBack, py - st.player.y);
    if (!st.ravine.active && w.inBand(st.player.y)) out.bankInBand++;
    out.worstEyes = Math.max(out.worstEyes, Math.abs(surfaceAt(hg, st.player.x, st.player.y) - eyesGround(st)));
    px = st.player.x; py = st.player.y;
  }
  out.couloir = eventsOf(sim, 'danger', 'couloir').length - out.couloir;
  return out;
}

test('B1 (review): out by P, then north through the bottom, alone and at two: in the gully at the first step into the band, the eyes on the drawn floor, no jump back', (t) => {
  const walkStep = R.vitesse_marche / HZ;
  for (const [who, make, toP] of [['seul (aller)', fallAlone, { moveF: -1, yaw: 0 }], ['à deux (retour)', fallDuo, { moveF: 1, yaw: Math.PI }]]) {
    const sim = make(), st = sim.state;
    while (st.ravine.active) sim.step(inp(toP)); // out on the south bank, on the axis
    assert.deepEqual([st.player.x, st.player.y], [-4, 142], `${who}: out at P`);
    run(sim, 15, inp(toP)); // a few steps further on the bank
    const o = northFromP(sim);
    t.diagnostic(`${who}: ${JSON.stringify(o)}`);
    assert.equal(o.bankInBand, 0, `${who}: never at bank level inside the ravine band`);
    assert.ok(o.entry > 0 && o.entry <= 15 + 1, `${who}: in the gully at the first step into the band (tick ${o.entry})`);
    assert.ok(o.entryJump <= walkStep + 1e-9 && o.maxStep <= walkStep + 1e-9, `${who}: no step longer than a walking step (${o.entryJump}, ${o.maxStep})`);
    assert.ok(o.maxBack <= 1e-9, `${who}: never taken back (${o.maxBack} m)`);
    assert.ok(o.worstEyes <= 0.5 && o.worstEyes < 1e-6, `${who}: eyes vs drawn floor ${o.worstEyes} m`);
    assert.equal(o.couloir, 2, `${who}: "danger couloir" at the start of the descent and of the climb`);
    assert.deepEqual([st.player.x, st.player.y], [-4, 156]);
  }
});

test('B1 (review), the reproduction of the review: out by P with an offset across, then north: no walk above the gully, no jump back', (t) => {
  const sim = fallAlone(), st = sim.state;
  run(sim, HZ, inp({ moveR: -1, yaw: 0 })); // 1 s to the west in the gully
  while (st.ravine.active) sim.step(inp({ moveF: -1, yaw: 0 }));
  const offset = Math.abs(st.player.x - -4);
  run(sim, 15, inp({ moveF: -1, yaw: 0 }));
  const o = northFromP(sim);
  t.diagnostic(JSON.stringify({ offset, ...o }));
  assert.ok(offset > 0.5, `out by P ${offset} m off the axis`);
  assert.equal(o.bankInBand, 0);
  assert.ok(o.maxBack <= 1e-9, `never taken back (${o.maxBack} m)`);
  assert.ok(o.worstEyes < 1e-6, `eyes vs drawn floor ${o.worstEyes} m`);
  assert.ok(o.maxStep <= R.vitesse_marche / HZ + 1e-9, 'no jump in the gully nor on the banks');
  // Entering from a bank puts the player on the axis of the gully (rule kept from 0c668de: the bots enter 0 to 0.15 m off the
  // axis, so entering with the offset would move them): a sideways step at most as long as the offset (review, R1).
  assert.ok(o.entryJump <= offset + R.vitesse_marche / HZ + 1e-9, `sideways return to the axis at the entry: ${o.entryJump} m`);
});

test('B1 (review): from the rock crossing (T24, in the ravine band east of the gully), the edge of the gully is the soft wall', () => {
  const sim = fallAlone(), st = sim.state, w = sim.world;
  while (st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0 }));
  // The band of the bridge: ground while the bridge stands, not any more once it is gone; the rock crossing beside it unchanged.
  for (const [x, y] of [[-4, 144], [0, 144], [-8.5, 142.5]]) {
    assert.ok(w.walkable(x, y, false, true), `${x},${y}: bridge intact, walkable as before`);
    assert.ok(!w.walkable(x, y, false, false) && !w.walkable(x, y, true, false), `${x},${y}: bridge gone, not ground`);
  }
  assert.ok(w.walkable(4, 143.5, false, true) && w.walkable(4, 143.5, false, false), 'the rock crossing east of the band: ground in both states');
  place(sim, 4, 143.5);
  const b0 = eventsOf(sim, 'bord').length, step = R.vitesse_marche / HZ;
  let px = st.player.x, py = st.player.y;
  for (let i = 0; i < 6 * HZ; i++) {
    sim.step(inp({ moveF: 1, yaw: Math.PI / 2 })); // west, toward the gully
    assert.ok(!st.ravine.active, `tick ${i}: not taken into the gully from the side`);
    assert.ok(!(w.inBand(st.player.y) && w.inBridgeBand(st.player.x, st.player.y)), `tick ${i}: never inside the band of the gone bridge`);
    assert.ok(Math.hypot(st.player.x - px, st.player.y - py) <= step + 1e-9, `tick ${i}: no jump`);
    px = st.player.x; py = st.player.y;
  }
  assert.equal(eventsOf(sim, 'bord').length - b0, 1, '"Trop raide par là." once, as against any limit');
});
