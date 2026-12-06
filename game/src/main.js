// Browser entry of the B1 trial, DERNIÈRE POSITION CONNUE (B1_SPEC, T-047): wires the pure simulation (30 Hz fixed step,
// src/sim/, validated in T-046 and only read here) to the three.js view, the HUD, the input, the end form and the local
// storage of the session. Screens: accueil, jeu, pause, arret (stop question), fin (end card and form), reouverture (form of
// a game left when the page was closed). The view and the HUD read the simulation state; they never write it.
import { loadData, rule, text } from './data/load.js';
import { createSim } from './sim/sim.js';
import { createStepper } from './sim/stepper.js';
import { createBot, runBot, PROFILES } from './sim/bot.js';
import { summarize } from './sim/telemetry.js';
import { createView } from './render/scene.js';
import { LOOK } from './render/look.js';
import { createInput } from './ui/input.js';
import { createHud } from './ui/hud.js';
import { createGuidance, createInvites } from './ui/guidance.js';
import { createSessionText, createStore, isAnswered } from './ui/session.js';
import { createForm } from './ui/form.js';
import { drawSeed, isTestMode } from './ui/url.js';
import { fill, mmssUp, heatInt, minuteOf, mmss } from './ui/format.js';

const data = loadData();
const T = (id) => text(data, id);
const testMode = isTestMode(location.search);
const memoS = rule(data, 'memo_periode');
const sessionText = createSessionText(data);
const store = createStore(sessionText, () => window.localStorage);
const $ = (id) => document.getElementById(id);
for (const e of document.querySelectorAll('[data-text]')) e.textContent = T(e.dataset.text);

const app = $('app');
const view = createView(data, app);
const input = createInput(view.dom, { pitchMax: LOOK.pitchMax });
const hud = createHud($('hud'), data);
const invites = createInvites(data);
const screens = { accueil: $('accueil'), pause: $('pause'), arret: $('arret'), fin: $('fin') };

let sim = null, guide = null, stepper = null, hz = 30;
let bot = null, botProfile = null; // test mode only: a bot drives the same step() as the keyboard
let manual = false, speed = 1;     // test mode only: ticks only through advance(); fast-forward
let games = [], record = null, reopened = false;
let screen = 'accueil', stopFrom = 'jeu';
let lockMode = 'lock', everLocked = false;
let prevX = 0, prevY = 0, guideTick = -1, memoMark = -1, veil = 0;
const g = {}; // guidance output, reused
const pose = { x: 0, y: 0, yaw: 0, pitch: 0, runHeld: false };
const errors = [];
let lookTarget = null; // test mode only: the camera looks at this point (render side; the simulation is untouched)

/** One game: one simulation (B1_SPEC: "Rejouer" creates a new simulation with a new seed). */
function newGame() {
  const seed = drawSeed(data, location.search, Math.random);
  sim = createSim(data, {
    seed,
    onListenerError: (err, rec) => { errors.push(rec); console.error(`[b1] listener error on "${rec.event}":`, err); },
  });
  hz = sim.env.hz;
  stepper = createStepper(sim.env.dt, 3);
  guide = createGuidance(data, sim.world);
  invites.reset();
  sim.subscribe((e) => invites.onEvent(e));
  view.load(sim);
  input.clear();
  input.yaw = sim.state.player.yaw;
  input.pitch = -0.08;
  prevX = sim.state.player.x; prevY = sim.state.player.y;
  guideTick = -1; memoMark = -1;
  if (botProfile) bot = createBot(sim, botProfile);
}

/** The simulation of the next game: the one already drawn if it was never played, else a new one. */
function freshGame() { if (sim.state.tick > 0 || sim.state.outcome) newGame(); }

function save() {
  if (games.length === 0) return false;
  return store.save(games, !isAnswered(games[games.length - 1]));
}

/** Minute and stage of the game in progress, in its record (§11.5: the record is not a save game). */
function memo() {
  if (!record || record.ended) return;
  record.minuteS = minuteOf(sim.state.tick, hz);
  record.etape = sim.state.stage;
}

function show(name) {
  screen = name;
  for (const [k, e] of Object.entries(screens)) e.classList.toggle('on', k === name || (k === 'fin' && name === 'reouverture'));
  hud.show(name === 'jeu' || name === 'pause' || name === 'arret');
  input.enabled = name === 'jeu';
  freeHint();
}

// ---- Pointer lock. Asked by the click that starts or resumes the game, and again by any click on the view while it is not
// held. A refusal (frame without pointer lock, or the short cool-down of Chromium after Escape) leaves the game in free look:
// drag to look, with the help line regard_libre. Never for good: the next click on the view asks again (T-047 review, B1).
function requestLock() {
  if (manual || document.pointerLockElement === view.dom) return;
  try {
    const r = view.dom.requestPointerLock();
    if (r && typeof r.catch === 'function') r.catch(lockRefused);
  } catch { lockRefused(); }
}
function exitLock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch { /* nothing to release */ } }
/** The promise and the pointerlockerror event may both report one refusal: setting the free mode twice is harmless. */
function lockRefused() {
  if (document.pointerLockElement === view.dom) return; // late report of an earlier request, the lock is held now
  setLockMode('free');
}
function setLockMode(mode) {
  lockMode = mode;
  input.freeLook = mode === 'free';
  freeHint();
}
/** The help line of the free look, only while the game runs without the lock (event driven: no test per frame). */
function freeHint() { hud.freeLook(screen === 'jeu' && lockMode === 'free'); }
document.addEventListener('pointerlockerror', lockRefused);
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === view.dom) { everLocked = true; setLockMode('lock'); return; }
  if (screen === 'jeu' && lockMode === 'lock' && !manual) pause();
});
// A press on the view is a user gesture: in free look it asks for the lock again (and starts a drag if it is refused).
view.dom.addEventListener('mousedown', () => { if (screen === 'jeu' && lockMode === 'free') requestLock(); });

function play() {
  show('jeu');
  stepper.reset();
  try { view.dom.focus({ preventScroll: true }); } catch { /* focus is a convenience */ }
  requestLock();
}

function start() {
  if (screen !== 'accueil') return;
  record = sessionText.createRecord(sim.seed);
  games.push(record);
  save();
  play();
}

function pause() {
  if (screen !== 'jeu') return;
  memo();
  save();
  show('pause');
  exitLock(); // the pause screen is clicked with a visible cursor (hidden page: the lock may still be held)
}

function askStop() {
  if (screen !== 'jeu' && screen !== 'pause') return;
  stopFrom = screen;
  memo();
  save();
  show('arret');
  exitLock();
}

function cancelStop() {
  if (screen !== 'arret') return;
  if (stopFrom === 'pause') show('pause'); else play();
}

function confirmStop() {
  if (screen !== 'arret') return;
  sim.quit();
  end();
}

/** End of the game (victory, defeat or voluntary stop): end card, then the same form (B1_SPEC §9.6, §11.1). */
function end() {
  const st = sim.state;
  record.issue = sessionText.issues[st.outcome];
  record.ended = true;
  record.minuteS = minuteOf(st.tick, hz);
  record.etape = st.stage;
  save();
  let title = '', reason = '';
  if (st.outcome === 'victory') {
    title = T('fin_victoire_titre');
    reason = fill(T('fin_victoire_raison'), { temps: mmssUp(st.victimTime), chaleur: heatInt(st.heat) });
  } else if (st.outcome === 'defeat' && st.cause === 'cold') {
    title = T('fin_froid_titre'); reason = T('fin_froid_raison');
  } else if (st.outcome === 'defeat') {
    title = T('fin_trop_tard_titre'); reason = T(st.victim.seen ? 'fin_trop_tard_raison_retour' : 'fin_trop_tard_raison_aller');
  } else title = T('fin_arret_titre');
  $('card-title').textContent = title;
  $('card-reason').textContent = reason;
  $('card-reason').hidden = reason === '';
  $('card-summary').textContent = fill(T('fin_resume'), { minute: mmss(record.minuteS), etape: record.etape });
  $('card').hidden = false;
  $('reopen').hidden = true;
  form.open(record, games);
  show('fin');
  exitLock();
  $('fin').scrollTop = 0;
}

/** "Rejouer": new seed, same session; after the form of the reopening, a new session (§11.5). */
function replay() {
  if (screen !== 'fin' && screen !== 'reouverture') return;
  if (reopened) { games = []; reopened = false; }
  freshGame();
  record = sessionText.createRecord(sim.seed);
  games.push(record);
  save();
  play();
}

const form = createForm($('form'), data, sessionText, { onAnswer: save, onReplay: replay });

// ---- Screens and keys.
screens.accueil.addEventListener('click', start);
screens.pause.addEventListener('click', (e) => { if (screen === 'pause' && !e.target.closest('#pause-stop')) play(); });
$('pause-stop').addEventListener('click', askStop);
$('stop-yes').addEventListener('click', confirmStop);
$('stop-no').addEventListener('click', cancelStop);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (screen === 'jeu' || screen === 'pause') {
    if (e.code === 'KeyX') { e.preventDefault(); askStop(); } else if (screen === 'jeu' && e.code === 'Escape' && lockMode === 'free') pause();
  } else if (screen === 'arret') {
    if (e.code === 'KeyO') { e.preventDefault(); confirmStop(); } else if (e.code === 'KeyN' || e.code === 'Escape') { e.preventDefault(); cancelStop(); }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'jeu') pause(); else { memo(); save(); } } });
addEventListener('blur', () => { if (screen === 'jeu' && !manual) pause(); });
addEventListener('pagehide', () => { memo(); save(); });
addEventListener('resize', () => view.resize());

// ---- Frame loop: fixed-step simulation, interpolated camera, HUD.
function tickOnce() {
  prevX = sim.state.player.x; prevY = sim.state.player.y;
  sim.step(bot ? bot() : input.tick());
}

function afterTicks() {
  if (sim.state.outcome && (screen === 'jeu' || screen === 'pause' || screen === 'arret')) { end(); return; }
  const mark = Math.floor(sim.state.t / memoS);
  if (mark !== memoMark) { memoMark = mark; memo(); save(); } // every memo_periode of game time (§11.5)
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  if (screen === 'jeu' && !manual) {
    const n = stepper.advance(dt, speed);
    for (let i = 0; i < n && !sim.state.outcome; i++) tickOnce();
    if (n > 0) afterTicks();
  }
  const st = sim.state, p = st.player;
  const a = screen === 'jeu' && !manual && !st.outcome ? stepper.alpha : 1;
  pose.x = prevX + (p.x - prevX) * a;
  pose.y = prevY + (p.y - prevY) * a;
  pose.yaw = bot ? p.yaw : input.yaw;
  pose.pitch = input.pitch;
  if (lookTarget) { pose.yaw = Math.atan2(-(lookTarget.x - pose.x), lookTarget.y - pose.y); pose.pitch = lookTarget.pitch; } // test captures only
  pose.runHeld = screen === 'jeu' && input.runHeld;
  view.draw(st, pose, dt);
  if (st.tick !== guideTick) { guideTick = st.tick; guide(st, g); hud.update(g, invites.active(st)); }
  hud.placeMarker(g.marker, view.project, pose.x, pose.y);
  hud.placeAnswer(g.arrow, pose.x, pose.y, pose.yaw);
  const target = st.weather.gust ? (data.exposures[p.exposure].gusts ? 1 : 0.3) : 0;
  veil += (target - veil) * Math.min(1, dt / 0.2);
  hud.setVeil(veil);
  if (screen !== 'jeu' || st.t < 8) view.warm(); // grids of the other states, prepared off the critical moments
  requestAnimationFrame(frame);
}

// ---- Start: a game left open when the page was closed comes back as its form (§11.5, cases 3 and 5).
newGame();
view.compile();
const stored = store.load();
if (stored && stored.pending) {
  games = stored.games;
  record = games[games.length - 1];
  reopened = true;
  $('card').hidden = true;
  $('reopen').hidden = false;
  form.open(record, games);
  show('reouverture');
} else show('accueil');
requestAnimationFrame(frame);

// ---- Test hooks: only with ?test=1 (they drive the same simulation through the same step()).
if (testMode) {
  const snapshot = () => {
    const st = sim.state, p = st.player, v = st.victim;
    return {
      seed: st.seed, tick: st.tick, t: st.t, stage: st.stage, outcome: st.outcome, cause: st.cause, heat: st.heat, victimTime: st.victimTime,
      back: st.back, thermos: st.thermos, light: st.light, falls: st.falls, side: st.side,
      player: { x: p.x, y: p.y, yaw: p.yaw, exposure: p.exposure, running: p.running },
      victim: { x: v.x, y: v.y, seen: v.seen, cleared: v.cleared },
      bridge: { intact: st.bridge.intact }, weather: { level: st.weather.level, gust: st.weather.gust, traceOpacity: st.weather.traceOpacity },
      action: { kind: st.action.kind }, call: { count: st.call.count },
      camera: { yaw: pose.yaw, pitch: pose.pitch },
    };
  };
  window.__b1 = {
    build: typeof __GAME_BUILD__ === 'string' ? __GAME_BUILD__ : 'dev',
    get seed() { return sim.seed; },
    data, PROFILES, createSim, createBot, runBot, summarize,
    /** Plays one bot game in the page and returns its summary. */
    play(profile, s) { const x = createSim(data, { seed: s }); runBot(x, profile); return summarize(x); },
    /** Full telemetry (journal and samples) of one bot game, as JSON text (Node/Chromium parity, criterion A3). */
    telemetryOf(profile, s) { const x = createSim(data, { seed: s }); runBot(x, profile); return JSON.stringify(x.telemetry()); },
    screen: () => screen,
    state: snapshot,
    guide: () => ({ objective: g.objective, counter: g.counter, action: g.action, heat: g.heat, marker: g.marker ? { ...g.marker } : null, arrow: g.arrow ? { ...g.arrow } : null }),
    invites: () => invites.active(sim.state).slice(),
    setBot(profile) { botProfile = profile || null; bot = botProfile ? createBot(sim, botProfile) : null; if (!bot) input.yaw = sim.state.player.yaw; },
    setManual(b) { manual = !!b; },
    setSpeed(n) { speed = n; },
    /** Steps n ticks (bot or keyboard input), then what the frame loop does after ticks (memo, end). Returns the tick. */
    advance(n) {
      for (let i = 0; i < n && !sim.state.outcome; i++) tickOnce();
      afterTicks();
      return sim.state.tick;
    },
    line: () => form.line,
    session: () => ({ games: JSON.parse(JSON.stringify(games)), pending: games.length > 0 && !isAnswered(games[games.length - 1]), reopened }),
    lock: () => ({ mode: lockMode, everLocked }),
    info: () => ({ ...view.info(), ground: view.terrainHeight(pose.x, pose.y) }),
    errors: () => errors.slice(),
    /** Render only: the camera keeps looking at (x, y) until lookAt(null), whoever drives the player. */
    lookAt(x, y, pitch = -0.12) { lookTarget = x === null || x === undefined ? null : { x, y, pitch }; },
  };
}
