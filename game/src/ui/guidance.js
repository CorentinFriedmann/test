// Guidance of B1 (B1_SPEC §9.2 to §9.4 and §10.2): objective, counter, heat, next action, marker and answer arrow, then the
// contextual invites. Pure: it reads the simulation state (never writes it) and the CSV; the HUD only displays the result.
// Every text is a line of b1_textes.csv (text()), every distance a value of b1_regles.csv (rule()).
import { rule, text } from '../data/load.js';
import { fill, mmssUp, heatInt } from './format.js';

const sq = (v) => v * v;

/**
 * Returns guide(st, out): writes { objective, counter, counterAlert, heat, heatAlert, action, marker, arrow } into `out`
 * (reused by the caller: nothing is allocated per step except the counter text, once per second).
 * marker: { id, x, y } of the place the diamond shows (F on the way out until F is reached, R on the way back), or null:
 * the marker never shows the hiker (§6.2). arrow: { x, y } of the hiker during the 4 s of an answer (§6.4), else null.
 */
export function createGuidance(data, world) {
  const R = (id) => rule(data, id);
  const T = (id) => text(data, id);
  const N = world.nodes;
  const rDec2 = sq(R('evenement_rayon_decision')), rInd2 = sq(R('evenement_rayon_indice'));
  const thermos2 = sq(R('thermos_portee')), clear2 = sq(R('degager_portee')), visible2 = sq(R('randonneur_visible'));
  const refuge2 = sq(R('refuge_message_rayon'));
  const alertV = R('alerte_randonneur'), alertH = R('alerte_chaleur');
  const total = R('etapes_total');
  const A = {
    clearing: T('action_degager_en_cours'),
    thermos: fill(T('action_thermos'), { thermos_randonneur: mmssUp(R('thermos_randonneur')), thermos_chaleur: R('thermos_chaleur') }),
    thermosFar: T('action_thermos_loin'), clear: T('action_degager'), answer: T('action_reponse'), noAnswer: T('action_pas_de_reponse'),
    bowl: T('action_combe'), gully: T('action_couloir'), bridge: T('action_pont'), falseTrail: T('action_fausse_trace'),
    fork: T('action_fourche'), refugeAlone: T('action_refuge_sans_lui'), trail: T('action_piste'), start: T('action_depart'),
    backRavine: T('action_retour_ravin'), backBowl: T('action_retour_combe'), backFlag: T('action_retour_fanion'), back: T('action_retour'),
    found: T('invite_trouve'),
  };
  const objectiveOut = T('objectif_aller'), objectiveBack = T('objectif_retour'), counterTpl = T('compteur_randonneur');
  const markerF = { id: 'F', x: N.F.x, y: N.F.y }, markerR = { id: 'R', x: N.R.x, y: N.R.y };
  const arrow = { x: 0, y: 0 };
  let counterSec = -1, counterText = '';

  /** The first true condition of the §9.3 table (priority 1 first). */
  function action(st) {
    const p = st.player, v = st.victim;
    const dv2 = sq(p.x - v.x) + sq(p.y - v.y);
    const near = (n, r2) => sq(p.x - n.x) + sq(p.y - n.y) <= r2;
    if (st.action.kind === 'clear') return A.clearing; // 1
    if (v.cleared && !st.thermos) return dv2 <= thermos2 ? A.thermos : A.thermosFar; // 2, 3
    if (!v.cleared && dv2 <= clear2) return A.clear; // 4
    if (st.t < st.call.responseUntil) return A.answer; // 5
    if (st.t < st.call.noResponseUntil) return A.noAnswer; // 6
    if (st.stage === 4 && !v.seen) return A.bowl; // 7
    const intact = st.bridge.intact;
    if (!intact && (near(N.P, rDec2) || near(N.Q, rDec2))) return A.gully; // 8
    if (!st.back && intact && near(N.P, rDec2)) return A.bridge; // 9
    if (near(N.W, rInd2)) return A.falseTrail; // 10
    if (!st.back && near(N.K, rDec2)) return A.fork; // 11
    if (!st.back && st.stage >= 2 && near(N.R, refuge2)) return A.refugeAlone; // 12
    if (st.stage === 2 || st.stage === 3) return A.trail; // 13
    if (st.stage === 1) return A.start; // 14
    if (st.back) {
      if (near(N.L, rDec2)) return A.backRavine; // 15
      if (world.inCombe(p.x, p.y)) return A.backBowl; // 16
      if (near(N.F, rDec2)) return A.backFlag; // 17
      return A.back; // 18
    }
    // Not covered by the §9.3 table (interpretation, declared in the T-047 report): stage 5, seen but not yet dug out, more
    // than degager_portee away. Close to him (randonneur_visible), the invite "Il est là !" stays as the action; farther (the
    // player walked away from him), the text of priority 7: calling from anywhere makes him answer within 40 m.
    return dv2 <= visible2 ? A.found : A.bowl;
  }

  return function guide(st, out = {}) {
    out.objective = st.thermos ? objectiveBack : objectiveOut;
    const sec = Math.ceil(Math.max(0, st.victimTime) - 1e-6);
    if (sec !== counterSec) { counterSec = sec; counterText = fill(counterTpl, { temps: mmssUp(st.victimTime) }); }
    out.counter = counterText;
    out.counterAlert = st.victimTime < alertV;
    out.heat = heatInt(st.heat);
    out.heatAlert = st.heat < alertH;
    out.action = action(st);
    out.marker = st.back ? markerR : st.stage === 1 ? markerF : null;
    out.stageMax = total;
    if (st.t < st.call.responseUntil) { arrow.x = st.victim.x; arrow.y = st.victim.y; out.arrow = arrow; } else out.arrow = null;
    return out;
  };
}

/**
 * Contextual invites (B1_SPEC §9.4): shown invite_duree seconds of game time after the journal event that triggers them,
 * except "Ohé !", shown during the call itself (1.5 s). Fed with the events of sim.subscribe; read with active(st).
 */
export function createInvites(data) {
  const dur = rule(data, 'invite_duree');
  const T = (id) => text(data, id);
  const CLUES = { F: T('invite_sac'), G: T('invite_gant'), B: T('invite_baton'), H: T('invite_gourde'), W: T('invite_rocher'), L: T('invite_bonnet'), lumiere: T('invite_lumiere') };
  const call = T('invite_appel');
  const MAX = 8;
  const items = []; // { text, from, until }, oldest first, at most MAX
  const shown = [];
  let windSeen = false;

  function push(txt, from) {
    if (items.length >= MAX) items.shift();
    items.push({ text: txt, from, until: from + dur });
  }

  return {
    /** One journal event (copy given by sim.subscribe). */
    onEvent(e) {
      switch (e.type) {
        case 'indice': if (CLUES[e.id]) push(CLUES[e.id], e.t); break;
        case 'danger':
          if (e.sub === 'vent' && !windSeen) { windSeen = true; push(T('invite_vent'), e.t); } else if (e.sub === 'chute') {
            push(T(e.duo ? 'invite_chute_duo' : 'invite_chute'), e.t);
            push(T('invite_couloir'), e.t + dur); // "après une chute": right after the fall invite
          }
          break;
        case 'decouverte': if (e.sub === 'vu') push(T('invite_trouve'), e.t); break;
        case 'course_duo': push(T('invite_course_duo'), e.t); break;
        case 'bord': push(T('invite_bord'), e.t); break;
        default: break;
      }
    },
    /** Texts to show now, oldest first (the array is reused). */
    active(st) {
      shown.length = 0;
      for (const it of items) if (st.t >= it.from && st.t < it.until) shown.push(it.text);
      if (st.action.kind === 'call') shown.push(call);
      return shown;
    },
    reset() { items.length = 0; windSeen = false; },
  };
}
