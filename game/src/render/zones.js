// Geometry of the view drawn from the simulation's own world (T-047 criterion A4; NORMES_CODE §7.4). Pure, no three.js:
// - zoneGrid: for each cell of the map, walkable or not (world.walkable) and the exposure the simulation charges there
//   (world.nearestSegment: the nearest active corridor that holds the point, "normal" outside any corridor; B1_SPEC §2.2),
//   for one state of the active sets (return or not, bridge intact or not). The ground tint, the wind streaks and the rocks
//   of the view are placed from it: what the player sees as shelter or wind is exactly what costs heat.
// - heightGrid: the relief of the view (render only: the simulation is flat): walkable ground flat, slopes rising outside
//   it, the ravine sunk except on the rock crossing. The walkable edge is the simulation's edge. Bridge fallen (T-048): the
//   gully of the simulation (gullyOf) is drawn as a snow ramp down to the middle and up to each bank, the rest of the ravine
//   as a deep crevasse without any flat floor.
// - surfaceAt: height of the drawn terrain mesh at any point (its triangles), for the eyes-above-ground checks; vertexAt and
//   rockPose: where the view sets the rocks down, on the relief of each state (T-048, review C1).
// - exposedCells: the cells where wind streaks may be drawn (exposed cells only, grouped by charging segment).
// - rockSpots: the rocks of the sheltered corridors ("rochers = abri"), never on walkable ground that is not sheltered.
import { valueNoise, hash2 } from '../sim/rng.js';

/** Code of each class in zoneGrid().cls (0 = not walkable). */
export const ZONE = Object.freeze({ none: 0, normal: 1, abri: 2, expose: 3, pont: 4 });
const CODE = { normal: ZONE.normal, abri: ZONE.abri, expose: ZONE.expose, pont: ZONE.pont };

export function exposureCode(id) {
  const c = CODE[id];
  if (c === undefined) throw new Error(`zones: unknown exposure ${id}`);
  return c;
}

/**
 * Cells of `cell` metres over the map rectangle (world.rect); cell (i, j) has its centre at
 * (rect.xMin + (i + 0.5) * cell, rect.yMin + (j + 0.5) * cell). cls: ZONE code; seg: index of the charging segment or -1.
 */
export function zoneGrid(world, back, intact, cell) {
  const { xMin, xMax, yMin, yMax } = world.rect;
  const nx = Math.round((xMax - xMin) / cell), ny = Math.round((yMax - yMin) / cell);
  const cls = new Uint8Array(nx * ny), seg = new Int16Array(nx * ny).fill(-1);
  for (let j = 0; j < ny; j++) {
    const y = yMin + (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) {
      const x = xMin + (i + 0.5) * cell;
      if (!world.walkable(x, y, back, intact)) continue;
      const s = world.nearestSegment(x, y, back, intact);
      const k = j * nx + i;
      cls[k] = s ? exposureCode(s.exposure) : ZONE.normal;
      seg[k] = s ? s.index : -1;
    }
  }
  /** Class of the cell holding (x, y), 0 outside the map. */
  function at(x, y) {
    const i = Math.floor((x - xMin) / cell), j = Math.floor((y - yMin) / cell);
    if (i < 0 || j < 0 || i >= nx || j >= ny) return ZONE.none;
    return cls[j * nx + i];
  }
  return { cell, xMin, yMin, nx, ny, cls, seg, back, intact, at };
}

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** Height (above the base slope) of the nearest vertex of a heightGrid: where the view sets rocks and clues down; NaN outside. */
export function vertexAt(hg, x, y) {
  const i = Math.round((x - hg.x0) / hg.step), j = Math.round((y - hg.y0) / hg.step);
  if (i < 0 || j < 0 || i >= hg.nx || j >= hg.ny) return NaN;
  return hg.h[j * hg.nx + i];
}

/** Pose of a rock of rockSpots set down at the height `ground` (render/scene.js): centre height, scales, rotation (radians). */
export function rockPose(r, look, ground) {
  const [lo, hi] = r.low ? look.rockLow : look.rockHigh;
  const sc = lo + (hi - lo) * r.h2;
  return { h: ground + sc * 0.25, sx: sc * (0.9 + 0.5 * r.h1), sy: sc * (0.6 + 0.4 * r.h2), sz: sc, rx: r.h1 * 3, ry: r.h2 * 6.28 };
}

/**
 * The gully of the fallen bridge, as the simulation moves the player in it (src/sim/rescue.js, enterRavine, placeOnRavine):
 * 2 x couloir_longueur walked from bank to bank, largeur_couloir across, drawn on the line P-Q at the scale
 * |PQ| / (2 x couloir_longueur), along and across. Its floor goes down from each bank to the middle of P-Q, where the eyes of
 * the view are ravineDepth lower (render/scene.js, groundY). corridor: couloir_longueur (b1_regles.csv).
 * Returns { ax, ay, ux, uy, len, halfWidth, along(x, y), across(x, y), floor(x, y, depth) }: along = 0 at P and 1 at Q;
 * across = distance (m) to the line P-Q; halfWidth = drawn half width of the walkable gully; floor = height of its floor.
 */
export function gullyOf(world, corridor) {
  if (!(corridor > 0)) throw new Error('zones: couloir_longueur is required to draw the gully of the fallen bridge');
  const P = world.nodes.P, Q = world.nodes.Q;
  const dx = Q.x - P.x, dy = Q.y - P.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
  const along = (x, y) => ((x - P.x) * ux + (y - P.y) * uy) / len;
  const across = (x, y) => Math.abs((x - P.x) * uy - (y - P.y) * ux);
  const floor = (x, y, depth) => -depth * (1 - Math.abs(2 * along(x, y) - 1));
  return { ax: P.x, ay: P.y, ux, uy, len, halfWidth: world.half * (len / (2 * corridor)), along, across, floor };
}

/**
 * Relief on a regular grid (vertices of the terrain mesh): x0..x0+(nx-1)*step, y0..y0+(ny-1)*step. h is the height above the
 * base slope (added by the view). look: { wallHeight, wallRamp, ravineDepth, ravineEdge, roughness, crevasseDepth,
 * crevasseRough }. wall: 0 on walkable ground and on the walkable floor of the gully, up to 1 on the slopes and in the ravine
 * (for the colours). Walkable vertices are exactly at 0. gully: 1 on the vertices of the drawn gully floor (bridge fallen only).
 * corridor: couloir_longueur, needed only when the bridge has fallen (the gully, gullyOf). Bridge intact: unchanged from T-047.
 */
export function heightGrid(world, back, intact, { x0, y0, step, nx, ny }, look, corridor) {
  const g = intact ? null : gullyOf(world, corridor);
  const n = nx * ny;
  const walk = new Uint8Array(n), band = new Uint8Array(n);
  for (let j = 0; j < ny; j++) {
    const y = y0 + j * step;
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * step, k = j * nx + i;
      const inBand = world.inBand(y);
      // The bridge corridor is drawn as a gap under the snow bridge (a separate mesh); the rock crossing stays solid.
      const w = world.walkable(x, y, back, intact) && !(inBand && world.inBridgeBand(x, y));
      walk[k] = w ? 1 : 0;
      band[k] = inBand && !w ? 1 : 0;
    }
  }
  // Chamfer distance (3-4) to the nearest walkable vertex, in steps x 3.
  const BIG = 1e9, d = new Float64Array(n);
  for (let k = 0; k < n; k++) d[k] = walk[k] ? 0 : BIG;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (d[k] === 0) continue;
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 3);
    if (j > 0) { v = Math.min(v, d[k - nx] + 3); if (i > 0) v = Math.min(v, d[k - nx - 1] + 4); if (i < nx - 1) v = Math.min(v, d[k - nx + 1] + 4); }
    d[k] = v;
  }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i;
    if (d[k] === 0) continue;
    let v = d[k];
    if (i < nx - 1) v = Math.min(v, d[k + 1] + 3);
    if (j < ny - 1) { v = Math.min(v, d[k + nx] + 3); if (i < nx - 1) v = Math.min(v, d[k + nx + 1] + 4); if (i > 0) v = Math.min(v, d[k + nx - 1] + 4); }
    d[k] = v;
  }
  const h = new Float32Array(n), wall = new Float32Array(n), gully = new Uint8Array(n);
  const { south, north } = world.ravine;
  // Bridge fallen: a vertex is at the height of the gully floor if the walkable gully reaches its cell (so that the eyes never
  // stand on a slope of the mesh), and snow only within the walkable width (beyond it, ravine rock: the snow ends at the soft
  // wall); elsewhere in the ravine, the crevasse: a V, twice as deep as the gully, with rough sides (no flat floor).
  const floorReach = g ? g.halfWidth + step : 0, halfBand = (north - south) / 2;
  for (let j = 0; j < ny; j++) {
    const y = y0 + j * step;
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = x0 + i * step;
      if (walk[k]) continue;
      if (band[k]) {
        const edge = Math.min(y - south, north - y);
        wall[k] = 1;
        if (!g) { h[k] = -look.ravineDepth * smooth(0, look.ravineEdge, edge); continue; }
        const t = g.along(x, y);
        const across = g.across(x, y);
        if (t >= 0 && t <= 1 && across <= floorReach) {
          h[k] = g.floor(x, y, look.ravineDepth); gully[k] = 1;
          if (across <= g.halfWidth) wall[k] = 0;
        } else h[k] = -look.crevasseDepth * (edge / halfBand) - look.crevasseRough * valueNoise(x * 0.35, y * 0.35, 11);
        continue;
      }
      const dist = (d[k] / 3) * step;
      const rise = smooth(0, look.wallRamp, dist);
      const rough = 1 + look.roughness * (valueNoise(x * 0.11, y * 0.11, 7) - 0.5);
      h[k] = look.wallHeight * rise * rough;
      wall[k] = rise;
    }
  }
  return { x0, y0, step, nx, ny, h, wall, walk, gully };
}

/**
 * Height h of the drawn terrain mesh at (x, y), as the GPU draws it: each grid cell is two triangles split along its diagonal
 * from (i, j) to (i + 1, j + 1) (render/scene.js, index buffer), h is linear in each. NaN outside the grid.
 */
export function surfaceAt(hg, x, y) {
  const fi = (x - hg.x0) / hg.step, fj = (y - hg.y0) / hg.step;
  let i = Math.floor(fi), j = Math.floor(fj);
  if (i < 0 || j < 0 || i > hg.nx - 1 || j > hg.ny - 1) return NaN;
  if (i === hg.nx - 1) i--;
  if (j === hg.ny - 1) j--;
  const fx = fi - i, fy = fj - j, k = j * hg.nx + i, H = hg.h;
  const a = H[k], b = H[k + 1], c = H[k + hg.nx], d = H[k + hg.nx + 1];
  return fx >= fy ? a + fx * (b - a) + fy * (d - b) : a + fy * (c - a) + fx * (d - c);
}

/** Cells of class "expose" of a zone grid, grouped by the segment that charges them: one Int32Array of cell indices each. */
export function exposedCells(zones) {
  const lists = new Map();
  for (let k = 0; k < zones.cls.length; k++) {
    if (zones.cls[k] !== ZONE.expose) continue;
    const s = zones.seg[k];
    if (!lists.has(s)) lists.set(s, []);
    lists.get(s).push(k);
  }
  return [...lists.values()].map((a) => Int32Array.from(a));
}

const STATES = [[false, true], [true, true], [false, false], [true, false]];

/**
 * Rocks along the sheltered segments (b1_troncons.csv exposure "abri"), on both sides of the corridor, just past its edge.
 * A spot that falls on walkable ground (another corridor, a place, the bowl) is kept only if the simulation charges "abri"
 * there in every state where it is walkable (low rock); otherwise the rock moves outwards, metre by metre, up to rockReach
 * from the axis, so that a rock never stands on ground where the wind or the plain snow is charged. look: { rockGap, rockReach,
 * maxRocks }. Returns [{ x, y, low, h1, h2, seg }] (h1, h2: fixed pseudo-random values in [0, 1) for size and turn).
 */
export function rockSpots(world, look) {
  const out = [];
  for (const s of world.segments) {
    if (s.exposure !== 'abri') continue;
    const ux = s.dx / s.len, uy = s.dy / s.len;
    for (let t = look.rockGap / 2; t < s.len; t += look.rockGap) {
      for (const side of [-1, 1]) {
        const h1 = hash2(s.index * 97 + Math.round(t * 10), side + 2, 13), h2 = hash2(s.index * 31 + Math.round(t * 10), side + 5, 17);
        // From just past the corridor edge outwards: the first spot off the walkable ground (rock on the slope), or the first
        // walkable spot charged "abri" in every state (low rock); walkable ground charged otherwise is skipped.
        for (let off = world.half + 0.4 + h1; off <= world.half + look.rockReach; off += 1) {
          const x = s.ax + ux * t - uy * off * side, y = s.ay + uy * t + ux * off * side;
          let inside = false, sheltered = true;
          for (const [b, i] of STATES) {
            if (!world.walkable(x, y, b, i)) continue;
            inside = true;
            const n = world.nearestSegment(x, y, b, i);
            if (!n || n.exposure !== 'abri') sheltered = false;
          }
          if (inside && !sheltered) continue;
          out.push({ x, y, low: inside, h1, h2, seg: s.index });
          if (out.length >= look.maxRocks) return out;
          break;
        }
      }
    }
  }
  return out;
}
