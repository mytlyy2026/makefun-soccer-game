// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same AI that plays both sides in a real match, so the frame is what
// a short game really looks like — and the same seed always gives the same
// frame.
import { CENTRE, PITCH } from './config.js';
import { choosePassTarget } from './ai.js';
import { doPass, resetMatch, STEP, stepAutopilot } from './world.js';

const START_SECONDS = 0; // the cover is the kickoff itself: formation set, ball at centre
const PLAY_SECONDS = 38;
const GOAL_LIMIT_SECONDS = 110;
const END_LIMIT_SECONDS = 135;
const SAMPLE = STEP;

// Run the autopilot forward for `seconds`, stopping early when `until`
// returns true.
function simulate(world, seconds, until) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepAutopilot(world, SAMPLE);
    if (until && until(world)) return true;
  }
  return until ? until(world) : true;
}

// After the play scene's simulation, make sure a pass is travelling when the
// shutter falls, so the trail reads in the frame.
function forcePassInFlight(world) {
  const carrier = world.ball.owner;
  if (!carrier) return;
  const target = choosePassTarget(world, carrier, carrier.face, carrier.faceY);
  if (target) doPass(world, carrier, target, null);
  else doPass(world, carrier, null, { x: CENTRE.x + 200 * (carrier.team === 'home' ? 1 : -1), y: CENTRE.y });
  for (let i = 0; i < Math.floor(0.28 / SAMPLE); i += 1) stepAutopilot(world, SAMPLE);
}

// A goal the simulation never produced: put the ball a step inside the net
// with a trail behind it, and raise the same celebration the real goal path
// raises. Only used when the autopilot goes goalless for a whole half.
function scriptGoal(world, team) {
  const attackX = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const dir = team === 'home' ? 1 : -1;
  const y = CENTRE.y + 18;
  world.ball.x = attackX + dir * 12;
  world.ball.y = y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.receiver = null;
  world.ball.trail = [];
  for (let i = 6; i >= 0; i -= 1) {
    world.ball.trail.push({ x: attackX - dir * i * 26, y: y - i * 3, age: i * 0.04 });
  }
  world.score[team] += 1;
  world.stats.goals.push({ team, time: world.clock, scorer: `${team === 'home' ? 'FOX' : 'WOL'} 10` });
  world.goalInfo = { team, scorer: `${team === 'home' ? 'FOX' : 'WOL'} 10`, time: world.clock };
  world.phase = 'goal';
  world.goalTimer = 2.4;
  world.crowd = 1;
  world.events.push({ type: 'goal', when: world.clock });
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetMatch(world);
  world.autopilot = true;
  world.phase = 'play';
  if (name === 'start') {
    simulate(world, START_SECONDS);
    return { screen: 'play' };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    forcePassInFlight(world);
    return { screen: 'play' };
  }
  if (name === 'goal') {
    const scored = simulate(world, GOAL_LIMIT_SECONDS, (w) => w.phase === 'goal');
    if (!scored) scriptGoal(world, 'home');
    // Let the celebration breathe, but not so long the ball has settled:
    // keep it near the line, still carrying its trail, so the still frame
    // shows the ball crossing rather than resting in the net.
    for (let i = 0; i < Math.floor(0.35 / SAMPLE); i += 1) stepAutopilot(world, SAMPLE);
    return { screen: 'goal' };
  }
  // end: a whole match, first to three or the two-minute whistle.
  simulate(world, END_LIMIT_SECONDS, (w) => w.phase === 'fulltime');
  if (world.phase !== 'fulltime') {
    // The clock alone ends it; a long autopilot always gets there, but never
    // hand the shutter a match that has not ended.
    world.phase = 'fulltime';
  }
  return { screen: 'fulltime' };
}
