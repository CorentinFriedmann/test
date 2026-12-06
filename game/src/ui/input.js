// Keyboard and mouse -> input of one simulation tick (B1_SPEC §4.2). Keys are read by KeyboardEvent.code (physical position:
// the same in AZERTY and QWERTY). The camera yaw and pitch are live (no 30 Hz latency); the tick reads the current yaw.
// E, Space, 1 and 2 are presses: each one reaches exactly one tick (the first one after the press). Nothing here decides a
// game rule: the simulation ignores a press that is not possible at that moment.

const FORWARD = ['KeyW', 'KeyZ', 'ArrowUp'], BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'KeyQ', 'ArrowLeft'], RIGHT = ['KeyD', 'ArrowRight'], RUN = ['ShiftLeft', 'ShiftRight'];
/** Keys whose default action (page scroll, button press) is cancelled while playing. */
const GAME_KEYS = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT, 'Space']);
const SENSITIVITY = 0.0022, DRAG_SENSITIVITY = 0.005;
// Some browsers deliver one spurious movement of hundreds of pixels right after the pointer lock is granted: such a jump is
// not a hand movement (a fast flick stays far below this per event) and is ignored.
const MAX_JUMP = 250;

/**
 * target: the canvas (pointer lock element). opts.pitchMax: pitch limit (rad). The caller enables the input only while the
 * game runs (input.enabled = true); otherwise keys are ignored and the held keys are cleared.
 */
export function createInput(target, { pitchMax = 1.2 } = {}) {
  const keys = new Set();
  let yaw = 0, pitch = -0.08, act = false, call = false, thermos = 0, enabled = false, dragging = false, freeLook = false;
  const out = { moveF: 0, moveR: 0, yaw: 0, run: false, act: false, call: false, thermos: 0 };
  const down = (codes) => { for (let i = 0; i < codes.length; i++) if (keys.has(codes[i])) return true; return false; };
  const look = (dx, dy, k) => {
    yaw -= dx * k;
    pitch = Math.max(-pitchMax, Math.min(pitchMax, pitch - dy * k));
  };

  addEventListener('keydown', (e) => {
    if (!enabled) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyE') act = true;
    else if (e.code === 'Space') call = true;
    else if (e.code === 'Digit1' || e.code === 'Numpad1') thermos = 1;
    else if (e.code === 'Digit2' || e.code === 'Numpad2') thermos = 2;
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); });
  addEventListener('blur', () => { keys.clear(); dragging = false; });
  document.addEventListener('mousemove', (e) => {
    if (!enabled) return;
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > MAX_JUMP) return;
    if (document.pointerLockElement === target) look(e.movementX, e.movementY, SENSITIVITY);
    else if (freeLook && dragging) look(e.movementX, e.movementY, DRAG_SENSITIVITY);
  });
  // Free look (only when the browser refused the pointer lock): drag with the mouse to look around.
  target.addEventListener('mousedown', () => { if (freeLook) dragging = true; });
  addEventListener('mouseup', () => { dragging = false; });

  return {
    get yaw() { return yaw; }, set yaw(v) { yaw = v; },
    get pitch() { return pitch; }, set pitch(v) { pitch = v; },
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; if (!enabled) this.clear(); },
    /** Free look by dragging (pointer lock refused). */
    set freeLook(v) { freeLook = !!v; },
    get runHeld() { return down(RUN); },
    clear() { keys.clear(); act = false; call = false; thermos = 0; dragging = false; },
    /** Input of the next simulation tick (the same object each time: no allocation). */
    tick() {
      out.moveF = (down(FORWARD) ? 1 : 0) - (down(BACK) ? 1 : 0);
      out.moveR = (down(RIGHT) ? 1 : 0) - (down(LEFT) ? 1 : 0);
      out.yaw = yaw;
      out.run = down(RUN);
      out.act = act; out.call = call; out.thermos = thermos;
      act = false; call = false; thermos = 0;
      return out;
    },
  };
}
