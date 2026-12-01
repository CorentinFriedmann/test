// The three test bots of B1 (B1_SPEC §12), and no other: prudent, imprudent, passif. They measure difficulty and pace,
// not fun. Pure and deterministic: they read the simulation state and return one input per tick (the same sim.step() as
// the keyboard). They know the map (as the player who sees the marker and the terrain), never the hiker's position before
// he answers a call or is seen. They go from place to place along the segments of b1_troncons.csv and aim at the next place
// once within capture_rayon of the current one (K4); in the bowl they go straight to the points of §12.2 and §12.3.
import { rule, botParam } from '../data/load.js';
import { createPlanner, DECISIONS, OPTIONS } from './planner.js';
import { atan2, sin, cos, hypot, sq } from './util.js';

export const PROFILES = Object.freeze(['prudent', 'imprudent', 'passif']);

const ARRIVE_EPS = 1e-6; // numerical tolerance (m) of the "exact arrival" at a point; not a game rule
const yawTo = (dx, dy) => atan2(-dx, dy); // forward = (-sin yaw, cos yaw)

export function createBot(sim, profile) {
  if (!PROFILES.includes(profile)) throw new Error(`createBot: unknown profile "${profile}" (three profiles only: ${PROFILES.join(', ')})`);
  const { data, world, weather, env } = sim;
  const planner = createPlanner(data, world, weather);
  const routes = planner.routes;
  const N = world.nodes;
  const P = (id) => botParam(data, profile, id);
  const capture = P('capture_rayon');
  const clearR = rule(data, 'degager_portee');
  const segmentExposure = (a, b) => {
    for (const s of world.segments) if ((s.from === a && s.to === b) || (s.from === b && s.to === a)) return s.exposure;
    return null;
  };
  const plan = {};
  for (const k of DECISIONS) plan[k] = OPTIONS[k][0];
  const input = { moveF: 0, moveR: 0, yaw: 0, run: false, act: false, call: false, thermos: 0 };
  const tasks = [];
  let ti = 0, last = 'R', knows = false;

  const st = () => sim.state;
  const speedFor = (run) => (st().back ? env.speeds.duo : run ? env.speeds.run : env.speeds.walk);
  const targets = (names) => names.slice(1); // a route is listed from the place where the bot already is
  const route = (names) => ({ kind: 'route', nodes: targets(names), i: -1, run: false });

  function decideRun(from, to) {
    const s = st();
    if (s.back) return false;
    if (profile === 'imprudent') return true;
    if (profile === 'passif') return false;
    const ex = from ? segmentExposure(from, to) : null;
    return planner.shouldRun(s.heat, s.victimTime, s.t, ex || 'normal', false);
  }

  function steer(tx, ty, run, scale = 1) {
    const p = st().player;
    input.yaw = yawTo(tx - p.x, ty - p.y);
    input.moveF = scale;
    input.run = run;
  }

  function decide(key) {
    const s = st();
    let c = OPTIONS[key][0];
    if (profile === 'prudent') {
      c = planner.choose(key, {
        t: s.t, heat: s.heat, victimTime: s.victimTime, victimTime0: s.victimTime0, back: s.back, x: s.player.x, y: s.player.y,
        found: s.thermosAt !== null || s.victim.seen, bridgeIntact: s.bridge.intact, plan,
      });
    }
    plan[key] = c;
    return c;
  }

  // Script of a game, built at each decision (§12.2, §12.3; the model's `jouer`).
  function afterStart() {
    const c1 = decide('1');
    const k = routes.trail.indexOf('K');
    const list = [route(routes.out[c1]), route(routes.trail.slice(0, k + 1))];
    // The passive bot always takes the left (west) trace at the fork, comes back from the rock, then the other trace.
    if (profile === 'passif' && world.side === 1) list.push(route(routes.falseTrail), route(routes.falseTrail.slice().reverse()));
    list.push(route(routes.trail.slice(k)), { kind: 'decide', key: '3' });
    return list;
  }

  function afterBridgeChoice() {
    const c3 = decide('3');
    const crossing = c3 === 'pont' ? routes.bridge : routes.rocks;
    return [route(crossing), profile === 'passif' ? sweepTask() : searchTask(), { kind: 'victim' }, { kind: 'clear' }, { kind: 'decide', key: '5' }];
  }

  function afterThermosChoice() {
    decide('5');
    return [{ kind: 'thermos' }, { kind: 'decide', key: '6a' }];
  }

  function afterRavineChoice() {
    const c6a = decide('6a');
    const crossing = (c6a === 'pont' ? routes.bridge : routes.rocks).slice().reverse();
    return [{ kind: 'route', nodes: ['L'], i: -1, run: false }, route(crossing), route(routes.descent), { kind: 'decide', key: '6b' }];
  }

  function afterFlagChoice() {
    const c6b = decide('6b');
    return [route(routes.back[c6b])];
  }

  const DECIDE = { 1: afterStart, 3: afterBridgeChoice, 5: afterThermosChoice, '6a': afterRavineChoice, '6b': afterFlagChoice };

  function searchTask() {
    const first = profile === 'prudent' ? P('appel_premier') : 0; // the reckless bot calls at the bonnet
    return { kind: 'search', phase: first > 0 ? 'approach' : 'call', first, step: P('appel_pas'), tx: 0, ty: 0, started: false, unanswered: 0 };
  }

  function sweepTask() {
    const L = N.L, half = P('balayage_demi_largeur'), pts = [];
    for (let i = 1; i <= 4; i++) {
      const dy = P(`balayage_ligne_${i}`);
      // East-west lines from x(L) - half to x(L) + half, limited to the walkable bowl (B1_SPEC §2.2) and the map.
      const chord = Math.sqrt(Math.max(0, sq(world.combe.r) - sq(dy)));
      const lo = Math.max(L.x - half, L.x - chord, world.rect.xMin), hi = Math.min(L.x + half, L.x + chord, world.rect.xMax);
      const xs = i % 2 === 1 ? [lo, hi] : [hi, lo];
      for (const x of xs) pts.push({ x, y: L.y + dy });
    }
    return { kind: 'sweep', pts, i: 0 };
  }

  /** Goes straight to (tx, ty), landing exactly on it. Returns true when there. */
  function goTo(tx, ty, run) {
    const p = st().player, d = hypot(tx - p.x, ty - p.y);
    if (d <= ARRIVE_EPS) return true;
    steer(tx, ty, run, Math.min(1, d / (speedFor(run) * env.dt)));
    return false;
  }

  /** One task for this tick: writes the input and returns true when the task is over (the next one starts at once). */
  function run(task) {
    const s = st(), p = s.player;
    switch (task.kind) {
      case 'route': {
        if (task.i < 0) { task.i = 0; task.run = decideRun(last, task.nodes[0]); }
        let tgt = N[task.nodes[task.i]];
        while (hypot(tgt.x - p.x, tgt.y - p.y) <= capture) {
          last = task.nodes[task.i];
          task.i++;
          if (task.i >= task.nodes.length) return true;
          tgt = N[task.nodes[task.i]];
          task.run = decideRun(last, task.nodes[task.i]);
        }
        // The careful bot's decision is taken per segment (as the design model), and also holds on the ground under its feet
        // ("sur ce terrain", §12.2): it never runs in the corner of an exposed segment it is leaving.
        const runHere = task.run && (profile !== 'prudent' || planner.shouldRun(s.heat, s.victimTime, s.t, p.exposure, s.back));
        steer(tgt.x, tgt.y, runHere);
        return false;
      }
      case 'decide':
        tasks.splice(ti + 1, 0, ...DECIDE[task.key]());
        return true;
      case 'search': {
        if (s.victim.seen) knows = true;
        if (knows) return true;
        const run = profile === 'imprudent';
        const capX = sin(s.bonnetDir), capY = cos(s.bonnetDir); // direction shown by the bonnet (§6.4)
        if (task.phase === 'approach') {
          if (!task.started) { task.started = true; task.tx = N.L.x + capX * task.first; task.ty = N.L.y + capY * task.first; }
          if (goTo(task.tx, task.ty, run)) { task.phase = 'call'; task.started = false; }
          return false;
        }
        if (task.phase === 'call') {
          if (!task.started) { task.started = true; task.unanswered = s.call.unanswered; input.call = true; return false; }
          if (s.action.kind === 'call') return false;
          task.started = false;
          if (s.call.unanswered === task.unanswered) { knows = true; return true; } // he answered
          task.phase = 'advance';
        }
        if (task.phase === 'advance') {
          if (!task.started) { task.started = true; task.tx = p.x + capX * task.step; task.ty = p.y + capY * task.step; }
          if (goTo(task.tx, task.ty, run)) { task.phase = 'call'; task.started = false; }
          return false;
        }
        return false;
      }
      case 'sweep': {
        if (s.victim.seen) { knows = true; return true; }
        const pt = task.pts[task.i];
        if (goTo(pt.x, pt.y, false)) {
          task.i++;
          if (task.i >= task.pts.length) { task.pts = task.pts.slice().reverse(); task.i = 0; }
        }
        return false;
      }
      case 'victim': {
        const v = s.victim, need = hypot(v.x - p.x, v.y - p.y) - clearR;
        if (need <= 0) return true;
        const runV = profile === 'imprudent';
        steer(v.x, v.y, runV, Math.min(1, (need + ARRIVE_EPS) / (speedFor(runV) * env.dt)));
        return false;
      }
      case 'clear':
        if (s.victim.cleared) return true;
        if (!s.action.kind) input.act = true;
        return false;
      case 'thermos':
        if (s.thermos) return true;
        input.thermos = plan[5] === 'lui' ? 1 : 2;
        return false;
      default:
        throw new Error(`bot: unknown task ${task.kind}`);
    }
  }

  tasks.push(route(routes.common), { kind: 'decide', key: '1' });

  function botInput() {
    input.moveF = 0; input.moveR = 0; input.run = false; input.act = false; input.call = false; input.thermos = 0;
    input.yaw = st().player.yaw;
    if (st().outcome) return input;
    while (ti < tasks.length && run(tasks[ti])) ti++;
    return input;
  }
  botInput.profile = profile;
  botInput.plan = plan; // the bot's own decisions (the prudent's are the planner's), compared with the observed choices
  return botInput;
}

/** Plays a bot to the end of the game (or maxTicks). Returns the final state. */
export function runBot(sim, profile, maxTicks = Infinity) {
  const bot = createBot(sim, profile);
  for (let i = 0; i < maxTicks && !sim.state.outcome; i++) sim.step(bot());
  return sim.state;
}
