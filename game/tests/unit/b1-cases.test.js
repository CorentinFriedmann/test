// Edge cases of B1_SPEC §13 that belong to the simulation (cases 6 to 18; cases 1 to 5 are pause, storage and form: T-047),
// and the snow bridge (§6.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL_INPUT } from '../../src/sim/sim.js';
import { mulberry32, hashStr } from '../../src/sim/rng.js';
import { pickSeed, parseQuery } from '../../src/sim/seed.js';
import { data, newSim, inp, run, place, walkTo, eventsOf, reachHiker } from './helpers.js';

const R = data.rules;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
/** First draws of the bridge generator of a seed (seed ^ hash('pont'), B1_SPEC §2.3). */
const bridgeDraws = (seed, n = 2) => { const r = mulberry32((seed ^ hashStr('pont')) >>> 0); return Array.from({ length: n }, () => r()); };
const findSeed = (pred) => { for (let s = 1; s < 5000; s++) if (pred(bridgeDraws(s), s)) return s; throw new Error('no seed'); };
/** Walks over the bridge from the south bank (P side) to the north bank (Q side). */
function crossNorth(sim, running = false) { place(sim, -4, 139); walkTo(sim, -4, 158, { run: running, stop: 0.1 }); }

test('bridge: one draw at its middle with the gait of that moment: walking 0.35, running 0.55 (§6.3)', () => {
  const s = findSeed(([r]) => r >= R.pont_proba_marche && r < R.pont_proba_course);
  const walk = newSim(s);
  crossNorth(walk);
  assert.equal(walk.state.falls, 0, `seed ${s}: walking survives a draw of ${bridgeDraws(s)[0].toFixed(3)}`);
  assert.ok(walk.state.bridge.intact && walk.state.player.y > 156);
  assert.equal(eventsOf(walk, 'danger', 'pont').length, 1);
  const runS = newSim(s);
  crossNorth(runS, true);
  assert.equal(runS.state.falls, 1, 'running on the same draw: the bridge gives way');
  // Going back and forth on the bridge without leaving it: still one draw.
  const s2 = findSeed(([r, r2]) => r >= R.pont_proba_marche && r2 < R.pont_proba_marche);
  const sim = newSim(s2);
  place(sim, -4, 145);
  walkTo(sim, -4, 152); walkTo(sim, -4, 146); walkTo(sim, -4, 152);
  assert.equal(sim.state.falls, 0, 'one draw per crossing');
  walkTo(sim, -4, 158); walkTo(sim, -4, 146);
  assert.equal(sim.state.falls, 1, 'a new crossing draws again');
});

test('bridge: a fall alone costs 25 % of the current heat, the player climbs 24 m of gully to the bank he was heading for (§6.3)', () => {
  const s = findSeed(([r]) => r < R.pont_proba_marche);
  const sim = newSim(s), st = sim.state;
  place(sim, -4, 147);
  run(sim, 2);
  const heat = st.heat;
  let ticks = 0;
  while (!st.ravine.active) { sim.step(inp({ moveF: 1, yaw: 0 })); ticks++; }
  const lossPerTick = data.exposures.pont.heatLoss / 30;
  assert.ok(Math.abs(st.heat - (heat - ticks * lossPerTick) * (1 - R.chute_perte_seul / 100)) < lossPerTick * 2, `heat ${st.heat}`);
  assert.deepEqual(eventsOf(sim, 'danger').map((e) => e.sub), ['pont', 'chute', 'couloir']);
  assert.ok(!st.bridge.intact && st.ravine.to === 'Q' && near(st.ravine.s, R.couloir_longueur));
  assert.equal(st.player.exposure, 'normal');
  const d0 = st.distance;
  let n = 0;
  while (st.ravine.active) { sim.step(inp({ moveF: 1, yaw: 0, run: true })); n++; }
  assert.equal(n, Math.ceil((R.couloir_longueur / R.vitesse_marche) * 30 - 1e-9), 'climb at walking pace, never running');
  assert.ok(near(st.distance - d0, R.couloir_longueur, 1e-6));
  assert.deepEqual([st.player.x, st.player.y], [-4, 156]);
  assert.equal(st.stage, 4);
  assert.equal(st.choices[3], 'pont');
});

test('case 10: bridge gone, the way back is the bottom of the ravine (24 m down, 24 m up) or the rocks; the bridge is no longer walkable', () => {
  const s = findSeed(([r]) => r < R.pont_proba_marche);
  const sim = newSim(s), st = sim.state;
  crossNorth(sim);
  run(sim, 1, inp({ moveF: 1, yaw: 0 }));
  while (st.ravine.active) sim.step(inp({ moveF: 1, yaw: 0 }));
  assert.ok(!sim.world.walkable(-4, 149, false, st.bridge.intact));
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  place(sim, -4, 158);
  const n0 = eventsOf(sim, 'danger', 'couloir').length, d0 = st.distance, t0 = st.t;
  walkTo(sim, -4, 141, { stop: 0.1 });
  assert.equal(eventsOf(sim, 'danger', 'couloir').length - n0, 2, 'start of the descent, start of the climb');
  assert.ok(st.distance - d0 > 2 * R.couloir_longueur && st.t - t0 >= (2 * R.couloir_longueur) / R.vitesse_duo, 'at the duo pace');
  assert.equal(st.choices['6a'], 'pont');
  assert.equal(st.falls, 1, 'no draw any more');
});

test('bridge: a fall at two costs 20 % of your heat and 50 s of his time; probability 0.50 (§6.3, §8.5)', () => {
  const s = findSeed(([r]) => r < R.pont_proba_duo && r >= R.pont_proba_marche);
  const sim = newSim(s), st = sim.state;
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  place(sim, -4, 151);
  run(sim, 1);
  const h = st.heat, v = st.victimTime;
  while (!st.ravine.active) sim.step(inp({ moveF: -1, yaw: 0 }));
  assert.ok(Math.abs(st.heat - h * (1 - R.chute_perte_duo / 100)) < 0.2);
  assert.ok(Math.abs(st.victimTime - (v - R.chute_duo_randonneur)) < 3);
  assert.equal(eventsOf(sim, 'danger', 'chute')[0].duo, true);
  assert.equal(st.ravine.to, 'P');
});

test('case 6: a call out of range costs 2 heat and shows "no answer" for 3 s; one can call again at once, no dead end', () => {
  const sim = newSim(31), st = sim.state;
  sim.step(inp({ call: true }));
  run(sim, Math.round(R.appel_duree * 30) - 1);
  assert.equal(st.call.unanswered, 1);
  assert.ok(st.call.noResponseUntil > st.t && near(st.call.noResponseUntil - st.t, R.pas_de_reponse_duree));
  sim.step(inp({ call: true }));
  assert.equal(st.action.kind, 'call', 'calling again right away');
});

test('case 7: calls in a burst, each costs 2 and keeps the player still 1.5 s; before 3:00 heat stays at the floor', () => {
  const sim = newSim(32), st = sim.state;
  run(sim, 30 * 100, inp({ call: true, moveF: 1, yaw: 0 }));
  assert.equal(st.player.y, 0, 'never moved');
  assert.equal(st.call.count, Math.ceil((30 * 100) / Math.round(R.appel_duree * 30)));
  assert.equal(st.heat, R.plancher_chaleur);
  assert.equal(st.outcome, null);
});

test('case 8: running in circles on a breach, the floor holds until 3:00 (logged), then the defeat is possible', () => {
  const sim = newSim(33), st = sim.state;
  place(sim, -8, 20.5);
  let dir = 1;
  while (!st.outcome) {
    if (st.player.y > 25) dir = -1; else if (st.player.y < 16) dir = 1;
    sim.step(inp({ moveF: dir, yaw: Math.atan2(4, 13), run: true }));
  }
  assert.ok(eventsOf(sim, 'plancher').length >= 1 && st.floor.heatSteps > 0);
  assert.equal(st.cause, 'cold');
  assert.ok(st.t >= R.plancher_jusqua);
});

test('case 9: the false trail ends under a rock (clue), back to the fork; the decision K counts at each arrival', () => {
  const seed = (() => { for (let s = 1; ; s++) if (newSim(s).state.side === 1) return s; })();
  const sim = newSim(seed), W = sim.world.nodes;
  place(sim, W.F.x, W.F.y);
  for (const n of ['K', 'W1', 'W', 'W1', 'K', 'G']) walkTo(sim, W[n].x, W[n].y);
  assert.ok(W.W.x < W.K.x, 'with this seed the false trail goes west');
  assert.equal(eventsOf(sim, 'indice').filter((e) => e.id === 'W').length, 1);
  assert.equal(eventsOf(sim, 'decision').filter((e) => e.id === 'K').length, 2);
  assert.equal(eventsOf(sim, 'indice').filter((e) => e.id === 'G').length, 1);
});

test('case 11: a fall with very low heat is proportional, never deadly by itself', () => {
  const s = findSeed(([r]) => r < R.pont_proba_marche);
  const sim = newSim(s), st = sim.state;
  run(sim, R.plancher_jusqua * 30 + 30);
  place(sim, -4, 147);
  st.heat = 0.5;
  while (!st.ravine.active && !st.outcome) sim.step(inp({ moveF: 1, yaw: 0 }));
  assert.equal(st.falls, 1);
  assert.equal(st.outcome, null);
  assert.ok(st.heat > 0 && st.heat < 0.5);
});

test('case 12: dug out but no thermos chosen, the player walks away: no thermos beyond 4 m, he does not follow, the counters drop', () => {
  const sim = newSim(34), st = sim.state;
  reachHiker(sim);
  const v = { x: st.victim.x, y: st.victim.y }, h = st.heat, t = st.victimTime;
  walkTo(sim, v.x, v.y - 10);
  sim.step(inp({ thermos: 2 }));
  assert.equal(st.thermos, null);
  assert.deepEqual([st.victim.x, st.victim.y], [v.x, v.y]);
  assert.ok(st.heat < h && st.victimTime < t && !st.back);
});

test('case 13: back at the refuge without him: no victory', () => {
  const sim = newSim(35), st = sim.state;
  place(sim, -4, 62);
  run(sim, 2);
  walkTo(sim, 0, 0);
  run(sim, 30);
  assert.ok(st.stage >= 2 && st.outcome === null);
});

test('case 14: pushing against the limit, the player slides or stays inside; "bord" once after 2 s', () => {
  const sim = newSim(36), st = sim.state;
  place(sim, -8, 20.5);
  run(sim, 6 * 30, inp({ moveR: -1, yaw: Math.atan2(4, 13) })); // left of the breach: the steep slope (wall reached after 2.6 s)
  assert.ok(sim.world.walkable(st.player.x, st.player.y, false, true));
  assert.ok(st.player.pushS >= R.borne_message_delai);
  assert.equal(eventsOf(sim, 'bord').length, 1);
  sim.step(NEUTRAL_INPUT);
  assert.equal(st.player.pushS, 0);
});

test('case 15: heat and his time reach zero on the same tick -> "cold"; arrival on the tick a reserve reaches zero -> defeat', () => {
  const a = newSim(37);
  run(a, R.plancher_jusqua * 30);
  a.state.heat = 1e-6; a.state.victimTime = 1e-6;
  a.step(NEUTRAL_INPUT);
  assert.deepEqual([a.state.outcome, a.state.cause], ['defeat', 'cold']);
  const b = newSim(37), st = b.state;
  reachHiker(b);
  b.step(inp({ thermos: 1 }));
  run(b, R.plancher_jusqua * 30);
  place(b, 0, R.refuge_rayon_arrivee + 0.01);
  st.victimTime = 1e-6;
  b.step(inp({ moveF: -1, yaw: 0 }));
  assert.ok(Math.hypot(st.player.x, st.player.y) <= R.refuge_rayon_arrivee);
  assert.deepEqual([st.outcome, st.cause], ['defeat', 'too_late']);
});

test('case 16: Shift held during the return: duo pace unchanged, the invite event once per press', () => {
  const sim = newSim(38), st = sim.state;
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  const y = st.player.y;
  run(sim, 30, inp({ moveF: -1, yaw: 0, run: true }));
  run(sim, 5, inp({ moveF: -1, yaw: 0 }));
  run(sim, 5, inp({ moveF: -1, yaw: 0, run: true }));
  assert.ok(near(y - st.player.y, (40 * R.vitesse_duo) / 30, 1e-9));
  assert.equal(eventsOf(sim, 'course_duo').length, 2);
  assert.equal(st.distanceRun, 0);
});

test('case 18: ?seed= is used only with ?test=1; otherwise the seed is drawn in [graine_min, graine_max]', () => {
  assert.deepEqual(parseQuery('?seed=12&test=1&x'), { seed: '12', test: '1', x: '' });
  assert.equal(pickSeed(data, '?seed=12&test=1', () => 0.5), 12);
  assert.equal(pickSeed(data, '?seed=12', () => 0), R.graine_min);
  assert.equal(pickSeed(data, '?seed=12&test=0', () => 0.999999999), R.graine_max);
  assert.equal(pickSeed(data, '', () => 0.5), R.graine_min + Math.floor(0.5 * (R.graine_max - R.graine_min + 1)));
});
