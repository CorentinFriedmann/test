// Report of the B1 bots (B1_SPEC §12.1, §12.4, §12.5), printed in French for the hand-over. Not part of `npm run all`
// (the same runs, with assertions, are in tests/b1/automates.test.js).
//   node tests/b1/report.mjs                      lots 1-20 and 21-40, robustness 1001-2000, both corrections
//   node tests/b1/report.mjs lots                 lots 1-20 and 21-40 only
//   node tests/b1/report.mjs graines 1001-2000 [T=1.25] [C=0.97]
//   node tests/b1/report.mjs correction [difficulte|tension]
import { createPool, aggregate, formatLine, lotFailure, LOTS, PROFILES, TARGETS, MODEL_PAIRS, correction, holds, fr } from './lib.js';

const args = process.argv.slice(2);
const mode = args[0] || 'tout';
const opt = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]));
const levers = { T: opt.T, C: opt.C };
const pool = createPool();
const t0 = Date.now();

async function lot(name, seeds) {
  console.log(`\nGraines ${seeds[0]} à ${seeds.at(-1)}${opt.T || opt.C ? ` ; T ${opt.T ?? 'CSV'} ; C ${opt.C ?? 'CSV'}` : ''}`);
  for (const profile of PROFILES) {
    const games = await pool.run(profile, seeds, levers);
    const agg = aggregate(games);
    const why = name ? lotFailure(profile, agg, games) : null;
    console.log(formatLine(profile, agg) + (name ? `\n          seuils : ${why ? 'NON TENU (' + why + ')' : 'tenus'}` : ''));
  }
}

async function corrections(names) {
  const base = await holds(pool, {});
  console.log(`\nbase T 1,00 / C 1,00 : ${base.ok ? 'tient' : 'NE TIENT PAS'} (${base.reason})`);
  if (!base.ok) { console.log('La version de base ne tient pas : écart à renvoyer au designer (B1_SPEC §12.5, point 4).'); return; }
  for (const name of names) {
    const tg = TARGETS[name];
    console.log(`\n${name} : cible T ${fr(tg.T, 2)} / C ${fr(tg.C, 2)}`);
    const res = await correction(pool, tg, (tr) => console.log(`  T ${fr(tr.T, 2)} / C ${fr(tr.C, 2)} : ${tr.ok ? 'tient' : 'ne tient pas'} (${tr.reason})`));
    if (!res.retained) { console.log('  aucune paire'); continue; }
    const m = MODEL_PAIRS[name], gap = Math.max(Math.abs(res.retained.T - m.T), Math.abs(res.retained.C - m.C));
    console.log(`  paire retenue : T ${fr(res.retained.T, 2)} / C ${fr(res.retained.C, 2)} ; modèle T ${fr(m.T, 2)} / C ${fr(m.C, 2)} ; écart ${fr(gap, 2)}${gap > 0.05 + 1e-9 ? ' (plus de 0,05 : signalé)' : ''}`);
  }
}

try {
  if (mode === 'lots' || mode === 'tout') { await lot('reglage', LOTS.reglage); await lot('controle', LOTS.controle); }
  if (mode === 'tout') await lot(null, LOTS.robustesse);
  if (mode === 'graines') { const [a, b] = args[1].split('-').map(Number); await lot(null, Array.from({ length: b - a + 1 }, (_, i) => a + i)); }
  if (mode === 'correction' || mode === 'tout') await corrections(mode === 'correction' && args[1] ? [args[1]] : Object.keys(TARGETS));
} finally {
  await pool.close();
}
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(0)} s, ${pool.size} processus)`);
