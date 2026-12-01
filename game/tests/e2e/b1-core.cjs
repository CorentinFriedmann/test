// Browser scenario of T-046 on the built file dist/derniere-position-b1.html (provisional page: the simulation core only;
// the playable prototype and its scenarios are T-047). Checks: single self-contained file under the weight limit, no network,
// no dialog, no console error, test hooks hidden without ?test=1, seed never taken from ?seed= without ?test=1 (case 18),
// and the same bot results in the bundle as under Node (the core runs unchanged in Chromium).
// Usage: node tests/e2e/b1-core.cjs (after npm run build).
const { chromium, check, results, watch, base, file, root } = require('./harness.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

(async () => {
  // ---- 1. The file itself ----
  const html = fs.readFileSync(file, 'utf8');
  const size = fs.statSync(file).size;
  check('derniere-position-b1.html is at most 1.5 MiB (single weight limit, docs/tech/BUDGETS.md)', size <= 1.5 * 1048576, `${(size / 1024).toFixed(0)} KiB`);
  check('File is self-contained: no external script, stylesheet, image or url()', !/<script[^>]+src=|<link[^>]+href=|<img[^>]+src=|@import|url\(\s*['"]?https?:/i.test(html));
  check('No alert, confirm or prompt call in the game sources', !fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.includes('generated')).some((f) => /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(fs.readFileSync(path.join(root, 'src', f), 'utf8'))));
  check('No trace of ESTRAN in the built file', !/estran|la Laisse|marée/i.test(html));

  // Reference results computed under Node with the same sources (one game per profile).
  const ref = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { loadData } from './src/data/load.js';
    import { createSim } from './src/sim/sim.js';
    import { runBot } from './src/sim/bot.js';
    import { summarize } from './src/sim/telemetry.js';
    const data = loadData(), out = {};
    for (const [p, s] of [['prudent', 7], ['imprudent', 7], ['passif', 7], ['prudent', 1059]]) { const sim = createSim(data, { seed: s }); runBot(sim, p); out[p + s] = summarize(sim); }
    console.log(JSON.stringify(out));`], { cwd: root, encoding: 'utf8' }));

  const browser = await chromium.launch();
  try {
    // ---- 2. Published page: hooks hidden, ?seed ignored, no network, no dialog, no error ----
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const w = watch(page);
      await page.goto(base + '?seed=12345');
      await page.waitForFunction(() => document.getElementById('seed').textContent !== '');
      check('Hooks hidden by default: window.__b1 is undefined without ?test=1', await page.evaluate(() => typeof window.__b1 === 'undefined'));
      const title = await page.textContent('#title');
      check('Page shows the title of b1_textes.csv (accueil_titre)', title === 'DERNIÈRE POSITION CONNUE', title);
      const seed = Number(await page.textContent('#seed'));
      check('Case 18: ?seed= without ?test=1 is ignored, the seed is drawn in [graine_min, graine_max]', seed !== 12345 && seed >= 10000 && seed <= 99999, String(seed));
      check('No console error or warning, no page error', w.problems.length === 0, w.problems.join(' | '));
      check('No network request', w.requests.length === 0, w.requests.join(' | '));
      check('No dialog', w.dialogs.length === 0, w.dialogs.join(','));
      await page.close();
    }
    // ---- 3. Test page: the core in the bundle gives the same games as under Node ----
    {
      const page = await browser.newPage();
      const w = watch(page);
      await page.goto(base + '?test=1&seed=4242');
      await page.waitForFunction(() => window.__b1);
      check('?test=1&seed=N: the seed of the URL is used for tests', (await page.evaluate(() => window.__b1.seed)) === 4242);
      check('Three bot profiles only, in the page', JSON.stringify(await page.evaluate(() => window.__b1.PROFILES)) === JSON.stringify(['prudent', 'imprudent', 'passif']));
      const got = await page.evaluate(() => {
        const out = {};
        for (const [p, s] of [['prudent', 7], ['imprudent', 7], ['passif', 7], ['prudent', 1059]]) out[p + s] = window.__b1.play(p, s);
        return out;
      });
      for (const k of Object.keys(ref)) {
        check(`Parity bundle / Node: ${k} gives the same summary (outcome, minute, choices, dead times, distance)`, JSON.stringify(got[k]) === JSON.stringify(ref[k]), `${got[k].outcome} ${got[k].t.toFixed(2)} s`);
      }
      check('No console error or warning on the test page', w.problems.length === 0, w.problems.join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
