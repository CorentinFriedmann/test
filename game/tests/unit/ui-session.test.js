// End form of B1, pure part (B1_SPEC §11): the line in its frozen format (criterion B1 v1.2, T-044), the session and the local
// storage of §11.5 (key dpc-b1-v1.2, every access guarded: cases 3, 4 and 5).
import test from 'node:test';
import assert from 'node:assert/strict';
import { data } from './helpers.js';
import { createSessionText, createStore, isAnswered, cleanPhrase, STORAGE_KEY } from '../../src/ui/session.js';

const S = createSessionText(data);
const rec = (over) => ({ ...S.createRecord(48213), ...over });
const answered = (over) => rec({ raison: 'fini', q1: 'oui', q2: 'un peu', q3: 'oui', ended: true, ...over });

test('session: issues, answers and a new record as the criterion and b1_textes.csv give them', () => {
  assert.deepEqual(S.issues, { victory: 'gagnée', defeat: 'perdue', stopped: 'arrêtée' });
  assert.deepEqual(S.choices, {
    raison: ['fini', 'ennuyé', 'trop dur', 'pas compris', 'bug ou technique', 'autre'],
    q1: ['oui', 'en partie', 'non'], q2: ['oui', 'un peu', 'non'], q3: ['oui', 'peut-être', 'non'],
  });
  assert.deepEqual(S.createRecord(12345), { issue: 'arrêtée', ended: false, minuteS: 0, etape: 1, graine: 12345, raison: '', q1: '', q2: '', q3: '', phrase: '' });
  assert.equal(STORAGE_KEY, 'dpc-b1-v1.2');
});

test('line: the example of the criterion, character by character', () => {
  const r = answered({ issue: 'perdue', minuteS: 271, etape: 6 });
  assert.equal(S.line([r]), 'B1 v1.2 · P1 : perdue · 4:31 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 1 partie, 4:31');
});

test('line: absent while one of the four answers is missing (the free sentence is optional)', () => {
  for (const k of ['raison', 'q1', 'q2', 'q3']) {
    assert.equal(S.line([answered({ [k]: '' })]), null, k);
    assert.equal(isAnswered(answered({ [k]: '' })), false);
  }
  assert.equal(S.line([]), null);
  assert.equal(S.line([answered(), answered({ q3: '' })]), null, 'two games: the last one must be answered too');
});

test('line: one game, the free sentence only if not empty, line breaks become spaces', () => {
  const base = 'B1 v1.2 · P1 : gagnée · 3:59 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 1 partie, 3:59';
  assert.equal(S.line([answered({ issue: 'gagnée', minuteS: 239, etape: 6, phrase: '' })]), base);
  assert.equal(S.line([answered({ issue: 'gagnée', minuteS: 239, etape: 6, phrase: '   ' })]), base);
  assert.equal(S.line([answered({ issue: 'gagnée', minuteS: 239, etape: 6, phrase: 'Trop\nde vent\r\nici ' })]), `${base} « Trop de vent ici »`);
  assert.equal(cleanPhrase(' a\rb\n'), 'a b');
});

test('line: two and three games, P1 then the last one, plural, cumulated time = sum of the shown minutes, both sentences', () => {
  const p1 = answered({ issue: 'perdue', minuteS: 271, etape: 6, phrase: 'Dur.' });
  const p2 = answered({ issue: 'arrêtée', minuteS: 41, etape: 1, raison: 'ennuyé', q1: 'en partie', q2: 'non', q3: 'peut-être', graine: 10000 });
  const p3 = answered({ issue: 'gagnée', minuteS: 290, etape: 6, graine: 99999, phrase: 'Bien' });
  assert.equal(S.line([p1, p2]), 'B1 v1.2 · P1 : perdue · 4:31 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 2 parties, 5:12'
    + ' · dernière : arrêtée · 0:41 · étape 1/6 · ennuyé · en partie / non / peut-être · graine 10000 « Dur. » « »');
  assert.equal(S.line([p1, p2, p3]), 'B1 v1.2 · P1 : perdue · 4:31 · étape 6/6 · fini · oui / un peu / oui · graine 48213 · séance : 3 parties, 10:02'
    + ' · dernière : gagnée · 4:50 · étape 6/6 · fini · oui / un peu / oui · graine 99999 « Dur. » « Bien »');
  assert.equal(S.line([answered({ minuteS: 10 }), answered({ minuteS: 20 })]).endsWith('« » « »'), true, 'empty sentences of two games: « » « »');
});

test('storage text: serialize then parse gives the same session; anything malformed is refused, never thrown', () => {
  const games = [answered({ minuteS: 271, etape: 6, issue: 'perdue', phrase: 'x' }), rec({ minuteS: 30 })];
  const raw = S.serialize(games, true);
  assert.deepEqual(S.parseStored(raw), { games, pending: true });
  const bad = (mut) => { const o = JSON.parse(raw); mut(o); return S.parseStored(JSON.stringify(o)); };
  assert.equal(S.parseStored('{'), null);
  assert.equal(S.parseStored('null'), null);
  assert.equal(S.parseStored('[]'), null);
  assert.equal(bad((o) => { o.v = 'dpc-b1-v1.1'; }), null, 'other version');
  assert.equal(bad((o) => { o.pending = 'yes'; }), null);
  assert.equal(bad((o) => { o.games = []; }), null, 'pending without a game');
  assert.equal(bad((o) => { o.games[0].issue = 'won'; }), null);
  assert.equal(bad((o) => { o.games[0].minuteS = -1; }), null);
  assert.equal(bad((o) => { o.games[0].minuteS = 1.5; }), null);
  assert.equal(bad((o) => { o.games[0].etape = 7; }), null);
  assert.equal(bad((o) => { o.games[0].graine = -1; }), null);
  assert.equal(bad((o) => { o.games[0].graine = 7.5; }), null);
  assert.equal(bad((o) => { o.games[0].graine = '48213'; }), null);
  assert.equal(bad((o) => { o.games[0].graine = 7; }).games[0].graine, 7, 'a test seed (?test=1&seed=7) is kept');
  assert.equal(bad((o) => { o.games[0].q2 = 'beaucoup'; }), null);
  assert.equal(bad((o) => { o.games[0].phrase = 'x'.repeat(2001); }), null);
  assert.equal(bad((o) => { o.games[0].phrase = 3; }), null);
  assert.equal(bad((o) => { o.games = Array.from({ length: 201 }, () => o.games[1]); }), null);
  const clean = bad((o) => { o.games[0].extra = '<script>'; o.games[0].ended = 'yes'; });
  assert.equal('extra' in clean.games[0], false, 'unknown fields are dropped');
  assert.equal(clean.games[0].ended, false, 'ended is true only if stored as true');
});

test('store: blocked, empty or throwing storage never breaks the game (case 4); a working one keeps the session (cases 3 and 5)', () => {
  const blocked = createStore(S, () => { throw new Error('SecurityError'); });
  assert.equal(blocked.load(), null);
  assert.equal(blocked.save([rec()], true), false);
  const none = createStore(S, () => null);
  assert.equal(none.load(), null);
  assert.equal(none.save([rec()], true), false);
  const throwing = createStore(S, () => ({ getItem() { throw new Error('x'); }, setItem() { throw new Error('quota'); } }));
  assert.equal(throwing.load(), null);
  assert.equal(throwing.save([rec()], true), false);
  const map = new Map();
  const mem = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) };
  const store = createStore(S, () => mem);
  assert.equal(store.load(), null, 'empty storage');
  const games = [answered({ issue: 'gagnée', minuteS: 239, etape: 6, ended: true }), rec({ issue: 'perdue', ended: true, minuteS: 224, etape: 6 })];
  assert.equal(store.save(games, true), true);
  assert.deepEqual([...map.keys()], ['dpc-b1-v1.2']);
  assert.deepEqual(store.load(), { games, pending: true });
  map.set('dpc-b1-v1.2', 'garbage');
  assert.equal(store.load(), null, 'unreadable content: no reopening, no exception');
});
