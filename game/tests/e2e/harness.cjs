// Shared helpers of the headless browser scenarios (Playwright + Chromium, preinstalled: never run `playwright install`).
const { chromium } = require('playwright');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const file = path.join(root, 'dist/derniere-position-b1.html');
const base = 'file://' + file;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
}

/** Collects console errors and warnings, page errors, network requests (other than the file itself) and dialogs. */
function watch(page) {
  const w = { problems: [], requests: [], dialogs: [] };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') w.problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => w.problems.push(`pageerror: ${e}`));
  page.on('request', (r) => { if (!/^(data|blob|about):/.test(r.url()) && r.url().split('#')[0].split('?')[0] !== base) w.requests.push(r.url()); });
  page.on('dialog', async (d) => { w.dialogs.push(d.type()); await d.dismiss(); });
  return w;
}

module.exports = { chromium, root, file, base, results, check, watch };
