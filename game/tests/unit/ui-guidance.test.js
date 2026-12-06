// Guidance of B1 (B1_SPEC §9.2 to §9.4, §10.2), formats of the on-screen numbers (§9), all pure: src/ui/guidance.js and
// src/ui/format.js read the simulation state and the CSV, never write the state. Each row of the §9.3 table is reached here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { data, newSim, inp, run, place, reachHiker } from './helpers.js';
import { createGuidance, createInvites } from '../../src/ui/guidance.js';
import { mmss, mmssUp, minuteOf, heatInt, fill } from '../../src/ui/format.js';
import { createBot } from '../../src/sim/bot.js';

const T = (id) => data.texts[id].text;

test('formats: M:SS, rounded up for the counters, rounded down for the minute, whole heat, template slots', () => {
  assert.deepEqual([mmss(0), mmss(59.9), mmss(60), mmss(271), mmss(725)], ['0:00', '0:59', '1:00', '4:31', '12:05']);
  assert.deepEqual([mmssUp(90), mmssUp(89.01), mmssUp(0.01), mmssUp(0), mmssUp(-3), mmssUp(300.0000001), mmssUp(299.99999999)], ['1:30', '1:30', '0:01', '0:00', '0:00', '5:00', '5:00']);
  assert.deepEqual([minuteOf(1234, 30), minuteOf(29, 30), minuteOf(30, 30)], [41, 0, 1]);
  assert.deepEqual([heatInt(100), heatInt(0.2), heatInt(0), heatInt(-1), heatInt(19.5)], [100, 1, 0, 0, 20]);
  assert.equal(fill('Il tiendra encore {temps}', { temps: '1:30' }), 'Il tiendra encore 1:30');
  assert.equal(fill('{a} {b}', { a: 1 }), '1 {b}');
});

/** One still step at (x, y) (test shortcut: the player is put there), then the guidance. */
function at(sim, guide, x, y, over = {}) {
  place(sim, x, y);
  if (sim.state.back) { sim.state.victim.x = x; sim.state.victim.y = y; }
  sim.step(inp(over));
  return guide(sim.state, {});
}

test('guidance: every row of the §9.3 table, way out then return, with the objective, the marker and the arrow', () => {
  const sim = newSim(7), st = sim.state, N = sim.world.nodes;
  const guide = createGuidance(data, sim.world);
  let g = guide(st, {});
  assert.equal(g.objective, T('objectif_aller'));
  assert.equal(g.counter, `Il tiendra encore ${mmssUp(st.victimTime)}`);
  assert.equal(g.heat, 100);
  assert.equal(g.action, T('action_depart'), '14: stage 1');
  assert.deepEqual(g.marker, { id: 'F', x: N.F.x, y: N.F.y }, 'marker: the flag on the way out');
  assert.equal(g.arrow, null);
  g = at(sim, guide, N.F.x, N.F.y + 1);
  assert.equal(st.stage, 2);
  assert.equal(g.action, T('action_piste'), '13: stages 2 and 3');
  assert.equal(g.marker, null, 'no marker between the flag and the return');
  assert.equal(at(sim, guide, N.K.x, N.K.y).action, T('action_fourche'), '11: way out, at K');
  assert.equal(at(sim, guide, N.W.x, N.W.y).action, T('action_fausse_trace'), '10: at W');
  assert.equal(at(sim, guide, N.R.x, N.R.y + 2).action, T('action_refuge_sans_lui'), '12: back at the refuge without him');
  assert.equal(at(sim, guide, N.P.x, N.P.y).action, T('action_pont'), '9: way out, at P, bridge intact');
  assert.equal(st.stage, 3);
  st.bridge.intact = false; // test shortcut: the bridge has given way
  assert.equal(at(sim, guide, N.P.x, N.P.y).action, T('action_couloir'), '8: bridge fallen, at P');
  g = at(sim, guide, N.L.x, N.L.y);
  assert.equal(st.stage, 4);
  assert.equal(g.action, T('action_combe'), '7: stage 4, not found');
  st.call.noResponseUntil = st.t + 3;
  assert.equal(guide(st, {}).action, T('action_pas_de_reponse'), '6: call without answer');
  st.call.responseUntil = st.t + 4;
  g = guide(st, {});
  assert.equal(g.action, T('action_reponse'), '5: answer (priority over 6)');
  assert.deepEqual(g.arrow, { x: st.victim.x, y: st.victim.y }, 'arrow: his side, only during the answer');
  st.call.responseUntil = 0; st.call.noResponseUntil = 0;
  const v = st.victim;
  g = at(sim, guide, v.x, v.y - 2);
  assert.ok(v.seen && st.stage === 5);
  assert.equal(g.action, T('action_degager'), '4: within 2.5 m, not dug out');
  g = at(sim, guide, v.x, v.y - 2, { act: true });
  assert.equal(st.action.kind, 'clear');
  assert.equal(g.action, T('action_degager_en_cours'), '1: digging out');
  run(sim, 60);
  g = guide(st, {});
  assert.ok(v.cleared);
  assert.equal(g.action, 'Le thermos : 1 pour lui (+1:30), 2 pour vous (+20 de chaleur).', '2: thermos, values of b1_regles.csv');
  assert.equal(at(sim, guide, v.x, v.y - 6).action, T('action_thermos_loin'), '3: thermos not chosen, farther than 4 m');
  g = at(sim, guide, v.x, v.y - 2, { thermos: 1 });
  assert.ok(st.back && st.thermos === 'lui');
  assert.equal(g.objective, T('objectif_retour'), 'objective after the thermos');
  assert.deepEqual(g.marker, { id: 'R', x: N.R.x, y: N.R.y }, 'marker: the refuge on the way back');
  assert.equal(at(sim, guide, N.Q.x, N.Q.y).action, T('action_couloir'), '8: bridge fallen, at Q (return)');
  assert.equal(at(sim, guide, N.P.x, N.P.y).action, T('action_couloir'), '8: bridge fallen, at P (return)');
  assert.equal(at(sim, guide, N.L.x, N.L.y).action, T('action_retour_ravin'), '15: return, at L');
  assert.equal(at(sim, guide, N.L.x + 20, N.L.y + 20).action, T('action_retour_combe'), '16: return, in the bowl');
  assert.equal(at(sim, guide, N.F.x, N.F.y).action, T('action_retour_fanion'), '17: return, at F');
  assert.equal(at(sim, guide, N.K.x, N.K.y).action, T('action_retour'), '18: return, elsewhere (K counts only on the way out)');
});

test('guidance: case not covered by §9.3 (stage 5, seen, not dug out, farther than 2.5 m): "Il est là !" up to 5 m, then the bowl text', () => {
  const sim = newSim(7), st = sim.state, v = st.victim;
  const guide = createGuidance(data, sim.world);
  at(sim, guide, v.x, v.y - 4.5);
  assert.ok(v.seen && !v.cleared && st.stage === 5);
  assert.equal(guide(st, {}).action, T('invite_trouve'));
  assert.equal(at(sim, guide, v.x, v.y - 12).action, T('action_combe'));
});

test('guidance: alerts of the counter (under alerte_randonneur) and of the heat (under alerte_chaleur); marker never on him', () => {
  const sim = newSim(3), st = sim.state;
  const guide = createGuidance(data, sim.world);
  st.victimTime = 59.5; st.heat = 24.2;
  let g = guide(st, {});
  assert.ok(g.counterAlert && g.heatAlert);
  assert.equal(g.counter, 'Il tiendra encore 1:00');
  assert.equal(g.heat, 25);
  st.victimTime = 61; st.heat = 25;
  g = guide(st, {});
  assert.ok(!g.counterAlert && !g.heatAlert);
});

test('guidance over whole bot games: one known sentence at every tick, the marker is F or R and never the hiker', () => {
  const actions = new Set(Object.values(data.texts).filter((t) => t.screen === 'action').map((t) => t.text)
    .concat(T('invite_trouve'), 'Le thermos : 1 pour lui (+1:30), 2 pour vous (+20 de chaleur).'));
  for (const [profile, seed] of [['prudent', 7], ['imprudent', 2], ['passif', 8]]) {
    const sim = newSim(seed), st = sim.state;
    const guide = createGuidance(data, sim.world), out = {};
    const bot = createBot(sim, profile);
    const used = new Set();
    while (!st.outcome) {
      sim.step(bot());
      guide(st, out);
      assert.ok(actions.has(out.action), out.action);
      used.add(out.action);
      assert.match(out.counter, /^Il tiendra encore \d+:\d\d$/);
      assert.equal(out.objective, T(st.thermos ? 'objectif_retour' : 'objectif_aller'));
      if (out.marker) {
        assert.ok(out.marker.id === (st.back ? 'R' : 'F'));
        assert.ok(!(out.marker.x === st.victim.x && out.marker.y === st.victim.y) || st.back);
      }
      if (out.arrow) assert.ok(st.t < st.call.responseUntil);
    }
    assert.ok(used.size >= 5, `${profile}: ${used.size} different actions`);
  }
});

test('invites: shown invite_duree seconds after their event, "Ohé !" during the call, the wind once, the fall then the gully', () => {
  const inv = createInvites(data);
  const st = { t: 0, action: { kind: '' } };
  const shown = (t, kind = '') => { st.t = t; st.action.kind = kind; return inv.active(st).slice(); };
  inv.onEvent({ t: 10, type: 'indice', id: 'F' });
  assert.deepEqual(shown(9.9), []);
  assert.deepEqual(shown(10), [T('invite_sac')]);
  assert.deepEqual(shown(12.99), [T('invite_sac')]);
  assert.deepEqual(shown(13), []);
  inv.onEvent({ t: 20, type: 'danger', sub: 'vent' });
  inv.onEvent({ t: 40, type: 'danger', sub: 'vent' });
  assert.deepEqual(shown(20.5), [T('invite_vent')]);
  assert.deepEqual(shown(40.5), [], 'the wind invite only once per game');
  inv.onEvent({ t: 50, type: 'danger', sub: 'chute', duo: false });
  assert.deepEqual(shown(50), [T('invite_chute')]);
  assert.deepEqual(shown(53), [T('invite_couloir')], 'the gully invite right after the fall invite');
  inv.onEvent({ t: 60, type: 'danger', sub: 'chute', duo: true });
  assert.deepEqual(shown(60), [T('invite_chute_duo')]);
  assert.deepEqual(shown(70, 'call'), [T('invite_appel')]);
  for (const [e, id] of [[{ type: 'indice', id: 'G' }, 'invite_gant'], [{ type: 'indice', id: 'B' }, 'invite_baton'], [{ type: 'indice', id: 'H' }, 'invite_gourde'],
    [{ type: 'indice', id: 'W' }, 'invite_rocher'], [{ type: 'indice', id: 'L' }, 'invite_bonnet'], [{ type: 'indice', id: 'lumiere' }, 'invite_lumiere'],
    [{ type: 'decouverte', sub: 'vu' }, 'invite_trouve'], [{ type: 'course_duo' }, 'invite_course_duo'], [{ type: 'bord' }, 'invite_bord']]) {
    inv.onEvent({ t: 100, ...e });
    assert.ok(shown(101).includes(T(id)), id);
  }
  inv.onEvent({ t: 100, type: 'decouverte', sub: 'degage' });
  inv.onEvent({ t: 100, type: 'repere', id: 'J1' });
  assert.ok(shown(101).length <= 8, 'at most 8 invites kept');
  inv.reset();
  assert.deepEqual(shown(101), []);
  inv.onEvent({ t: 120, type: 'danger', sub: 'vent' });
  assert.deepEqual(shown(120), [T('invite_vent')], 'reset: the wind invite comes back in the next game');
});

test('invites over a whole prudent game: only texts of b1_textes.csv, and every clue of the trail is announced', () => {
  const sim = newSim(7), st = sim.state;
  const inv = createInvites(data);
  sim.subscribe((e) => inv.onEvent(e));
  const allowed = new Set(Object.values(data.texts).filter((t) => t.screen === 'invite').map((t) => t.text));
  const seen = new Set();
  const bot = createBot(sim, 'prudent');
  while (!st.outcome) { sim.step(bot()); for (const t of inv.active(st)) { assert.ok(allowed.has(t), t); seen.add(t); } }
  for (const id of ['invite_sac', 'invite_gant', 'invite_baton', 'invite_gourde', 'invite_bonnet', 'invite_trouve', 'invite_lumiere', 'invite_appel']) assert.ok(seen.has(T(id)), id);
});
