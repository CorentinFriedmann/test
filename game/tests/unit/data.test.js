import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseCsv } from '../../src/data/csv.js';
import { loadData, rule, botParam, text, withLevers, exposure } from '../../src/data/load.js';
import { B1_TABLES } from '../../src/data/tables.js';
import { RAW_CSV } from '../../src/data/generated.js';
import { data } from './helpers.js';

test('csv: parses header, quotes and empty cells', () => {
  const rows = parseCsv('a,b,c\n1,"x,y",\r\n2,z,w\n\n');
  assert.deepEqual(rows, [{ a: '1', b: 'x,y', c: '' }, { a: '2', b: 'z', c: 'w' }]);
});

test('data: the seven b1_*.csv tables are embedded and typed', () => {
  assert.deepEqual([...B1_TABLES], ['b1_regles', 'b1_expositions', 'b1_meteo', 'b1_lieux', 'b1_troncons', 'b1_automates', 'b1_textes']);
  for (const t of B1_TABLES) assert.equal(typeof RAW_CSV[t], 'string', t);
  assert.equal(Object.keys(RAW_CSV).length, 7, 'no other table is embedded (ESTRAN removed)');
  assert.equal(Math.round(1 / rule(data, 'sim_pas')), 30);
  assert.deepEqual(Object.keys(data.exposures).sort(), ['abri', 'expose', 'normal', 'pont']);
  assert.deepEqual(data.weather.map((w) => w.start), [0, 45, 90]);
  assert.equal(data.places.length, 39);
  assert.equal(data.segments.length, 41);
  assert.equal(exposure(data, 'expose').duoMult, 2);
  assert.deepEqual(data.places.find((p) => p.id === 'F'), { id: 'F', x: -4, y: 62, eventOut: 'indice', eventBack: 'decision', stage: 2, mirror: false, label: 'Fanion et sac orange (dernière position connue)' });
  assert.equal(data.places.find((p) => p.id === 'J3').eventBack, 'repere');
});

test('data: accessors fail fast, the bots fall back on profile "tous"', () => {
  assert.throws(() => rule(data, 'does_not_exist'), /missing parameter/);
  assert.throws(() => botParam(data, 'prudent', 'does_not_exist'), /missing parameter/);
  assert.throws(() => text(data, 'does_not_exist'), /missing text/);
  assert.throws(() => exposure(data, 'glacier'), /missing exposure/);
  assert.equal(botParam(data, 'prudent', 'appel_pas'), 10);
  assert.equal(botParam(data, 'imprudent', 'appel_pas'), 8);
  assert.equal(botParam(data, 'passif', 'capture_rayon'), 2);
});

test('data: broken tables are refused', () => {
  assert.throws(() => loadData({ ...RAW_CSV, b1_regles: RAW_CSV.b1_regles.replace('sim_pas,global,0.0333', 'sim_pas,global,abc') }), /invalid number/);
  assert.throws(() => loadData({ ...RAW_CSV, b1_meteo: undefined }), /b1_meteo.csv is missing/);
  assert.throws(() => loadData({ ...RAW_CSV, b1_troncons: RAW_CSV.b1_troncons.replace('T01,R,S0', 'T01,R,ZZ') }), /unknown place ZZ/);
  assert.throws(() => loadData({ ...RAW_CSV, b1_troncons: RAW_CSV.b1_troncons.replace('T01,R,S0,normal', 'T01,R,S0,glacier') }), /unknown exposure/);
  assert.throws(() => loadData({ ...RAW_CSV, b1_meteo: RAW_CSV.b1_meteo.replace('\n1,0,', '\n1,5,') }), /first level must start at 0/);
});

test('data: game/data copies match docs/design/data (source of truth) when the docs are present', () => {
  const docs = fileURLToPath(new URL('../../../docs/design/data/', import.meta.url));
  if (!existsSync(docs)) return;
  for (const n of B1_TABLES) assert.equal(readFileSync(`${docs}${n}.csv`, 'utf8'), RAW_CSV[n], `${n}.csv differs: run npm run sync-data`);
});

test('data: segment lengths of b1_troncons.csv agree with the coordinates of b1_lieux.csv (rounded to 0.1 m)', () => {
  const byId = Object.fromEntries(data.places.map((p) => [p.id, p]));
  for (const s of data.segments) {
    const a = byId[s.from], b = byId[s.to];
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - s.length) <= 0.05 + 1e-9, `${s.id}: ${s.length} vs ${Math.hypot(a.x - b.x, a.y - b.y)}`);
  }
});

test('texts: no text of the game says "wait" ("attend...", B1_SPEC §7.2) and every on-screen text is short', () => {
  for (const t of Object.values(data.texts)) {
    assert.ok(!/attend/i.test(t.text), `${t.id}: ${t.text}`);
    assert.ok(t.text.length > 0, t.id);
  }
});

test('texts: the frozen end form of the criterion B1 v1.2 is present, word for word (B1_SPEC §11)', () => {
  assert.equal(text(data, 'form_raison_question'), "Pourquoi la partie s'est-elle arrêtée ?");
  assert.deepEqual(text(data, 'form_raison_reponses').split('|'), ['fini', 'ennuyé', 'trop dur', 'pas compris', 'bug ou technique', 'autre']);
  assert.deepEqual(['form_q1_reponses', 'form_q2_reponses', 'form_q3_reponses'].map((k) => text(data, k)), ['oui|en partie|non', 'oui|un peu|non', 'oui|peut-être|non']);
  assert.deepEqual(['form_issue_gagnee', 'form_issue_perdue', 'form_issue_arretee'].map((k) => text(data, k)), ['gagnée', 'perdue', 'arrêtée']);
  assert.ok(text(data, 'form_ligne_p1').startsWith('B1 v1.2 · P1 : {issue} · {minute}'));
  const frozen = Object.values(data.texts).filter((t) => /GELÉ/.test(t.comment)).map((t) => t.id);
  assert.ok(frozen.length >= 15, `${frozen.length} frozen lines`);
});

test('levers: withLevers changes only T and C (B1_SPEC §12.5), never the original data', () => {
  const d = withLevers(data, { T: 1.25, C: 0.97 });
  assert.equal(rule(d, 'randonneur_temps_mult'), 1.25);
  assert.equal(rule(d, 'chaleur_perte_mult'), 0.97);
  assert.equal(rule(data, 'randonneur_temps_mult'), 1);
  assert.equal(rule(data, 'chaleur_perte_mult'), 1);
  assert.equal(rule(withLevers(data, { T: null, C: undefined }), 'chaleur_perte_mult'), 1);
  assert.throws(() => withLevers(data, { mult_course: 3 }), /only T and C/);
  assert.throws(() => withLevers(data, { T: Number.NaN }), /invalid value/);
  for (const k of Object.keys(data.rules)) if (!['randonneur_temps_mult', 'chaleur_perte_mult'].includes(k)) assert.equal(d.rules[k], data.rules[k], k);
});
