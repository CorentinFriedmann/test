// Browser scenarios of the playable B1 prototype (T-047) on the built file dist/derniere-position-b1.html, in headless Chromium
// (Playwright preinstalled: never run `playwright install`). Checks, criterion by criterion:
// - A1: the full MIT text of three.js is in the file ("three.js authors", "Permission is hereby granted").
// - A2: a malformed address never blocks the page (no page error), the seed is then drawn at random.
// - Accueil, HUD (objective, next action, heat, "X : arrêter"), exact texts of b1_textes.csv; hooks absent without ?test=1;
//   case 18 (?seed= ignored) read in the form; no network, no dialog, no console error.
// - Prudent bot to the victory, then the end card and the form: frozen questions and answers (T-044 criterion), line in the
//   frozen format, copy, "Rejouer" (same session, two games); imprudent bot to the defeat: the same form.
// - Voluntary stop (X, N, X, O) and the exact minute; pause on hidden page (case 1) and released mouse (case 2); keyboard
//   focus after a click; blocked storage (case 4); page closed during a game (case 3) and after the end (case 5).
// - Pointer lock refused (T-047 review, B1): granted, refused twice, then granted again on the next click; refused from the
//   start: free look by dragging, help line regard_libre, every click on the view asks again.
// - R2: no HUD box overlaps another from 700 to 1920 px wide (10 window sizes, longest texts).
// - No shader compiled during play (program count stable from the start to the end of two games).
// - Captures 1280x720 of the accueil, the game and the form in captures/.tmp/ (copied by hand to captures/ for the report).
// - T-048, bottom of the ravine (seed 87138, fall alone): real keys Q (KeyA), D, forward looking east, each answered within
//   2.5 s by a move or « Trop raide par là. »; the soft wall of the gully; forward to the bank: way out and stage 4; the eyes
//   stay hauteur_yeux above the drawn ground; draw calls at the bottom; captures b1-ravin-*.png; rocks of the ravine on the
//   crevasse (review C1) and every rock on the ground in the four states (Boss ruling); out by P, then north through the
//   bottom (review B1). Storage: a browser holding
//   the answered session of the previous version (key dpc-b1-v1.2) opens the accueil and starts a new session.
// Usage: node tests/e2e/b1-game.cjs (after npm run build).
const { chromium, check, results, watch, base, file, root } = require('./harness.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const capDir = path.join(root, 'captures/.tmp');
const VIEW = { width: 1280, height: 720 };
// Frozen texts of the form, word for word from the T-044 criterion (docs/vision/CONCEPT_B_WEB.md §7.1): written here by hand
// so that a change of the CSV cannot go unnoticed.
const FROZEN = {
  raison: "Pourquoi la partie s'est-elle arrêtée ?", raisonAnswers: ['fini', 'ennuyé', 'trop dur', 'pas compris', 'bug ou technique', 'autre'],
  fini: "fini signifie que la partie s'est terminée d'elle-même (gagnée ou perdue).", phrase: 'En une phrase, si vous voulez :',
  q1: 'Q1. Avez-vous compris quoi faire, sans aide ?', q1Answers: ['oui', 'en partie', 'non'],
  q2: 'Q2. Vous êtes-vous senti pressé par le temps ou le froid ?', q2Answers: ['oui', 'un peu', 'non'],
  q3: 'Q3. Envie de jouer une autre mission ?', q3Answers: ['oui', 'peut-être', 'non'],
};
// Every text of b1_textes.csv, read with the game's own loader.
const T = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  import { loadData } from './src/data/load.js';
  const o = {};
  for (const [k, v] of Object.entries(loadData().texts)) o[k] = v.text;
  console.log(JSON.stringify(o));`], { cwd: root, encoding: 'utf8' }));

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const raf2 = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// The only accepted console message: a performance note of the software GL driver about a pixel read that the game never
// makes (Playwright screenshots, page closed while a frame is shown). Any other warning or error fails the scenario.
const problems = (w) => w.problems.filter((p) => !/GL Driver Message .*GPU stall due to ReadPixels/.test(p));
const screen = (page) => page.evaluate(() => window.__b1.screen());
const text = (page, sel) => page.evaluate((s) => document.querySelector(s).textContent, sel);
const shown = (page, sel) => page.isVisible(sel);

/** Structure of the form as displayed: questions, answers, preselection, small texts. */
const formShape = (page) => page.evaluate(() => {
  const set = (k) => {
    const f = document.getElementById(`form-${k}`);
    const inputs = [...f.querySelectorAll('input[type=radio]')];
    return { legend: f.querySelector('legend').textContent, answers: inputs.map((i) => i.value), labels: [...f.querySelectorAll('label.choice')].map((l) => l.textContent.trim()), checked: inputs.filter((i) => i.checked).length };
  };
  return {
    title: document.getElementById('form-title').textContent, raison: set('raison'), q1: set('q1'), q2: set('q2'), q3: set('q3'),
    fini: document.getElementById('form-fini').textContent, phrase: document.querySelector('label[for=form-phrase]').textContent,
  };
});

async function answer(page, a) {
  for (const k of ['raison', 'q1', 'q2', 'q3']) if (a[k]) await page.check(`input[name="form-${k}"][value="${a[k]}"]`);
  if (a.phrase !== undefined) await page.fill('#form-phrase', a.phrase);
}

/**
 * Starts a game on a test page: the test drives the ticks (manual mode, set before the click so that no real-time tick runs
 * and the minute is exact), then the click on the start screen (the real path).
 */
async function startManual(page, bot) {
  await page.evaluate((b) => { window.__b1.setManual(true); if (b) window.__b1.setBot(b); }, bot || null);
  await page.click('#start');
}

/** Plays to the end in chunks, drawing frames between them; returns the program counts seen and the max chunk count. */
async function playToEnd(page, chunk = 300, onChunk = null) {
  const programs = new Set();
  for (let i = 0; i < 200; i++) {
    const st = await page.evaluate((n) => { window.__b1.advance(n); return window.__b1.state(); }, chunk);
    await raf2(page);
    programs.add((await page.evaluate(() => window.__b1.info())).programs);
    if (onChunk) await onChunk(st);
    if (st.outcome) break;
  }
  return programs;
}

(async () => {
  fs.mkdirSync(capDir, { recursive: true });
  // ---- 1. The file and the licence of three.js (criterion A1) ----
  const html = fs.readFileSync(file, 'utf8');
  const licence = fs.readFileSync(path.join(root, 'node_modules/three/LICENSE'), 'utf8').trim();
  const block = (html.match(/<script type="text\/plain" id="licence-three">([\s\S]*?)<\/script>/) || [])[1] || '';
  check('A1: the built file contains "three.js authors" and "Permission is hereby granted"', /three\.js authors/.test(html) && /Permission is hereby granted/.test(html));
  check('A1: the full MIT text of node_modules/three/LICENSE is in the licence block of the page, unchanged', block.includes(licence), `${licence.length} characters`);
  check('A1: the MIT notice of the bundled three.js code stays in the script (legal comment)', /SPDX-License-Identifier: MIT/.test(html) && /Three\.js Authors/i.test(html));
  check('File is at most 1.5 MiB', fs.statSync(file).size <= 1.5 * 1048576, `${(fs.statSync(file).size / 1024).toFixed(0)} KiB`);

  const browser = await chromium.launch();
  try {
    // ---- 2. Published page (no ?test=1): accueil, HUD, stop, form, case 18 ----
    {
      const page = await browser.newPage({ viewport: VIEW });
      const w = watch(page);
      await page.goto(base + '?seed=12345');
      await page.waitForSelector('#accueil.on');
      check('Published page: window.__b1 is undefined without ?test=1', await page.evaluate(() => typeof window.__b1 === 'undefined'));
      const acc = await page.evaluate(() => [...document.querySelectorAll('#accueil [data-text]')].map((e) => e.textContent));
      check('Accueil: title, rule in 3 sentences, no-sound notice, keys and button, exactly as in b1_textes.csv',
        JSON.stringify(acc) === JSON.stringify([T.accueil_titre, T.accueil_regle, T.accueil_son, T.accueil_touches, T.accueil_bouton]));
      check('Accueil: no HUD behind the start screen', await page.evaluate(() => document.getElementById('hud').classList.contains('off')));
      await page.click('#start');
      await page.waitForTimeout(400);
      check('Game: objective shown (objectif_aller)', (await text(page, '#objective')) === T.objectif_aller && await shown(page, '#objective'));
      check('Game: counter "Il tiendra encore M:SS" shown', /^Il tiendra encore \d+:\d\d$/.test(await text(page, '#counter')), await text(page, '#counter'));
      check('Game: next action shown (action_depart at the refuge)', (await text(page, '#action')) === T.action_depart && await shown(page, '#action'));
      check('Game: heat gauge "Votre chaleur" with its value, and "X : arrêter"', (await text(page, '#heat-label')) === T.jauge_chaleur
        && /^\d+$/.test(await text(page, '#heat-num')) && (await text(page, '#stop-hint')) === T.rappel_arret && await shown(page, '#stop-hint'));
      await page.keyboard.press('KeyX');
      check('X: stop question, O and N buttons (b1_textes.csv)', await shown(page, '#arret') && (await text(page, '#arret .big')) === T.arret_question
        && (await text(page, '#stop-yes')) === T.arret_oui && (await text(page, '#stop-no')) === T.arret_non);
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      check('Stop confirmed: end card "Partie arrêtée." without a reason', (await text(page, '#card-title')) === T.fin_arret_titre && !(await shown(page, '#card-reason')));
      const fields = await text(page, '#form-fields');
      const m = fields.match(/^Issue : arrêtée · Minute : (\d+:\d\d) · Étape 1\/6 · Graine (\d+)$/);
      check('Form: fields filled by the game (issue, minute, stage, seed)', !!m, fields);
      const seed = m ? Number(m[2]) : NaN;
      check('Case 18: ?seed= without ?test=1 is ignored, the seed is drawn in [graine_min, graine_max]', seed !== 12345 && seed >= 10000 && seed <= 99999, String(seed));
      const shape = await formShape(page);
      check('Form: the four questions, word for word from the T-044 criterion', shape.raison.legend === FROZEN.raison && shape.q1.legend === FROZEN.q1
        && shape.q2.legend === FROZEN.q2 && shape.q3.legend === FROZEN.q3);
      check('Form: the answers, word for word, in order (radio values and labels)', ['raison', 'q1', 'q2', 'q3'].every((k) => JSON.stringify(shape[k].answers) === JSON.stringify(FROZEN[`${k}Answers`])
        && JSON.stringify(shape[k].labels) === JSON.stringify(FROZEN[`${k}Answers`])));
      check('Form: no answer preselected', ['raison', 'q1', 'q2', 'q3'].every((k) => shape[k].checked === 0));
      check('Form: definition of "fini" and the optional sentence, word for word', shape.fini === FROZEN.fini && shape.phrase === FROZEN.phrase);
      check('Form: "La ligne à recopier apparaîtra..." while answers are missing; no line, no Rejouer', (await text(page, '#form-wait')) === T.form_attente
        && await shown(page, '#form-wait') && !(await shown(page, '#form-line-block')) && !(await shown(page, '#form-replay')));
      check('Published page: no console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
      check('Published page: no network request, no dialog', w.requests.length === 0 && w.dialogs.length === 0, [...w.requests, ...w.dialogs].join(' | '));
      await page.close();
    }

    // ---- 3. Malformed addresses (criterion A2) ----
    for (const q of ['?%', '?seed=%E0%A4%A', '?test=1&seed=%E0%A4%A', '?test=1&%=1&seed=7']) {
      const page = await browser.newPage({ viewport: VIEW });
      const w = watch(page);
      await page.goto(base + q);
      await page.waitForSelector('#accueil.on', { timeout: 15000 }).catch(() => {});
      const ok = await page.evaluate(() => document.getElementById('accueil').classList.contains('on') && document.querySelector('#accueil h1').textContent !== '');
      const test = q.includes('test=1');
      const seed = await page.evaluate(() => (window.__b1 ? window.__b1.seed : null));
      check(`A2: address "${q}" does not block the page (start screen shown, no page error)`, ok && problems(w).length === 0, problems(w).join(' | '));
      if (test) check(`A2: address "${q}": hooks present (?test=1 readable) and seed drawn at random in [10000, 99999]`, seed !== null && seed >= 10000 && seed <= 99999, String(seed));
      else check(`A2: address "${q}": hooks absent`, seed === null);
      await page.close();
    }

    // ---- 4. Prudent bot to the victory, form, line, copy, Rejouer (same session) ----
    let programsRef = null;
    {
      const ctx = await browser.newContext({ viewport: VIEW, permissions: ['clipboard-read', 'clipboard-write'] });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await raf2(page); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(capDir, 'b1-accueil.png') });
      await startManual(page, 'prudent');
      check('Click on the start screen: the game runs (screen "jeu")', (await screen(page)) === 'jeu');
      await raf2(page);
      programsRef = (await page.evaluate(() => window.__b1.info())).programs;
      // Capture of the game at the fork K (tracks splitting, orange clue, HUD).
      await page.evaluate(() => { const b = window.__b1; while (b.state().player.y < 80 && !b.state().outcome) b.advance(1); });
      await raf2(page); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(capDir, 'b1-jeu.png') });
      let hudOk = true, hudDetail = '', backSeen = false;
      const programs = await playToEnd(page, 300, async (st) => {
        if (st.outcome) return;
        const dom = await page.evaluate(() => ({ o: document.getElementById('objective').textContent, a: document.getElementById('action').textContent, g: window.__b1.guide() }));
        if (!(dom.o && dom.a && dom.o === dom.g.objective && dom.a === dom.g.action)) { hudOk = false; hudDetail = JSON.stringify(dom); }
        if (dom.o === T.objectif_retour) backSeen = true;
      });
      check('HUD during the whole game: objective and next action always shown, equal to guidance()', hudOk, hudDetail);
      check('HUD: the objective becomes "Ramenez-le au refuge." after the thermos', backSeen);
      check('No shader compiled during play: the program count stays the same from the start to the end (prudent)', programs.size === 1 && programs.has(programsRef), `${programsRef} -> ${[...programs].join(',')}`);
      const st = await page.evaluate(() => window.__b1.state());
      check('Prudent seed 7: victory, end screen shown', st.outcome === 'victory' && (await screen(page)) === 'fin');
      const minute = mmss(Math.floor(st.tick / 30));
      const reason = T.fin_victoire_raison.replace('{temps}', mmss(Math.ceil(st.victimTime - 1e-6))).replace('{chaleur}', String(Math.ceil(st.heat - 1e-6)));
      check('End card: victory title and reason with his time and your heat', (await text(page, '#card-title')) === T.fin_victoire_titre && (await text(page, '#card-reason')) === reason, reason);
      check('End card: "Minute : M:SS · Étape n/6"', (await text(page, '#card-summary')) === `Minute : ${minute} · Étape 6/6`, await text(page, '#card-summary'));
      check('Form after the victory: fields filled by the game', (await text(page, '#form-fields')) === `Issue : gagnée · Minute : ${minute} · Étape 6/6 · Graine 7`, await text(page, '#form-fields'));
      const shapeVictory = await formShape(page);
      await answer(page, { raison: 'fini', q1: 'oui', q2: 'un peu' });
      check('Three answers out of four: still no line', !(await shown(page, '#form-line-block')) && await shown(page, '#form-wait'));
      await answer(page, { q3: 'oui', phrase: 'Trop de\nvent ' });
      const line1 = `B1 v1.2 · P1 : gagnée · ${minute} · étape 6/6 · fini · oui / un peu / oui · graine 7 · séance : 1 partie, ${minute} « Trop de vent »`;
      check('Four answers: "Ligne à recopier :" and the line in the frozen format, character by character', (await text(page, '#form-line-title')) === T.form_ligne_titre
        && (await page.inputValue('#form-line')) === line1 && !(await shown(page, '#form-wait')), await page.inputValue('#form-line'));
      check('Line shown: "Copier la ligne" and "Rejouer" buttons', (await text(page, '#form-copy')) === T.form_copier && (await text(page, '#form-replay')) === T.form_rejouer && await shown(page, '#form-replay'));
      await raf2(page);
      await page.screenshot({ path: path.join(capDir, 'b1-formulaire.png') });
      await page.click('#form-copy');
      await page.waitForFunction(() => document.getElementById('form-copy-msg').textContent !== '');
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      check('Copy (clipboard allowed): "Copié. Collez-la dans la conversation." and the clipboard holds the line', (await text(page, '#form-copy-msg')) === T.form_copie_ok && copied === line1);
      await page.click('#form-replay');
      check('Rejouer: a new game starts at once, same session (two games)', (await screen(page)) === 'jeu' && (await page.evaluate(() => window.__b1.session().games.length)) === 2);
      await page.keyboard.press('KeyX');
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      check('Second game stopped at once: fields of the second game', (await text(page, '#form-fields')) === 'Issue : arrêtée · Minute : 0:00 · Étape 1/6 · Graine 7', await text(page, '#form-fields'));
      const shapeStop = await formShape(page);
      check('The same form after a stop as after the victory', JSON.stringify(shapeStop) === JSON.stringify(shapeVictory));
      check('Second game: answers of the first are not carried over (no preselection)', ['raison', 'q1', 'q2', 'q3'].every((k) => shapeStop[k].checked === 0) && (await page.inputValue('#form-phrase')) === '');
      await answer(page, { raison: 'autre', q1: 'non', q2: 'non', q3: 'peut-être' });
      const line2 = `B1 v1.2 · P1 : gagnée · ${minute} · étape 6/6 · fini · oui / un peu / oui · graine 7 · séance : 2 parties, ${minute} · dernière : arrêtée · 0:00 · étape 1/6 · autre · non / non / peut-être · graine 7 « Trop de vent » « »`;
      check('Two games: P1, then " · dernière : ...", then both sentences (« » when empty)', (await page.inputValue('#form-line')) === line2, await page.inputValue('#form-line'));
      check('Prudent run: no console error or warning, no page error, no network, no dialog', problems(w).length === 0 && w.requests.length === 0 && w.dialogs.length === 0, [...problems(w), ...w.requests].join(' | '));
      await ctx.close();
    }

    // ---- 5. Imprudent bot to the defeat (seed 2: the good trail on the east, the bridge gives way): the same form ----
    {
      const page = await browser.newPage({ viewport: VIEW });
      const w = watch(page);
      await page.goto(base + '?test=1&seed=2');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, 'imprudent');
      await raf2(page);
      const p0 = (await page.evaluate(() => window.__b1.info())).programs;
      const programs = await playToEnd(page, 240);
      const st = await page.evaluate(() => window.__b1.state());
      check('Imprudent seed 2: defeat after a fall from the bridge, end screen shown', st.outcome === 'defeat' && st.falls >= 1 && (await screen(page)) === 'fin', `${st.outcome} ${st.cause}, falls ${st.falls}`);
      const title = st.cause === 'cold' ? T.fin_froid_titre : T.fin_trop_tard_titre;
      const reason = st.cause === 'cold' ? T.fin_froid_raison : st.victim.seen ? T.fin_trop_tard_raison_retour : T.fin_trop_tard_raison_aller;
      check('End card after the defeat: title and reason of its cause', (await text(page, '#card-title')) === title && (await text(page, '#card-reason')) === reason, `${st.cause}: ${title}`);
      check('Form after the defeat: issue "perdue", minute and stage of the end', (await text(page, '#form-fields')) === `Issue : perdue · Minute : ${mmss(Math.floor(st.tick / 30))} · Étape ${st.stage}/6 · Graine 2`, await text(page, '#form-fields'));
      const shape = await formShape(page);
      check('The same form after the defeat (questions, answers, no preselection)', ['raison', 'q1', 'q2', 'q3'].every((k) => shape[k].legend === FROZEN[k] && JSON.stringify(shape[k].answers) === JSON.stringify(FROZEN[`${k}Answers`]) && shape[k].checked === 0));
      check('No shader compiled during play (imprudent: other side of the fork, bridge fallen, ravine)', programs.size === 1 && programs.has(p0) && p0 === programsRef, `${p0} -> ${[...programs].join(',')}, falls ${st.falls}`);
      check('Imprudent run: no console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
      await page.close();
    }

    // ---- 6. Voluntary stop and exact minute; pause (cases 1 and 2); keyboard focus after a click ----
    {
      const page = await browser.newPage({ viewport: VIEW });
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, null);
      await page.evaluate(() => window.__b1.advance(1234));
      const tickStop = await page.evaluate(() => window.__b1.state().tick);
      await page.keyboard.press('KeyX');
      check('X: stop question, game paused', (await screen(page)) === 'arret');
      await page.keyboard.press('KeyN');
      check('N: back to the game (or to the pause screen if the mouse cannot be locked again)', ['jeu', 'pause'].includes(await screen(page)));
      check('The stop question did not move the game', (await page.evaluate(() => window.__b1.state().tick)) === tickStop, String(tickStop));
      if ((await screen(page)) === 'pause') await page.click('#resume');
      await page.keyboard.press('KeyX');
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      check('Stop at tick 1234: minute 0:41 (1234 / 30 = 41.1 s, rounded down) on the end card', (await text(page, '#card-summary')) === 'Minute : 0:41 · Étape 1/6', await text(page, '#card-summary'));
      check('Stop at tick 1234: the form says "arrêtée" and minute 0:41', (await text(page, '#form-fields')) === 'Issue : arrêtée · Minute : 0:41 · Étape 1/6 · Graine 7', await text(page, '#form-fields'));
      check('Stop: the session record holds 41 s and the issue "arrêtée"', JSON.stringify(await page.evaluate(() => { const g = window.__b1.session().games[0]; return [g.minuteS, g.issue, g.ended]; })) === JSON.stringify([41, 'arrêtée', true]));
      check('Voluntary stop: no console error or warning', problems(w).length === 0, problems(w).join(' | '));
      await page.close();
    }
    {
      const page = await browser.newPage({ viewport: VIEW });
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await page.click('#start');
      check('Keyboard focus after the click: the game canvas has the focus', await page.evaluate(() => document.activeElement && document.activeElement.id === 'view'));
      await page.keyboard.down('KeyW');
      await page.waitForTimeout(1500);
      await page.keyboard.up('KeyW');
      const y = await page.evaluate(() => window.__b1.state().player.y);
      check('Real keys (Z/W held 1.5 s, real time): the player walks north', y > 1, `y = ${y.toFixed(2)} m`);
      await page.keyboard.press('Space');
      await page.waitForTimeout(200);
      check('Space: one call (Ohé !)', (await page.evaluate(() => window.__b1.state().call.count)) === 1);
      // Case 1: page hidden.
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      const t0 = await page.evaluate(() => window.__b1.state().tick);
      await page.waitForTimeout(700);
      const t1 = await page.evaluate(() => window.__b1.state().tick);
      check('Case 1: hidden page -> pause screen, the minute does not move', (await screen(page)) === 'pause' && t0 === t1, `${t0} -> ${t1}`);
      check('Pause screen texts (b1_textes.csv)', (await text(page, '#pause .big')) === T.pause_titre && (await text(page, '#resume')) === T.pause_bouton && (await text(page, '#pause-stop')) === T.pause_arret);
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });
      await page.click('#pause-stop');
      check('Pause: the stop button opens the stop question', (await screen(page)) === 'arret');
      await page.click('#stop-no');
      check('Stop question opened from the pause: "non" goes back to the pause', (await screen(page)) === 'pause');
      await page.click('#resume');
      await page.waitForTimeout(500);
      const t2 = await page.evaluate(() => window.__b1.state().tick);
      check('Click on the pause screen: the game goes on', (await screen(page)) === 'jeu' && t2 > t1, `${t1} -> ${t2}`);
      // Case 2: the mouse is released (Escape or another window).
      const lock = await page.evaluate(() => window.__b1.lock());
      if (lock.mode === 'lock') await page.evaluate(() => document.exitPointerLock());
      else await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.waitForTimeout(300);
      check(`Case 2: mouse released (${lock.mode === 'lock' ? 'pointer lock lost' : 'window blur, free look'}) -> pause screen`, (await screen(page)) === 'pause');
      check('Pause and focus scenarios: no console error or warning', problems(w).length === 0, problems(w).join(' | '));
      await page.close();
    }

    // ---- 6b. Pointer lock refused (T-047 review, B1): never left in free look for good, help line in free look ----
    {
      // Simulated lock (the script of the review, §2.2): granted, refused twice (Chromium cool-down after Escape), then granted.
      const ctx = await browser.newContext({ viewport: VIEW });
      await ctx.addInitScript(() => {
        let el = null;
        window.__lockCalls = 0;
        Object.defineProperty(window.Document.prototype, 'pointerLockElement', { configurable: true, get() { return el; } });
        window.Element.prototype.requestPointerLock = function () {
          window.__lockCalls++;
          const c = window.__lockCalls;
          if (c === 2 || c === 3) { setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 0); return Promise.reject(new DOMException('cooldown', 'SecurityError')); }
          el = this; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); return Promise.resolve();
        };
        window.Document.prototype.exitPointerLock = function () { if (el) { el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); } };
      });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      const lockState = () => page.evaluate(() => ({ ...window.__b1.lock(), calls: window.__lockCalls, screen: window.__b1.screen(), hint: getComputedStyle(document.getElementById('free-look')).display !== 'none', yaw: window.__b1.state().camera.yaw }));
      // A mouse movement of the test (the pointer events of a simulated lock carry no movement): 120 px to the right.
      const nudge = () => page.evaluate(() => { document.dispatchEvent(new MouseEvent('mousemove', { movementX: 120, movementY: 0 })); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      await page.click('#start');
      await page.waitForTimeout(100);
      let L = await lockState();
      check('B1: click on the start screen, lock granted (lock mode, no help line)', L.mode === 'lock' && L.calls === 1 && !L.hint && L.screen === 'jeu', JSON.stringify(L));
      await page.evaluate(() => document.exitPointerLock()); // Escape
      await page.waitForTimeout(100);
      check('B1: Escape (lock lost) -> pause screen', (await screen(page)) === 'pause');
      await page.mouse.dblclick(200, 300); // quick double click to resume (outside the panel): both requests refused by the cool-down
      await page.waitForTimeout(150);
      L = await lockState();
      check('B1: two refusals -> the game runs in free look and shows the help line', L.mode === 'free' && L.calls === 3 && L.hint && L.screen === 'jeu', JSON.stringify(L));
      check('B1: help line of the free look, word for word (b1_textes.csv regard_libre)', (await text(page, '#free-look')) === T.regard_libre && (await shown(page, '#free-look')), await text(page, '#free-look'));
      const y0 = L.yaw;
      await nudge();
      check('B1: in free look, a mouse movement without a button does not turn the camera', (await lockState()).yaw === y0);
      await page.mouse.click(640, 360); // the next click on the view asks again
      await page.waitForTimeout(100);
      L = await lockState();
      check('B1: a click after the refusals asks for the lock again and gets it (lock mode, help line hidden)', L.mode === 'lock' && L.calls === 4 && !L.hint && L.screen === 'jeu', JSON.stringify(L));
      await nudge();
      const y1 = (await lockState()).yaw;
      check('B1: after that click, the mouse turns the camera again', Math.abs(y1 - (y0 - 120 * 0.0022)) < 1e-6, `${y0.toFixed(4)} -> ${y1.toFixed(4)}`);
      await page.evaluate(() => document.exitPointerLock());
      await page.waitForTimeout(100);
      check('B1: lock lost again -> pause, help line hidden behind the pause', (await screen(page)) === 'pause' && !(await lockState()).hint);
      check('B1 scenario: no console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
      await ctx.close();
    }

    // ---- 6c. Lock refused from the start (strict frame): free look, help line, each click on the view asks again; R2 ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      await ctx.addInitScript(() => {
        window.__lockCalls = 0;
        window.Element.prototype.requestPointerLock = function () {
          window.__lockCalls++;
          setTimeout(() => document.dispatchEvent(new Event('pointerlockerror')), 0);
          return Promise.reject(new DOMException('sandboxed', 'SecurityError'));
        };
      });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await page.click('#start');
      await page.waitForTimeout(100);
      const st = () => page.evaluate(() => ({ ...window.__b1.lock(), calls: window.__lockCalls, yaw: window.__b1.state().camera.yaw }));
      let L = await st();
      check('Lock refused from the start: free look and help line', L.mode === 'free' && L.calls === 1 && (await shown(page, '#free-look')), JSON.stringify(L));
      await page.mouse.move(640, 360);
      await page.mouse.down();
      await page.evaluate(() => { document.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 0 })); });
      await page.mouse.up();
      await raf2(page);
      const L2 = await st();
      check('Lock refused from the start: each click on the view asks again; drag turns the camera', L2.calls === 2 && L2.mode === 'free' && Math.abs(L2.yaw - (L.yaw - 100 * 0.005)) < 1e-6, JSON.stringify(L2));
      await page.keyboard.press('Escape');
      check('Lock refused: Escape pauses, the help line is not shown on the pause', (await screen(page)) === 'pause' && !(await shown(page, '#free-look')));
      await page.click('#resume');
      await page.waitForTimeout(100);
      check('Lock refused: the click that resumes asks again, help line back', (await st()).calls === 3 && (await shown(page, '#free-look')));

      // R2: no HUD box overlaps another from 700 to 1920 px wide. Worst case of the texts: the help line of the free look, the
      // longest action line and the two longest invites of b1_textes.csv (the game is frozen so that the HUD keeps them).
      await page.evaluate(() => window.__b1.setManual(true));
      const longest = (pre) => Object.entries(T).filter(([k]) => k.startsWith(pre)).map(([, v]) => v).sort((a, b) => b.length - a.length);
      await page.evaluate(({ action, inv }) => {
        document.getElementById('action').textContent = action;
        const box = document.getElementById('invites');
        for (const t of inv) { const d = document.createElement('div'); d.className = 'gl invite'; d.textContent = t; box.append(d); }
      }, { action: longest('action_')[0], inv: longest('invite_').slice(0, 2) });
      const sizes = [[700, 600], [800, 600], [1024, 768], [1060, 700], [1119, 700], [1120, 700], [1280, 720], [1366, 768], [1600, 900], [1920, 1080]];
      const bad = [];
      for (const [wd, ht] of sizes) {
        await page.setViewportSize({ width: wd, height: ht });
        await raf2(page);
        const boxes = await page.evaluate(() => {
          const sel = ['#objective', '#counter', '#free-look', '#stop-hint', '#heat', '#action', '#invites .invite:not(.off)'];
          const out = [];
          for (const s of sel) for (const e of document.querySelectorAll(s)) {
            const r = e.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none') out.push({ s: s + (e.textContent ? ' "' + e.textContent.slice(0, 18) + '"' : ''), l: r.left, t: r.top, r: r.right, b: r.bottom });
          }
          return out;
        });
        const has = (pre) => boxes.filter((b) => b.s.startsWith(pre)).length;
        if (['#objective', '#counter', '#free-look', '#stop-hint', '#heat', '#action'].some((k) => has(k) !== 1) || has('#invites') < 2) bad.push(`${wd}x${ht}: missing boxes (${boxes.map((b) => b.s).join(', ')})`);
        for (const b of boxes) if (b.l < 0 || b.t < 0 || b.r > wd || b.b > ht) bad.push(`${wd}x${ht}: ${b.s} outside the window`);
        for (let i = 0; i < boxes.length; i++) {
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) bad.push(`${wd}x${ht}: ${a.s} overlaps ${b.s}`);
          }
        }
        if (wd === 800 || wd === 1280 || wd === 1920) await page.screenshot({ path: path.join(capDir, `b1-hud-${wd}.png`) });
      }
      check('R2: no HUD box overlaps another, all inside the window, from 700 to 1920 px wide (10 sizes, longest texts, help line)', bad.length === 0, bad.slice(0, 4).join(' | ') || sizes.map((x) => x.join('x')).join(' '));
      check('Lock refused and R2: no console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
      await ctx.close();
    }

    // ---- 7. Blocked storage (case 4): the game works, no reopening ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      await ctx.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
      });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, null);
      await page.evaluate(() => window.__b1.advance(300));
      await page.keyboard.press('KeyX');
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      await answer(page, { raison: 'pas compris', q1: 'en partie', q2: 'oui', q3: 'non' });
      check('Case 4 (storage blocked): the form and the line work', (await page.inputValue('#form-line')) === 'B1 v1.2 · P1 : arrêtée · 0:10 · étape 1/6 · pas compris · en partie / oui / non · graine 7 · séance : 1 partie, 0:10', await page.inputValue('#form-line'));
      await page.click('#form-copy');
      await page.waitForFunction(() => document.getElementById('form-copy-msg').textContent !== '');
      const msg = await text(page, '#form-copy-msg');
      const sel = await page.evaluate(() => { const a = document.getElementById('form-line'); return a.selectionStart === 0 && a.selectionEnd === a.value.length; });
      check('Copy without clipboard permission: one of the two messages, line selected', (msg === T.form_copie_ok || msg === T.form_copie_bloquee) && sel, msg);
      await page.reload();
      await page.waitForFunction(() => window.__b1);
      check('Case 4: after a reload, start screen (no reopening without storage)', (await screen(page)) === 'accueil');
      check('Case 4: no console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
      await ctx.close();
    }

    // ---- 8. Page closed during a game (case 3) ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, null);
      await page.evaluate(() => window.__b1.advance(905));
      await page.close({ runBeforeUnload: true });
      const page2 = await ctx.newPage();
      const w2 = watch(page2);
      await page2.goto(base + '?test=1&seed=7');
      await page2.waitForFunction(() => window.__b1);
      check('Case 3: the reopened page shows the reopening message and the form', (await screen(page2)) === 'reouverture' && (await text(page2, '#reopen')) === T.reouverture
        && await shown(page2, '#reopen') && !(await shown(page2, '#card')));
      check('Case 3: issue "arrêtée", minute and stage recorded', (await text(page2, '#form-fields')) === 'Issue : arrêtée · Minute : 0:30 · Étape 1/6 · Graine 7', await text(page2, '#form-fields'));
      await answer(page2, { raison: 'ennuyé', q1: 'non', q2: 'non', q3: 'non' });
      check('Case 3: the line of the recorded session', (await page2.inputValue('#form-line')) === 'B1 v1.2 · P1 : arrêtée · 0:30 · étape 1/6 · ennuyé · non / non / non · graine 7 · séance : 1 partie, 0:30', await page2.inputValue('#form-line'));
      await page2.evaluate(() => window.__b1.setManual(true));
      await page2.click('#form-replay');
      const s = await page2.evaluate(() => window.__b1.session());
      check('Case 3: "Rejouer" after the reopening opens a new session', (await screen(page2)) === 'jeu' && s.games.length === 1 && !s.reopened && s.pending);
      check('Case 3: no console error or warning', problems(w).length === 0 && problems(w2).length === 0, [...problems(w), ...problems(w2)].join(' | '));
      await ctx.close();
    }

    // ---- 9. Page closed after the end, before the answers (case 5), in a session of two games ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, 'prudent');
      await page.evaluate(() => { const b = window.__b1; while (!b.state().outcome) b.advance(600); });
      const st1 = await page.evaluate(() => window.__b1.state());
      await answer(page, { raison: 'fini', q1: 'oui', q2: 'oui', q3: 'oui' });
      await page.click('#form-replay');
      await page.evaluate(() => { const b = window.__b1; b.setBot('imprudent'); while (!b.state().outcome) b.advance(600); });
      const st2 = await page.evaluate(() => window.__b1.state());
      check('Case 5 set-up: second game ended by a defeat, form shown, not answered', st2.outcome === 'defeat' && (await screen(page)) === 'fin');
      await page.close({ runBeforeUnload: true });
      const page2 = await ctx.newPage();
      const w2 = watch(page2);
      await page2.goto(base + '?test=1&seed=7');
      await page2.waitForFunction(() => window.__b1);
      const m1 = mmss(Math.floor(st1.tick / 30)), m2 = mmss(Math.floor(st2.tick / 30));
      check('Case 5: the reopened form keeps the real issue "perdue" and the minute of the end', (await screen(page2)) === 'reouverture'
        && (await text(page2, '#form-fields')) === `Issue : perdue · Minute : ${m2} · Étape ${st2.stage}/6 · Graine 7`, await text(page2, '#form-fields'));
      await answer(page2, { raison: 'trop dur', q1: 'oui', q2: 'oui', q3: 'oui' });
      const total = mmss(Math.floor(st1.tick / 30) + Math.floor(st2.tick / 30));
      const expected = `B1 v1.2 · P1 : gagnée · ${m1} · étape 6/6 · fini · oui / oui / oui · graine 7 · séance : 2 parties, ${total} · dernière : perdue · ${m2} · étape ${st2.stage}/6 · trop dur · oui / oui / oui · graine 7 « » « »`;
      check('Case 5: the line of the recorded session (P1 and the last game, cumulated time)', (await page2.inputValue('#form-line')) === expected, await page2.inputValue('#form-line'));
      check('Case 5: no console error or warning', problems(w).length === 0 && problems(w2).length === 0, [...problems(w), ...problems(w2)].join(' | '));
      await ctx.close();
    }

    // ---- 10. Bottom of the ravine (T-048, ESSAI_B1 §2): real keys, soft wall, way out, eyes, draw calls, captures ----
    {
      // Headless Chromium has no real pointer lock: the lock is simulated (always granted) so that the mouse turns the camera.
      const ctx = await browser.newContext({ viewport: VIEW });
      await ctx.addInitScript(() => {
        let el = null;
        Object.defineProperty(window.Document.prototype, 'pointerLockElement', { configurable: true, get() { return el; } });
        window.Element.prototype.requestPointerLock = function () { el = this; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); return Promise.resolve(); };
        window.Document.prototype.exitPointerLock = function () { if (el) { el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); } };
      });
      const page = await ctx.newPage();
      const w = watch(page);
      const eyes = Number(execFileSync(process.execPath, ['--input-type=module', '-e', "import { loadData } from './src/data/load.js'; console.log(loadData().rules.hauteur_yeux)"], { cwd: root, encoding: 'utf8' }));
      await page.goto(base + '?test=1&seed=87138');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, 'imprudent');
      await raf2(page);
      const info0 = await page.evaluate(() => window.__b1.info()), programs0 = info0.programs;
      const fall = await page.evaluate(() => { const b = window.__b1; while (b.state().falls === 0 && !b.state().outcome) b.advance(1); b.setBot(null); return b.state(); });
      check('T-048 set-up: seed 87138, the imprudent bot runs onto the bridge, which gives way (fall alone, bottom of the gully, stage 3)',
        fall.falls === 1 && !fall.outcome && fall.stage === 3 && fall.player.x === -4 && Math.abs(fall.player.y - 149) < 1e-9, `t ${fall.t.toFixed(2)} s at ${fall.player.x}, ${fall.player.y}`);
      // In manual mode the start click does not ask for the lock (main.js requestLock): the test asks for it, as the click would.
      await page.evaluate(() => document.querySelector('canvas').requestPointerLock());
      await page.waitForTimeout(50);
      check('T-048: pointer lock held (the mouse turns the camera)', (await page.evaluate(() => window.__b1.lock())).mode === 'lock');
      const S = () => page.evaluate(() => window.__b1.state());
      const info = () => page.evaluate(() => window.__b1.info());
      const actionText = () => text(page, '#action');
      const bordShown = () => page.evaluate((t) => document.getElementById('invites').textContent.includes(t), T.invite_bord);
      const eyeGap = (i) => Math.abs(i.eye - i.ground - eyes);
      const views = async (list) => {
        const out = {};
        for (const [name, dx, dy, pitch, shot] of list) {
          const st = await S();
          await page.evaluate(([x, y, p]) => window.__b1.lookAt(x, y, p), [st.player.x + dx, st.player.y + dy, pitch]);
          await raf2(page); await page.waitForTimeout(200); await raf2(page);
          out[name] = await info();
          if (shot) await page.screenshot({ path: path.join(capDir, `b1-ravin-${shot}.png`) });
        }
        await page.evaluate(() => window.__b1.lookAt(null));
        await raf2(page);
        return out;
      };
      // At the bottom: the eyes, the draw calls (same views as the measure of 0c668de), the captures.
      await raf2(page);
      const bottom = await info();
      check('T-048: at the bottom, the eyes are hauteur_yeux above the drawn ground (±0.5 m)', eyeGap(bottom) <= 0.5, `eye ${bottom.eye.toFixed(3)}, ground ${bottom.ground.toFixed(3)}`);
      const actions = { fond: await actionText() };
      // Draw calls of 0c668de at this point, same views (lookAt 20 m away, pitch -0.08): N 12, S 15, E 5, W 5 (measured).
      const BASE_CALLS = { N: 12, S: 15, E: 5, W: 5 };
      const calls = await views([['N', 0, 20, -0.08], ['S', 0, -20, -0.08], ['E', 20, 0, -0.08], ['W', -20, 0, -0.08]]);
      check('T-048: draw calls at the bottom at most 0c668de + 3 in the four directions', Object.keys(BASE_CALLS).every((k) => calls[k].calls <= BASE_CALLS[k] + 3),
        Object.keys(BASE_CALLS).map((k) => `${k} ${calls[k].calls} (0c668de ${BASE_CALLS[k]})`).join(', '));
      // Rocks (review C1): those of the ravine set down on the crevasse once the bridge is gone, the others not moved.
      const rocks1 = bottom.rocks, rocks0 = info0.rocks;
      check('T-048 (review C1): no rock of the ravine more than 0.3 m above the drawn ground, bridge intact and gone; the others not moved',
        rocks0.band <= 0.3 && rocks1.band <= 0.3 && rocks1.other === rocks0.other && rocks1.count === rocks0.count,
        `ravine ${rocks0.band.toFixed(3)} -> ${rocks1.band.toFixed(3)} m, elsewhere ${rocks0.other.toFixed(3)} -> ${rocks1.other.toFixed(3)} m, ${rocks1.count} rocks`);
      check('T-048 (Boss ruling): way out, bridge intact then gone: every rock touches the drawn ground (none above it)', rocks0.above <= 0 && rocks1.above <= 0,
        `highest rock bottom above the ground under it: ${rocks0.above.toFixed(3)} -> ${rocks1.above.toFixed(3)} m`);
      // Captures: the natural look of the player at the fall (heading north, pitch -0.08), then the framed views.
      await views([['naturel', 0, 20, -0.08, 'regard-naturel'], ['rive', 0, 20, 0.3, 'rive-visee'], ['autre', 0, -20, 0.3, 'autre-rive'], ['est', 20, 0, -0.25, 'est'], ['ouest', -20, 0, -0.25, 'ouest']]);
      // Real keys: each push answered within 2.5 s (75 ticks) by a move of 0.5 m or « Trop raide par là. » on screen.
      async function push(keys, maxTicks = 75) {
        const s0 = await S();
        for (const k of keys) await page.keyboard.down(k);
        let res = { how: 'none', s: maxTicks / 30 };
        for (let n = 1; n <= maxTicks; n++) { // tick by tick, a frame drawn after each (the HUD shows the invites)
          const st = await page.evaluate(() => { window.__b1.advance(1); return window.__b1.state(); });
          await raf2(page);
          if (Math.hypot(st.player.x - s0.player.x, st.player.y - s0.player.y) >= 0.5) { res = { how: 'move', s: n / 30 }; break; }
          if (await bordShown()) { res = { how: 'bord', s: n / 30 }; break; }
        }
        for (const k of keys) await page.keyboard.up(k);
        return res;
      }
      // Turns the camera with mouse movements under the lock (yaw falls when the mouse goes right), at most 200 px per event.
      async function turnTo(target) {
        for (let i = 0; i < 30; i++) {
          let d = (await S()).camera.yaw - target;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          if (Math.abs(d) < 0.003) return true;
          const px = Math.max(-200, Math.min(200, Math.round(d / 0.0022)));
          await page.evaluate((m) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: m, movementY: 0 })), px);
          await raf2(page);
        }
        return false;
      }
      const okPush = (r) => r.how !== 'none' && r.s <= 2.5;
      const fmt = (r) => `${r.how} at ${r.s.toFixed(2)} s`;
      const pq = await push(['KeyA']);
      check('T-048 D1: real key Q (KeyA), looking north: answered within 2.5 s', okPush(pq), fmt(pq));
      const pd = await push(['KeyD']);
      check('T-048 D1: real key D, looking north: answered within 2.5 s', okPush(pd), fmt(pd));
      const turned = await turnTo(-Math.PI / 2);
      const pe = await push(['KeyW']);
      check('T-048 D1: real key forward (W) looking east: answered within 2.5 s', turned && okPush(pe), fmt(pe));
      // Keep pushing east: the side of the gully is the soft wall, « Trop raide par là. » after 2 s against it.
      await page.keyboard.down('KeyW');
      let wallAt = 0;
      for (let n = 5; n <= 8 * 30 && !wallAt; n += 5) {
        await page.evaluate(() => window.__b1.advance(5));
        await raf2(page);
        if (await bordShown()) wallAt = n;
      }
      await page.keyboard.up('KeyW');
      const atWall = await S();
      check('T-048 D1: against the side of the gully, « Trop raide par là. » is shown (soft wall, player kept inside)',
        wallAt > 0 && atWall.player.x <= -4 + 1.4584 && atWall.player.x > -4 + 1.45 && (await page.evaluate(() => window.__b1.invites())).includes(T.invite_bord),
        `after ${(wallAt / 30).toFixed(2)} s more, x ${atWall.player.x.toFixed(3)}`);
      // Forward toward the bank (north): the climb, the eyes all along, the capture at mid-climb, the way out and stage 4.
      const turnedN = await turnTo(0);
      await page.keyboard.down('KeyW');
      let worst = eyeGap(await info()), out = null, mid = false, n = 0;
      for (; n < 30 * 30 && !out; n += 6) {
        const st = await page.evaluate(() => { window.__b1.advance(6); return window.__b1.state(); });
        await raf2(page);
        worst = Math.max(worst, eyeGap(await info()));
        if (!mid && st.player.y >= 152.5) {
          mid = true;
          actions.mi = await actionText();
          await views([['mi', 0, 20, 0.25, 'mi-remontee']]);
        }
        if (st.player.y >= 156 && st.stage === 4) out = st;
      }
      actions.haut = await actionText();
      check('T-048: forward toward the bank, the player comes out of the gully and stage 4 begins', turnedN && !!out,
        out ? `out at ${out.player.x.toFixed(3)}, ${out.player.y} after ${(n / 30).toFixed(1)} s, stage ${out.stage}` : 'still in the gully');
      check('T-048: during the climb, the eyes stay hauteur_yeux above the drawn ground (±0.5 m)', worst <= 0.5, `worst gap ${worst.toFixed(4)} m over ${n / 6} frames`);
      for (let i = 0; i < 60 && (await S()).player.y < 165; i++) { await page.evaluate(() => window.__b1.advance(5)); await raf2(page); }
      await page.keyboard.up('KeyW');
      actions.combe = await actionText();
      console.log(`      action shown: bottom « ${actions.fond} » | mid-climb « ${actions.mi} » | top, out of the gully « ${actions.haut} » | 9 m further « ${actions.combe} »`);
      check('T-048: action texts of b1_textes.csv, unchanged rules: action_couloir in the gully (bottom, mid-climb), action_combe once out (stage 4)',
        actions.fond === T.action_couloir && actions.mi === T.action_couloir && actions.haut === T.action_combe && actions.combe === T.action_combe);
      const programs1 = (await info()).programs;
      check('T-048: no shader compiled during the fall, the climb and the way out (program count stable)', programs1 === programs0, `${programs0} -> ${programs1}`);
      check('T-048: no network request, no console error or warning, no page error', w.requests.length === 0 && problems(w).length === 0, [...w.requests, ...problems(w)].join(' | '));
      await ctx.close();
    }

    // ---- 10b. Review B1 (T-048): out on the south bank (P), then north again through the bottom, real keys S then W ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      await ctx.addInitScript(() => {
        let el = null;
        Object.defineProperty(window.Document.prototype, 'pointerLockElement', { configurable: true, get() { return el; } });
        window.Element.prototype.requestPointerLock = function () { el = this; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); return Promise.resolve(); };
        window.Document.prototype.exitPointerLock = function () { if (el) { el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0); } };
      });
      const page = await ctx.newPage();
      const w = watch(page);
      const eyes = Number(execFileSync(process.execPath, ['--input-type=module', '-e', "import { loadData } from './src/data/load.js'; console.log(loadData().rules.hauteur_yeux)"], { cwd: root, encoding: 'utf8' }));
      await page.goto(base + '?test=1&seed=87138');
      await page.waitForFunction(() => window.__b1);
      await startManual(page, 'imprudent');
      await page.evaluate(() => { const b = window.__b1; while (b.state().falls === 0 && !b.state().outcome) b.advance(1); b.setBot(null); });
      await page.evaluate(() => document.querySelector('canvas').requestPointerLock());
      await page.waitForTimeout(50);
      // Look exactly north (mouse under the lock), so that S goes straight back to P.
      for (let i = 0; i < 30; i++) {
        let d = (await page.evaluate(() => window.__b1.state().camera.yaw));
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 0.001) break;
        await page.evaluate((m) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: m, movementY: 0 })), Math.max(-200, Math.min(200, Math.round(d / 0.0022))) || Math.sign(d));
        await raf2(page);
      }
      // Track every 3 ticks: position, eyes above the drawn ground.
      let worst = 0, maxBack = 0, maxJump = 0, prev = null, samples = 0;
      const track = async (n, dirY) => {
        const st = await page.evaluate((k) => { window.__b1.advance(k); return window.__b1.state(); }, n);
        await raf2(page);
        const i = await page.evaluate(() => window.__b1.info());
        worst = Math.max(worst, Math.abs(i.eye - i.ground - eyes)); samples++;
        if (prev) { maxBack = Math.max(maxBack, (prev.player.y - st.player.y) * dirY); maxJump = Math.max(maxJump, Math.hypot(st.player.x - prev.player.x, st.player.y - prev.player.y)); }
        prev = st;
        return st;
      };
      await page.keyboard.down('KeyS');
      let st = await track(3, -1);
      for (let n = 0; n < 900 && st.player.y > 141.4; n += 3) st = await track(3, -1); // back up the slope, out on P, a few steps on
      await page.keyboard.up('KeyS');
      const outP = st;
      await page.keyboard.down('KeyW');
      for (let n = 0; n < 1200 && !(st.player.y >= 156 && st.stage === 4); n += 3) st = await track(3, 1);
      await page.keyboard.up('KeyW');
      check('T-048 (review B1): S from the bottom, out on the south bank (P)', outP.player.y <= 141.5 && Math.abs(outP.player.x - -4) < 0.05, `${outP.player.x.toFixed(3)}, ${outP.player.y.toFixed(3)}`);
      check('T-048 (review B1): then W north through the bottom: out on the north bank, stage 4', st.player.y >= 156 && st.stage === 4, `${st.player.x.toFixed(3)}, ${st.player.y.toFixed(3)}, stage ${st.stage}`);
      check('T-048 (review B1): all the way, the eyes stay hauteur_yeux above the drawn ground (±0.5 m), no walk above the gully', worst <= 0.5, `worst gap ${worst.toFixed(4)} m over ${samples} frames`);
      check('T-048 (review B1): no jump back, no jump (3 ticks at most a walking step each)', maxBack <= 1e-6 && maxJump <= 3 * 2 / 30 + 1e-6, `back ${maxBack.toFixed(4)} m, longest 3-tick move ${maxJump.toFixed(3)} m`);
      check('T-048 (review B1): no console error or warning, no network request', problems(w).length === 0 && w.requests.length === 0, [...problems(w), ...w.requests].join(' | '));
      await ctx.close();
    }

    // ---- 10c. Rocks on the return (T-048, Boss ruling): set down on the relief of the return, none above the drawn ground ----
    {
      // Seed 87138: the prudent bot walks over the bridge (it holds), the imprudent one falls; both reach the return. One context
      // each (a game left open is stored: a second page of the same context would open on its form).
      for (const [bot, label, falls] of [['prudent', 'bridge intact', 0], ['imprudent', 'bridge gone', 1]]) {
        const ctx = await browser.newContext({ viewport: VIEW });
        const page = await ctx.newPage();
        const w = watch(page);
        await page.goto(base + '?test=1&seed=87138');
        await page.waitForFunction(() => window.__b1);
        await startManual(page, bot);
        const st = await page.evaluate(() => { const b = window.__b1; while (!b.state().back && !b.state().outcome) b.advance(1); return b.state(); });
        await raf2(page); await raf2(page);
        const r = (await page.evaluate(() => window.__b1.info())).rocks;
        check(`T-048 (Boss ruling): return, ${label}: every rock touches the drawn ground (none above it)`, st.back && st.falls === falls && r.above <= 0 && r.band <= 0.3,
          `t ${st.t.toFixed(1)} s; highest rock bottom above the ground under it ${r.above.toFixed(3)} m; ravine ${r.band.toFixed(3)} m; ${r.count} rocks`);
        check(`T-048 (Boss ruling): return, ${label}: no console error or warning, no network request`, problems(w).length === 0 && w.requests.length === 0, [...problems(w), ...w.requests].join(' | '));
        await ctx.close();
      }
    }

    // ---- 11. Storage (T-048, test only): the answered session of the previous version, same key dpc-b1-v1.2 ----
    {
      const ctx = await browser.newContext({ viewport: VIEW });
      const page = await ctx.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=7');
      await page.waitForFunction(() => window.__b1);
      const previous = { v: 'dpc-b1-v1.2', pending: false, games: [
        { issue: 'perdue', ended: true, minuteS: 287, etape: 3, graine: 87138, raison: 'bug ou technique', q1: 'en partie', q2: 'oui', q3: 'oui', phrase: 'Bloqué au fond du ravin.' },
      ] };
      await page.evaluate((o) => localStorage.setItem('dpc-b1-v1.2', JSON.stringify(o)), previous);
      await page.reload();
      await page.waitForFunction(() => window.__b1);
      check('Storage (T-048): a browser holding the answered session of the previous version opens on the accueil', (await screen(page)) === 'accueil');
      await startManual(page, null);
      await page.evaluate(() => window.__b1.advance(300));
      await page.keyboard.press('KeyX');
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      await answer(page, { raison: 'fini', q1: 'oui', q2: 'non', q3: 'oui' });
      const lineNew = await page.inputValue('#form-line');
      check('Storage (T-048): the new game starts a new session, its line begins with "B1 v1.2 · P1 :" (one game)',
        lineNew.startsWith('B1 v1.2 · P1 : ') && lineNew === 'B1 v1.2 · P1 : arrêtée · 0:10 · étape 1/6 · fini · oui / non / oui · graine 7 · séance : 1 partie, 0:10', lineNew);
      const kept = JSON.parse(await page.evaluate(() => localStorage.getItem('dpc-b1-v1.2')));
      check('Storage (T-048): the key now holds the new session only', kept.v === 'dpc-b1-v1.2' && kept.games.length === 1 && kept.games[0].graine === 7 && kept.pending === false);
      check('Storage (T-048): no console error or warning', problems(w).length === 0, problems(w).join(' | '));
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
