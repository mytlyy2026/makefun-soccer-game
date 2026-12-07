// Keyboard and mouse input for Pocket Pitch Soccer. Keys are held state;
// pass/shoot/pause are edge-triggered (pressed once per keydown) and are
// consumed by the game loop each step. A mouse click is a pass: toward the
// clicked spot, or straight to a clicked teammate.
import { CANVAS } from './config.js';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'pass', KeyJ: 'pass',
  KeyK: 'shoot',
  KeyP: 'pause', KeyM: 'mute',
  Enter: 'start',
  KeyR: 'restart',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, sprint: false };
  const pressed = { pass: false, shoot: false, pause: false, mute: false, start: false, restart: false };
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS.width,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (name === 'pass' || name === 'shoot' || name === 'pause' || name === 'mute' || name === 'start' || name === 'restart') {
      if (!event.repeat) pressed[name] = true;
    } else {
      held[name] = true;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name && held[name] !== undefined) held[name] = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('click', (event) => {
    const p = toGameCoords(event);
    mouse.clickX = p.x;
    mouse.clickY = p.y;
    mouse.clicked = true;
  });

  return {
    held,
    pressed,
    mouse,
    // Movement vector for the controlled player, normalised.
    moveVector() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    // Take and clear the edge-triggered presses after the loop reads them.
    consume() {
      const out = { ...pressed };
      for (const key of Object.keys(pressed)) pressed[key] = false;
      mouse.clicked = false;
      return out;
    },
  };
}
