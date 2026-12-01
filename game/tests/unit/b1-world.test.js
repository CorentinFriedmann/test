// The slope of B1 (src/sim/world.js) and the weather (src/sim/weather.js): B1_SPEC §2 and §5.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../../src/sim/world.js';
import { createWeather } from '../../src/sim/weather.js';
import { createRoutes } from '../../src/sim/planner.js';
import { data } from './helpers.js';

const east = createWorld(data, 1), west = createWorld(data, -1);
const routeLength = (w, names) => names.slice(1).reduce((a, n, i) => a + w.distance(names[i], n), 0);
const mid = (w, a, b) => ({ x: (w.nodes[a].x + w.nodes[b].x) / 2, y: (w.nodes[a].y + w.nodes[b].y) / 2 });

test('world: the fork is mirrored around the vertical of K (x becomes -8 - x) for the places marked miroir only', () => {
  assert.equal(east.axis, -4);
  for (const id of ['G', 'B', 'H', 'W1', 'W']) assert.equal(west.nodes[id].x, -8 - east.nodes[id].x, id);
  for (const id of ['R', 'S0', 'F', 'K', 'P', 'Q', 'L', 'J1', 'C1']) assert.deepEqual(west.nodes[id], east.nodes[id], id);
  assert.throws(() => createWorld(data, 0), /side/);
});

test('world: route lengths of §6 are computed from the coordinates (crest 59.7 m, valley 94.5 m, trail 89.3 m, rocks 61.7 m)', () => {
  const r = createRoutes(east);
  assert.deepEqual(r.out.crete, ['S0', 'J8', 'C1', 'C1e', 'C2', 'C2e', 'J5', 'F']);
  assert.deepEqual(r.bridge, ['P', 'Q', 'J1', 'L']);
  assert.deepEqual(r.descent, ['P', 'J3', 'M1', 'M1e', 'J4', 'M2', 'M2e', 'F']);
  assert.deepEqual(r.back.crete, ['F', 'J5', 'C2e', 'C2', 'C1e', 'C1', 'J8', 'S0', 'R']);
  assert.equal(routeLength(east, r.out.crete).toFixed(1), '59.7');
  assert.equal(routeLength(east, r.out.vallon).toFixed(1), '94.5');
  assert.equal(routeLength(east, r.trail).toFixed(1), '89.3');
  assert.equal(routeLength(west, r.trail).toFixed(1), '89.3');
  assert.equal(routeLength(east, r.rocks).toFixed(1), '61.7');
  assert.equal(routeLength(east, r.falseTrail).toFixed(1), '31.7');
});

test('world: walkable zone = corridors, places and the bowl, inside the map (§2.2)', () => {
  assert.ok(east.walkable(0, 0, false, true), 'refuge');
  for (const s of east.segments.filter((x) => !x.descent && !x.bridge)) {
    const m = mid(east, s.from, s.to);
    assert.ok(east.walkable(m.x, m.y, false, true), `middle of ${s.id}`);
  }
  assert.ok(east.walkable(-4, 200, false, true), 'bowl');
  assert.ok(!east.walkable(40, 100, false, true), 'far from every corridor: too steep');
  assert.ok(!east.walkable(-61, 0, false, true) && !east.walkable(0, -11, false, true) && !east.walkable(0, 231, false, true), 'outside the map');
  assert.ok(!east.walkable(-30, 30, false, true), 'between the crest and the map edge');
});

test('world: the ravine is crossed only on the bridge (while intact) and on the rocks (§2.2, §6.3)', () => {
  assert.ok(east.walkable(-4, 149, false, true), 'bridge');
  assert.ok(!east.walkable(-4, 149, false, false), 'bridge gone');
  assert.ok(east.inBridgeBand(-4, 149));
  assert.ok(!east.walkable(-20, 149, false, true), 'ravine off the crossings');
  const d = mid(east, 'D1e', 'D2');
  assert.ok(east.inBand(d.y) && east.walkable(d.x, d.y, false, true), 'rocks');
  // The places of P and Q (radius 8) overlap inside the ravine band: they never make it walkable.
  assert.ok(!east.walkable(1, 149, false, false), 'no crossing through the places of P and Q');
});

test('world: the descent and the places of the return stage exist only during the return (§2.2)', () => {
  const m = mid(east, 'M1', 'M1e');
  assert.ok(!east.walkable(m.x, m.y, false, true), 'descent on the way out: rock band');
  assert.ok(east.walkable(m.x, m.y, true, true), 'descent on the way back');
  assert.ok(!west.walkable(m.x, m.y, false, true) && west.walkable(m.x, m.y, true, true), 'same with the mirrored fork');
  const placeJ3 = east.places.find((p) => p.id === 'J3');
  assert.ok(placeJ3.backOnly && east.places.find((p) => p.id === 'M2').backOnly && !east.places.find((p) => p.id === 'P').backOnly);
});

test('world: exposure is the one of the nearest corridor; the bowl and the places outside corridors are "normal" (§2.2)', () => {
  const at = (w, a, b, back = false) => w.nearestSegment(mid(w, a, b).x, mid(w, a, b).y, back, true);
  assert.equal(at(east, 'C1', 'C1e').exposure, 'expose');
  assert.equal(at(east, 'J7', 'V1').exposure, 'abri');
  assert.equal(at(east, 'P', 'Q').exposure, 'pont');
  assert.equal(at(east, 'M2', 'M2e', true).exposure, 'expose');
  assert.equal(east.nearestSegment(-4, 205, false, true), null, 'bowl');
  assert.equal(east.nearestSegment(-4, 149, false, false), null, 'no bridge any more');
});

test('world: soft wall, the player slides along the limit or stays, never leaves the walkable zone', () => {
  const out = { x: 0, y: 0, blocked: false };
  // On the crest corridor, pushing west into the slope.
  const c = mid(east, 'C1e', 'C2');
  let x = c.x, y = c.y, blocked = 0;
  for (let i = 0; i < 300; i++) {
    east.slide(x, y, -0.07, -0.01, false, true, out);
    assert.ok(east.walkable(out.x, out.y, false, true));
    x = out.x; y = out.y; if (out.blocked) blocked++;
  }
  assert.ok(blocked > 0, 'the wall was reached');
  east.slide(0, 0, 0.05, 0.05, false, true, out);
  assert.ok(!out.blocked && Math.abs(out.x - 0.05) < 1e-12);
});

test('weather: levels on the game clock, gusts at the storm level only, tracks fading over 20 s (§5)', () => {
  const w = createWeather(data);
  assert.deepEqual([0, 44.99, 45, 89.99, 90, 400].map((t) => w.levelAt(t)), [0, 0, 1, 1, 2, 2]);
  assert.equal(w.storm, 2);
  assert.equal(w.gustFactor(0), 1);
  assert.equal(w.gustFactor(1), 1);
  assert.equal(w.gustFactor(2).toFixed(3), '1.107', 'B1_SPEC §8: x 1.107 outside shelter');
  assert.deepEqual([0, 89.9, 90, 100, 110, 200].map((t) => w.traceOpacity(t)), [1, 1, 1, 0.5, 0, 0]);
  let k = 0;
  const rnd = () => [0, 0.5, 1][k++ % 3];
  assert.deepEqual([w.drawGap(rnd), w.drawGap(rnd), w.drawGap(rnd)], [12, 14, 16]);
});

test('§6.7: the fastest possible victory, by distances and speeds alone, is 3:44, after 3:00 (no waiting involved)', () => {
  const r = createRoutes(east), R = data.rules;
  const out = [r.common, r.out.crete, r.trail, r.bridge].reduce((a, n) => a + routeLength(east, n), 0);
  const search = R.randonneur_distance_min - R.degager_portee;
  const back = R.randonneur_distance_min + [r.bridge.slice().reverse(), r.descent, r.back.crete].reduce((a, n) => a + routeLength(east, n), 0) - R.refuge_rayon_arrivee;
  const t = (out + search) / R.vitesse_course + R.appel_duree + R.degager_duree + back / R.vitesse_duo;
  assert.equal(out.toFixed(1), '181.0');
  assert.equal(back.toFixed(1), '193.7');
  assert.equal(Math.floor(t), 224, `${t} s = 3:44`);
  assert.ok(t >= R.plancher_jusqua);
});
