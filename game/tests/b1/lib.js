// Bot runs of the B1 trial (B1_SPEC §12): the three profiles on seed lots, their aggregates, the thresholds of
// b1_automates.csv, the robustness check and the §7.5 correction procedure (§12.5). Games run in worker threads.
// The bots measure difficulty and pace, not fun: only the owner's trial says whether five minutes are fun.
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import { loadData, botParam, rule } from '../../src/data/load.js';
import { PROFILES } from '../../src/sim/bot.js';

export const data = loadData();
export { PROFILES };
const A = (profile, id) => botParam(data, profile, id);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const LOTS = {
  reglage: range(A('tous', 'graine_reglage_debut'), A('tous', 'graine_reglage_fin')),
  controle: range(A('tous', 'graine_controle_debut'), A('tous', 'graine_controle_fin')),
  robustesse: range(A('tous', 'graine_robustesse_debut'), A('tous', 'graine_robustesse_fin')),
};

// Targets of the §7.5 corrections of the frozen criterion B1 v1.2 (docs/vision/CONCEPT_B_WEB.md §7.5, B1_SPEC §12.5):
// procedure constants of the criterion, not game rules (the design model keeps them in b1.py, CIBLES, for the same reason).
export const TARGETS = { difficulte: { T: 1.25, C: 0.75 }, tension: { T: 0.75, C: 1.25 } };
// Pairs obtained by the design model (B1_SPEC §12.5), to report a gap of more than 0.05 (information, not a refusal).
export const MODEL_PAIRS = { difficulte: { T: 1.25, C: 0.97 }, tension: { T: 0.76, C: 1.0 } };
// Prediction of the design model on seeds 1001-2000 (B1_SPEC §12.4), for the comparison asked by §12.1 (report only).
export const MODEL_1001_2000 = {
  prudent: { wins: 1000, distance: 471, durMin: 249, durMean: 283, durMax: 327 },
  imprudent: { wins: 0, distance: 393, durMin: 206, durMean: 216, durMax: 227 },
  passif: { wins: 22, distance: 626, durMin: 248, durMean: 339, durMax: 407 },
};

/** Pool of worker threads; run(profile, seeds, levers) resolves to the summaries in seed order. */
export function createPool(size = Math.max(1, Math.min(8, os.availableParallelism ? os.availableParallelism() : os.cpus().length))) {
  const workers = [], idle = [], queue = [], pending = new Map();
  let nextId = 0;
  for (let i = 0; i < size; i++) {
    const w = new Worker(new URL('./worker.mjs', import.meta.url));
    w.on('message', (msg) => {
      const job = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) job.reject(new Error(msg.error)); else job.resolve(msg.out);
      idle.push(w);
      pump();
    });
    w.on('error', (err) => { for (const j of pending.values()) j.reject(err); pending.clear(); });
    workers.push(w); idle.push(w);
  }
  function pump() {
    while (idle.length && queue.length) {
      const w = idle.shift(), job = queue.shift();
      pending.set(job.msg.id, job);
      w.postMessage(job.msg);
    }
  }
  function exec(profile, seeds, levers) {
    return new Promise((resolve, reject) => {
      queue.push({ msg: { id: nextId++, profile, seeds, T: levers?.T ?? null, C: levers?.C ?? null }, resolve, reject });
      pump();
    });
  }
  async function run(profile, seeds, levers, chunk = Math.max(1, Math.ceil(seeds.length / (size * 4)))) {
    const parts = [];
    for (let i = 0; i < seeds.length; i += chunk) parts.push(seeds.slice(i, i + chunk));
    return (await Promise.all(parts.map((p) => exec(profile, p, levers)))).flat();
  }
  return { size, run, close: () => Promise.all(workers.map((w) => w.terminate())) };
}

/** Aggregate of a lot (the model's `bilan`). */
export function aggregate(games) {
  const n = games.length, d = games.map((g) => g.t);
  const back = games.filter((g) => g.deadTimeBack !== null);
  const dist = games.reduce((a, g) => a + g.distance, 0);
  const agg = {
    n, wins: games.filter((g) => g.outcome === 'victory').length,
    durMin: Math.min(...d), durMean: d.reduce((a, b) => a + b, 0) / n, durMax: Math.max(...d),
    dead: Math.max(...games.map((g) => g.deadTime)), deadTerrain: Math.max(...games.map((g) => g.deadTimeTerrain)),
    deadBack: back.length ? Math.max(...back.map((g) => g.deadTimeBack)) : 0,
    floor: games.filter((g) => g.floorUsed).length, distance: dist / n,
    runShare: games.reduce((a, g) => a + g.distanceRun, 0) / Math.max(1e-9, dist),
    found: games.filter((g) => g.seen).length, runGames: games.filter((g) => g.distanceRun > 0).length,
    causes: {}, choices: {},
  };
  for (const g of games) {
    const c = g.outcome === 'victory' ? 'victoire' : g.cause === 'cold' ? 'froid' : g.cause === 'too_late' ? 'trop_tard' : String(g.outcome);
    agg.causes[c] = (agg.causes[c] || 0) + 1;
    for (const [k, v] of Object.entries(g.choices)) {
      if (v === null) continue;
      agg.choices[k] ??= {};
      agg.choices[k][v] = (agg.choices[k][v] || 0) + 1;
    }
  }
  return agg;
}

/** First threshold of b1_automates.csv broken by a lot of 20 games, or null (the model's `seuils_lot`, same order). */
export function lotFailure(profile, agg, games) {
  if (agg.floor > A('tous', 'plancher_atteint_max')) return 'plancher';
  if (games.some((g) => g.t < A('tous', 'duree_min'))) return 'durée < min';
  if (profile === 'prudent') {
    if (agg.wins < A('prudent', 'victoires_min')) return 'victoires';
    if (games.some((g) => g.t < A('prudent', 'duree_partie_min') || g.t > A('prudent', 'duree_partie_max'))) return 'durée hors 4:00-6:00';
  } else if (agg.wins > A(profile, 'victoires_max')) return 'victoires';
  if (profile === 'prudent' || profile === 'imprudent') {
    if (agg.dead > A(profile, 'temps_mort_max')) return 'temps mort';
    if (agg.deadBack > A(profile, 'temps_mort_retour_max')) return 'temps mort au retour';
  }
  return null;
}

/** Robustness of one profile on seeds 1001-2000, stopped as soon as its threshold is surely broken (verdict unchanged). */
export async function robustness(pool, profile, levers) {
  const seeds = LOTS.robustesse, n = seeds.length;
  const limit = profile === 'prudent' ? A('prudent', 'robustesse_victoires_min') : A(profile, 'robustesse_victoires_max');
  const batch = pool.size * 25, games = [];
  for (let i = 0; i < n; i += batch) {
    games.push(...await pool.run(profile, seeds.slice(i, i + batch), levers, 25));
    const wins = games.filter((g) => g.outcome === 'victory').length, losses = games.length - wins;
    if (profile === 'prudent' ? n - losses < limit : wins > limit) return { ok: false, wins, played: games.length, n, games };
  }
  const wins = games.filter((g) => g.outcome === 'victory').length;
  return { ok: profile === 'prudent' ? wins >= limit : wins <= limit, wins, played: n, n, games };
}

/** "The pair holds" (B1_SPEC §12.5): all thresholds on 1-20 and 21-40, then the robustness on 1001-2000. */
export async function holds(pool, levers) {
  const lots = {};
  for (const lot of ['reglage', 'controle']) {
    for (const profile of PROFILES) {
      const games = await pool.run(profile, LOTS[lot], levers);
      const agg = aggregate(games);
      lots[`${profile}|${lot}`] = agg;
      const why = lotFailure(profile, agg, games);
      if (why) return { ok: false, reason: `${profile} ${LOTS[lot][0]}-${LOTS[lot].at(-1)} : ${why} (${agg.wins}/${agg.n})`, lots };
    }
  }
  const rob = {};
  for (const profile of PROFILES) {
    const r = await robustness(pool, profile, levers);
    rob[profile] = r;
    if (!r.ok) {
      const part = r.played < r.n ? ` après ${r.played} parties` : '';
      return { ok: false, reason: `robustesse ${profile} ${r.wins}/${r.n}${part}`, lots, rob };
    }
  }
  return { ok: true, reason: `robustesse ${rob.prudent.wins} / ${rob.imprudent.wins} / ${rob.passif.wins} sur ${LOTS.robustesse.length}`, lots, rob };
}

/** Pairs to try, in the order of §12.5: the target, then C towards 1.00 by correction_pas, then T towards 1.00 with C = 1.00. */
export function correctionSteps(target) {
  const step = A('tous', 'correction_pas');
  const decimals = Math.max(0, Math.round(-Math.log10(step)));
  const r = (v) => Number(v.toFixed(decimals));
  const out = [];
  const nC = Math.round(Math.abs(1 - target.C) / step), nT = Math.round(Math.abs(1 - target.T) / step);
  for (let i = 0; i <= nC; i++) out.push({ T: target.T, C: r(target.C + i * step * (target.C < 1 ? 1 : -1)) });
  for (let i = 1; i <= nT; i++) out.push({ T: r(target.T + i * step * (target.T < 1 ? 1 : -1)), C: 1 });
  return out;
}

/** Full §12.5 procedure for one target: the first pair that holds is retained. */
export async function correction(pool, target, onTry = () => {}) {
  const trace = [];
  for (const pair of correctionSteps(target)) {
    const h = await holds(pool, pair);
    trace.push({ ...pair, ok: h.ok, reason: h.reason });
    onTry(trace.at(-1));
    if (h.ok) return { retained: pair, trace, result: h };
  }
  return { retained: null, trace };
}

// ---------------------------------------------------------------- formatting (French report)
export const fr = (x, n = 1) => x.toFixed(n).replace('.', ',');
export const mmss = (s) => { const k = Math.max(0, Math.floor(s + 1e-9)); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`; };
const NAMES = { crete: 'crête', vallon: 'vallon', pont: 'pont', detour: 'rochers', lui: 'pour lui', vous: 'pour vous' };
const KEYS = { 1: 'étape 1', 3: 'étape 3', 5: 'thermos', '6a': 'bonnet (retour)', '6b': 'fanion (retour)' };
const OPTION_ORDER = { 1: ['crete', 'vallon'], 3: ['pont', 'detour'], 5: ['lui', 'vous'], '6a': ['pont', 'detour'], '6b': ['crete', 'vallon'] };

export function formatLine(profile, agg) {
  const causes = Object.entries(agg.causes).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k} ${v}`).join(', ');
  let s = `${profile.padEnd(9)} victoires ${agg.wins}/${agg.n} | durée ${mmss(agg.durMin)} / ${mmss(agg.durMean)} / ${mmss(agg.durMax)}`
    + ` | temps mort ${fr(agg.dead)} s ; hors rafales et paliers ${fr(agg.deadTerrain)} s ; au retour ${fr(agg.deadBack)} s`
    + ` | plancher ${agg.floor} | distance ${fr(agg.distance, 0)} m (en courant ${fr(100 * agg.runShare, 0)} %, dans ${agg.runGames} parties) | trouvé ${agg.found}/${agg.n} | issues ${causes}`;
  if (profile === 'prudent') {
    s += '\n          choix : ' + Object.keys(OPTION_ORDER).map((k) => `${KEYS[k]} ${OPTION_ORDER[k].map((o) => `${NAMES[o]} ${agg.choices[k]?.[o] ?? 0}`).join(', ')}`).join(' | ');
  }
  return s;
}

export const ruleValue = (id) => rule(data, id);
