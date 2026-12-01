// Worker of the B1 bot runs (tests/b1/lib.js): plays one profile on a list of seeds and returns the game summaries.
// The data (and the two §7.5 levers T and C, when given) are loaded once per worker.
import { parentPort } from 'node:worker_threads';
import { loadData, withLevers } from '../../src/data/load.js';
import { createSim } from '../../src/sim/sim.js';
import { runBot } from '../../src/sim/bot.js';
import { summarize } from '../../src/sim/telemetry.js';

const base = loadData();
const cache = new Map();
const dataFor = (T, C) => {
  const key = `${T}|${C}`;
  if (!cache.has(key)) cache.set(key, withLevers(base, { T, C }));
  return cache.get(key);
};

parentPort.on('message', ({ id, profile, seeds, T, C }) => {
  try {
    const data = dataFor(T, C);
    const out = seeds.map((seed) => {
      const sim = createSim(data, { seed });
      runBot(sim, profile);
      return summarize(sim);
    });
    parentPort.postMessage({ id, out });
  } catch (err) {
    parentPort.postMessage({ id, error: String((err && err.stack) || err) });
  }
});
