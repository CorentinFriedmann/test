// The B1 slope (B1_SPEC §2): places (with the mirror of the fork), corridors, the search bowl, the ravine, the walkable
// zone, the exposure at a point and the routes of b1_troncons.csv. Pure: geometry only, every number from the CSV.
import { rule } from '../data/load.js';
import { hypot, sin, cos, sq } from './util.js';

// Numerical method of the soft wall (B1_SPEC §2.2, "the player slides along it"): when a step is blocked, the step is turned
// by these angles (both sides) and shortened by their cosine, the first walkable one wins. Not a game rule; the bots never
// touch the walls (they follow the corridors).
const SLIDE_DEG = [15, 30, 45, 60, 75];
const SLIDE = SLIDE_DEG.flatMap((d) => [d, -d]).map((d) => ({ c: cos((d * Math.PI) / 180), s: sin((d * Math.PI) / 180) }));

/** Squared distance from (x, y) to the segment s (precomputed ax, ay, dx, dy, len2). */
function segDist2(s, x, y) {
  let u = s.len2 > 0 ? ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.len2 : 0;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const px = s.ax + s.dx * u - x, py = s.ay + s.dy * u - y;
  return px * px + py * py;
}

/**
 * side = +1: the good trace leaves the fork to the east (coordinates of b1_lieux.csv); -1: to the west, places marked
 * `miroir` are mirrored around the vertical of the fork K (B1_SPEC §2.1: x becomes -8 - x).
 */
export function createWorld(data, side) {
  if (side !== 1 && side !== -1) throw new Error('createWorld: side must be 1 or -1');
  const R = (id) => rule(data, id);
  const byId = Object.fromEntries(data.places.map((p) => [p.id, p]));
  for (const id of ['R', 'S0', 'F', 'K', 'P', 'Q', 'L']) if (!byId[id]) throw new Error(`b1_lieux.csv: place ${id} is required`);
  const axis = byId.K.x;
  const backStage = R('etapes_total'); // places of the last stage (the return) exist only during the return (§2.2, §6.6)

  const nodes = {};
  const places = data.places.map((p) => {
    const x = side === -1 && p.mirror ? 2 * axis - p.x : p.x;
    nodes[p.id] = { x, y: p.y };
    return { id: p.id, x, y: p.y, eventOut: p.eventOut, eventBack: p.eventBack, backOnly: p.stage === backStage };
  });

  const segs = data.segments.map((s, index) => {
    const a = nodes[s.from], b = nodes[s.to];
    const dx = b.x - a.x, dy = b.y - a.y;
    return {
      index, id: s.id, from: s.from, to: s.to, exposure: s.exposure, route: s.route,
      ax: a.x, ay: a.y, dx, dy, len2: dx * dx + dy * dy, len: hypot(dx, dy),
      descent: s.route === 'descente', bridge: s.exposure === 'pont', crossing: s.route === 'detour' || s.exposure === 'pont',
    };
  });
  const bridges = segs.filter((s) => s.bridge);
  if (bridges.length !== 1) throw new Error('b1_troncons.csv: exactly one segment must have the exposure "pont"');
  const bridge = bridges[0];

  const half = R('largeur_couloir') / 2, half2 = half * half;
  const placeR2 = sq(R('rayon_place'));
  const rect = { xMin: R('carte_x_min'), xMax: R('carte_x_max'), yMin: R('carte_y_min'), yMax: R('carte_y_max') };
  const ravine = { south: R('ravin_y_sud'), north: R('ravin_y_nord') };
  const combe = { x: nodes.L.x, y: nodes.L.y, r: R('combe_rayon'), r2: sq(R('combe_rayon')), yMin: ravine.north };

  // Active sets: the descent (and the places of the return stage) only during the return; the bridge only while intact.
  const activeCache = new Map();
  function active(back, intact) {
    const key = (back ? 2 : 0) + (intact ? 1 : 0);
    let a = activeCache.get(key);
    if (!a) {
      const segments = segs.filter((s) => (back || !s.descent) && (intact || !s.bridge));
      a = { segments, crossing: segments.filter((s) => s.crossing), places: places.filter((p) => back || !p.backOnly) };
      activeCache.set(key, a);
    }
    return a;
  }

  const inBand = (y) => y > ravine.south && y < ravine.north;
  const inCombe = (x, y) => y >= combe.yMin && sq(x - combe.x) + sq(y - combe.y) <= combe.r2;

  /** Walkable zone (§2.2): corridors, places and the bowl, inside the map; the ravine only on the crossings. */
  function walkable(x, y, back, intact) {
    if (x < rect.xMin || x > rect.xMax || y < rect.yMin || y > rect.yMax) return false;
    const a = active(back, intact);
    if (inBand(y)) {
      // Bridge gone: its corridor in the ravine is the gully (§6.3), entered from a bank (sim.js), not ground. The corridor of
      // the rock crossing (T24, P to D1) overlaps it north of P: without this line one walked there at bank level above the
      // drawn gully, then was taken back to P (T-048, review B1).
      if (!intact && inBridgeBand(x, y)) return false;
      for (const s of a.crossing) if (segDist2(s, x, y) <= half2) return true;
      return false;
    }
    if (inCombe(x, y)) return true;
    for (const p of a.places) if (sq(x - p.x) + sq(y - p.y) <= placeR2) return true;
    for (const s of a.segments) if (segDist2(s, x, y) <= half2) return true;
    return false;
  }

  /** Inside the ravine band, within the corridor of the bridge (intact or not). */
  const inBridgeBand = (x, y) => inBand(y) && segDist2(bridge, x, y) <= half2;

  /** Nearest active segment whose corridor holds (x, y), or null (bowl or place only: exposure "normal", §2.2). */
  function nearestSegment(x, y, back, intact) {
    let best = null, bestD = half2;
    for (const s of active(back, intact).segments) {
      const d = segDist2(s, x, y);
      if (d <= bestD && (best === null || d < bestD)) { best = s; bestD = d; }
    }
    return best;
  }

  /** Soft wall: moves (x, y) by (dx, dy) or slides along the limit; writes { x, y, blocked } into out. */
  function slide(x, y, dx, dy, back, intact, out) {
    if (walkable(x + dx, y + dy, back, intact)) { out.x = x + dx; out.y = y + dy; out.blocked = false; return out; }
    for (const r of SLIDE) {
      const sx = (dx * r.c - dy * r.s) * r.c, sy = (dx * r.s + dy * r.c) * r.c;
      if (walkable(x + sx, y + sy, back, intact)) { out.x = x + sx; out.y = y + sy; out.blocked = true; return out; }
    }
    out.x = x; out.y = y; out.blocked = true;
    return out;
  }

  /** Ordered places of a route of b1_troncons.csv, from `from` to `to`, following its segments (same logic as the design model). */
  function chain(route, from, to) {
    const next = new Map();
    for (const s of segs) {
      if (s.route !== route) continue;
      if (!next.has(s.from)) next.set(s.from, []);
      if (!next.has(s.to)) next.set(s.to, []);
      next.get(s.from).push(s.to);
      next.get(s.to).push(s.from);
    }
    const path = [from];
    let prev = null;
    while (path[path.length - 1] !== to) {
      const here = path[path.length - 1];
      const cand = (next.get(here) || []).filter((n) => n !== prev && !path.includes(n));
      if (cand.length !== 1) throw new Error(`b1_troncons.csv: route ${route} is ambiguous or cut after ${here}`);
      prev = here;
      path.push(cand[0]);
    }
    return path;
  }

  /** The segment between two places (either direction). */
  function segmentBetween(a, b) {
    for (const s of segs) if ((s.from === a && s.to === b) || (s.from === b && s.to === a)) return s;
    throw new Error(`b1_troncons.csv: no segment between ${a} and ${b}`);
  }

  const distance = (a, b) => hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y);

  return {
    side, axis, nodes, places, segments: segs, bridge, half, rect, ravine, combe,
    walkable, inBand, inCombe, inBridgeBand, nearestSegment, slide, chain, segmentBetween, distance,
  };
}
