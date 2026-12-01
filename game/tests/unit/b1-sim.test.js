// The B1 simulation (src/sim/sim.js, rescue.js): counters, actions, victory and defeats, floor, events, determinism.
// Edge cases of B1_SPEC §13 are in b1-cases.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, NEUTRAL_INPUT, isGameEvent } from '../../src/sim/sim.js';
import { createBot, runBot } from '../../src/sim/bot.js';
import { createStepper } from '../../src/sim/stepper.js';
import { deadTime } from '../../src/sim/telemetry.js';
import { data, newSim, inp, run, place, walkTo, eventsOf, reachHiker } from './helpers.js';

const R = data.rules;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('setup: an integer seed is required; the seed draws the fork, his time, his position and the bonnet (§2.3)', () => {
  assert.throws(() => createSim(data, {}), /integer seed/);
  assert.throws(() => createSim(data, { seed: 1.5 }), /integer seed/);
  const L = data.places.find((p) => p.id === 'L');
  const sides = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const st = newSim(seed).state;
    sides.add(st.side);
    assert.ok(st.victimTime0 >= R.randonneur_temps_min && st.victimTime0 <= R.randonneur_temps_max, `seed ${seed}: time ${st.victimTime0}`);
    const d = Math.hypot(st.victim.x - L.x, st.victim.y - L.y), a = Math.atan2(st.victim.x - L.x, st.victim.y - L.y);
    assert.ok(d >= R.randonneur_distance_min - 1e-9 && d <= R.randonneur_distance_max + 1e-9, `seed ${seed}: distance ${d}`);
    assert.ok(Math.abs(a) <= (R.randonneur_angle_max * Math.PI) / 180 + 1e-9, `seed ${seed}: angle`);
    assert.ok(Math.abs(st.bonnetDir - a) <= (R.bonnet_erreur_max * Math.PI) / 180 + 1e-9, `seed ${seed}: bonnet`);
  }
  assert.deepEqual([...sides].sort(), [-1, 1]);
});

test('start: at the refuge door, facing north, heat 100, stage 1; standing still costs "normal" heat and 1 s of his time per second', () => {
  const sim = newSim(3), st = sim.state;
  assert.deepEqual([st.player.x, st.player.y, st.player.yaw, st.heat, st.stage, st.outcome], [0, 0, 0, 100, 1, null]);
  run(sim, 30);
  assert.ok(near(st.heat, 100 - R.chaleur_depart * 0 - data.exposures.normal.heatLoss, 1e-9), `heat ${st.heat}`);
  assert.ok(near(st.victimTime, st.victimTime0 - 1, 1e-9));
  assert.equal(st.player.exposure, 'normal');
});

test('movement: walking 2.0 m/s, running 2.5 m/s and twice the heat loss (§3.1, §4.1)', () => {
  const walk = newSim(3);
  run(walk, 30, inp({ moveF: 1, yaw: 0 }));
  assert.ok(near(walk.state.player.y, R.vitesse_marche, 1e-9) && near(walk.state.player.x, 0, 1e-9));
  const runS = newSim(3);
  run(runS, 30, inp({ moveF: 1, yaw: 0, run: true }));
  assert.ok(near(runS.state.player.y, R.vitesse_course, 1e-9));
  assert.ok(near(100 - runS.state.heat, 2 * (100 - walk.state.heat), 1e-9), 'running doubles the loss');
  assert.ok(near(runS.state.distanceRun, R.vitesse_course, 1e-9) && near(walk.state.distanceRun, 0));
  const side = newSim(3);
  run(side, 30, inp({ moveR: 1, yaw: 0 }));
  assert.ok(side.state.player.x > 1.9, 'strafe right goes east when facing north');
});

test('gusts: x1.5 outside shelter during a gust, nothing in the shelter (§5)', () => {
  const sim = newSim(11), st = sim.state;
  while (!st.weather.gust) sim.step(NEUTRAL_INPUT);
  assert.equal(st.weather.level, 2);
  let h = st.heat;
  sim.step(NEUTRAL_INPUT);
  assert.ok(st.weather.gust && near(h - st.heat, (data.exposures.normal.heatLoss * 1.35 * R.rafale_mult) / 30, 1e-9), 'normal ground');
  place(sim, 20.85, 30.85); // middle of T09 (V1e-V2), sheltered
  sim.step(NEUTRAL_INPUT);
  h = st.heat;
  sim.step(NEUTRAL_INPUT);
  assert.equal(st.player.exposure, 'abri');
  assert.ok(st.weather.gust && near(h - st.heat, (data.exposures.abri.heatLoss * 1.35) / 30, 1e-9), 'shelter: no gust effect');
});

test('gust calendar: first gust 12 to 16 s after the storm starts, then every 12 to 16 s, 3 s each; levels at 45 and 90 s', () => {
  const sim = newSim(5);
  run(sim, 30 * 170);
  const lv = eventsOf(sim, 'meteo', 'palier').map((e) => e.t);
  assert.deepEqual(lv.map((t) => Math.round(t)), [45, 90]);
  const g = eventsOf(sim, 'meteo', 'rafale').map((e) => e.t);
  assert.ok(g[0] >= 90 + R.rafale_ecart_min && g[0] <= 90 + R.rafale_ecart_max + 1 / 30);
  for (let i = 1; i < g.length; i++) assert.ok(g[i] - g[i - 1] >= R.rafale_ecart_min - 1 / 30 && g[i] - g[i - 1] <= R.rafale_ecart_max + 1 / 30);
  assert.ok(sim.state.weather.traceOpacity === 0);
});

test('call: costs 2, the player is still for 1.5 s; no answer beyond 40 m, an answer within 40 m (§6.4)', () => {
  const sim = newSim(4), st = sim.state;
  sim.step(inp({ call: true }));
  assert.ok(near(st.heat, 100 - R.cout_appel - data.exposures.normal.heatLoss / 30, 1e-9));
  const ticks = Math.round(R.appel_duree * 30);
  run(sim, ticks - 2, inp({ moveF: 1, yaw: 0 }));
  assert.equal(st.player.y, 0, 'still during the call');
  assert.equal(eventsOf(sim, 'appel').length, 0);
  sim.step(inp({ moveF: 1, yaw: 0 }));
  assert.deepEqual(eventsOf(sim, 'appel').map((e) => e.sub), ['sans_reponse']);
  assert.ok(near(st.call.noResponseUntil, st.t + R.pas_de_reponse_duree));
  sim.step(inp({ moveF: 1, yaw: 0 }));
  assert.ok(st.player.y > 0, 'moving again right after');
  const v = st.victim;
  place(sim, v.x, v.y - (R.appel_portee - 1));
  sim.step(inp({ call: true }));
  run(sim, ticks - 1);
  assert.deepEqual(eventsOf(sim, 'appel').map((e) => e.sub), ['sans_reponse', 'reponse']);
  assert.ok(near(st.call.responseUntil, st.t + R.reponse_duree));
  assert.equal(st.call.count, 2);
  assert.equal(st.call.unanswered, 1);
});

test('dig out and thermos: seen at 5 m, E at 2.5 m for 2 s, thermos 1 for him (+90 s) at 4 m (§6.5)', () => {
  const sim = newSim(6), st = sim.state;
  const v = st.victim;
  place(sim, v.x, v.y - 3);
  sim.step(inp({ act: true }));
  assert.equal(st.victim.seen, true);
  assert.equal(st.action.kind, '', 'E at 3 m does nothing');
  assert.equal(st.stage, 5);
  place(sim, v.x, v.y - 2);
  sim.step(inp({ act: true }));
  assert.equal(st.action.kind, 'clear');
  run(sim, Math.round(R.degager_duree * 30) - 2, inp({ moveF: 1, yaw: 0, act: true }));
  assert.ok(!st.victim.cleared && near(st.player.y, v.y - 2), 'still while digging');
  sim.step(NEUTRAL_INPUT);
  assert.ok(st.victim.cleared);
  assert.deepEqual(eventsOf(sim, 'decouverte').map((e) => e.sub), ['vu', 'degage']);
  place(sim, v.x, v.y - (R.thermos_portee + 0.5));
  sim.step(inp({ thermos: 1 }));
  assert.equal(st.thermos, null, 'too far for the thermos');
  place(sim, v.x, v.y - 3);
  const before = st.victimTime;
  sim.step(inp({ thermos: 1 }));
  assert.equal(st.thermos, 'lui');
  assert.ok(near(st.victimTime, before - 1 / 30 + R.thermos_randonneur, 1e-9));
  assert.ok(st.back && st.victim.following && st.stage === 6);
  assert.deepEqual(eventsOf(sim, 'decision').at(-1), { t: Number(st.t.toFixed(4)), type: 'decision', id: 'thermos', choice: 'lui' });
});

test('thermos 2 for you: +20 heat, capped at chaleur_depart (§3.1)', () => {
  const sim = newSim(6), st = sim.state;
  reachHiker(sim);
  st.heat = 90;
  sim.step(inp({ thermos: 2 }));
  assert.equal(st.thermos, 'vous');
  assert.equal(st.heat, R.chaleur_depart);
  const sim2 = newSim(6);
  reachHiker(sim2);
  sim2.state.heat = 50;
  sim2.step(inp({ thermos: 2 }));
  assert.ok(near(sim2.state.heat, 50 - data.exposures.normal.heatLoss * 1 / 30 + R.thermos_chaleur, 1e-6) || sim2.state.heat > 69);
});

test('return: duo pace 1.4 m/s (Shift does nothing), he follows you; his time drops twice as fast in the wind (§3.2, §6.6)', () => {
  const sim = newSim(8), st = sim.state;
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  const y0 = st.player.y;
  run(sim, 30, inp({ moveF: -1, yaw: 0, run: true }));
  assert.ok(near(y0 - st.player.y, R.vitesse_duo, 1e-9));
  assert.deepEqual([st.victim.x, st.victim.y], [st.player.x, st.player.y]);
  place(sim, -8, 20.5); // middle of the crest breach T03
  sim.step(NEUTRAL_INPUT);
  const v = st.victimTime;
  run(sim, 30);
  assert.equal(st.player.exposure, 'expose');
  assert.ok(near(v - st.victimTime, data.exposures.expose.duoMult, 1e-9));
});

test('victory: the duo enters the 6 m radius of the refuge door; alone it does nothing (§6.6, case 13)', () => {
  const sim = newSim(9), st = sim.state;
  place(sim, 0, 10);
  walkTo(sim, 0, 0);
  assert.equal(st.outcome, null, 'alone at the refuge: no victory');
  reachHiker(sim);
  sim.step(inp({ thermos: 2 }));
  place(sim, 0, R.refuge_rayon_arrivee + 0.5);
  walkTo(sim, 0, 0);
  assert.equal(st.outcome, 'victory');
  assert.ok(Math.hypot(st.player.x, st.player.y) <= R.refuge_rayon_arrivee);
  assert.deepEqual(sim.events.at(-1), { t: Number(st.t.toFixed(4)), type: 'fin', outcome: 'victory', cause: null });
  assert.equal(sim.step(NEUTRAL_INPUT), false, 'nothing after the end');
});

test('defeats after 3:00: heat at zero -> "cold", his time at zero -> "too_late" (§6.7)', () => {
  const a = newSim(10);
  run(a, R.plancher_jusqua * 30);
  a.state.heat = 0.001;
  a.step(NEUTRAL_INPUT);
  assert.deepEqual([a.state.outcome, a.state.cause], ['defeat', 'cold']);
  const b = newSim(10);
  run(b, R.plancher_jusqua * 30);
  b.state.victimTime = 0.01;
  b.step(NEUTRAL_INPUT);
  assert.deepEqual([b.state.outcome, b.state.cause], ['defeat', 'too_late']);
});

test('floor before 3:00: heat never under 5, his time never under 20 s, each use logged (§3.3)', () => {
  const sim = newSim(12), st = sim.state;
  run(sim, 30);
  st.heat = 1; st.victimTime = 2;
  sim.step(NEUTRAL_INPUT);
  assert.equal(st.outcome, null);
  assert.equal(st.heat, R.plancher_chaleur);
  assert.equal(st.victimTime, R.plancher_randonneur);
  assert.deepEqual(eventsOf(sim, 'plancher').map((e) => e.which), ['chaleur', 'randonneur']);
  assert.ok(!isGameEvent(eventsOf(sim, 'plancher')[0]), 'the floor is not a game event');
});

test('no end before 3:00 whatever the play: standing still, calling in a loop, running on a breach (§6.7)', () => {
  const plays = {
    still: () => NEUTRAL_INPUT,
    calls: () => inp({ call: true }),
  };
  for (const [name, f] of Object.entries(plays)) {
    const sim = newSim(13);
    run(sim, R.plancher_jusqua * 30 - 1, f());
    assert.equal(sim.state.outcome, null, name);
  }
  const sim = newSim(13), st = sim.state;
  place(sim, -8, 20.5);
  let dir = 1;
  for (let i = 0; i < 400 * 30 && !st.outcome; i++) {
    if (st.player.y > 25) dir = -1; else if (st.player.y < 16) dir = 1;
    sim.step(inp({ moveF: dir, yaw: Math.atan2(4, 13), run: true })); // along the breach C1-C1e
    if (st.t < R.plancher_jusqua) assert.equal(st.outcome, null);
  }
  assert.ok(eventsOf(sim, 'plancher').length >= 1, 'the floor served');
  assert.equal(st.cause, 'cold', 'and the defeat comes after 3:00');
  assert.ok(st.t >= R.plancher_jusqua);
});

test('events of §7.1: decisions at each arrival on the way out, clues once, wind at each entry, the light and the markers on the way back', () => {
  const sim = newSim(14), st = sim.state, W = sim.world.nodes;
  walkTo(sim, W.S0.x, W.S0.y);
  const midT03 = { x: -8, y: 20.5 }, midT04 = { x: -11, y: 31.5 }; // middles of the breach C1-C1e and of the next ridge
  for (const n of [W.J8, W.C1, midT03, midT04, midT03, midT04]) walkTo(sim, n.x, n.y);
  assert.equal(eventsOf(sim, 'decision').filter((e) => e.id === 'S0').length, 1);
  assert.equal(eventsOf(sim, 'repere').length, 0, 'no marker on the way out');
  assert.equal(eventsOf(sim, 'danger', 'vent').length, 2, 'two entries into the first breach');
  for (const n of ['C2', 'C2e', 'J5', 'F', 'K']) walkTo(sim, W[n].x, W[n].y);
  assert.equal(eventsOf(sim, 'danger', 'vent').length, 3, 'then the second breach');
  assert.equal(st.choices[1], 'crete');
  walkTo(sim, W.F.x, W.F.y); walkTo(sim, W.K.x, W.K.y);
  assert.equal(eventsOf(sim, 'decision').filter((e) => e.id === 'K').length, 2, 'K counts at each arrival (case 9)');
  assert.equal(eventsOf(sim, 'indice').filter((e) => e.id === 'F').length, 1, 'clue F once');
  assert.equal(st.stage, 2);
  reachHiker(sim);
  sim.step(inp({ thermos: 1 }));
  walkTo(sim, W.L.x, W.L.y, { stop: 1 });
  assert.equal(eventsOf(sim, 'indice').filter((e) => e.id === 'lumiere').length, 1);
  assert.equal(eventsOf(sim, 'decision').filter((e) => e.id === 'L').length, 1);
  walkTo(sim, W.J1.x, W.J1.y);
  assert.deepEqual(eventsOf(sim, 'repere').map((e) => e.id), ['J1']);
  assert.ok(eventsOf(sim, 'etape').map((e) => e.n).join() === '2,4,5,6');
});

test('dead time: longest interval between game events, from the start, up to the end; terrain leaves the weather out', () => {
  const ev = [{ t: 5, type: 'decision' }, { t: 12, type: 'meteo', sub: 'rafale' }, { t: 30, type: 'appel', sub: 'sans_reponse' }, { t: 31, type: 'indice' }, { t: 40, type: 'plancher' }];
  assert.equal(deadTime(ev, 50), 19);
  assert.equal(deadTime(ev, 50, { terrain: true }), 26);
  assert.equal(deadTime(ev, 50, { terrain: true, from: 20 }), 19);
  assert.equal(deadTime([], 7), 7);
});

test('quit: the voluntary stop ends the game at once, outcome "stopped" (§6.7, §9.5)', () => {
  const sim = newSim(15);
  run(sim, 100, inp({ moveF: 1, yaw: 0 }));
  const t = sim.state.t;
  sim.quit();
  assert.deepEqual([sim.state.outcome, sim.state.cause, sim.state.t], ['stopped', null, t]);
  assert.equal(sim.events.at(-1).type, 'fin');
  sim.quit();
  assert.equal(sim.events.filter((e) => e.type === 'fin').length, 1);
});

test('listeners: an exception never breaks a step and never changes the journal', () => {
  const a = newSim(16), b = newSim(16);
  let calls = 0;
  b.subscribe(() => { calls++; throw new Error('view bug'); });
  const unsub = b.subscribe(() => {});
  unsub();
  runBot(a, 'prudent', 3000);
  runBot(b, 'prudent', 3000);
  assert.ok(calls > 10 && b.listenerErrors.length === Math.min(calls, 50));
  assert.equal(JSON.stringify(b.telemetry()), JSON.stringify(a.telemetry()));
});

test('determinism: same seed and same inputs give the same journal, byte for byte; another seed gives another game', () => {
  const t = (seed, profile) => { const s = newSim(seed); runBot(s, profile); return JSON.stringify(s.telemetry()); };
  for (const p of ['prudent', 'imprudent', 'passif']) assert.equal(t(21, p), t(21, p), p);
  assert.notEqual(t(21, 'prudent'), t(22, 'prudent'));
  const tel = JSON.parse(t(21, 'prudent'));
  assert.equal(tel.hz, 30);
  assert.ok(tel.samples.length > 200 && tel.samples[1].t === 1, 'one sample per second');
});

test('case 17: a slow or fast frame never changes the simulation (fixed step, createStepper)', () => {
  const direct = newSim(23);
  runBot(direct, 'prudent');
  const viaFrames = newSim(23);
  const bot = createBot(viaFrames, 'prudent');
  const stepper = createStepper(viaFrames.env.dt);
  let k = 0;
  const frames = [0.004, 0.016, 0.0333, 0.05, 0.1, 0.25, 0.007];
  while (!viaFrames.state.outcome) { const n = stepper.advance(frames[k++ % frames.length]); for (let i = 0; i < n && !viaFrames.state.outcome; i++) viaFrames.step(bot()); }
  assert.equal(JSON.stringify(viaFrames.telemetry()), JSON.stringify(direct.telemetry()));
});
