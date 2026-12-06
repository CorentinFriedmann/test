// T-047 criterion A4: the sheltered and exposed zones of the view come from the simulation's own geometry (createWorld,
// b1_troncons.csv, corridor width), the bowl included. src/render/zones.js is pure (no three.js): what the view tints blue,
// streaks with wind or lines with rocks is checked here against what the simulation charges at the same point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, newSim, inp, reachHiker } from './helpers.js';
import { zoneGrid, heightGrid, exposedCells, rockSpots, exposureCode, ZONE } from '../../src/render/zones.js';
import { LOOK } from '../../src/render/look.js';

const NAME = ['none', 'normal', 'abri', 'expose', 'pont'];
// Seed 7 draws the good trail on the west (side -1), seed 2 on the east (side 1): both mirrors of the fork are covered.
const SEEDS = [7, 2];
const arrival = data.rules.refuge_rayon_arrivee;

/** A simulation in one of the four states of the active sets: way out or return, bridge intact or not. */
function simIn(seed, back, intact) {
  const sim = newSim(seed);
  if (back) { reachHiker(sim); sim.step(inp({ thermos: 1 })); }
  if (!intact) sim.state.bridge.intact = false; // test shortcut: the bridge has given way
  assert.equal(sim.state.back, back);
  return sim;
}

/** Exposure charged by the simulation at (x, y): the player is put there, one still step, heat and time topped up. */
function chargedAt(sim, x, y) {
  const st = sim.state;
  st.player.x = x; st.player.y = y; st.heat = 100; st.victimTime = 400;
  if (st.back) { st.victim.x = x; st.victim.y = y; }
  const h0 = st.heat;
  sim.step(inp());
  return { exposure: st.player.exposure, loss: h0 - st.heat };
}

for (const seed of SEEDS) {
  for (const [back, intact] of [[false, true], [true, true], [false, false], [true, false]]) {
    test(`zones (seed ${seed}, ${back ? 'return' : 'way out'}, bridge ${intact ? 'intact' : 'fallen'}): the class of every sampled cell is the exposure the simulation charges there`, () => {
      const sim = simIn(seed, back, intact);
      const z = zoneGrid(sim.world, back, intact, LOOK.zoneCell);
      const counts = [0, 0, 0, 0, 0];
      const loss = { normal: [], abri: [], expose: [] };
      const mismatches = [];
      for (let j = 0; j < z.ny; j += 3) {
        for (let i = 0; i < z.nx; i += 3) {
          const k = j * z.nx + i, x = z.xMin + (i + 0.5) * z.cell, y = z.yMin + (j + 0.5) * z.cell;
          const c = z.cls[k];
          counts[c]++;
          assert.equal(c !== ZONE.none, sim.world.walkable(x, y, back, intact), `walkable at ${x} ${y}`);
          if (c === ZONE.none) continue;
          if (back && Math.hypot(x - sim.world.nodes.R.x, y - sim.world.nodes.R.y) <= arrival + 1) continue; // the duo would win there
          const got = chargedAt(sim, x, y);
          if (got.exposure !== NAME[c]) mismatches.push(`${x},${y}: view ${NAME[c]}, simulation ${got.exposure}`);
          if (loss[got.exposure] && !sim.state.weather.gust) loss[got.exposure].push(got.loss);
        }
      }
      assert.deepEqual(mismatches.slice(0, 5), []);
      assert.ok(counts[ZONE.abri] > 50 && counts[ZONE.expose] > 20 && counts[ZONE.normal] > 200, `cells per class ${counts}`);
      assert.equal(counts[ZONE.pont] > 0, intact, 'the bridge corridor is drawn only while the bridge stands');
      // What the view shows as wind costs more heat than plain snow, which costs more than the shelter (same weather level).
      const max = (a) => Math.max(...a), min = (a) => Math.min(...a);
      assert.ok(min(loss.expose) > max(loss.normal) && min(loss.normal) > max(loss.abri), 'heat loss: expose > normal > abri');
    });
  }
}

test('zones: the bowl (combe) is walkable and "normal" for the view and for the simulation, beyond any corridor', () => {
  const sim = simIn(7, false, true);
  const w = sim.world, z = zoneGrid(w, false, true, LOOK.zoneCell);
  let n = 0;
  for (let k = 0; k < z.cls.length; k++) {
    const i = k % z.nx, j = (k - i) / z.nx, x = z.xMin + (i + 0.5) * z.cell, y = z.yMin + (j + 0.5) * z.cell;
    if (!w.inCombe(x, y) || w.nearestSegment(x, y, false, true)) continue;
    assert.equal(z.cls[k], ZONE.normal);
    if (n++ % 400 === 0) assert.equal(chargedAt(sim, x, y).exposure, 'normal');
  }
  assert.ok(n > 5000, `bowl cells ${n}`);
  assert.equal(z.at(w.nodes.L.x, w.nodes.L.y + 20), ZONE.normal);
  assert.equal(z.at(1000, 1000), ZONE.none);
  assert.throws(() => exposureCode('vent'), /unknown exposure/);
});

test('zones: wind streaks are only drawn in exposed cells, one list per exposed segment of b1_troncons.csv', () => {
  for (const seed of SEEDS) {
    for (const back of [false, true]) {
      const sim = simIn(seed, back, true);
      const z = zoneGrid(sim.world, back, true, LOOK.zoneCell);
      const lists = exposedCells(z);
      const segs = new Set();
      for (const cells of lists) {
        const s = z.seg[cells[0]];
        segs.add(s);
        for (const k of cells) { assert.equal(z.cls[k], ZONE.expose); assert.equal(z.seg[k], s); }
      }
      const expected = sim.world.segments.filter((s) => s.exposure === 'expose' && (back || !s.descent)).map((s) => s.index);
      assert.deepEqual([...segs].sort((a, b) => a - b), expected.sort((a, b) => a - b), 'every active exposed segment has streaks');
    }
  }
});

test('zones: rocks line the sheltered segments and never stand on walkable ground that is not sheltered, in any state', () => {
  for (const seed of SEEDS) {
    const sim = newSim(seed), w = sim.world;
    const spots = rockSpots(w, LOOK);
    assert.ok(spots.length > 60 && spots.length <= LOOK.maxRocks, `${spots.length} rocks`);
    for (const r of spots) {
      assert.equal(w.segments[r.seg].exposure, 'abri');
      for (const [b, i] of [[false, true], [true, true], [false, false], [true, false]]) {
        if (!w.walkable(r.x, r.y, b, i)) continue;
        assert.ok(r.low, 'a rock on walkable ground is a low rock');
        assert.equal(w.nearestSegment(r.x, r.y, b, i)?.exposure, 'abri', `rock at ${r.x.toFixed(1)} ${r.y.toFixed(1)}`);
      }
    }
    for (const s of w.segments.filter((x) => x.exposure === 'abri')) assert.ok(spots.some((r) => r.seg === s.index), `segment ${s.id} has rocks`);
  }
});

test('relief: walkable vertices are flat (the edge of the slopes is the simulation edge), the ravine is sunk, the bridge is a gap', () => {
  const sim = newSim(7), w = sim.world;
  const grid = { x0: w.rect.xMin - 10, y0: w.rect.yMin - 10, step: 1, nx: 141, ny: 261 };
  for (const [back, intact] of [[false, true], [true, false]]) {
    const hg = heightGrid(w, back, intact, grid, LOOK);
    let walk = 0, ravine = 0;
    for (let j = 0; j < grid.ny; j++) {
      for (let i = 0; i < grid.nx; i++) {
        const k = j * grid.nx + i, x = grid.x0 + i, y = grid.y0 + j;
        const gap = w.inBand(y) && w.inBridgeBand(x, y);
        const flat = w.walkable(x, y, back, intact) && !gap;
        assert.equal(hg.walk[k] === 1, flat);
        if (flat) { walk++; assert.equal(hg.h[k], 0); } else if (w.inBand(y)) { ravine++; assert.ok(hg.h[k] <= 0, `ravine at ${x} ${y}`); } else assert.ok(hg.h[k] > 0, `slope at ${x} ${y}`);
      }
    }
    assert.ok(walk > 4000 && ravine > 500, `${walk} walkable, ${ravine} ravine vertices`);
  }
});
