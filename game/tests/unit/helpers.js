import { loadData } from '../../src/data/load.js';
import { createSim, NEUTRAL_INPUT } from '../../src/sim/sim.js';

export const data = loadData();
export const newSim = (seed = 1, d = data) => createSim(d, { seed });
/** One tick input (neutral by default). */
export const inp = (over = {}) => ({ ...NEUTRAL_INPUT, ...over });
/** Runs n ticks of a constant input (stops at the end of the game). */
export function run(sim, n, input = NEUTRAL_INPUT) { for (let i = 0; i < n && !sim.state.outcome; i++) sim.step(input); return sim.state; }
/** Teleports the player (test-only: writes the state the sim owns). */
export function place(sim, x, y) { sim.state.player.x = x; sim.state.player.y = y; }
/** Yaw that faces (x, y) from the player (forward = (-sin yaw, cos yaw)). */
export const yawTo = (sim, x, y) => Math.atan2(-(x - sim.state.player.x), y - sim.state.player.y);
/** Walks (or runs) straight to (x, y) until within `stop` metres (or maxTicks). Returns the number of ticks. */
export function walkTo(sim, x, y, { run: running = false, stop = 0.05, maxTicks = 20000 } = {}) {
  let n = 0;
  while (n < maxTicks && !sim.state.outcome && Math.hypot(x - sim.state.player.x, y - sim.state.player.y) > stop) {
    sim.step(inp({ moveF: 1, yaw: yawTo(sim, x, y), run: running })); n++;
  }
  return n;
}
/** Journal events of a type (and sub-type). */
export const eventsOf = (sim, type, sub) => sim.events.filter((e) => e.type === type && (sub === undefined || e.sub === sub));
/** Leads a fresh game to the thermos choice: the player is put next to the hiker (test shortcut), sees him and digs him out. */
export function reachHiker(sim) {
  const v = sim.state.victim;
  place(sim, v.x, v.y - 2);
  sim.step(inp());
  sim.step(inp({ act: true }));
  run(sim, Math.round(data.rules.degager_duree * sim.env.hz));
  return sim.state;
}
