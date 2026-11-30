// input.js — keyboard and mouse. P1 plays on A/D/W/S + F/G/H; P2 on the arrow
// keys + Numpad 1/2/3 (with K/L/; as alternates). The mouse clicks the title
// and select screens. `held` is a live snapshot the combat loop reads each
// frame; `pressed` fires once per keydown so a tap starts exactly one attack.

export const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  down: ['KeyS'],
  jab: ['KeyF'],
  kick: ['KeyG'],
  special: ['KeyH'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  down: ['ArrowDown'],
  jab: ['Numpad1', 'KeyK'],
  kick: ['Numpad2', 'KeyL'],
  special: ['Numpad3', 'Semicolon'],
};

export function createInput() {
  return {
    keys: new Set(), // currently held physical codes
    pressed: new Set(), // codes pressed since the last frame was consumed
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    input.mouse.y = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouse.clickY = ((e.clientY - r.top) / r.height) * 720;
    input.mouse.clicked = true;
  });
}

function readHeld(input, keyMap) {
  const held = {};
  for (const [action, codes] of Object.entries(keyMap)) {
    held[action] = codes.some((c) => input.keys.has(c));
  }
  return held;
}

/** Held-key snapshot for a player this frame (attacks stay held — the combat
 *  loop starts a move only from a fresh press, handled by `consumePresses`). */
export function heldInput(input, keyMap) {
  return readHeld(input, keyMap);
}

/** Which attack actions were freshly pressed since the last frame. */
export function consumePresses(input, keyMap) {
  const out = { jab: false, kick: false, special: false, jump: false };
  for (const action of ['jab', 'kick', 'special', 'jump']) {
    for (const code of keyMap[action]) {
      if (input.pressed.has(code)) { out[action] = true; break; }
    }
  }
  return out;
}

/** Clear the once-per-press set after the frame has read it. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

/** True when any of these physical codes was pressed this frame. */
export function wasPressed(input, codes) {
  return codes.some((c) => input.pressed.has(c));
}
