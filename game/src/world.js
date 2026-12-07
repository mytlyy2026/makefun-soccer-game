// The match itself for Pocket Pitch Soccer: kickoff, the clock, goals, the
// full-time whistle, and the stats the results sheet shows. One fixed step
// (1/60 s) advances everything, driven by the seeded RNG, so a match replays
// exactly from its seed.
import { BALL, CENTRE, GOAL, MATCH_SECONDS, PITCH, TEAMS, WIN_GOALS } from './config.js';
import { ballInPlay, ballSpeed, createBall, crossedGoalLine, insideMouth, kick, placeBall, stepBall } from './ball.js';
import { createPlayers, dribbleBall, movePlayer } from './players.js';
import { aimShot, decideAction } from './ai.js';
import { clamp, dist, mulberry32 } from './random.js';

export const STEP = 1 / 60;

export function createWorld(seed) {
  const world = {
    seed,
    rng: mulberry32(seed),
    phase: 'title', // title | play | goal | fulltime
    paused: false,
    clock: 0,
    score: { home: 0, away: 0 },
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      passesDone: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      goals: [], // { team, time, scorer }
    },
    players: createPlayers(),
    ball: createBall(),
    goalTimer: 0,
    goalInfo: null, // { team, scorer, time }
    crowd: 0.15, // crowd excitement 0..1; 1 is a full roar
    animTime: 0,
    events: [], // drained by main.js each frame: kick, pass, goal, whistle, save
    kickoffTeam: 'home',
    autopilot: false, // when true the AI plays the captain too (screenshots)
    crowdDots: [],
  };
  // The crowd is seated once, from the match seed — the same every replay.
  const rng = mulberry32(seed * 7919 + 13);
  for (let side = 0; side < 4; side += 1) {
    for (let i = 0; i < 260; i += 1) {
      world.crowdDots.push({
        side,
        t: rng(),
        u: rng(),
        colour: rng() < 0.45 ? '#d8402f' : rng() < 0.9 ? '#2f6fd8' : ['#f2c14e', '#e8e8e8', '#7ec850', '#e07ab8'][Math.floor(rng() * 4)],
        phase: rng() * Math.PI * 2,
        size: 2 + rng() * 2.5,
      });
    }
  }
  resetMatch(world);
  return world;
}

export function resetPositions(world, kickoffTeam) {
  for (const player of world.players.all) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.stamina = 100;
    player.tired = false;
    player.kickCooldown = 0;
    player.settle = 0;
    player.tackleTime = 0;
    player.face = player.team === 'home' ? 1 : -1;
    player.faceY = 0;
  }
  const kicker = (kickoffTeam === 'home' ? world.players.home : world.players.away)
    .find((p) => p.role === 'FW');
  kicker.x = CENTRE.x - (kickoffTeam === 'home' ? 26 : -26);
  kicker.y = CENTRE.y;
  // The midfielders' formation spot is the centre spot itself, so at a
  // kickoff they would stand on top of the kicker and the ball: step both
  // just outside the centre circle instead.
  const homeMF = world.players.home.find((p) => p.role === 'MF');
  const awayMF = world.players.away.find((p) => p.role === 'MF');
  homeMF.x = CENTRE.x - 110;
  homeMF.y = CENTRE.y - 80;
  awayMF.x = CENTRE.x + 110;
  awayMF.y = CENTRE.y + 80;
  placeBall(world.ball, CENTRE.x, CENTRE.y);
  world.ball.owner = kicker;
  world.ball.lastTouch = kickoffTeam;
}

export function resetMatch(world) {
  world.phase = 'title';
  world.clock = 0;
  world.score = { home: 0, away: 0 };
  world.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    passesDone: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    goals: [],
  };
  world.goalTimer = 0;
  world.goalInfo = null;
  world.crowd = 0.15;
  world.animTime = 0;
  world.events.length = 0;
  world.kickoffTeam = 'home';
  resetPositions(world, 'home');
}

export function startMatch(world) {
  resetMatch(world);
  world.phase = 'play';
  world.events.push({ type: 'whistle', when: world.clock });
}

// --- Kicking ----------------------------------------------------------------

export function doPass(world, carrier, target, point) {
  if (carrier.kickCooldown > 0) return false;
  const tx = target ? target.x + target.vx * 0.25 : point.x;
  const ty = target ? target.y + target.vy * 0.25 : point.y;
  kick(world.ball, carrier.x, carrier.y, tx, ty, BALL.passSpeed, 0, target || null);
  world.ball.lastTouch = carrier.team;
  world.stats.passes[carrier.team] += 1;
  carrier.kickCooldown = 0.35;
  world.events.push({ type: 'pass', when: world.clock });
  return true;
}

export function doShoot(world, shooter) {
  if (shooter.kickCooldown > 0) return false;
  const aim = aimShot(world, shooter);
  kick(world.ball, shooter.x, shooter.y, aim.x, aim.y, BALL.shotSpeed, BALL.shotRise, null);
  world.ball.lastTouch = shooter.team;
  world.stats.shots[shooter.team] += 1;
  shooter.kickCooldown = 0.6;
  world.events.push({ type: 'shoot', when: world.clock });
  return true;
}

// --- Goals and endings ------------------------------------------------------

function onGoal(world, scoringTeam, scorer) {
  world.score[scoringTeam] += 1;
  const info = { team: scoringTeam, scorer: scorer ? scorer.name : TEAMS[scoringTeam].short, time: world.clock };
  world.stats.goals.push(info);
  world.goalInfo = info;
  world.phase = 'goal';
  world.goalTimer = 2.4;
  world.crowd = 1;
  world.events.push({ type: 'goal', when: world.clock });
  // The ball stays in the net for the celebration, not flying off the pitch.
  const ball = world.ball;
  const dir = scoringTeam === 'home' ? 1 : -1;
  ball.x = (scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x) + dir * 10;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.owner = null;
  ball.receiver = null;
}

function endMatch(world) {
  world.phase = 'fulltime';
  world.events.push({ type: 'whistle', when: world.clock });
}

function deadBallToKeeper(world, defendingTeam) {
  const keeper = (defendingTeam === 'home' ? world.players.home : world.players.away)
    .find((p) => p.role === 'GK');
  placeBall(world.ball, keeper.x + (defendingTeam === 'home' ? 20 : -20), keeper.y);
  world.ball.owner = keeper;
  world.ball.lastTouch = defendingTeam;
  world.events.push({ type: 'whistle', when: world.clock });
}

// --- One fixed step ---------------------------------------------------------

export function step(world, human, dt) {
  world.animTime += dt;
  if (world.phase === 'goal') {
    stepBall(world.ball, dt);
    world.goalTimer -= dt;
    world.crowd = Math.max(0.6, world.crowd - dt * 0.25);
    if (world.goalTimer <= 0) {
      if (world.score.home >= WIN_GOALS || world.score.away >= WIN_GOALS) {
        endMatch(world);
      } else {
        // The side that conceded kicks off again.
        const conceding = world.goalInfo.team === 'home' ? 'away' : 'home';
        world.kickoffTeam = conceding;
        resetPositions(world, conceding);
        world.phase = 'play';
      }
    }
    return;
  }
  if (world.phase !== 'play' || world.paused) return;

  world.clock += dt;
  world.crowd = Math.max(0.12, world.crowd - dt * 0.12);
  const ball = world.ball;

  // Possession time accrues to whoever carries the ball.
  if (ball.owner) world.stats.possession[ball.owner.team] += dt;

  // Decide and move every player.
  for (const player of world.players.all) {
    if (player.settle > 0) player.settle -= dt;
    let action;
    if (player.controlled && !world.autopilot && human) {
      action = {
        mx: human.move.x, my: human.move.y,
        pass: human.pass, shoot: human.shoot,
        sprint: human.move.x !== 0 || human.move.y !== 0 ? human.sprint : false,
        passTarget: human.passTarget, passPoint: human.passPoint,
      };
    } else {
      action = decideAction(world, player);
    }
    const carrying = ball.owner === player;
    movePlayer(player, action.mx, action.my, action.sprint, dt, carrying);
    if (carrying) {
      dribbleBall(player, ball);
      if (action.shoot) doShoot(world, player);
      else if (action.pass) {
        if (action.passTarget) doPass(world, player, action.passTarget, null);
        else if (action.passPoint) doPass(world, player, null, action.passPoint);
      }
    }
  }

  // Tackles: an opponent pressing the carrier long enough wins the ball.
  if (ball.owner) {
    const carrier = ball.owner;
    const foes = carrier.team === 'home' ? world.players.away : world.players.home;
    for (const foe of foes) {
      if (dist(foe.x, foe.y, carrier.x, carrier.y) < BALL.stealRadius) {
        foe.tackleTime += dt;
        if (foe.tackleTime >= BALL.stealSeconds) {
          foe.tackleTime = 0;
          const angle = Math.atan2(foe.y - carrier.y, foe.x - carrier.x);
          kick(ball, carrier.x, carrier.y, carrier.x + Math.cos(angle) * 60, carrier.y + Math.sin(angle) * 60, 260, 0, null);
          ball.loose = true;
          ball.lastTouch = foe.team;
          carrier.kickCooldown = 0.5;
          world.events.push({ type: 'tackle', when: world.clock });
          break;
        }
      } else {
        foe.tackleTime = 0;
      }
    }
  }

  // A free ball rolls, can be trapped, and can cross a line. The nearest
  // player to the ball traps it first — checking in team order would hand
  // every loose ball to the home side.
  if (!ball.owner) {
    stepBall(ball, dt);
    const byDistance = [...world.players.all]
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    for (const player of byDistance) {
      if (player.kickCooldown > 0) continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      // The keeper reads a rising shot: a bigger glove and room for height.
      const radius = ball.receiver === player
        ? BALL.receiverRadius
        : player.role === 'GK' ? 26 : BALL.trapRadius;
      const maxZ = player.role === 'GK' ? 70 : 34;
      const maxSpeed = player.role === 'GK' ? 950 : 660;
      if (d < radius && ball.z < maxZ && ballSpeed(ball) < maxSpeed) {
        if (ball.receiver === player) world.stats.passesDone[player.team] += 1;
        if (ballSpeed(ball) > 620) world.events.push({ type: 'save', when: world.clock });
        ball.owner = player;
        ball.lastTouch = player.team;
        ball.receiver = null;
        ball.trail.length = 0;
        ball.loose = false;
        player.settle = 0.5; // first touch: take it, then decide
        dribbleBall(player, ball);
        break;
      }
    }
  }

  // Goals, and balls that leave the pitch.
  if (!ball.owner) {
    const crossed = crossedGoalLine(ball);
    if (crossed) {
      if (insideMouth(ball) && ball.z < GOAL.bar) {
        // Crossing the left line scores for the away side, the right for home.
        const scoring = crossed === 'home' ? 'away' : 'home';
        const scorer = ball.lastTouch === scoring
          ? world.players[scoring].reduce((best, p) => (dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best))
          : null;
        onGoal(world, scoring, scorer);
        return;
      }
      // Over the bar or wide: goal kick to the side defending that goal.
      deadBallToKeeper(world, crossed === 'home' ? 'home' : 'away');
    } else if (!ballInPlay(ball)) {
      // Thrown out over a touchline: the other side's keeper restarts.
      const other = ball.lastTouch === 'home' ? 'away' : 'home';
      deadBallToKeeper(world, other);
    }
  }

  // The whistle: time up, or first to three.
  if (world.clock >= MATCH_SECONDS || world.score.home >= WIN_GOALS || world.score.away >= WIN_GOALS) {
    endMatch(world);
  }
}

// Step the match with the AI playing both sides — the deterministic
// screenshot scenes and the autopilot behind them.
export function stepAutopilot(world, dt) {
  step(world, null, dt);
}

export function clockText(clock) {
  const total = Math.floor(clock);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function goalTimes(world) {
  return world.stats.goals.map((g) => ({ ...g, at: clockText(g.time) }));
}

export function fastestGoal(world) {
  if (world.stats.goals.length === 0) return null;
  return world.stats.goals.reduce((a, b) => (a.time < b.time ? a : b));
}

export function possessionPct(world) {
  const total = world.stats.possession.home + world.stats.possession.away;
  if (total < 1) return { home: 50, away: 50 };
  return {
    home: Math.round((world.stats.possession.home / total) * 100),
    away: Math.round((world.stats.possession.away / total) * 100),
  };
}

export { clamp };
