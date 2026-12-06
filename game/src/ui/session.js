// End form of B1, pure part (B1_SPEC §11): the games of the session, the answers, the result line in its frozen format and the
// local storage of §11.5 (key dpc-b1-v1.2). Nothing is ever sent anywhere. Every text comes from b1_textes.csv; the storage is
// injected and every access is guarded: a blocked or empty storage only disables the reopening (case 4).
import { rule, text } from '../data/load.js';
import { fill, mmss } from './format.js';

export const STORAGE_KEY = 'dpc-b1-v1.2';
const MAX_GAMES = 200, MAX_PHRASE = 2000, MAX_MINUTE_S = 24 * 3600;

/** The four answers of a game are given (the free sentence is optional). */
export const isAnswered = (r) => !!(r && r.raison && r.q1 && r.q2 && r.q3);

/** Free sentence as written in the line: line breaks become spaces, edges trimmed (B1_SPEC §11.4). */
export const cleanPhrase = (p) => String(p || '').replace(/\r\n|\r|\n/g, ' ').trim();

export function createSessionText(data) {
  const T = (id) => text(data, id);
  const issues = { victory: T('form_issue_gagnee'), defeat: T('form_issue_perdue'), stopped: T('form_issue_arretee') };
  const choices = {
    raison: T('form_raison_reponses').split('|'), q1: T('form_q1_reponses').split('|'),
    q2: T('form_q2_reponses').split('|'), q3: T('form_q3_reponses').split('|'),
  };
  const stages = rule(data, 'etapes_total');

  /** A new game record; its issue is "arrêtée" until the game ends (what the reopening shows if the page is closed). */
  function createRecord(seed) {
    return { issue: issues.stopped, ended: false, minuteS: 0, etape: 1, graine: seed, raison: '', q1: '', q2: '', q3: '', phrase: '' };
  }

  const fields = (r) => ({ issue: r.issue, minute: mmss(r.minuteS), etape: r.etape, raison: r.raison, q1: r.q1, q2: r.q2, q3: r.q3, graine: r.graine });
  const quote = (p) => (p ? fill(T('form_ligne_phrase'), { phrase: p }) : fill(T('form_ligne_phrase'), { phrase: '' }).replace(/ {2,}/g, ' '));

  /**
   * The line to copy (§11.4), or null while the four answers of the last game are not all given. P1 = first game of the
   * session; with two games or more, the last one follows (" · dernière : ..."), then both free sentences (« » if empty).
   */
  function line(games) {
    const k = games.length;
    if (k === 0) return null;
    const p1 = games[0], last = games[k - 1];
    if (!isAnswered(p1) || !isAnswered(last)) return null;
    const totalS = games.reduce((s, g) => s + g.minuteS, 0);
    let out = fill(T('form_ligne_p1'), { ...fields(p1), parties: `${k} ${T(k === 1 ? 'form_partie' : 'form_parties')}`, temps_cumule: mmss(totalS) });
    if (k >= 2) out += ' ' + fill(T('form_ligne_derniere'), fields(last));
    const a = cleanPhrase(p1.phrase), b = cleanPhrase(last.phrase);
    if (k === 1) { if (a) out += ' ' + quote(a); } else out += ' ' + quote(a) + ' ' + quote(b);
    return out;
  }

  /** Validates one stored record (type and range; NORMES_CODE §9): returns a clean copy or null. */
  function validRecord(r) {
    if (!r || typeof r !== 'object') return null;
    const okChoice = (k) => r[k] === '' || choices[k].includes(r[k]);
    if (!Object.values(issues).includes(r.issue)) return null;
    if (!Number.isInteger(r.minuteS) || r.minuteS < 0 || r.minuteS > MAX_MINUTE_S) return null;
    if (!Number.isInteger(r.etape) || r.etape < 1 || r.etape > stages) return null;
    // A drawn seed lies in [graine_min, graine_max]; the test pages (?test=1&seed=N) may use any non-negative integer.
    if (!Number.isSafeInteger(r.graine) || r.graine < 0) return null;
    if (!['raison', 'q1', 'q2', 'q3'].every(okChoice)) return null;
    if (typeof r.phrase !== 'string' || r.phrase.length > MAX_PHRASE) return null;
    return { issue: r.issue, ended: r.ended === true, minuteS: r.minuteS, etape: r.etape, graine: r.graine, raison: r.raison, q1: r.q1, q2: r.q2, q3: r.q3, phrase: r.phrase };
  }

  /** Stored text -> { games, pending } or null if absent, unreadable or invalid (never thrown). */
  function parseStored(raw) {
    let o;
    try { o = JSON.parse(raw); } catch { return null; }
    if (!o || o.v !== STORAGE_KEY || !Array.isArray(o.games) || o.games.length > MAX_GAMES || typeof o.pending !== 'boolean') return null;
    const games = o.games.map(validRecord);
    if (games.some((g) => g === null)) return null;
    if (o.pending && games.length === 0) return null;
    return { games, pending: o.pending };
  }

  const serialize = (games, pending) => JSON.stringify({ v: STORAGE_KEY, games, pending });

  return { issues, choices, createRecord, line, parseStored, serialize, validRecord };
}

/**
 * Local storage of §11.5, behind try/catch: getStorage() may throw (blocked storage, locked frame) or return null.
 * load() -> { games, pending } | null ; save(games, pending) -> true if written.
 */
export function createStore(sessionText, getStorage) {
  let storage = null;
  try { storage = getStorage() || null; } catch { storage = null; }
  return {
    load() {
      try {
        const raw = storage ? storage.getItem(STORAGE_KEY) : null;
        return raw ? sessionText.parseStored(raw) : null;
      } catch { return null; }
    },
    save(games, pending) {
      try { if (!storage) return false; storage.setItem(STORAGE_KEY, sessionText.serialize(games, pending)); return true; } catch { return false; }
    },
  };
}
