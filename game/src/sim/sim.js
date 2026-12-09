// Pure fixed-step simulation of the B1 trial, DERNIÈRE POSITION CONNUE (docs/design/B1_SPEC.md), at 30 Hz.
// No three.js, no DOM, no wall clock, no Math.random. One call to step(input) advances exactly one tick; rendering never
// influences the result. Every rule value comes from the seven b1_*.csv tables (src/data/load.js).
import { rule, exposure } from '../data/load.js';
import { createEnv } from './env.js';
import { createWorld } from './world.js';
import { createWeather } from './weather.js';
import { drawSetup, createRescue } from './rescue.js';
import { hypot, round4, sin, cos, sq } from './util.js';

/**
 * Input of one tick. moveF/moveR in [-1, 1] (forward/right, relative to yaw); yaw in radians, 0 = north (+y), positive
 * towards the west (three.js camera rotation.y with z = -y); act (E), call (Space) and thermos (1 or 2) are presses of this
 * tick (edges, produced by the input layer); run is the held Shift key.
 */
export const NEUTRAL_INPUT = Object.freeze({ moveF: 0, moveR: 0, yaw: null, run: false, act: false, call: false, thermos: 0 });

/** Journal events that count for the dead time (B1_SPEC §7.1); `terrain` leaves out the weather (gusts and levels). */
export function isGameEvent(e, terrain = false) {
  switch (e.type) {
    case 'decision': case 'indice': case 'repere': case 'danger': case 'decouverte': return true;
    case 'meteo': return !terrain;
    case 'appel': return e.sub === 'reponse';
    default: return false;
  }
}

export function createSim(data, opts = {}) {
  const setup = drawSetup(data, opts.seed);
  const seed = setup.seed;
  const env = createEnv(data);
  const { hz, dt } = env;
  const R = (id) => rule(data, id);
  const world = createWorld(data, setup.side);
  const weather = createWeather(data);
  const heat0 = R('chaleur_depart'), C = R('chaleur_perte_mult'), runMult = R('mult_course'), callCost = R('cout_appel');
  const fallSolo = R('chute_perte_seul') / 100, fallDuo = R('chute_perte_duo') / 100, thermosHeat = R('thermos_chaleur');
  const vBase = R('randonneur_perte_base'), fallDuoV = R('chute_duo_randonneur'), thermosV = R('thermos_randonneur');
  const floorT = R('plancher_jusqua'), floorH = R('plancher_chaleur'), floorV = R('plancher_randonneur');
  const arrival2 = sq(R('refuge_rayon_arrivee')), pushDelay = R('borne_message_delai');
  const refuge = world.nodes.R;
  const exposures = data.exposures;
  for (const s of world.segments) exposure(data, s.exposure);
  exposure(data, 'normal'); // the bowl, the places and the bottom of the ravine (§2.2, §6.3)
  const listeners = [];
  const listenerErrors = [];
  const MAX_LISTENER_ERRORS = 50;
  const moveOut = { x: 0, y: 0, blocked: false }; // reused by the soft wall (no allocation in the loop)

  let st, events, samples, prevRun;

  const log = (type, extra) => {
    const e = extra ? { t: round4(st.t), type, ...extra } : { t: round4(st.t), type };
    events.push(e);
    for (const fn of listeners.slice()) {
      try { fn({ ...e }); } catch (err) {
        const rec = { t: e.t, event: type, message: String((err && err.message) || err) };
        if (listenerErrors.length < MAX_LISTENER_ERRORS) listenerErrors.push(rec);
        if (typeof opts.onListenerError === 'function') { try { opts.onListenerError(err, rec); } catch { /* the reporter must not break the step either */ } }
      }
    }
  };
  const rescue = createRescue({ data, world, hz, log, bridgeRnd: setup.bridgeRnd });

  // One simulation plays one game: "Rejouer" (T-047) creates a new simulation with a new seed.
  function init() {
    st = {
      seed, tick: 0, t: 0, outcome: null, cause: null,
      side: setup.side, bonnetDir: setup.bonnetDir, victimTime0: setup.victimTime0,
      heat: heat0, heatMax: heat0, victimTime: setup.victimTime0,
      stage: 1, back: false, thermos: null, thermosAt: null, seenAt: null,
      player: { x: refuge.x, y: refuge.y, yaw: 0, moving: false, running: false, exposure: 'normal', segment: null, route: '', pushS: 0 },
      victim: { x: setup.victim.x, y: setup.victim.y, seen: false, cleared: false, following: false },
      weather: { level: 0, gust: false, gustUntil: -1, nextGust: weather.stormStart + weather.drawGap(setup.worldRnd), gusts: 0, traceOpacity: 1 },
      choices: { 1: null, 3: null, 5: null, '6a': null, '6b': null },
      floor: { heatSteps: 0, victimSteps: 0, heatOn: false, victimOn: false },
      distance: 0, distanceRun: 0,
    };
    rescue.initState(st);
    events = []; samples = []; prevRun = false;
    updateExposure();
    sample();
  }

  function sample() {
    const p = st.player;
    samples.push({ t: round4(st.t), x: round4(p.x), y: round4(p.y), exposure: p.exposure, heat: round4(st.heat), victim: round4(st.victimTime), level: st.weather.level + 1, stage: st.stage });
  }

  function end(outcome, cause) {
    st.outcome = outcome; st.cause = cause;
    log('fin', { outcome, cause });
    sample();
  }

  function updateWeather() {
    const w = st.weather, t = st.t;
    const lvl = weather.levelAt(t);
    if (lvl !== w.level) { w.level = lvl; log('meteo', { sub: 'palier', level: lvl + 1 }); }
    while (t >= w.nextGust) {
      w.gusts++; w.gustUntil = w.nextGust + weather.gustS;
      w.nextGust += weather.drawGap(setup.worldRnd);
      log('meteo', { sub: 'rafale' });
    }
    w.gust = t < w.gustUntil;
    w.traceOpacity = weather.traceOpacity(t);
  }

  function updateExposure() {
    const p = st.player;
    const before = p.exposure;
    const seg = st.ravine.active ? null : world.nearestSegment(p.x, p.y, st.back, st.bridge.intact);
    p.segment = seg ? seg.id : null;
    p.route = seg ? seg.route : '';
    p.exposure = seg ? seg.exposure : 'normal';
    if (p.exposure === 'expose' && before !== 'expose') log('danger', { sub: 'vent', segment: p.segment });
  }

  /** Soft wall (B1_SPEC §2.2, case 14): time spent pushing against a limit, "bord" once after borne_message_delai. */
  function pushAgainst(blocked) {
    const p = st.player;
    if (blocked) {
      const before = p.pushS;
      p.pushS += dt;
      if (before < pushDelay && p.pushS >= pushDelay) log('bord');
    } else p.pushS = 0;
  }

  /** Step part (1): movement (soft wall, bridge, bottom of the ravine). Returns the fall of the step ('' | 'solo' | 'duo'). */
  function move(input) {
    const p = st.player;
    let f = input.moveF || 0, r = input.moveR || 0;
    const len = hypot(f, r);
    if (len > 1) { f /= len; r /= len; }
    p.moving = len > 0;
    p.running = false;
    if (!p.moving) { p.pushS = 0; return ''; }
    const sy = sin(p.yaw), cy = cos(p.yaw);
    const mx = -sy * f + cy * r, my = cy * f + sy * r; // forward (-sin yaw, cos yaw), right (cos yaw, sin yaw)
    if (st.ravine.active) { // no running in the ravine (§6.3): walking pace, or the duo's; its sides are the soft wall
      st.distance += rescue.moveInRavine(st, mx, my, st.back ? env.speeds.duo : env.speeds.walk, dt);
      pushAgainst(st.ravine.blocked);
      return '';
    }
    p.running = !!input.run && !st.back;
    const speed = st.back ? env.speeds.duo : p.running ? env.speeds.run : env.speeds.walk;
    const dx = mx * speed * dt, dy = my * speed * dt;
    const intact = st.bridge.intact;
    // Bridge gone: a step from a bank into its band goes down the gully. From the rock crossing's corridor (already in the
    // ravine band), the edge of the gully is the soft wall: world.slide below (T-048, review B1).
    if (!intact && !world.inBand(p.y) && world.inBridgeBand(p.x + dx, p.y + dy) && !world.walkable(p.x + dx, p.y + dy, st.back, false)) {
      rescue.enterRavine(st, rescue.bankOf(st), rescue.bankOf(st) === 'Q' ? 'P' : 'Q', 0);
      p.pushS = 0;
      return '';
    }
    const x0 = p.x, y0 = p.y;
    world.slide(x0, y0, dx, dy, st.back, intact, moveOut);
    p.x = moveOut.x; p.y = moveOut.y;
    const moved = hypot(p.x - x0, p.y - y0);
    st.distance += moved;
    if (p.running) st.distanceRun += moved;
    pushAgainst(moveOut.blocked);
    return rescue.bridgeAfterMove(st, y0);
  }

  function step(input = NEUTRAL_INPUT) {
    if (st.outcome) return false;
    st.tick++;
    st.t = st.tick / hz;
    const p = st.player;
    updateWeather();

    // (1) Inputs and movement, or the action in progress (the player is still during a call or while digging out).
    if (typeof input.yaw === 'number' && Number.isFinite(input.yaw)) p.yaw = input.yaw;
    let pending = '', fall = '';
    if (st.action.kind) {
      p.moving = false; p.running = false; p.pushS = 0;
      if (st.tick >= st.action.endTick) rescue.resolveAction(st);
    } else {
      pending = rescue.presses(st, input);
      if (pending === 'thermos_lui' || pending === 'thermos_vous') rescue.takeThermos(st, pending === 'thermos_lui' ? 'lui' : 'vous');
      if (st.action.kind) { p.moving = false; p.running = false; p.pushS = 0; } else fall = move(input);
    }
    if (input.run && !prevRun && st.back) log('course_duo'); // "Il ne peut pas courir" once per press (case 16)
    prevRun = !!input.run;
    updateExposure();
    if (st.back) { st.victim.x = p.x; st.victim.y = p.y; } // he follows in your steps, at your pace (§6.6)
    rescue.afterMove(st);

    // (2) Continuous losses.
    const ex = exposures[p.exposure];
    let m = weather.levels[st.weather.level].heatMult;
    if (p.running) m *= runMult;
    if (st.weather.gust && ex.gusts) m *= weather.gustMult;
    st.heat -= ex.heatLoss * m * C * dt;
    st.victimTime -= vBase * (st.back ? ex.duoMult : 1) * dt;

    // (3) Punctual losses and gains: call, fall, thermos.
    if (pending === 'call') st.heat -= callCost * C;
    if (fall) {
      st.heat *= 1 - (fall === 'duo' ? fallDuo : fallSolo) * C; // proportional: a fall never kills by itself
      if (fall === 'duo') st.victimTime -= fallDuoV;
    }
    if (pending === 'thermos_lui') st.victimTime += thermosV;
    else if (pending === 'thermos_vous') st.heat = Math.min(heat0, st.heat + thermosHeat);

    // (4) Floor before plancher_jusqua (§3.3), logged at each start of use.
    const fl = st.floor;
    if (st.t < floorT) {
      const h = st.heat < floorH, v = st.victimTime < floorV;
      if (h) { st.heat = floorH; fl.heatSteps++; if (!fl.heatOn) log('plancher', { which: 'chaleur' }); }
      if (v) { st.victimTime = floorV; fl.victimSteps++; if (!fl.victimOn) log('plancher', { which: 'randonneur' }); }
      fl.heatOn = h; fl.victimOn = v;
    } else { fl.heatOn = false; fl.victimOn = false; }

    if (st.tick % hz === 0) sample(); // one sample per second of play (§14)

    // (5) End of the game, in this order: cold, too late, victory (§6.7).
    if (st.heat <= 0) end('defeat', 'cold');
    else if (st.victimTime <= 0) end('defeat', 'too_late');
    else if (st.back && sq(p.x - refuge.x) + sq(p.y - refuge.y) <= arrival2) end('victory', null);
    return true;
  }

  init();
  return {
    world, env, weather, data, seed,
    /** Subscribes to every journal event. Returns the unsubscribe function. */
    subscribe(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    /** Errors thrown by listeners (kept apart from the deterministic journal; capped at 50). */
    get listenerErrors() { return listenerErrors; },
    get state() { return st; },
    get events() { return events; },
    step,
    /** Voluntary stop, confirmed by the player (X then O): the game ends now, outcome "stopped" (§6.7, §9.5). */
    quit() { if (!st.outcome) end('stopped', null); },
    telemetry() {
      return JSON.parse(JSON.stringify({ version: 1, seed, hz, outcome: st.outcome, cause: st.cause, events, samples }));
    },
  };
}
