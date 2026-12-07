// Pitch, teams and match tuning for Pocket Pitch Soccer — the one place that
// knows the size of the field, the colours of the two kits and the match rules.
export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands; the whole match is drawn in one fixed
// top-down view so the pitch, both goals, both teams, the ball, the
// scoreboard and the clock are on screen together at all times.
export const PITCH = { x: 96, y: 84, w: 1088, h: 512 };
export const GOAL = { mouth: 150, depth: 26, bar: 64 }; // crossbar height (ball z)
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// A match lasts two minutes, or ends early when a side reaches three goals.
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Red Foxes',
    short: 'FOX',
    shirt: '#d8402f',
    trim: '#ffffff',
    shorts: '#7c1d12',
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Blue Wolves',
    short: 'WOL',
    shirt: '#2f6fd8',
    trim: '#ffffff',
    shorts: '#173a6e',
    attacks: -1, // attacks the left-hand goal
  },
};

// Formation spots as fractions of the pitch from the team's own goal line
// (u: 0 = own goal line, 1 = opponent goal line; v: 0 = top touchline).
// 5v5: goalkeeper, two defenders, one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', num: 1, u: 0.055, v: 0.5 },
  { role: 'DF', num: 4, u: 0.26, v: 0.26 },
  { role: 'DF', num: 5, u: 0.26, v: 0.74 },
  { role: 'MF', num: 8, u: 0.5, v: 0.5 },
  { role: 'FW', num: 10, u: 0.72, v: 0.5 },
];
export const AWAY_NUMBERS = [1, 2, 3, 6, 9];

// Player movement, in pixels per second.
export const PLAYER = {
  radius: 13,
  baseSpeed: 168,
  sprintSpeed: 232,
  tiredSpeed: 118,
  carryFactor: 0.92, // dribbling is a touch slower than running free
  accel: 1400,
  staminaMax: 100,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 9, // per second while not sprinting
  tiredBelow: 22, // stamina under this: tired speed, no sprint
};

// Ball physics, in pixels (and pixels per second) on the pitch plane.
export const BALL = {
  radius: 10, // drawn big on purpose: the ball must stay readable in a 768px contact sheet
  passSpeed: 580,
  shotSpeed: 800,
  shotRise: 210, // upward (z) velocity of a shot: a shot that rises
  friction: 300, // free-ball deceleration on the turf
  trapRadius: 16, // a player traps a free ball this close
  receiverRadius: 26, // the intended pass receiver traps from further out
  stealRadius: 26, // an opponent this close to the carrier starts a tackle
  stealSeconds: 0.35, // pressing that long wins the ball
  dribbleGap: 15, // ball sits this far ahead of the carrier's feet
};

// How far the visible pass/shot trail remembers, in seconds.
export const TRAIL_SECONDS = 0.55;
