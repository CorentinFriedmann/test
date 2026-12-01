// Bots of the B1 trial on seed lots (B1_SPEC §12.1, §12.4, §12.5): thresholds of b1_automates.csv on seeds 1-20 and 21-40,
// robustness of the base version on 1001-2000, mean distance compared with the design model, and the full §7.5 correction
// procedure. The bots measure difficulty and pace, not fun: only the owner's trial says whether five minutes are fun.
// Three profiles only, no calibration beyond the thresholds (PLAN_B1 R4). If a threshold falls or the passive bot wins more
// than 10 %, the task goes back to the game designer: the thresholds are never changed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPool, aggregate, lotFailure, robustness, holds, correction, formatLine, fr, mmss, LOTS, PROFILES, TARGETS, MODEL_PAIRS, MODEL_1001_2000, data } from './lib.js';
import { botParam } from '../../src/data/load.js';

const pool = createPool();
test.after(() => pool.close());
const say = (s) => console.log(s);

test('lots 1-20 and 21-40: the three profiles meet every threshold of b1_automates.csv (§12.1)', async () => {
  say('Les automates mesurent la difficulté et le rythme, pas l\'amusement.');
  for (const lot of ['reglage', 'controle']) {
    say(`\nGraines ${LOTS[lot][0]} à ${LOTS[lot].at(-1)}`);
    for (const profile of PROFILES) {
      const games = await pool.run(profile, LOTS[lot]);
      const agg = aggregate(games);
      const why = lotFailure(profile, agg, games);
      say(formatLine(profile, agg) + `\n          seuils : ${why ? 'NON TENU (' + why + ')' : 'tenus'}`);
      assert.equal(agg.n, 20);
      assert.equal(why, null, `${profile}, seeds ${LOTS[lot][0]}-${LOTS[lot].at(-1)}: ${why}`);
    }
  }
});

test('robustness of the base version on seeds 1001-2000, compared with the design model (§12.1, §12.4)', async () => {
  say(`\nGraines ${LOTS.robustesse[0]} à ${LOTS.robustesse.at(-1)} (robustesse de la base)`);
  for (const profile of PROFILES) {
    const r = await robustness(pool, profile, {});
    const agg = aggregate(r.games), m = MODEL_1001_2000[profile];
    say(formatLine(profile, agg));
    say(`          modèle : victoires ${m.wins}/1000, durée ${mmss(m.durMin)} / ${mmss(m.durMean)} / ${mmss(m.durMax)}, distance ${m.distance} m ; écart de distance ${fr(agg.distance - m.distance, 0)} m (${fr((100 * (agg.distance - m.distance)) / m.distance, 1)} %)`);
    assert.equal(r.played, LOTS.robustesse.length, `${profile}: robustness stopped early (${r.wins} wins after ${r.played})`);
    assert.ok(r.ok, `${profile}: ${r.wins}/1000`);
    assert.equal(agg.floor, botParam(data, 'tous', 'plancher_atteint_max'), `${profile}: floor used`);
    assert.ok(agg.durMin >= botParam(data, 'tous', 'duree_min'), `${profile}: a game ends before 3:00`);
    if (profile === 'passif') assert.ok(agg.wins <= 0.1 * agg.n, 'the passive bot wins more than 10 %: back to the game designer (T-046)');
  }
});

test('§7.5 correction procedure (§12.5): the base holds, then the first pair that holds for each target', async () => {
  const base = await holds(pool, {});
  say(`\nbase T 1,00 / C 1,00 : ${base.ok ? 'tient' : 'NE TIENT PAS'} (${base.reason})`);
  assert.ok(base.ok, `the base version must hold (§12.5 point 4): ${base.reason}`);
  for (const [name, target] of Object.entries(TARGETS)) {
    say(`\n${name} : cible T ${fr(target.T, 2)} / C ${fr(target.C, 2)}`);
    const res = await correction(pool, target, (tr) => say(`  T ${fr(tr.T, 2)} / C ${fr(tr.C, 2)} : ${tr.ok ? 'tient' : 'ne tient pas'} (${tr.reason})`));
    assert.ok(res.retained, `${name}: no pair holds although the base holds`);
    const m = MODEL_PAIRS[name], gap = Math.max(Math.abs(res.retained.T - m.T), Math.abs(res.retained.C - m.C));
    say(`  paire retenue : T ${fr(res.retained.T, 2)} / C ${fr(res.retained.C, 2)} ; modèle versé T ${fr(m.T, 2)} / C ${fr(m.C, 2)} ; écart ${fr(gap, 2)}${gap > 0.05 + 1e-9 ? ' : PLUS DE 0,05, SIGNALÉ (information, pas un refus)' : ''}`);
  }
});
