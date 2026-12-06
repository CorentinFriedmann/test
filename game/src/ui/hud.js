// DOM HUD of B1 (B1_SPEC §10.1): objective and counter (top centre), help line of the free look under them (pointer not
// locked), heat gauge (bottom left), next action and invites (bottom centre, above the gauge on narrow windows), marker
// diamond with its distance or an edge arrow (centre), answer arrow (4 s after an answer), "X : arrêter" (top right), and the
// white veil of a gust (§10.3). It only displays what guidance() computed and the lock state given by main.js: it decides nothing.
// Every element is created once; texts are written only when they change (no layout work at 60 fps for a stable sentence).
import { text } from '../data/load.js';

const EDGE_X = 70, EDGE_TOP = 0.2, EDGE_BOTTOM = 0.3; // edge arrow region: clear of the top texts and of the action line
const MARKER_LIFT = 2.2; // height of the diamond above the ground of the place (m)

function el(tag, id, cls, parent) {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (cls) e.className = cls;
  if (parent) parent.append(e);
  return e;
}

const svgNS = 'http://www.w3.org/2000/svg';
function svg(id, d, parent) {
  const s = document.createElementNS(svgNS, 'svg');
  if (id) s.setAttribute('id', id);
  s.setAttribute('viewBox', '0 0 24 24');
  const p = document.createElementNS(svgNS, 'path');
  p.setAttribute('d', d);
  s.append(p);
  parent.append(s);
  return s;
}

export function createHud(root, data) {
  const top = el('div', 'hud-top', null, root);
  const objective = el('div', 'objective', 'gl', top);
  const counter = el('div', 'counter', 'gl', top);
  const free = el('div', 'free-look', 'gl', top);
  free.textContent = text(data, 'regard_libre');
  const stop = el('div', 'stop-hint', 'gl', root);
  stop.textContent = text(data, 'rappel_arret');
  const heatBox = el('div', 'heat', null, root);
  const heatLabel = el('div', 'heat-label', null, heatBox);
  heatLabel.textContent = text(data, 'jauge_chaleur');
  const heatRow = el('div', 'heat-row', null, heatBox);
  const heatBar = el('div', 'heat-bar', null, heatRow);
  const heatFill = el('div', 'heat-fill', null, heatBar);
  const heatNum = el('div', 'heat-num', null, heatRow);
  const bottom = el('div', 'hud-bottom', null, root);
  const invites = el('div', 'invites', null, bottom);
  const action = el('div', 'action', 'gl', bottom);
  const marker = el('div', 'marker', null, root);
  svg('marker-diamond', 'M12 2 L22 12 L12 22 L2 12 Z', marker);
  const markerArrow = svg('marker-arrow', 'M4 12 H18 M12 5 L19 12 L12 19', marker);
  const markerDist = el('div', 'marker-dist', null, marker);
  const answer = el('div', 'answer-arrow', null, root);
  svg(null, 'M12 2 L20 14 H15 V22 H9 V14 H4 Z', answer);
  const veil = el('div', 'veil', null, root);

  const inviteEls = [];
  const setText = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const setClass = (e, c, on) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
  const sproj = { x: 0, y: 0, behind: false };
  let markerMode = '', heatShown = -1, veilShown = -1;

  return {
    /** g: guidance() output; list: texts of the active invites (oldest first). */
    update(g, list) {
      setText(objective, g.objective);
      setText(counter, g.counter);
      setClass(counter, 'alert', g.counterAlert);
      if (g.heat !== heatShown) {
        heatShown = g.heat;
        heatNum.textContent = String(g.heat);
        heatFill.style.width = `${Math.min(100, g.heat)}%`;
      }
      setClass(heatBox, 'alert', g.heatAlert);
      setText(action, g.action);
      // An invite identical to the action line ("Il est là !") is not written twice.
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        if (list[i] === g.action) continue;
        if (n === inviteEls.length) inviteEls.push(el('div', null, 'gl invite', invites));
        setText(inviteEls[n], list[i]);
        setClass(inviteEls[n], 'off', false);
        n++;
      }
      for (let i = n; i < inviteEls.length; i++) setClass(inviteEls[i], 'off', true);
    },

    /**
     * Marker of guidance (F or R, never the hiker): diamond and distance when the place is on screen, edge arrow otherwise.
     * project(x, y, h, out): CSS pixels of a world point (view.project). px, py: position of the player (sim metres).
     */
    placeMarker(m, project, px, py) {
      if (!m) { if (markerMode) { marker.className = ''; markerMode = ''; } return; }
      project(m.x, m.y, MARKER_LIFT, sproj);
      const W = root.clientWidth || window.innerWidth, H = root.clientHeight || window.innerHeight;
      const on = !sproj.behind && sproj.x >= W * 0.04 && sproj.x <= W * 0.96 && sproj.y >= H * EDGE_TOP && sproj.y <= H * (1 - EDGE_BOTTOM);
      let x = sproj.x, y = sproj.y, rot = 0;
      if (!on) {
        let dx = sproj.x - W / 2, dy = sproj.y - H / 2;
        if (sproj.behind) { dx = -dx; dy = -dy; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1; }
        const room = dy < 0 ? H / 2 - EDGE_TOP * H : (1 - EDGE_BOTTOM) * H - H / 2;
        const k = Math.min((W / 2 - EDGE_X) / (Math.abs(dx) || 1e-6), room / (Math.abs(dy) || 1e-6));
        x = W / 2 + dx * k; y = H / 2 + dy * k; rot = Math.atan2(dy, dx);
      }
      const mode = on ? 'on face' : 'on edge';
      if (mode !== markerMode) { marker.className = mode; markerMode = mode; }
      setText(markerDist, `${Math.round(Math.hypot(m.x - px, m.y - py))} m`);
      marker.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      if (!on) markerArrow.style.transform = `rotate(${rot.toFixed(3)}rad)`;
    },

    /** Answer arrow (§6.4): points to his side, relative to where the camera looks; a: { x, y } or null. */
    placeAnswer(a, px, py, yaw) {
      setClass(answer, 'on', !!a);
      if (!a) return;
      const dx = a.x - px, dy = a.y - py;
      const f = -Math.sin(yaw) * dx + Math.cos(yaw) * dy, r = Math.cos(yaw) * dx + Math.sin(yaw) * dy;
      answer.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(r, f).toFixed(3)}rad)`;
    },

    /** Gust veil, 0 (none) to 1 (full). */
    setVeil(v) {
      const q = Math.round(v * 100);
      if (q !== veilShown) { veilShown = q; veil.style.opacity = (q / 100).toFixed(2); }
    },

    show(on) { setClass(root, 'off', !on); },

    /** Help line of the free look (pointer not locked during the game). */
    freeLook(on) { setClass(free, 'on', on); },
  };
}
