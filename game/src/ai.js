// The football brain of Pocket Pitch Soccer: how teammates hold a shape,
// how opponents press the ball, when a carrier passes or shoots, and how the
// goalkeeper reads a shot. The same brain drives the AI side in a real game
// and every player in the deterministic screenshot scenes.
import { BALL, GOAL, PITCH, TEAMS } from './config.js';
import { clamp, dist } from './random.js';

function goalCentre(team) {
  const x = team.attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

function ownGoalCentre(team) {
  const x = team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}

function opponentsOf(world, player) {
  return player.team === 'home' ? world.players.away : world.players.home;
}

function teammatesOf(world, player) {
  return player.team === 'home' ? world.players.home : world.players.away;
}

function nearestTo(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of list) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

// How open a teammate is: distance to the nearest opponent.
function openness(world, mate) {
  return nearestTo(opponentsOf(world, mate), mate.x, mate.y).dist;
}

// Pick the pass that moves the attack forward: a teammate ahead of the
// carrier, open, and roughly in the direction the carrier is facing.
export function choosePassTarget(world, carrier, dirX, dirY) {
  const mates = teammatesOf(world, carrier).filter((m) => m !== carrier);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 620) continue;
    // Forward progress in the attacking direction matters most.
    const forward = (dx * carrierTeam(world, carrier).attacks) / Math.max(1, d);
    const align = dirX !== undefined && (dirX !== 0 || dirY !== 0)
      ? (dx * dirX + dy * dirY) / (d * Math.hypot(dirX, dirY))
      : 0;
    const score = forward * 2 + align * 1.5 + Math.min(1, openness(world, mate) / 120) - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function carrierTeam(world, carrier) {
  return TEAMS[carrier.team];
}

// Where a player without the ball should stand: their formation spot,
// shifted up the pitch with the ball when their team attacks, dropped
// toward their own goal when they defend.
function shapeSpot(world, player) {
  const ball = world.ball;
  const team = carrierTeam(world, player);
  const attacking = world.ball.owner && world.ball.owner.team === player.team;
  const progress = (ball.x - PITCH.x) / PITCH.w; // 0 = home goal, 1 = away goal
  // Everyone shifts up the pitch with the ball, toward whichever end it is
  // at — the same formula for both teams, or the away side's shape would
  // drift away from its own attacks.
  const shift = (progress - 0.5) * 190;
  const defendPull = attacking ? 0 : (team.attacks === 1 ? -50 : 50) * (0.5 - Math.abs(progress - 0.5));
  return {
    x: clamp(player.homeX + shift + defendPull, PITCH.x + 24, PITCH.x + PITCH.w - 24),
    y: clamp(player.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.28, PITCH.y + 30, PITCH.y + PITCH.h - 30),
  };
}

// Aim a shot at the far corner from the goalkeeper, with a little error.
export function aimShot(world, shooter) {
  const team = carrierTeam(world, shooter);
  const target = goalCentre(team);
  const keeper = opponentsOf(world, shooter).find((p) => p.role === 'GK');
  const farSide = keeper && keeper.y > target.y ? -1 : 1;
  const spread = GOAL.mouth / 2 - 14;
  const aimY = target.y + farSide * spread * 0.75;
  const err = (world.rng() - 0.5) * 26;
  return { x: target.x, y: aimY + err };
}

// One decision for one player: where to run, whether to pass or shoot.
// `world.rng` is the seeded match RNG, so AI decisions replay exactly.
export function decideAction(world, player) {
  const ball = world.ball;
  const team = carrierTeam(world, player);
  const foes = opponentsOf(world, player);
  const action = { mx: 0, my: 0, pass: false, shoot: false, sprint: false, passTarget: null, passPoint: null };

  // --- With the ball: shoot when close, pass when pressed, else dribble up.
  // A goalkeeper who has just caught it distributes at once, never dribbles.
  if (ball.owner === player) {
    const target = goalCentre(team);
    const goalDist = dist(player.x, player.y, target.x, target.y);
    const presser = nearestTo(foes, player.x, player.y);
    const pressed = presser.dist < 64;
    if (player.role === 'GK') {
      const mate = choosePassTarget(world, player, player.face, player.faceY);
      if (mate) {
        action.pass = true;
        action.passTarget = mate;
      } else {
        action.pass = true;
        action.passPoint = { x: player.x + team.attacks * 260, y: PITCH.y + PITCH.h / 2 };
      }
      return action;
    }
    if (goalDist < 240 && player.kickCooldown <= 0) {
      action.shoot = true;
      return action;
    }
    // Pressed: pass, but only to a genuinely open teammate, or when two
    // opponents are on the carrier at once. Otherwise take the defender on:
    // dribbling past a presser is how a move starts.
    if (pressed && player.settle <= 0) {
      const mate = choosePassTarget(world, player, player.face, player.faceY);
      const swarm = foes.filter((f) => dist(f.x, f.y, player.x, player.y) < 60).length;
      if (mate && (openness(world, mate) > 70 || swarm >= 2)) {
        action.pass = true;
        action.passTarget = mate;
        return action;
      }
    }
    if (goalDist > 420 && player.settle <= 0 && world.rng() < 0.02) {
      const mate = choosePassTarget(world, player, player.face, player.faceY);
      if (mate) {
        action.pass = true;
        action.passTarget = mate;
        return action;
      }
    }
    // Dribble at the goal, steering around the nearest defender.
    let mx = target.x - player.x;
    let my = target.y - player.y;
    if (presser.dist < 90) {
      const away = Math.atan2(player.y - presser.player.y, player.x - presser.player.x);
      mx += Math.cos(away) * 120;
      my += Math.sin(away) * 120;
    }
    const len = Math.hypot(mx, my);
    action.mx = mx / len;
    action.my = my / len;
    action.sprint = pressed && player.stamina > 30;
    return action;
  }

  // --- Goalkeeper without the ball: hold the line, track the ball, rush a
  // close loose ball.
  if (player.role === 'GK') {
    const own = ownGoalCentre(team);
    const anchorX = own.x + (team.attacks === 1 ? 26 : -26);
    const anchorY = clamp(ball.y, own.y - GOAL.mouth / 2 + 6, own.y + GOAL.mouth / 2 - 6);
    if (!ball.owner && dist(player.x, player.y, ball.x, ball.y) < 150) {
      action.mx = ball.x - player.x;
      action.my = ball.y - player.y;
      action.sprint = true;
    } else {
      action.mx = anchorX - player.x;
      action.my = anchorY - player.y;
    }
    const len = Math.hypot(action.mx, action.my);
    if (len > 4) {
      action.mx /= len;
      action.my /= len;
    }
    return action;
  }

  // --- Teammate has the ball: move to a support spot, up the pitch.
  if (ball.owner && ball.owner.team === player.team) {
    const spot = shapeSpot(world, player);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 8) {
      action.mx = dx / len;
      action.my = dy / len;
      action.sprint = len > 220;
    }
    return action;
  }

  // --- The ball is free: the nearest player on each side chases it.
  if (!ball.owner) {
    const mine = nearestTo(teammatesOf(world, player), ball.x, ball.y);
    if (mine.player === player) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        action.mx = dx / len;
        action.my = dy / len;
        action.sprint = len > 140;
      }
      return action;
    }
    const spot = shapeSpot(world, player);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 8) {
      action.mx = dx / len;
      action.my = dy / len;
    }
    return action;
  }

  // --- Opponent has the ball: the nearest presses, the rest hold shape
  // goal-side. One presser, not a swarm: the carrier must be able to beat
  // a man, or nobody ever gets a shot away.
  const carrier = ball.owner;
  const pressers = [...teammatesOf(world, player)]
    .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
  if (pressers[0] === player) {
    const dx = carrier.x - player.x;
    const dy = carrier.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 4) {
      action.mx = dx / len;
      action.my = dy / len;
      // Sprint only to close a gap; in tight, run at the carrier's pace.
      action.sprint = len > 260;
    }
    return action;
  }
  const spot = shapeSpot(world, player);
  const dx = spot.x - player.x;
  const dy = spot.y - player.y;
  const len = Math.hypot(dx, dy);
  if (len > 8) {
    action.mx = dx / len;
    action.my = dy / len;
  }
  return action;
}

// The pass a human means: toward a clicked teammate, else toward the clicked
// spot, else the best teammate in the direction the captain is moving.
export function humanPassTarget(world, captain, move, click) {
  if (click) {
    const mates = teammatesOf(world, captain).filter((m) => m !== captain);
    const near = nearestTo(mates, click.x, click.y);
    if (near.dist < 70) return { target: near.player, point: null };
    return { target: null, point: { x: click.x, y: click.y } };
  }
  const dirX = move.x !== 0 || move.y !== 0 ? move.x : captain.face;
  const dirY = move.x !== 0 || move.y !== 0 ? move.y : captain.faceY;
  const target = choosePassTarget(world, captain, dirX, dirY);
  return { target, point: null };
}

export { BALL };
