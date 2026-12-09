// The rescue of B1 (B1_SPEC §2.3, §6): what the seed draws (fork side, hiker's time and position, the bonnet's direction),
// the hiker (sight, call, digging out, thermos, following), the snow bridge and its falls, and the stages.
// Pure: the state lives in the simulation's state object; every number comes from the CSV.
import { rule } from '../data/load.js';
import { mulberry32, hashStr } from './rng.js';
import { sin, cos, sq } from './util.js';

const DEG = Math.PI / 180;
// Numerical noise of the deterministic sin/cos (util.js: sin(pi) = 1.2e-16) in a push across the gully: below this, the push
// is taken as exactly along it. Not a game rule; it keeps a push aimed at a bank on the axis exactly on the axis.
const ACROSS_EPS = 1e-9;

/**
 * What the seed decides (§2.3), with the two separate generators of the spec: `monde` (seed ^ hash('monde')) for the fork,
 * the hiker's time, his position, the bonnet's direction and then the gust calendar; `pont` (seed ^ hash('pont')) for the
 * falls, so that a different behaviour of the player never moves the hiker.
 */
export function drawSetup(data, seed) {
  if (!Number.isInteger(seed)) throw new Error('createSim: an integer seed is required (drawn by main.js, never chosen)');
  const R = (id) => rule(data, id);
  const worldRnd = mulberry32((seed ^ hashStr('monde')) >>> 0);
  const bridgeRnd = mulberry32((seed ^ hashStr('pont')) >>> 0);
  const L = data.places.find((p) => p.id === 'L');
  if (!L) throw new Error('b1_lieux.csv: place L is required');
  const side = worldRnd() < R('fourche_proba_est') ? 1 : -1;
  const victimTime0 = (R('randonneur_temps_min') + (R('randonneur_temps_max') - R('randonneur_temps_min')) * worldRnd()) * R('randonneur_temps_mult');
  const distance = R('randonneur_distance_min') + (R('randonneur_distance_max') - R('randonneur_distance_min')) * worldRnd();
  const aMax = R('randonneur_angle_max') * DEG;
  const trueDir = -aMax + 2 * aMax * worldRnd(); // radians from the north, positive towards the east
  const eMax = R('bonnet_erreur_max') * DEG;
  const bonnetDir = trueDir + (-eMax + 2 * eMax * worldRnd());
  return {
    seed, worldRnd, bridgeRnd, side, victimTime0, trueDir, bonnetDir,
    victim: { x: L.x + distance * sin(trueDir), y: L.y + distance * cos(trueDir) },
  };
}

/** Rescue rules bound to one simulation: they read and write `st` (explicit state) and log through `log`. */
export function createRescue({ data, world, hz, log, bridgeRnd }) {
  const R = (id) => rule(data, id);
  const visible2 = sq(R('randonneur_visible')), clear2 = sq(R('degager_portee')), thermos2 = sq(R('thermos_portee'));
  const call2 = sq(R('appel_portee'));
  const clearTicks = Math.max(1, Math.round(R('degager_duree') * hz)), callTicks = Math.max(1, Math.round(R('appel_duree') * hz));
  const responseS = R('reponse_duree'), noResponseS = R('pas_de_reponse_duree');
  const pWalk = R('pont_proba_marche'), pRun = R('pont_proba_course'), pDuo = R('pont_proba_duo');
  const corridor = R('couloir_longueur');
  const gullyHalf = world.half; // the gully is as wide as every corridor (largeur_couloir, B1_SPEC §2.2)
  const rInd2 = sq(R('evenement_rayon_indice')), rDec2 = sq(R('evenement_rayon_decision'));
  const light2 = sq(R('lumiere_rayon_bonnet'));
  const total = R('etapes_total');
  const N = world.nodes;
  const P = N.P, Q = N.Q, L = N.L, F = N.F;
  const midY = P.y + (Q.y - P.y) * R('pont_point_test');
  const eventPlaces = world.places.filter((p) => p.eventOut || p.eventBack);
  const dist2 = (st, x, y) => sq(st.player.x - x) + sq(st.player.y - y);

  function initState(st) {
    st.call = { count: 0, unanswered: 0, responseUntil: -1, noResponseUntil: -1 };
    st.action = { kind: '', endTick: 0 };
    st.bridge = { intact: true, on: false, drawn: false };
    st.ravine = { active: false, from: '', to: '', s: 0, u: 0, len: 2 * corridor, descending: false, blocked: false };
    st.falls = 0;
    st.light = false;
    st.places = { outDone: eventPlaces.map(() => false), outInside: eventPlaces.map(() => false), backDone: eventPlaces.map(() => false) };
  }

  const victimDist2 = (st) => dist2(st, st.victim.x, st.victim.y);

  /**
   * Presses of the step (B1_SPEC §4.2): thermos (1 or 2, at thermos_portee once dug out), E (dig out, at degager_portee),
   * Space (call, anywhere, no cooldown). Returns '' | 'action' (digging out starts) | 'call' (cost due this step) |
   * 'thermos_lui' | 'thermos_vous' (applied by the caller: takeThermos, then the gain with the punctual effects).
   */
  function presses(st, input) {
    if (input.thermos === 1 || input.thermos === 2) {
      if (st.victim.cleared && !st.thermos && victimDist2(st) <= thermos2) return input.thermos === 1 ? 'thermos_lui' : 'thermos_vous';
    }
    if (input.act && !st.back && st.victim.seen && !st.victim.cleared && !st.ravine.active && victimDist2(st) <= clear2) {
      st.action.kind = 'clear'; st.action.endTick = st.tick + clearTicks - 1;
      return 'action';
    }
    if (input.call) {
      st.action.kind = 'call'; st.action.endTick = st.tick + callTicks - 1;
      st.call.count++;
      return 'call';
    }
    return '';
  }

  /** End of an action (the player was still for its whole duration): the hiker answers or not; or he is dug out. */
  function resolveAction(st) {
    const kind = st.action.kind;
    st.action.kind = '';
    if (kind === 'call') {
      if (victimDist2(st) <= call2) { st.call.responseUntil = st.t + responseS; log('appel', { sub: 'reponse' }); } else {
        st.call.unanswered++; st.call.noResponseUntil = st.t + noResponseS; log('appel', { sub: 'sans_reponse' });
      }
    } else if (kind === 'clear') {
      st.victim.cleared = true;
      log('decouverte', { sub: 'degage' });
    }
  }

  /** Fall probability at the middle of the bridge, with the gait of that moment (§6.3). */
  const fallChance = (st) => (st.back ? pDuo : st.player.running ? pRun : pWalk);

  /**
   * Bridge after a move from y0 to the current position. Returns '' or 'solo' / 'duo' when the bridge gives way.
   * One draw per crossing, when the middle (pont_point_test) is passed; the crossing ends when the player leaves the bridge.
   */
  function bridgeAfterMove(st, y0) {
    const b = st.bridge, p = st.player;
    const on = b.intact && world.inBridgeBand(p.x, p.y);
    if (on && !b.on) { b.drawn = false; log('danger', { sub: 'pont' }); }
    b.on = on;
    if (!on || b.drawn || y0 === p.y || (y0 - midY) * (p.y - midY) > 0) return '';
    b.drawn = true;
    if (bridgeRnd() >= fallChance(st)) return '';
    const north = p.y > y0;
    b.intact = false; b.on = false;
    st.falls++;
    log('danger', { sub: 'chute', duo: st.back });
    enterRavine(st, north ? 'P' : 'Q', north ? 'Q' : 'P', corridor);
    return st.back ? 'duo' : 'solo';
  }

  /**
   * Bottom of the ravine (§6.3): a gully of 2 x couloir_longueur from bank to bank (s, metres walked from the bank `from`) and
   * of the corridor width across (u, metres walked to the right of the direction from -> to, 0 on the axis of the bridge). A
   * fall starts at its bottom, on the axis; walking in from a bank starts at that bank, on the axis.
   */
  function enterRavine(st, from, to, s) {
    const r = st.ravine;
    r.active = true; r.from = from; r.to = to; r.s = s; r.u = 0; r.blocked = false; r.descending = s < corridor;
    log('danger', { sub: 'couloir' }); // start of the descent, or of the climb after a fall
    placeOnRavine(st);
  }

  /**
   * Drawn position of the gully point (s, u): the track from bank to bank is drawn on the line P-Q, at the scale |PQ| / len,
   * and the width at the same scale (a metre walked across moves the player as far on the map as a metre walked along).
   */
  function placeOnRavine(st) {
    const r = st.ravine, a = N[r.from], b = N[r.to], k = r.s / r.len;
    st.player.x = a.x + (b.x - a.x) * k; st.player.y = a.y + (b.y - a.y) * k;
    if (r.u !== 0) acrossOffset(st, a, b);
  }

  /** Adds the drawn offset of u (right of a -> b) to the player's position. */
  function acrossOffset(st, a, b) {
    const q = st.ravine.u / st.ravine.len;
    st.player.x += (b.y - a.y) * q; st.player.y -= (b.x - a.x) * q;
  }

  /**
   * Moves in the gully. Along it: progress = component of the move along the bank-to-bank direction (unchanged: 24 m of climb
   * at the walking or duo pace). Across it: the other component, up to its sides, which are the soft wall of B1_SPEC §2.2 (the
   * player slides along them; st.ravine.blocked tells the caller that the push met a side, for "Trop raide par là.", case 14).
   * Returns the distance walked.
   */
  function moveInRavine(st, mx, my, speed, dt) {
    const r = st.ravine, a = N[r.from], b = N[r.to];
    const lx = b.x - a.x, ly = b.y - a.y, l = Math.sqrt(lx * lx + ly * ly);
    const ds = ((mx * lx + my * ly) / l) * speed * dt;
    let across = (mx * ly - my * lx) / l;
    if (across > -ACROSS_EPS && across < ACROSS_EPS) across = 0;
    let du = across * speed * dt;
    r.blocked = false;
    if (du !== 0) {
      if (r.u + du > gullyHalf) { du = gullyHalf - r.u; r.blocked = true; } else if (r.u + du < -gullyHalf) { du = -gullyHalf - r.u; r.blocked = true; }
      r.u += du;
    }
    r.s += ds;
    if (r.descending && r.s >= corridor) { r.descending = false; log('danger', { sub: 'couloir' }); }
    if (r.s >= r.len) {
      r.active = false; st.player.x = b.x; st.player.y = b.y;
      if (r.u !== 0) acrossOffset(st, a, b);
    } else if (r.s <= 0) {
      r.active = false; st.player.x = a.x; st.player.y = a.y;
      if (r.u !== 0) acrossOffset(st, a, b);
    } else placeOnRavine(st);
    return du === 0 ? Math.abs(ds) : Math.sqrt(ds * ds + du * du);
  }

  /** Bank the player comes from when walking into the gone bridge. */
  const bankOf = (st) => (st.player.y >= (P.y + Q.y) / 2 ? 'Q' : 'P');

  function setStage(st, n) {
    if (n > st.stage) { st.stage = n; log('etape', { n }); }
  }

  /** Place events of §7.1, sight of the hiker, light of the refuge, stages (§11.2) and the five observed choices. */
  function afterMove(st) {
    const p = st.player, back = st.back, pl = st.places;
    for (let i = 0; i < eventPlaces.length; i++) {
      const e = eventPlaces[i];
      const d2 = sq(p.x - e.x) + sq(p.y - e.y);
      if (!back) {
        if (e.eventOut === 'decision') {
          const inside = d2 <= rDec2;
          if (inside && !pl.outInside[i]) log('decision', { id: e.id }); // counts at each arrival (§7.1)
          pl.outInside[i] = inside;
        } else if (e.eventOut === 'indice' && !pl.outDone[i] && d2 <= rInd2) { pl.outDone[i] = true; log('indice', { id: e.id }); }
      } else if (!pl.backDone[i]) {
        if (e.eventBack === 'decision' && d2 <= rDec2) { pl.backDone[i] = true; log('decision', { id: e.id }); } else if (e.eventBack === 'repere' && d2 <= rInd2) {
          pl.backDone[i] = true; log('repere', { id: e.id });
        }
      }
    }
    if (!back && !st.victim.seen && victimDist2(st) <= visible2) {
      st.victim.seen = true; st.seenAt = st.t; log('decouverte', { sub: 'vu' });
    }
    if (back && !st.light && dist2(st, L.x, L.y) <= light2) { st.light = true; log('indice', { id: 'lumiere' }); }
    // Stages: 2 at F, 3 at P, 4 at L or in the bowl, 5 when the hiker is seen, 6 at the thermos (set by the caller).
    if (dist2(st, F.x, F.y) <= rInd2) setStage(st, 2);
    if (dist2(st, P.x, P.y) <= rDec2) setStage(st, 3);
    if (dist2(st, L.x, L.y) <= rInd2 || world.inCombe(p.x, p.y)) setStage(st, 4);
    if (st.victim.seen) setStage(st, 5);
    // Observed choices (summary and telemetry): crest or valley, bridge or rocks, out and back.
    const route = p.route;
    const ch = st.choices;
    if (!back && ch['1'] === null && (route === 'crete' || route === 'vallon') && dist2(st, N.S0.x, N.S0.y) > rDec2) choose(st, '1', route);
    if (back && ch['6b'] === null && (route === 'crete' || route === 'vallon') && dist2(st, F.x, F.y) > rDec2) choose(st, '6b', route);
    if (st.ravine.active || world.inBand(p.y)) {
      const how = st.ravine.active || world.inBridgeBand(p.x, p.y) ? 'pont' : 'detour';
      if (!back && ch['3'] === null) choose(st, '3', how);
      if (back && ch['6a'] === null) choose(st, '6a', how);
    }
  }

  function choose(st, key, value) {
    st.choices[key] = value;
    log('choix', { id: key, choice: value });
  }

  /** Thermos (§6.5): 1 for him, 2 for you; the return starts. The gain itself is applied with the punctual effects. */
  function takeThermos(st, choice) {
    st.thermos = choice;
    st.back = true;
    st.victim.following = true;
    st.thermosAt = st.t;
    log('decision', { id: 'thermos', choice });
    choose(st, '5', choice);
    setStage(st, total);
  }

  return { initState, presses, resolveAction, bridgeAfterMove, enterRavine, moveInRavine, bankOf, afterMove, takeThermos, midY };
}
