// Browser scenario of the B1 simulation core on the built file dist/derniere-position-b1.html (T-046, updated in T-047 for the
// playable page). Checks: single self-contained file under the weight limit, no network, no dialog, no console error, test
// hooks hidden without ?test=1, seed never taken from ?seed= without ?test=1 (case 18, read in the end form), and the same
// games in the bundle as under Node: the same summary and, criterion A3 of T-047, the same full telemetry (journal and samples,
// compared by a SHA-256 fingerprint of its JSON text).
// The scenarios of the playable prototype are in tests/e2e/b1-game.cjs.
// Usage: node tests/e2e/b1-core.cjs (after npm run build).
const { chromium, check, results, watch, base, file, root } = require('./harness.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
// A performance note of the software GL driver about a pixel read that the game never makes (page closed while a frame is
// shown): the only console message accepted. Any other warning or error fails.
const problems = (w) => w.problems.filter((p) => !/GL Driver Message .*GPU stall due to ReadPixels/.test(p));
const GAMES = [['prudent', 7], ['imprudent', 7], ['passif', 7], ['prudent', 1059]];

(async () => {
  // ---- 1. The file itself ----
  const html = fs.readFileSync(file, 'utf8');
  const size = fs.statSync(file).size;
  check('derniere-position-b1.html is at most 1.5 MiB (single weight limit, docs/tech/BUDGETS.md)', size <= 1.5 * 1048576, `${(size / 1024).toFixed(0)} KiB`);
  check('File is self-contained: no external script, stylesheet, image or url()', !/<script[^>]+src=|<link[^>]+href=|<img[^>]+src=|@import|url\(\s*['"]?https?:/i.test(html));
  check('No alert, confirm or prompt call in the game sources', !fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.includes('generated')).some((f) => /\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(fs.readFileSync(path.join(root, 'src', f), 'utf8'))));
  check('No trace of ESTRAN in the built file', !/estran|la Laisse|marée/i.test(html));

  // Reference results computed under Node with the same sources (one game per profile): summary and full telemetry.
  const ref = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { loadData } from './src/data/load.js';
    import { createSim } from './src/sim/sim.js';
    import { runBot } from './src/sim/bot.js';
    import { summarize } from './src/sim/telemetry.js';
    const data = loadData(), out = {};
    for (const [p, s] of ${JSON.stringify(GAMES)}) {
      const sim = createSim(data, { seed: s }); runBot(sim, p);
      out[p + s] = { summary: summarize(sim), telemetry: JSON.stringify(sim.telemetry()) };
    }
    console.log(JSON.stringify(out));`], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1048576 }));

  const browser = await chromium.launch();
  try {
    // ---- 2. Published page: hooks hidden, ?seed ignored (read in the end form), no network, no dialog, no error ----
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      const w = watch(page);
      await page.goto(base + '?seed=12345');
      await page.waitForSelector('#accueil.on');
      check('Hooks hidden by default: window.__b1 is undefined without ?test=1', await page.evaluate(() => typeof window.__b1 === 'undefined'));
      const title = await page.textContent('#accueil h1');
      check('Page shows the title of b1_textes.csv (accueil_titre)', title === 'DERNIÈRE POSITION CONNUE', title);
      await page.click('#start');
      await page.keyboard.press('KeyX');
      await page.keyboard.press('KeyO');
      await page.waitForSelector('#fin.on');
      const fields = await page.textContent('#form-fields');
      const seed = Number((fields.match(/Graine (\d+)$/) || [])[1]);
      check('Case 18: ?seed= without ?test=1 is ignored, the seed (end form) is drawn in [graine_min, graine_max]', seed !== 12345 && seed >= 10000 && seed <= 99999, fields);
      check('No console error or warning, no page error', problems(w).length === 0, problems(w).join(' | '));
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
      const got = await page.evaluate((games) => {
        const out = {};
        for (const [p, s] of games) out[p + s] = { summary: window.__b1.play(p, s), telemetry: window.__b1.telemetryOf(p, s) };
        return out;
      }, GAMES);
      for (const k of Object.keys(ref)) {
        const a = got[k].summary, b = ref[k].summary;
        check(`Parity bundle / Node: ${k} gives the same summary (outcome, minute, choices, dead times, distance)`, JSON.stringify(a) === JSON.stringify(b), `${a.outcome} ${a.t.toFixed(2)} s`);
        const tb = JSON.parse(ref[k].telemetry);
        check(`A3, parity bundle / Node: ${k} gives the same full telemetry (SHA-256 of the journal and samples)`, sha256(got[k].telemetry) === sha256(ref[k].telemetry),
          `${tb.events.length} events, ${tb.samples.length} samples, ${sha256(ref[k].telemetry).slice(0, 16)}`);
      }
      check('No console error or warning on the test page', problems(w).length === 0, problems(w).join(' | '));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
