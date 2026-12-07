// The wiring and loop for Pocket Pitch Soccer: read the URL (?shot= and
// ?seed= stage a deterministic screenshot scene), read input, step the
// match on a fixed clock, drain match events into sound, and draw the frame.
import { CANVAS } from './config.js';
import { createInput } from './input.js';
import { createWorld, STEP, startMatch, step } from './world.js';
import { humanPassTarget } from './ai.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
window.__soccer = { world };

// A screenshot scene: stage the real match, draw one frame, stop. The
// frame is deterministic from the seed — no loop, no wall-clock input.
if (shotName) {
  stageShot(shotName, world);
  render(ctx, world);
} else {
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= STEP) {
      acc -= STEP;
      tick();
    }
    render(ctx, world);
  }

  function tick() {
    const move = input.moveVector();
    const click = input.mouse.clicked
      ? { x: input.mouse.clickX, y: input.mouse.clickY }
      : null;
    const pressed = input.consume();
    if (pressed.mute) audio.toggleMute();
    if (pressed.start && world.phase === 'title') {
      audio.unlock();
      startMatch(world);
    }
    if (pressed.start && world.phase === 'fulltime') {
      audio.unlock();
      startMatch(world);
    }
    if (pressed.restart && world.phase !== 'title') {
      audio.unlock();
      startMatch(world);
    }
    if (pressed.pause && world.phase === 'play') world.paused = !world.paused;

    // The captain's orders for this step: pass toward a clicked teammate or
    // spot, else the best teammate in the direction of travel.
    let human = null;
    if (world.phase === 'play' && !world.paused) {
      const captain = world.players.captain;
      const pass = pressed.pass && world.ball.owner === captain;
      const shoot = pressed.shoot && world.ball.owner === captain;
      let passTarget = null;
      let passPoint = null;
      if (pass) {
        const picked = humanPassTarget(world, captain, move, click);
        passTarget = picked.target;
        passPoint = picked.point;
        // A bare click with no teammate near it still passes toward the spot.
        if (!passTarget && !passPoint && click) passPoint = click;
      }
      human = {
        move,
        sprint: input.held.sprint,
        pass,
        shoot,
        passTarget,
        passPoint,
      };
    }
    audio.unlock();
    step(world, human, STEP);
    // Match events become sound, in order, once each.
    while (world.events.length > 0) audio.play(world.events.shift());
  }

  requestAnimationFrame(frame);
}

// Read aloud, never shown: the status line screen readers announce.
const status = document.getElementById('status');
if (status) {
  status.textContent = 'Pocket Pitch Soccer: a 5 v 5 top-down soccer game. Move with WASD or the arrow keys, Space passes, K shoots.';
}
