// T-047: cold load time of dist/derniere-position-b1.html in headless Chromium, with the method of T-041 (tests/p2/timing-load.cjs
// at commit a235d493): software GL (SwiftShader), so indicative only, not a real GPU.
// Usage: node tests/perf/b1-load.cjs [trials=5]   (needs npm run build). Outside `npm run all` (figures vary from run to run).
// Each trial launches a NEW browser (empty cache, fresh JS engine = cold), viewport 1280x720, file:// with ?test=1. All module
// code, the scene construction and the shader compilation (view.compile) run synchronously before window.__b1 exists, so
// "hooks" is an upper bound of "scene ready". Then the welcome screen is clicked through and the time from the click to the
// second frame of the mission is measured (pointer lock is granted by headless Chromium; the game is put in manual mode right
// after the click so that no tick runs during the measure).
const { chromium } = require('playwright');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const file = path.resolve(__dirname, '..', '..', 'dist/derniere-position-b1.html');
const N = Number(process.argv[2]) || 5;

(async () => {
  if (!fs.existsSync(file)) { console.error('dist/derniere-position-b1.html missing: run npm run build first'); process.exit(1); }
  const rows = [];
  let version = '';
  for (let i = 0; i < N; i++) {
    const browser = await chromium.launch();
    version = browser.version();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const t0 = Date.now();
    await page.goto(`file://${file}?test=1&seed=7`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.__b1, null, { timeout: 30000, polling: 'raf' });
    const r = await page.evaluate(() => new Promise((res) => {
      const hooks = performance.now(); // ms since navigation start: scripts, scene and shader compilation are done
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const paint = performance.getEntriesByType('paint').map((p) => [p.name, p.startTime]);
        const nav = performance.getEntriesByType('navigation')[0];
        res({ hooks, frame2: performance.now(), dcl: nav.domContentLoadedEventEnd, loadEnd: nav.loadEventEnd, paint, screen: window.__b1.screen() });
      }));
    }));
    r.wall = Date.now() - t0;
    r.firstPaint = (r.paint.find((p) => p[0] === 'first-paint') || [0, null])[1];
    await page.click('#start');
    r.start = await page.evaluate(() => new Promise((res) => {
      window.__b1.setManual(true);
      const t = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => res({ ms: performance.now() - t, screen: window.__b1.screen() })));
    }));
    rows.push(r);
    await browser.close();
  }
  const f = (x) => (x === null ? 'n/a' : x.toFixed(0));
  console.log(`T-047 cold load (T-041 method) | ${new Date().toISOString().slice(0, 10)} | node ${process.version} | ${os.cpus().length} cores ${os.cpus()[0].model} | Chromium ${version} (headless, SwiftShader) | 1280x720 | ${fs.statSync(file).size} bytes`);
  console.log('trial  scene ready, upper bound (hooks) ms   first paint of the page ms   2nd frame ms   DOMContentLoaded ms   load event ms   wall ms   click -> 2nd mission frame ms');
  rows.forEach((r, i) => console.log(`${String(i + 1).padStart(5)}  ${f(r.hooks).padStart(20)}   ${f(r.firstPaint).padStart(14)}   ${f(r.frame2).padStart(12)}   ${f(r.dcl).padStart(19)}   ${f(r.loadEnd).padStart(13)}   ${String(r.wall).padStart(7)}   ${f(r.start.ms).padStart(10)} (${r.screen} -> ${r.start.screen})`));
  const col = (get) => rows.map(get).filter((x) => x !== null).sort((a, b) => a - b);
  for (const [k, get] of [['hooks', (r) => r.hooks], ['firstPaint', (r) => r.firstPaint], ['frame2', (r) => r.frame2], ['start', (r) => r.start.ms]]) {
    const c = col(get);
    if (c.length) console.log(`${k.padEnd(10)} min ${f(c[0])}  median ${f(c[Math.floor(c.length / 2)])}  mean ${f(c.reduce((a, b) => a + b, 0) / c.length)}  max ${f(c[c.length - 1])} ms`);
  }
  console.log('JSON ' + JSON.stringify(rows.map(({ paint, ...r }) => r)));
})();
