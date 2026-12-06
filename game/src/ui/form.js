// End form of B1 (B1_SPEC §11), DOM part: fields filled by the game, the four answers (radio buttons, none preselected), the
// optional sentence, then the line to copy with "Copier la ligne" and "Rejouer". The same form after a victory, a defeat, a
// voluntary stop and at the reopening of the page. Every text is a line of b1_textes.csv (the frozen form_* lines); the
// player's sentence is only ever written with textContent / value. No network, no browser dialog.
import { text } from '../data/load.js';
import { fill, mmss } from './format.js';

const QUESTIONS = [
  { key: 'raison', title: 'form_raison_question' },
  { key: 'q1', title: 'form_q1' },
  { key: 'q2', title: 'form_q2' },
  { key: 'q3', title: 'form_q3' },
];

/**
 * Copy to the clipboard, with a fallback on the selected text area (locked frame: no clipboard). Returns true if copied.
 * The message says which case happened (form_copie_ok / form_copie_bloquee).
 */
export async function copyText(value, area, msg, okText, blockedText) {
  area.value = value;
  let ok = false;
  try { await navigator.clipboard.writeText(value); ok = true; } catch { /* blocked in a locked frame: fall back */ }
  if (!ok) {
    try { area.focus(); area.select(); ok = !!document.execCommand('copy'); } catch { ok = false; }
  }
  try { area.focus(); area.select(); } catch { /* nothing to select */ }
  msg.textContent = ok ? okText : blockedText;
  return ok;
}

function el(tag, props, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const c of children) if (c) e.append(c);
  return e;
}

/**
 * root: container of the form. sessionText: createSessionText(data). handlers.onAnswer(): an answer or the sentence changed
 * (the caller saves); handlers.onReplay(): "Rejouer". open(record, games) shows the form of `record` (the last game of
 * `games`); the line covers the whole session.
 */
export function createForm(root, data, sessionText, handlers) {
  const T = (id) => text(data, id);
  let record = null, games = [];
  const fields = el('p', { id: 'form-fields', class: 'form-fields' });
  const radios = {};
  const body = el('div', { class: 'form-body' });
  for (const q of QUESTIONS) {
    const set = el('fieldset', { id: `form-${q.key}` }, el('legend', { text: T(q.title) }));
    const row = el('div', { class: 'choices' });
    radios[q.key] = sessionText.choices[q.key].map((answer, i) => {
      const input = el('input', { type: 'radio', name: `form-${q.key}`, value: answer, id: `form-${q.key}-${i}` });
      input.addEventListener('change', () => { if (record && input.checked) { record[q.key] = answer; changed(); } });
      row.append(el('label', { for: `form-${q.key}-${i}`, class: 'choice' }, input, document.createTextNode(` ${answer}`)));
      return input;
    });
    set.append(row);
    if (q.key === 'raison') {
      set.append(el('p', { class: 'small', id: 'form-fini', text: T('form_raison_fini') }));
      const phrase = el('input', { type: 'text', id: 'form-phrase', maxlength: '300', autocomplete: 'off' });
      phrase.addEventListener('input', () => { if (record) { record.phrase = phrase.value; changed(); } });
      set.append(el('label', { for: 'form-phrase', class: 'phrase-label', text: T('form_phrase') }), phrase);
      radios.phrase = phrase;
    }
    body.append(set);
  }
  const wait = el('p', { id: 'form-wait', class: 'small', text: T('form_attente') });
  const lineTitle = el('p', { id: 'form-line-title', text: T('form_ligne_titre') });
  const line = el('textarea', { id: 'form-line', readonly: 'readonly', rows: '3', spellcheck: 'false' });
  const copy = el('button', { type: 'button', id: 'form-copy', text: T('form_copier') });
  const replay = el('button', { type: 'button', id: 'form-replay', text: T('form_rejouer') });
  const msg = el('p', { id: 'form-copy-msg', class: 'small', 'aria-live': 'polite' });
  const lineBlock = el('div', { id: 'form-line-block' }, lineTitle, line, el('div', { class: 'buttons' }, copy, replay), msg);
  root.append(el('h2', { id: 'form-title', text: T('form_titre') }), fields, body, wait, lineBlock);
  copy.addEventListener('click', () => { copyText(line.value, line, msg, T('form_copie_ok'), T('form_copie_bloquee')); });
  replay.addEventListener('click', () => handlers.onReplay());
  // Nothing typed or clicked in the form reaches the game (B1_SPEC §11.1).
  for (const ev of ['keydown', 'keyup']) root.addEventListener(ev, (e) => e.stopPropagation());

  function refresh() {
    const l = sessionText.line(games);
    const shown = l !== null;
    wait.hidden = shown;
    lineBlock.hidden = !shown;
    if (shown && line.value !== l) { line.value = l; msg.textContent = ''; }
  }

  function changed() {
    handlers.onAnswer();
    refresh();
  }

  return {
    open(rec, session) {
      record = rec; games = session;
      fields.textContent = fill(T('form_champs'), { issue: rec.issue, minute: mmss(rec.minuteS), etape: rec.etape, graine: rec.graine });
      for (const q of QUESTIONS) for (const input of radios[q.key]) input.checked = rec[q.key] === input.value;
      radios.phrase.value = rec.phrase;
      msg.textContent = '';
      line.value = '';
      refresh();
    },
    /** Current line (null while the four answers are not all given). */
    get line() { return sessionText.line(games); },
  };
}
