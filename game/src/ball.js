// The ball for Pocket Pitch Soccer: where it is on the pitch, how high it
// is off the turf (z — a shot rises, then drops), who owns it, and the fading
// trail a pass or a shot leaves behind so the move reads in a still frame.
import { BALL, GOAL, PITCH } from './config.js';
import { clamp } from './random.js';

export function createBall() {
  return {
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, // the player carrying it, or null while it travels
    lastTouch: null, // team key that touched it last
    receiver: null, // intended pass receiver, or null
    trail: [], // {x, y, age} points, newest last
    loose: false, // travelling free after a tackle or a clearance
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.receiver = null;
  ball.trail.length = 0;
  ball.loose = false;
}

// Kick the ball from (x, y) toward (tx, ty) at `speed`, optionally rising.
export function kick(ball, x, y, tx, ty, speed, rise, receiver) {
  const angle = Math.atan2(ty - y, tx - x);
  ball.x = x;
  ball.y = y;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = rise || 0;
  ball.owner = null;
  ball.receiver = receiver || null;
  ball.loose = false;
  ball.trail.length = 0;
}

// Step the free ball: turf friction, gravity on its height, trail memory.
export function stepBall(ball, dt) {
  if (ball.owner) {
    ball.trail.length = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0 || ball.vz > 0) ball.vz -= 520 * dt; // gravity
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const next = Math.max(0, speed - BALL.friction * dt);
    ball.vx = (ball.vx / speed) * next;
    ball.vy = (ball.vy / speed) * next;
  }
  ball.trail.push({ x: ball.x, y: ball.y, age: 0 });
  for (const point of ball.trail) point.age += dt;
  while (ball.trail.length > 0 && ball.trail[0].age > 0.55) ball.trail.shift();
}

// Where the ball is heading across a goal line: 'home' if it crosses the
// left line (the away side's goal), 'away' if it crosses the right line.
export function crossedGoalLine(ball) {
  if (ball.x < PITCH.x) return 'home';
  if (ball.x > PITCH.x + PITCH.w) return 'away';
  return null;
}

// True when the ball is between the posts of the goal it is crossing.
export function insideMouth(ball) {
  const top = PITCH.y + PITCH.h / 2 - GOAL.mouth / 2;
  const bottom = PITCH.y + PITCH.h / 2 + GOAL.mouth / 2;
  return ball.y > top && ball.y < bottom;
}

export function ballInPlay(ball) {
  return ball.x > PITCH.x - 34 && ball.x < PITCH.x + PITCH.w + 34
    && ball.y > PITCH.y - 26 && ball.y < PITCH.y + PITCH.h + 26;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function clampBallToPitch(ball) {
  ball.x = clamp(ball.x, PITCH.x - 40, PITCH.x + PITCH.w + 40);
  ball.y = clamp(ball.y, PITCH.y - 30, PITCH.y + PITCH.h + 30);
}
