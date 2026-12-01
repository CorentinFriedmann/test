// Forecasts of the careful bot (B1_SPEC §12.2), the same as the designer's control model (docs/design/outils/b1/modele.py,
// `prevoir`, `meilleur_choix`, `court_ici`): at each of its five decisions, the careful bot lists every combination of the
// remaining decisions (32 at most), forecasts its heat and the hiker's time at the arrival with the costs of the CSV, rejects
// a plan if a fall at the next bridge would leave a reserve at marge_chute_min or less, and keeps the plan with the largest
// of the two smallest margins (heat / chaleur_depart, his time / his starting time); ties: the shortest. Pure.
import { rule, botParam } from '../data/load.js';
import { hypot } from './util.js';

/** The five decisions, in order, with their two options (first = default of a plan not decided yet). */
export const DECISIONS = Object.freeze(['1', '3', '5', '6a', '6b']);
export const OPTIONS = Object.freeze({ 1: ['crete', 'vallon'], 3: ['pont', 'detour'], 5: ['lui', 'vous'], '6a': ['pont', 'detour'], '6b': ['crete', 'vallon'] });
// Stage of the forecast at which each decision is taken (the model's ETAPE_DE): 7 is "at the flag, on the way back".
const FROM = { 1: 1, 3: 3, 5: 5, '6a': 6, '6b': 7 };

/** Routes of the trial, from b1_troncons.csv (the model's `Routes`). */
export function createRoutes(world) {
  const common = world.chain('commun', 'R', 'S0');
  const routes = {
    common,
    out: { crete: world.chain('crete', 'S0', 'F'), vallon: world.chain('vallon', 'S0', 'F') },
    trail: world.chain('piste', 'F', 'P'),
    falseTrail: world.chain('fausse_trace', 'K', 'W'),
    bridge: world.chain('pont', 'P', 'L'), // P, Q, ..., L: the first segment is the bridge
    rocks: world.chain('detour', 'P', 'L'),
    descent: world.chain('descente', 'P', 'F'),
  };
  const home = common.slice().reverse().slice(1);
  routes.back = { crete: world.chain('crete', 'F', 'S0').concat(home), vallon: world.chain('vallon', 'F', 'S0').concat(home) };
  if (world.segmentBetween(routes.bridge[0], routes.bridge[1]).exposure !== 'pont') throw new Error('b1_troncons.csv: the route "pont" must start with the bridge');
  return routes;
}

export function createPlanner(data, world, weather) {
  const R = (id) => rule(data, id);
  const walk = R('vitesse_marche'), runV = R('vitesse_course'), duo = R('vitesse_duo');
  const heat0 = R('chaleur_depart'), runMult = R('mult_course'), callCost = R('cout_appel'), C = R('chaleur_perte_mult');
  const vBase = R('randonneur_perte_base'), thermosV = R('thermos_randonneur'), thermosH = R('thermos_chaleur');
  const pWalk = R('pont_proba_marche'), pDuo = R('pont_proba_duo'), point = R('pont_point_test');
  const fallSolo = R('chute_perte_seul') / 100, fallDuo = R('chute_perte_duo') / 100, fallV = R('chute_duo_randonneur');
  const corridor = R('couloir_longueur'), clearS = R('degager_duree');
  const search = botParam(data, 'prudent', 'plan_recherche'), toBonnet = botParam(data, 'prudent', 'plan_vers_bonnet');
  const marginMin = botParam(data, 'prudent', 'marge_chute_min');
  const routes = createRoutes(world);
  const N = world.nodes;
  const exposureOf = (a, b) => data.exposures[world.segmentBetween(a, b).exposure];
  const dist = (a, b) => hypot(a.x - b.x, a.y - b.y);

  /** Running rule of the careful bot (§8.6, §12.2): run on a segment when heat / his time exceeds the exchange rate there. */
  function shouldRun(heat, victimTime, t, exposureId, back) {
    if (back || exposureId === 'pont') return false;
    const ex = data.exposures[exposureId];
    const lvl = weather.levelAt(t);
    const r = ex.heatLoss * weather.levels[lvl].heatMult * (ex.gusts ? weather.gustFactor(lvl) : 1);
    const dh = r * (runMult / runV - 1 / walk), dtGain = 1 / walk - 1 / runV;
    return heat / victimTime > dh / dtGain;
  }

  /** One forecast (the model's `Prevision`); chute = 'next': the next bridge gives way for sure. */
  function forecast(ctx, plan, from, nextFalls) {
    const f = { t: ctx.t, H: ctx.heat, V: ctx.victimTime, duo: ctx.back, falls: nextFalls };
    const seg = (length, ex, v) => {
      const dt = length / v;
      const lvl = weather.levelAt(f.t);
      const m = weather.levels[lvl].heatMult * (ex.gusts ? weather.gustFactor(lvl) : 1);
      f.H -= ex.heatLoss * m * dt * C;
      f.V -= dt * (f.duo ? ex.duoMult : 1) * vBase;
      f.t += dt;
    };
    const path = (names, v) => { for (let i = 0; i + 1 < names.length; i++) seg(dist(N[names[i]], N[names[i + 1]]), exposureOf(names[i], names[i + 1]), v); };
    const bridge = (a, b, v) => {
      let q;
      if (f.falls) { q = 1; f.falls = false; } else q = f.duo ? pDuo : pWalk;
      seg(dist(N[a], N[b]) * (1 - q * point), data.exposures.pont, v);
      f.H *= 1 - q * (f.duo ? fallDuo : fallSolo) * C;
      if (f.duo) f.V -= q * fallV;
      seg(q * corridor, data.exposures.normal, v);
    };
    if (from <= 1) path(routes.out[plan[1]], walk);
    if (from <= 2) path(routes.trail, walk);
    if (from <= 3) {
      if (plan[3] === 'pont') { bridge(routes.bridge[0], routes.bridge[1], walk); path(routes.bridge.slice(1), walk); } else path(routes.rocks, walk);
    }
    if (from <= 4) {
      seg(search, data.exposures.normal, walk);
      f.H -= callCost * C;
      seg(clearS * walk, data.exposures.normal, walk);
    }
    if (from <= 5) {
      if (plan[5] === 'lui') f.V += thermosV; else f.H = Math.min(heat0, f.H + thermosH);
      f.duo = true;
    }
    if (from <= 6) {
      seg(ctx.found ? dist(ctx, N.L) : toBonnet, data.exposures.normal, duo);
      const back = routes.bridge.slice().reverse();
      if (plan['6a'] === 'pont' && ctx.bridgeIntact) { path(back.slice(0, -1), duo); bridge(back[back.length - 2], back[back.length - 1], duo); } else if (plan['6a'] === 'pont') {
        path(back.slice(0, -1), duo); seg(2 * corridor, data.exposures.normal, duo);
      } else path(routes.rocks.slice().reverse(), duo);
      path(routes.descent, duo);
    }
    if (from <= 7) path(routes.back[plan['6b']], duo);
    return f;
  }

  /**
   * Best option for decision `key`. ctx: { t, heat, victimTime, victimTime0, back, x, y, found, bridgeIntact, plan }
   * (plan: the choices already made; later keys take their default). Rejected plans rank below all others ("écarte").
   */
  function choose(key, ctx) {
    const keys = DECISIONS.slice(DECISIONS.indexOf(key));
    const from = FROM[key];
    let best = null;
    const plan = { ...ctx.plan };
    const combos = 1 << keys.length;
    for (let c = 0; c < combos; c++) {
      keys.forEach((k, i) => { plan[k] = OPTIONS[k][(c >> (keys.length - 1 - i)) & 1]; });
      const f = forecast(ctx, plan, from, false);
      const score = Math.min(f.H / heat0, f.V / ctx.victimTime0);
      const g = forecast(ctx, plan, from, true);
      const safe = Math.min(g.H, g.V) > marginMin;
      const cand = { safe, score, t: f.t, option: plan[key] };
      if (best === null || better(cand, best)) best = cand;
    }
    return best.option;
  }

  // Order of the model's candidates (score, -t, option name), after the rejection of unsafe plans.
  function better(a, b) {
    if (a.safe !== b.safe) return a.safe;
    if (a.score !== b.score) return a.score > b.score;
    if (a.t !== b.t) return a.t < b.t;
    return a.option > b.option;
  }

  return { routes, shouldRun, choose, forecast };
}
