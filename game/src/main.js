// PROVISIONAL browser entry point (T-046). The B1 simulation core has no view yet: the playable prototype (view, HUD,
// guidance, end form, local storage) is T-047, which rewrites this file (B1_SPEC §15). This page only names the game,
// draws a seed outside the simulation (case 18) and, with ?test=1 only, exposes the pure core to the browser test
// (tests/e2e/b1-core.cjs: same results in the bundle as under Node).
import { loadData, text } from './data/load.js';
import { createSim } from './sim/sim.js';
import { createBot, runBot, PROFILES } from './sim/bot.js';
import { summarize } from './sim/telemetry.js';
import { pickSeed, parseQuery } from './sim/seed.js';

const data = loadData();
const seed = pickSeed(data, location.search, Math.random);
document.getElementById('title').textContent = text(data, 'accueil_titre');
document.getElementById('seed').textContent = String(seed);

if (parseQuery(location.search).test === '1') {
  window.__b1 = {
    build: typeof __GAME_BUILD__ === 'string' ? __GAME_BUILD__ : 'dev',
    seed, data, PROFILES, createSim, createBot, runBot, summarize,
    /** Plays one bot game in the page and returns its summary. */
    play(profile, s) { const sim = createSim(data, { seed: s }); runBot(sim, profile); return summarize(sim); },
  };
}
