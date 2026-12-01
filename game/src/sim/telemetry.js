// Reading of the journal of one B1 game (B1_SPEC §7.1, §14): dead time and summary. Pure; used by the tests, the bot
// report and, later, the end form (minute, stage, outcome). Nothing is ever sent anywhere.
import { isGameEvent } from './sim.js';

/**
 * Longest interval without a game event (§7.1), from `from` (default: the start of the game) to the end `tEnd`.
 * terrain: gusts and level changes left out ("hors rafales et paliers").
 */
export function deadTime(events, tEnd, { terrain = false, from = 0 } = {}) {
  let prev = from, worst = 0;
  for (const e of events) {
    if (e.t < from || !isGameEvent(e, terrain)) continue;
    if (e.t - prev > worst) worst = e.t - prev;
    prev = e.t;
  }
  return Math.max(worst, tEnd - prev);
}

/** Summary of a finished (or stopped) game: what the bot report and the tests read. */
export function summarize(sim) {
  const st = sim.state, ev = sim.events;
  return {
    seed: st.seed, outcome: st.outcome, cause: st.cause, t: st.t, stage: st.stage,
    choices: { ...st.choices }, falls: st.falls, calls: st.call.count, unanswered: st.call.unanswered,
    heat: st.heat, victimTime: st.victimTime, victimTime0: st.victimTime0, seen: st.victim.seen, thermosAt: st.thermosAt,
    deadTime: deadTime(ev, st.t),
    deadTimeTerrain: deadTime(ev, st.t, { terrain: true }),
    deadTimeBack: st.thermosAt === null ? null : deadTime(ev, st.t, { terrain: true, from: st.thermosAt }),
    floorUsed: st.floor.heatSteps + st.floor.victimSteps > 0,
    distance: st.distance, distanceRun: st.distanceRun,
  };
}
