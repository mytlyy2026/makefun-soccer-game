// The players of Pocket Pitch Soccer: who they are, where they stand, how
// fast they run, and the stamina that makes sprinting a choice — run your
// legs off and you slow down until they come back.
import { BALL, FORMATION, AWAY_NUMBERS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp } from './random.js';

export function createTeam(teamKey) {
  const team = TEAMS[teamKey];
  const players = FORMATION.map((slot, index) => {
    // Formation spots are measured from the team's own goal line; the away
    // side mirrors them across the centre of the pitch.
    const u = team.attacks === 1 ? slot.u : 1 - slot.u;
    const num = teamKey === 'home' ? slot.num : AWAY_NUMBERS[index];
    return {
      team: teamKey,
      role: slot.role,
      num,
      name: `${team.short} ${num}`,
      x: PITCH.x + u * PITCH.w,
      y: PITCH.y + slot.v * PITCH.h,
      homeX: PITCH.x + u * PITCH.w,
      homeY: PITCH.y + slot.v * PITCH.h,
      vx: 0, vy: 0,
      face: team.attacks, // facing the goal this team attacks
      faceY: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      tired: false,
      kickCooldown: 0,
      settle: 0, // first-touch pause after receiving: no instant pass
      tackleTime: 0, // how long this player has pressed the carrier
      controlled: false,
    };
  });
  return players;
}

// The human captains the home forward; the away side is all AI.
export function createPlayers() {
  const home = createTeam('home');
  const away = createTeam('away');
  const captain = home.find((p) => p.role === 'FW');
  captain.controlled = true;
  return { home, away, all: [...home, ...away], captain };
}

// Current top speed: sprinting is fast until the legs go, then it is slow.
export function topSpeed(player) {
  if (player.tired) return PLAYER.tiredSpeed;
  if (player.sprinting) return PLAYER.sprintSpeed;
  return PLAYER.baseSpeed;
}

// Move a player toward a steering vector (mx, my), normalised, for dt.
// Sprinting drains stamina; standing off lets it come back.
export function movePlayer(player, mx, my, sprint, dt, carrying) {
  const len = Math.hypot(mx, my);
  if (len < 0.01) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const wantSprint = sprint && !player.tired && player.stamina > 0;
    player.sprinting = wantSprint;
    let speed = topSpeed(player);
    if (carrying) speed *= PLAYER.carryFactor;
    const tx = (mx / len) * speed;
    const ty = (my / len) * speed;
    player.vx += (tx - player.vx) * Math.min(1, (PLAYER.accel / speed) * dt * 4);
    player.vy += (ty - player.vy) * Math.min(1, (PLAYER.accel / speed) * dt * 4);
    player.face = mx !== 0 ? Math.sign(mx) : player.face;
    player.faceY = my;
  }
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  player.tired = player.stamina < PLAYER.tiredBelow;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x - 30, PITCH.x + PITCH.w + 30);
  player.y = clamp(player.y, PITCH.y - 24, PITCH.y + PITCH.h + 24);
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

// The ball rides a step ahead of its carrier's feet, in the facing direction.
export function dribbleBall(player, ball) {
  const angle = Math.atan2(player.faceY || 0, player.face || 1);
  ball.x = player.x + Math.cos(angle) * BALL.dribbleGap;
  ball.y = player.y + Math.sin(angle) * BALL.dribbleGap;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}
