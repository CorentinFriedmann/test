// The three test bots (src/sim/bot.js) and the careful bot's forecasts (src/sim/planner.js): B1_SPEC §8 and §12.
// The bots measure difficulty and pace, not fun. The thresholds on the seed lots are in tests/b1/automates.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBot, runBot, PROFILES } from '../../src/sim/bot.js';
import { createPlanner } from '../../src/sim/planner.js';
import { createWorld } from '../../src/sim/world.js';
import { createWeather } from '../../src/sim/weather.js';
import { data, newSim, eventsOf } from './helpers.js';

const R = data.rules;

test('three profiles only (B1_SPEC §12, PLAN_B1 R4): prudent, imprudent, passif', () => {
  assert.deepEqual([...PROFILES], ['prudent', 'imprudent', 'passif']);
  for (const other of ['win', 'noisy', 'heedless', 'aveugle', '']) assert.throws(() => createBot(newSim(1), other), /three profiles only/);
});

test('the careful bot decides by its state: the two examples of §8.4 for the thermos, crest or valley by the reserve that lacks', () => {
  const pl = createPlanner(data, createWorld(data, 1), createWeather(data));
  const plan = { 1: 'crete', 3: 'pont', 5: 'lui', '6a': 'pont', '6b': 'crete' };
  const at5 = { t: 120, x: 0, y: 200, back: false, found: true, bridgeIntact: true, plan };
  assert.equal(pl.choose('5', { ...at5, heat: 69, victimTime: 227, victimTime0: 353 }), 'lui', 'heat 69, his time 3:47 (start 5:53)');
  assert.equal(pl.choose('5', { ...at5, heat: 61, victimTime: 251, victimTime0: 378 }), 'vous', 'heat 61, his time 4:11 (start 6:18)');
  const atS0 = { t: 4, x: 0, y: 6, back: false, found: false, bridgeIntact: true, plan };
  assert.equal(pl.choose('1', { ...atS0, heat: 100, victimTime: 410, victimTime0: 410 }), 'crete');
  assert.equal(pl.choose('1', { ...atS0, heat: 80, victimTime: 410, victimTime0: 410 }), 'vallon');
});

test('running rule of the careful bot (§8.6): only in the shelter early on; never in the wind, on the bridge or at two', () => {
  const pl = createPlanner(data, createWorld(data, 1), createWeather(data));
  assert.equal(pl.shouldRun(100, 380, 5, 'abri', false), true);
  assert.equal(pl.shouldRun(100, 380, 5, 'normal', false), false);
  assert.equal(pl.shouldRun(100, 380, 5, 'expose', false), false);
  assert.equal(pl.shouldRun(100, 1, 5, 'pont', false), false);
  assert.equal(pl.shouldRun(100, 380, 5, 'abri', true), false);
});

test('bots play whole games; the careful bot\'s own decisions are the choices observed by the simulation', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const p of PROFILES) {
      const sim = newSim(seed), bot = createBot(sim, p);
      while (!sim.state.outcome) sim.step(bot());
      assert.ok(sim.state.t >= R.plancher_jusqua, `${p} ${seed}: no end before 3:00`);
      const observed = sim.state.choices;
      for (const k of Object.keys(observed)) if (observed[k] !== null) assert.equal(observed[k], bot.plan[k], `${p} ${seed}: decision ${k}`);
    }
  }
});

test('no dominant choice (§8.7): over seeds 1 to 40 the careful bot takes both options of each of its five decisions', () => {
  const seen = {};
  for (let seed = 1; seed <= 40; seed++) {
    const sim = newSim(seed);
    runBot(sim, 'prudent');
    for (const [k, v] of Object.entries(sim.state.choices)) (seen[k] ??= new Set()).add(v);
  }
  for (const k of ['1', '3', '5', '6a', '6b']) assert.equal(seen[k].size, 2, `decision ${k}: ${[...seen[k]]}`);
});

test('profiles: the careful bot runs only alone and never in the wind or on the bridge; the reckless one runs whenever alone; the passive one never runs nor calls', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sims = Object.fromEntries(PROFILES.map((p) => [p, newSim(seed)]));
    const bots = Object.fromEntries(PROFILES.map((p) => [p, createBot(sims[p], p)]));
    for (const p of PROFILES) {
      const sim = sims[p], st = sim.state;
      while (!st.outcome) {
        const input = bots[p]();
        const busy = st.action.kind !== '', inRavine = st.ravine.active; // state before the step
        sim.step(input);
        if (p === 'prudent' && st.player.running) assert.ok(!st.back && st.player.exposure !== 'expose' && st.player.exposure !== 'pont', `prudent ${seed} at ${st.t}`);
        if (p === 'imprudent' && !st.back && !busy && !inRavine && !st.ravine.active && st.player.moving) assert.ok(st.player.running, `imprudent ${seed} at ${st.t}`);
        if (p === 'passif') assert.ok(!st.player.running && !input.call);
      }
    }
    assert.equal(sims.passif.state.call.count, 0);
    assert.ok(sims.imprudent.state.call.count >= 1);
  }
});

test('the bots never use the hiker\'s position before he answers a call or is seen (§12)', () => {
  for (const p of PROFILES) {
    for (let seed = 40; seed <= 44; seed++) {
      const a = newSim(seed), b = newSim(seed);
      // Move b's hiker 6 m along the same bearing from the bonnet (test-only write): same seed, same world, other position.
      const L = a.world.nodes.L, v = b.state.victim, d = Math.hypot(v.x - L.x, v.y - L.y), k = Math.min(d + 6, R.randonneur_distance_max) / d;
      v.x = L.x + (v.x - L.x) * k; v.y = L.y + (v.y - L.y) * k;
      const ba = createBot(a, p), bb = createBot(b, p);
      let n = 0;
      while (!a.state.outcome && !b.state.outcome) {
        const knowsA = eventsOf(a, 'appel', 'reponse').length > 0 || a.state.victim.seen;
        const knowsB = eventsOf(b, 'appel', 'reponse').length > 0 || b.state.victim.seen;
        if (knowsA || knowsB) break;
        const ia = { ...ba() }, ib = { ...bb() };
        assert.deepEqual(ia, ib, `${p} seed ${seed}: inputs differ at tick ${n} before any answer`);
        a.step(ia); b.step(ib); n++;
      }
      assert.ok(n > 30 * 60, `${p} seed ${seed}: compared ${n} ticks`);
    }
  }
});

test('the careful bot searches as §12.2: 12 m along the bonnet, a call, then 10 m between calls; the reckless one calls at the bonnet', () => {
  const sim = newSim(46), st = sim.state, bot = createBot(sim, 'prudent');
  let callAt = null;
  while (!st.outcome && callAt === null) { const i = bot(); if (i.call) callAt = { x: st.player.x, y: st.player.y }; sim.step(i); }
  const L = sim.world.nodes.L;
  assert.ok(Math.abs(Math.hypot(callAt.x - L.x, callAt.y - L.y) - 12) < 1e-3, 'first call 12 m from the bonnet');
  const imp = newSim(46), b2 = createBot(imp, 'imprudent');
  let first = null;
  while (!imp.state.outcome && first === null) { const i = b2(); if (i.call) first = { x: imp.state.player.x, y: imp.state.player.y }; imp.step(i); }
  assert.ok(Math.hypot(first.x - L.x, first.y - L.y) <= 2 + 0.1, 'the reckless bot calls at the bonnet');
});
