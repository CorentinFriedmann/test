// Turns the embedded B1 CSV text (docs/design/data/b1_*.csv, copied by `npm run sync-data`) into typed game data.
// No gameplay value lives outside the CSV files: every accessor below fails fast when a value is missing (B1_SPEC §0.4).
import { parseCsv } from './csv.js';
import { RAW_CSV } from './generated.js';
import { B1_TABLES } from './tables.js';
/** The only two values that may differ from the CSV: the levers of the §7.5 correction procedure (B1_SPEC §12.5). */
export const LEVERS = Object.freeze({ T: 'randonneur_temps_mult', C: 'chaleur_perte_mult' });

const num = (v, ctx) => {
  if (v === undefined || String(v).trim() === '') throw new Error(`CSV: missing number (${ctx})`);
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`CSV: invalid number "${v}" (${ctx})`);
  return n;
};
const flag = (v, ctx) => {
  const n = num(v, ctx);
  if (n !== 0 && n !== 1) throw new Error(`CSV: boolean expected (0 or 1), got "${v}" (${ctx})`);
  return n === 1;
};

/** "indice/retour:decision" -> { out: 'indice', back: 'decision' }; "aucun" -> nulls. */
function parseEvents(field, ctx) {
  let out = null, back = null;
  for (const part of String(field).split('/')) {
    const p = part.trim();
    if (p === '') throw new Error(`CSV: empty event (${ctx})`);
    if (p.startsWith('retour:')) back = p.slice('retour:'.length);
    else if (p !== 'aucun') out = p;
  }
  return { out, back };
}

export function loadData(raw = RAW_CSV) {
  for (const t of B1_TABLES) if (typeof raw[t] !== 'string') throw new Error(`CSV: table ${t}.csv is missing`);

  const rules = {};
  for (const r of parseCsv(raw.b1_regles)) {
    if (!r.param_id) throw new Error('b1_regles.csv: row without param_id');
    if (r.param_id in rules) throw new Error(`b1_regles.csv: duplicate ${r.param_id}`);
    rules[r.param_id] = num(r.valeur, `b1_regles.${r.param_id}`);
  }

  const exposures = {};
  for (const r of parseCsv(raw.b1_expositions)) {
    exposures[r.exposition_id] = {
      id: r.exposition_id,
      heatLoss: num(r.perte_chaleur, `b1_expositions.${r.exposition_id}.perte_chaleur`),
      duoMult: num(r.mult_randonneur_duo, `b1_expositions.${r.exposition_id}.mult_randonneur_duo`),
      gusts: flag(r.rafale, `b1_expositions.${r.exposition_id}.rafale`),
    };
  }

  const weather = parseCsv(raw.b1_meteo).map((r) => ({
    level: num(r.palier, 'b1_meteo.palier'), start: num(r.debut, 'b1_meteo.debut'),
    heatMult: num(r.mult_perte_chaleur, 'b1_meteo.mult_perte_chaleur'), visibility: num(r.visibilite, 'b1_meteo.visibilite'),
    gusts: flag(r.rafales, 'b1_meteo.rafales'),
  })).sort((a, b) => a.start - b.start);
  if (weather.length === 0 || weather[0].start !== 0) throw new Error('b1_meteo.csv: the first level must start at 0');

  const places = parseCsv(raw.b1_lieux).map((r) => {
    const ev = parseEvents(r.evenement, `b1_lieux.${r.lieu_id}`);
    return {
      id: r.lieu_id, x: num(r.x, `b1_lieux.${r.lieu_id}.x`), y: num(r.y, `b1_lieux.${r.lieu_id}.y`),
      eventOut: ev.out, eventBack: ev.back, stage: num(r.etape, `b1_lieux.${r.lieu_id}.etape`),
      mirror: flag(r.miroir, `b1_lieux.${r.lieu_id}.miroir`), label: r.libelle,
    };
  });
  const placeIds = new Set(places.map((p) => p.id));
  if (placeIds.size !== places.length) throw new Error('b1_lieux.csv: duplicate lieu_id');

  const segments = parseCsv(raw.b1_troncons).map((r) => {
    for (const n of [r.de, r.a]) if (!placeIds.has(n)) throw new Error(`b1_troncons.csv ${r.troncon_id}: unknown place ${n}`);
    if (!exposures[r.exposition]) throw new Error(`b1_troncons.csv ${r.troncon_id}: unknown exposure ${r.exposition}`);
    return {
      id: r.troncon_id, from: r.de, to: r.a, exposure: r.exposition, route: r.itineraire, way: r.sens,
      length: num(r.longueur, `b1_troncons.${r.troncon_id}.longueur`),
    };
  });

  const bots = {};
  for (const r of parseCsv(raw.b1_automates)) bots[`${r.profil}|${r.param_id}`] = num(r.valeur, `b1_automates.${r.profil}.${r.param_id}`);

  const texts = {};
  for (const r of parseCsv(raw.b1_textes)) {
    if (r.texte_id in texts) throw new Error(`b1_textes.csv: duplicate ${r.texte_id}`);
    texts[r.texte_id] = { id: r.texte_id, screen: r.ecran, priority: r.priorite === '' ? null : num(r.priorite, `b1_textes.${r.texte_id}`), condition: r.condition, text: r.texte, comment: r.commentaire };
  }

  return { rules, exposures, weather, places, segments, bots, texts };
}

/** Fail-fast accessor for b1_regles.csv: a missing parameter is a data error, never a silent default. */
export function rule(data, id) {
  const v = data.rules[id];
  if (v === undefined) throw new Error(`b1_regles.csv: missing parameter ${id}`);
  return v;
}

/** Fail-fast accessor for b1_automates.csv: the profile's own row first, then the row of profile "tous". */
export function botParam(data, profile, id) {
  for (const p of [profile, 'tous']) {
    const v = data.bots[`${p}|${id}`];
    if (v !== undefined) return v;
  }
  throw new Error(`b1_automates.csv: missing parameter ${profile} ${id}`);
}

/** Fail-fast accessor for b1_textes.csv. */
export function text(data, id) {
  const t = data.texts[id];
  if (!t) throw new Error(`b1_textes.csv: missing text ${id}`);
  return t.text;
}

export function exposure(data, id) {
  const e = data.exposures[id];
  if (!e) throw new Error(`b1_expositions.csv: missing exposure ${id}`);
  return e;
}

/**
 * Copy of the data where only the two levers of the §7.5 correction procedure are replaced (B1_SPEC §12.5):
 * T = randonneur_temps_mult, C = chaleur_perte_mult. Any other key is refused: no other value may move.
 */
export function withLevers(data, levers = {}) {
  const rules = { ...data.rules };
  for (const [k, v] of Object.entries(levers)) {
    if (!(k in LEVERS)) throw new Error(`withLevers: only T and C may be changed, not ${k}`);
    if (v === undefined || v === null) continue;
    if (!Number.isFinite(v)) throw new Error(`withLevers: invalid value for ${k}`);
    rule(data, LEVERS[k]);
    rules[LEVERS[k]] = v;
  }
  return { ...data, rules };
}
