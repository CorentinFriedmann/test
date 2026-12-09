// T-047 criterion A4: the sheltered and exposed zones of the view come from the simulation's own geometry (createWorld,
// b1_troncons.csv, corridor width), the bowl included. src/render/zones.js is pure (no three.js): what the view tints blue,
// streaks with wind or lines with rocks is checked here against what the simulation charges at the same point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, newSim, inp, reachHiker, place } from './helpers.js';
import { DodecahedronGeometry, Matrix4, Vector3, Quaternion, Euler } from 'three';
import { zoneGrid, heightGrid, exposedCells, rockSpots, exposureCode, gullyOf, surfaceAt, vertexAt, rockPose, ZONE } from '../../src/render/zones.js';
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
    const hg = heightGrid(w, back, intact, grid, LOOK, data.rules.couloir_longueur);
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

// T-048 (ESSAI_B1 §2, D2): once the bridge has given way, the gully the simulation walks in (24 m down, 24 m up, the corridor
// width across, drawn on the line P-Q) is drawn as a snow ramp; the rest of the ravine is a rock crevasse with no flat floor.
const CORRIDOR = data.rules.couloir_longueur;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const gridOf = (w) => ({ x0: w.rect.xMin - 10, y0: w.rect.yMin - 10, step: 1, nx: 141, ny: 261 });
const f32 = (v) => Math.fround(v);

test('relief, bridge fallen (T-048): the gully of the simulation is drawn as a snow ramp from the bottom up to each bank', () => {
  for (const seed of SEEDS) {
    for (const back of [false, true]) {
      const w = newSim(seed).world, grid = gridOf(w), g = gullyOf(w, CORRIDOR);
      const hg = heightGrid(w, back, false, grid, LOOK, CORRIDOR);
      const P = w.nodes.P, Q = w.nodes.Q, pq = Math.hypot(Q.x - P.x, Q.y - P.y);
      assert.ok(Math.abs(g.halfWidth - w.half * pq / (2 * CORRIDOR)) < 1e-12, `drawn half width ${g.halfWidth}`);
      let snow = 0;
      for (let j = 0; j < grid.ny; j++) {
        for (let i = 0; i < grid.nx; i++) {
          const k = j * grid.nx + i, x = grid.x0 + i, y = grid.y0 + j, t = g.along(x, y);
          if (!w.inBand(y) || hg.walk[k] || t < 0 || t > 1 || g.across(x, y) > g.halfWidth) continue;
          snow++;
          assert.equal(hg.gully[k], 1, `gully at ${x} ${y}`);
          assert.equal(hg.wall[k], 0, `snow at ${x} ${y}`);
          assert.equal(hg.h[k], f32(-LOOK.ravineDepth * (1 - Math.abs(2 * t - 1))), `floor at ${x} ${y}`);
        }
      }
      assert.ok(snow >= 3 * 13, `${snow} snow vertices`);
      // On the line P-Q, the floor goes down from P to the middle (ravineDepth lower) and up again to Q: a ramp toward each bank.
      const prof = [];
      for (let y = P.y + 1; y < Q.y; y++) prof.push(hg.h[(y - grid.y0) * grid.nx + (P.x - grid.x0)]);
      const mid = prof.indexOf(Math.min(...prof));
      assert.equal(prof[mid], -LOOK.ravineDepth);
      for (let n = 1; n < prof.length; n++) assert.ok(n <= mid ? prof[n] < prof[n - 1] : prof[n] > prof[n - 1], `ramp at ${P.y + 1 + n}`);
    }
  }
});

test('relief, bridge fallen (T-048): outside the gully the ravine is rock, deeper than the gully, and no cell of it is flat', () => {
  const w = newSim(7).world, grid = gridOf(w), g = gullyOf(w, CORRIDOR);
  const hg = heightGrid(w, false, false, grid, LOOK, CORRIDOR);
  let crevasse = 0, cells = 0, minSlope = Infinity;
  for (let j = 0; j < grid.ny; j++) {
    for (let i = 0; i < grid.nx; i++) {
      const k = j * grid.nx + i, x = grid.x0 + i, y = grid.y0 + j;
      if (!w.inBand(y) || hg.walk[k]) continue;
      if (g.across(x, y) > g.halfWidth || g.along(x, y) < 0 || g.along(x, y) > 1) assert.equal(hg.wall[k], 1, `rock colour at ${x} ${y}`);
      if (hg.gully[k]) continue;
      crevasse++;
      const floorHere = -LOOK.ravineDepth * (1 - Math.abs(2 * ((y - w.nodes.P.y) / (w.nodes.Q.y - w.nodes.P.y)) - 1));
      assert.ok(hg.h[k] <= floorHere + 1e-6, `deeper than the gully at ${x} ${y}: ${hg.h[k]} vs ${floorHere}`);
    }
  }
  // Every cell of the crevasse (no corner walkable or on the gully floor): both triangles of the mesh slope more than 45°.
  for (let j = 0; j < grid.ny - 1; j++) {
    for (let i = 0; i < grid.nx - 1; i++) {
      const k = j * grid.nx + i, ks = [k, k + 1, k + grid.nx, k + grid.nx + 1], y = grid.y0 + j;
      if (!w.inBand(y) || !w.inBand(y + 1) || ks.some((q) => hg.walk[q] || hg.gully[q])) continue;
      const [a, b, c, d] = ks.map((q) => hg.h[q]);
      cells++;
      minSlope = Math.min(minSlope, Math.hypot(b - a, d - b), Math.hypot(d - c, c - a));
    }
  }
  assert.ok(crevasse > 1000 && cells > 1000, `${crevasse} vertices, ${cells} cells of crevasse`);
  assert.ok(minSlope >= 1, `steepest flat spot of the crevasse: slope ${minSlope.toFixed(3)}`);
});

test('relief, bridge fallen (T-048): wherever the simulation walks in the gully, the drawn floor is the ground of the eyes', () => {
  // Real games: a fall alone (way out) and the duo through the bottom (return), zigzagging from side to side of the gully.
  const R = data.rules, profile = (s) => -LOOK.ravineDepth * (1 - Math.abs(s - CORRIDOR) / CORRIDOR);
  let worst = 0, samples = 0, minX = Infinity, maxX = -Infinity;
  for (const back of [false, true]) {
    const sim = newSim(87138), st = sim.state;
    if (back) { st.bridge.intact = false; reachHiker(sim); sim.step(inp({ thermos: 1 })); place(sim, -4, 158); } else place(sim, -4, 139);
    const hg = heightGrid(sim.world, back, false, gridOf(sim.world), LOOK, CORRIDOR);
    while (!st.ravine.active) sim.step(inp({ moveF: 1, yaw: back ? Math.PI : 0, run: !back }));
    const half = gullyOf(sim.world, CORRIDOR).halfWidth, east = back ? Math.PI + 1.1 : -1.1, west = back ? Math.PI - 1.1 : 1.1;
    let yaw = east;
    while (st.ravine.active) {
      if (st.player.x >= -4 + half - 1e-9) yaw = west; else if (st.player.x <= -4 - half + 1e-9) yaw = east;
      sim.step(inp({ moveF: 1, yaw }));
      if (!st.ravine.active) break;
      const err = Math.abs(surfaceAt(hg, st.player.x, st.player.y) - profile(st.ravine.s));
      worst = Math.max(worst, err); samples++;
      minX = Math.min(minX, st.player.x); maxX = Math.max(maxX, st.player.x);
    }
    assert.ok(st.player.y === (back ? 142 : 156), 'out on the far bank');
  }
  const half = gullyOf(newSim(87138).world, CORRIDOR).halfWidth;
  assert.ok(minX < -4 - half + 1e-9 && maxX > -4 + half - 1e-9, `both sides reached: ${minX} ${maxX}`);
  assert.ok(samples > 600 && worst < 1e-3, `${samples} positions, worst gap ${worst} m (eyes: hauteur_yeux ${R.hauteur_yeux} above it)`);
});

test('relief, bridge intact: unchanged by T-048 (no gully, the ravine as in T-047); the fall changes nothing outside the ravine', () => {
  for (const seed of SEEDS) {
    for (const back of [false, true]) {
      const w = newSim(seed).world, grid = gridOf(w), { south, north } = w.ravine;
      const intact = heightGrid(w, back, true, grid, LOOK, CORRIDOR), fallen = heightGrid(w, back, false, grid, LOOK, CORRIDOR);
      assert.deepEqual(heightGrid(w, back, true, grid, LOOK), intact, 'couloir_longueur is not read while the bridge stands');
      assert.equal(intact.gully.reduce((a, b) => a + b, 0), 0);
      let band = 0;
      for (let j = 0; j < grid.ny; j++) {
        for (let i = 0; i < grid.nx; i++) {
          const k = j * grid.nx + i, y = grid.y0 + j;
          if (w.inBand(y)) {
            if (intact.walk[k]) continue;
            band++;
            assert.equal(intact.h[k], f32(-LOOK.ravineDepth * smooth(0, LOOK.ravineEdge, Math.min(y - south, north - y))));
            assert.equal(intact.wall[k], 1);
          } else {
            assert.ok(intact.h[k] === fallen.h[k] && intact.wall[k] === fallen.wall[k] && intact.walk[k] === fallen.walk[k], `outside the ravine at ${grid.x0 + i} ${y}`);
          }
        }
      }
      assert.ok(band > 1500, `${band} ravine vertices`);
    }
  }
});

test('rocks (T-048: review C1, Boss ruling): set down on the relief of each state; none above the drawn ground in the four states; on the way out, as before', (t) => {
  // The view's own terrain grid (render/scene.js) and its own placement (vertexAt, rockPose); the shape of the instances.
  const shape = new DodecahedronGeometry(1, 0).attributes.position, m = new Matrix4(), v = new Vector3();
  const base = (y) => LOOK.slope * y;
  /** centre: rock bottom (lowest vertex) above the drawn ground under its centre; above: above the highest ground under it. */
  const measure = (r, q, hg) => {
    m.compose(new Vector3(r.x, q.h, -r.y), new Quaternion().setFromEuler(new Euler(q.rx, q.ry, 0)), new Vector3(q.sx, q.sy, q.sz));
    const g0 = base(r.y) + surfaceAt(hg, r.x, r.y);
    let lo = Infinity, top = g0;
    for (let k = 0; k < shape.count; k++) {
      v.fromBufferAttribute(shape, k).applyMatrix4(m);
      lo = Math.min(lo, v.y); top = Math.max(top, base(-v.z) + surfaceAt(hg, v.x, -v.z));
    }
    return { centre: lo - g0, above: lo - top };
  };
  for (const seed of SEEDS) {
    const w = newSim(seed).world, M = LOOK.terrainMargin, step = LOOK.terrainStep, rc = w.rect;
    const grid = { x0: rc.xMin - M, y0: rc.yMin - M, step, nx: Math.round((rc.xMax - rc.xMin + 2 * M) / step) + 1, ny: Math.round((rc.yMax - rc.yMin + 2 * M) / step) + 1 };
    const spots = rockSpots(w, LOOK), inBand = spots.filter((r) => w.inBand(r.y)).length;
    assert.ok(inBand >= 20, `${inBand} rocks in the ravine band`);
    const start = heightGrid(w, false, true, grid, LOOK, CORRIDOR);
    const atStart = (r, hg) => { // the height of 5115c36: the ravine band on the relief of the state, the rest on that of the start
      const [lo, hi] = r.low ? LOOK.rockLow : LOOK.rockHigh, sc = lo + (hi - lo) * r.h2, g = w.inBand(r.y) ? hg : start;
      return base(r.y) + g.h[Math.round((r.y - grid.y0) / step) * grid.nx + Math.round((r.x - grid.x0) / step)] + sc * 0.25;
    };
    for (const [back, intact] of [[false, true], [true, true], [false, false], [true, false]]) {
      const hg = heightGrid(w, back, intact, grid, LOOK, CORRIDOR);
      let band = -Infinity, other = -Infinity, above = -Infinity, moved = 0;
      for (const r of spots) {
        const q = rockPose(r, LOOK, base(r.y) + vertexAt(hg, r.x, r.y)), k = measure(r, q, hg);
        if (w.inBand(r.y)) band = Math.max(band, k.centre); else other = Math.max(other, k.centre);
        above = Math.max(above, k.above);
        const [lo, hi] = r.low ? LOOK.rockLow : LOOK.rockHigh, sc = lo + (hi - lo) * r.h2;
        assert.ok(q.sx === sc * (0.9 + 0.5 * r.h1) && q.sy === sc * (0.6 + 0.4 * r.h2) && q.sz === sc && q.rx === r.h1 * 3 && q.ry === r.h2 * 6.28, 'size, rotation unchanged');
        if (!back) assert.equal(q.h, atStart(r, hg), `way out: height of 5115c36, bit for bit (${r.x}, ${r.y})`);
        else if (q.h !== atStart(r, hg)) moved++;
      }
      t.diagnostic(`seed ${seed} ${back ? 'retour' : 'aller'} ${intact ? 'pont intact' : 'pont effondré'}: rock bottom above the ground under its centre, ravine ${band.toFixed(3)} m, elsewhere ${other.toFixed(3)} m; above the highest ground under it ${above.toFixed(3)} m; ${moved} rocks set down again`);
      assert.ok(band <= 0.3, `seed ${seed}, back ${back}, intact ${intact}: a rock of the ravine ${band.toFixed(3)} m above the drawn ground`);
      assert.ok(above <= 0, `seed ${seed}, back ${back}, intact ${intact}: a rock touches the drawn ground nowhere (${above.toFixed(3)} m above it)`);
      if (back) assert.ok(moved > 0, 'on the return, the rocks of the descent corridors are set down again');
    }
  }
});
