// The picture of Pocket Pitch Soccer: the stands and their crowd, the
// marked pitch, the two goals and their nets, the two kits, a ball that
// reads at speed, and a scoreboard and clock that never leave the screen.
// The HUD hugs the corners so the pitch stays the star.
import { BALL, CANVAS, GOAL, MATCH_SECONDS, PITCH, TEAMS } from './config.js';
import { ballSpeed } from './ball.js';
import { clockText, fastestGoal, possessionPct } from './world.js';

const WHITE = '#ffffff';
const LINE = 'rgba(255,255,255,0.92)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, colour, align) {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// --- The ground -------------------------------------------------------------

function drawStands(ctx, world) {
  // The ground around the pitch: dark terracing with a seated crowd.
  ctx.fillStyle = '#1d2b1f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = '#27382a';
  roundRect(ctx, 56, 44, PITCH.w + 80, PITCH.h + 80, 18);
  ctx.fill();
  const top = PITCH.y + PITCH.h / 2;
  for (const dot of world.crowdDots) {
    // A goal sets the crowd jumping: a wave that runs through the stands.
    const jump = world.crowd * Math.max(0, Math.sin(world.animTime * 7 + dot.phase)) * 7;
    let x;
    let y;
    if (dot.side === 0) {
      x = 70 + dot.t * (CANVAS.width - 140);
      y = 56 + dot.u * 22 - jump;
    } else if (dot.side === 1) {
      x = 70 + dot.t * (CANVAS.width - 140);
      y = CANVAS.height - 78 + dot.u * 22 - jump;
    } else if (dot.side === 2) {
      x = 66 + dot.u * 22;
      y = 60 + dot.t * (CANVAS.height - 120) - jump;
    } else {
      x = CANVAS.width - 66 - dot.u * 22;
      y = 60 + dot.t * (CANVAS.height - 120) - jump;
    }
    ctx.fillStyle = dot.colour;
    // A goal sets the crowd jumping AND visibly bigger/brighter, so the
    // celebration reads in a still frame, not just in motion.
    const cheer = world.crowd * 0.9;
    ctx.globalAlpha = 0.65 + 0.35 * Math.min(1, world.crowd + 0.35);
    ctx.beginPath();
    ctx.arc(x, y, dot.size * (1 + cheer), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Advertising boards between the crowd and the pitch.
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(PITCH.x - 14, PITCH.y - 12, PITCH.w + 28, 5);
  ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.h + 7, PITCH.w + 28, 5);
  text(ctx, 'POCKET PITCH  ·  SUNDAY LEAGUE  ·  MAKE.FUN', CANVAS.width / 2, PITCH.y + PITCH.h + 22, 'bold 11px Arial', '#f2c14e');
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes, then the white markings: boundary, halfway line and
  // centre circle, penalty boxes, six-yard boxes, spots, arcs, corners.
  const bands = 8;
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3aa63e' : '#329638';
    ctx.fillRect(x + (w / bands) * i, y, w / bands + 1, h);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  const boxW = 250;
  const boxD = 92;
  const sixW = 150;
  const sixD = 42;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * boxD), cy - boxW / 2, boxD, boxW);
    ctx.strokeRect(Math.min(gx, gx + dir * sixD), cy - sixW / 2, sixD, sixW);
    ctx.beginPath();
    ctx.arc(gx + dir * 64, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 64, cy, 58, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs and flags: the quarter circle lives inside the pitch.
    for (const cornerY of [y, y + h]) {
      const topCorner = cornerY === y;
      let start;
      let end;
      if (side === 0 && topCorner) { start = 0; end = Math.PI / 2; }
      else if (side === 0) { start = -Math.PI / 2; end = 0; }
      else if (topCorner) { start = Math.PI / 2; end = Math.PI; }
      else { start = Math.PI; end = Math.PI * 1.5; }
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, start, end);
      ctx.stroke();
      ctx.strokeStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(gx, cornerY);
      ctx.lineTo(gx, cornerY + (topCorner ? -14 : 14));
      ctx.stroke();
      ctx.strokeStyle = LINE;
    }
  }
}

// --- Goals ------------------------------------------------------------------

function drawGoal(ctx, side) {
  // side 0 = left goal (home defends it), side 1 = right goal.
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  const gx = side === 0 ? x : x + w;
  const dir = side === 0 ? -1 : 1;
  const top = cy - GOAL.mouth / 2;
  const bottom = cy + GOAL.mouth / 2;
  // Net: a pale mesh behind the mouth.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(gx + dir * ((GOAL.depth / 5) * i), top);
    ctx.lineTo(gx + dir * ((GOAL.depth / 5) * i), bottom);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(gx, top + (GOAL.mouth / 5) * i);
    ctx.lineTo(gx + dir * GOAL.depth, top + (GOAL.mouth / 5) * i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx + dir * GOAL.depth, top);
  ctx.lineTo(gx + dir * GOAL.depth, bottom);
  ctx.lineTo(gx, bottom);
  ctx.stroke();
}

// --- Ball and players -------------------------------------------------------

function drawTrail(ctx, world) {
  const trail = world.ball.trail;
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i += 1) {
    const a = trail[i - 1];
    const b = trail[i];
    const fade = 1 - b.age / 0.55;
    ctx.strokeStyle = `rgba(255,233,168,${(fade * 0.85).toFixed(2)})`;
    ctx.lineWidth = 1 + fade * 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function kitColour(player) {
  if (player.role === 'GK') return player.team === 'home' ? '#e8b93c' : '#8a5fd0';
  return TEAMS[player.team].shirt;
}

function drawPlayer(ctx, world, player) {
  const ball = world.ball;
  const carrying = ball.owner === player;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 10, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a shirt circle, trim ring, and a readable number.
  if (player.controlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = kitColour(player);
  ctx.beginPath();
  ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, String(player.num), player.x, player.y + 0.5, 'bold 11px Arial', '#ffffff');
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.face * 9, player.y + (player.faceY || 0) * 5);
  ctx.stroke();
  if (player.controlled) {
    text(ctx, 'YOU', player.x, player.y - 26, 'bold 11px Arial', '#ffe14d');
  }
  // Stamina bar under every player: sprinting is a choice with a cost.
  const w = 34;
  const frac = player.stamina / 100;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(player.x - w / 2, player.y + 17, w, 4);
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.22 ? '#f2c14e' : '#e05252';
  ctx.fillRect(player.x - w / 2, player.y + 17, w * frac, 3.5);
  if (carrying) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 16.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const speed = ballSpeed(ball);
  // Shadow stays on the turf while the ball itself rises.
  const lift = ball.z * 0.55;
  const shadowR = Math.max(3, BALL.radius - ball.z * 0.02);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed streaks behind a fast ball so it reads at speed.
  if (speed > 420 && ball.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 22, ball.y - lift - (ball.vy / speed) * 22);
    ctx.lineTo(ball.x - (ball.vx / speed) * 8, ball.y - lift - (ball.vy / speed) * 8);
    ctx.stroke();
  }
  const r = BALL.radius + ball.z * 0.012;
  // Halo so the ball stays readable when the screenshot is shrunk to a
  // contact-sheet thumbnail.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r + 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - r * 0.55, ball.y - lift - r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.arc(ball.x + r * 0.55, ball.y - lift + r * 0.4, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

// --- HUD: scoreboard, clock, and corner notes -------------------------------

function drawScoreboard(ctx, world) {
  const flashing = world.phase === 'goal' && world.goalInfo;
  const w = 360;
  const h = 52;
  const x = CANVAS.width / 2 - w / 2;
  const y = 8;
  const pulse = flashing ? 0.75 + 0.25 * Math.sin(world.animTime * 14) : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(12,18,14,0.82)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = flashing ? '#ffe14d' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = flashing ? 3 : 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.restore();
  const cy = y + h / 2;
  text(ctx, TEAMS.home.short, x + 52, cy, 'bold 22px Arial', TEAMS.home.shirt);
  text(ctx, TEAMS.away.short, x + w - 52, cy, 'bold 22px Arial', TEAMS.away.shirt);
  text(ctx, `${world.score.home}  –  ${world.score.away}`, x + w / 2, cy - 1, 'bold 26px Arial', '#ffffff');
  text(ctx, clockText(world.clock), x + w / 2, y + h - 12, 'bold 13px Arial', '#cfe3cf');
  text(ctx, `2:00 · FIRST TO 3`, x + w / 2, y + 10, 'bold 9px Arial', '#9db89d');
}

function drawCorners(ctx, world) {
  // Top-left: what this is. Top-right: the running shot count.
  text(ctx, 'POCKET PITCH SOCCER', 16, 24, 'bold 15px Arial', '#ffffff', 'left');
  text(ctx, '5 v 5  ·  top-down  ·  original', 16, 44, '12px Arial', '#cfe3cf', 'left');
  text(ctx, `SHOTS  ${TEAMS.home.short} ${world.stats.shots.home}  ·  ${TEAMS.away.short} ${world.stats.shots.away}`, CANVAS.width - 16, 24, 'bold 14px Arial', '#ffffff', 'right');
  const poss = possessionPct(world);
  text(ctx, `POSSESSION  ${poss.home}% – ${poss.away}%`, CANVAS.width - 16, 44, '12px Arial', '#cfe3cf', 'right');
  // Bottom-left: the controls. Bottom-right: the captain's legs.
  text(ctx, 'WASD / arrows move  ·  Space / J pass  ·  K shoot  ·  Shift sprint  ·  click to pass  ·  P pause  ·  M mute', 16, CANVAS.height - 16, '12px Arial', 'rgba(255,255,255,0.85)', 'left');
  const cap = world.players.captain;
  const bw = 150;
  const bx = CANVAS.width - 16 - bw;
  const by = CANVAS.height - 30;
  text(ctx, 'STAMINA', bx - 8, by + 6, 'bold 11px Arial', '#ffe14d', 'right');
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, bx, by, bw, 11, 5);
  ctx.fill();
  const frac = cap.stamina / 100;
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.22 ? '#f2c14e' : '#e05252';
  if (frac > 0.02) {
    roundRect(ctx, bx + 1, by + 1, (bw - 2) * frac, 9, 4);
    ctx.fill();
  }
  if (cap.tired) text(ctx, 'TIRED — EASE OFF', bx + bw / 2, by - 10, 'bold 11px Arial', '#ff9a9a');
}

// --- Overlays: title, goal, full time ---------------------------------------

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(8,14,10,${alpha})`;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,12,0.88)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, world) {
  dim(ctx, 0.45);
  const w = 560;
  const h = 300;
  const x = CANVAS.width / 2 - w / 2;
  const y = CANVAS.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  text(ctx, 'POCKET PITCH SOCCER', CANVAS.width / 2, y + 48, 'bold 38px Arial', '#ffffff');
  text(ctx, 'Red Foxes  vs  Blue Wolves  ·  5 v 5  ·  2 minutes  ·  first to 3', CANVAS.width / 2, y + 92, 'bold 15px Arial', '#f2c14e');
  text(ctx, 'Pass your way up the pitch, press to win it back,', CANVAS.width / 2, y + 132, '15px Arial', '#e8f0e8');
  text(ctx, 'and shoot before the whistle. Sprinting costs stamina.', CANVAS.width / 2, y + 156, '15px Arial', '#e8f0e8');
  text(ctx, 'WASD move  ·  Space / J pass  ·  K shoot  ·  click to pass', CANVAS.width / 2, y + 196, '14px Arial', '#cfe3cf');
  const blink = 0.65 + 0.35 * Math.sin(world.animTime * 4);
  ctx.save();
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER TO KICK OFF', CANVAS.width / 2, y + 248, 'bold 20px Arial', '#ffe14d');
  ctx.restore();
}

function drawGoalBanner(ctx, world) {
  const info = world.goalInfo;
  if (!info) return;
  const team = TEAMS[info.team];
  const pulse = 1 + 0.06 * Math.sin(world.animTime * 10);
  ctx.save();
  ctx.translate(CANVAS.width / 2, 250);
  ctx.scale(pulse, pulse);
  ctx.font = 'bold 84px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = team.shirt;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  text(ctx, `${info.scorer}  ·  ${team.name}  ·  ${clockText(info.time)}`, CANVAS.width / 2, 316, 'bold 20px Arial', '#ffffff');
  text(ctx, 'The crowd is on its feet', CANVAS.width / 2, 344, '15px Arial', '#ffe14d');
}

function drawFullTime(ctx, world) {
  dim(ctx, 0.5);
  const w = 600;
  const h = 380;
  const x = CANVAS.width / 2 - w / 2;
  const y = CANVAS.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  const winner = world.score.home === world.score.away ? null
    : world.score.home > world.score.away ? 'home' : 'away';
  text(ctx, 'FULL TIME', CANVAS.width / 2, y + 42, 'bold 34px Arial', '#ffffff');
  text(ctx, winner ? `${TEAMS[winner].name} win it` : 'Honours even', CANVAS.width / 2, y + 78, 'bold 16px Arial', '#f2c14e');
  text(ctx, `${TEAMS.home.short}  ${world.score.home}  –  ${world.score.away}  ${TEAMS.away.short}`, CANVAS.width / 2, y + 128, 'bold 40px Arial', '#ffffff');
  text(ctx, `Played ${clockText(Math.min(world.clock, MATCH_SECONDS))} of 2:00`, CANVAS.width / 2, y + 166, '14px Arial', '#cfe3cf');
  const rows = [
    ['Shots', world.stats.shots.home, world.stats.shots.away],
    ['Passes completed', world.stats.passesDone.home, world.stats.passesDone.away],
    ['Possession %', possessionPct(world).home, possessionPct(world).away],
  ];
  let ry = y + 200;
  for (const [label, homeV, awayV] of rows) {
    text(ctx, label, CANVAS.width / 2, ry, '14px Arial', '#cfe3cf');
    text(ctx, String(homeV), CANVAS.width / 2 - 150, ry, 'bold 15px Arial', '#ffffff');
    text(ctx, String(awayV), CANVAS.width / 2 + 150, ry, 'bold 15px Arial', '#ffffff');
    ry += 26;
  }
  const fast = fastestGoal(world);
  if (fast) {
    text(ctx, `Fastest goal: ${fast.scorer} at ${clockText(fast.time)}`, CANVAS.width / 2, ry + 8, 'bold 14px Arial', '#ffe14d');
  } else {
    text(ctx, 'No goals — a goalless draw', CANVAS.width / 2, ry + 8, 'bold 14px Arial', '#ffe14d');
  }
  text(ctx, 'Press R to play again', CANVAS.width / 2, y + h - 30, '14px Arial', '#cfe3cf');
}

// --- The frame --------------------------------------------------------------

export function render(ctx, world) {
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawTrail(ctx, world);
  // Players sort by y so the lower ones draw over the higher ones.
  const ordered = [...world.players.all].sort((a, b) => a.y - b.y);
  for (const player of ordered) drawPlayer(ctx, world, player);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  drawCorners(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  if (world.paused && world.phase === 'play') {
    dim(ctx, 0.4);
    text(ctx, 'PAUSED — P to resume', CANVAS.width / 2, CANVAS.height / 2, 'bold 30px Arial', '#ffffff');
  }
}

export { MATCH_SECONDS };
