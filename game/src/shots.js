// The screenshot scenes behind ?shot=start|play|discovery|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (fly to the nearest unsurveyed site, refuel at Thessa-3 when low, scan on
// arrival), so the frame is what a real game looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_SCANNED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { siteInRange } from './scan.js';
import { distance } from './ship.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const DISCOVERY_SECONDS = 60;
const END_LIMIT_SECONDS = 600;

/** The autopilot's current leg: a site id, or 'refuel' while it heads for Thessa-3. */
function chooseLeg(state) {
  if (state.fuel < 38) {
    const thessa = state.sites.find((s) => s.id === 'thessa');
    if (thessa && !thessa.surveyed) return thessa;
  }
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = distance(state.ship.x, state.ship.y, site.x, site.y);
    if (d < bestDist) { best = site; bestDist = d; }
  }
  return best;
}

/**
 * One autopilot decision: steer toward the current leg's site and scan when in range.
 * `leg` is kept on the caller so a refuel detour is not re-chosen every step.
 */
export function autopilot(state, leg) {
  if (!leg.current || leg.current.surveyed) leg.current = chooseLeg(state);
  const site = leg.current;
  if (!site) return { turn: 0, thrust: false, brake: false, scan: false, target: null };
  const near = siteInRange(state);
  const dist = distance(state.ship.x, state.ship.y, site.x, site.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  // Hold position while scanning: brake hard when close and still moving fast.
  const brake = (near === site || dist < 150) && speed > 45;
  return {
    turn: 0,
    thrust: false,
    brake,
    scan: near === site,
    target: { x: site.x, y: site.y },
  };
}

/**
 * Set `world` to the named scene (start, play, discovery or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, target: null }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  const leg = { current: null };
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'discovery' ? DISCOVERY_SECONDS : PLAY_SECONDS;
  let scanned = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(state, leg), false);
    if (events & EVENT_SCANNED) scanned += 1;
    if (name === 'discovery' && state.scan) {
      // Freeze the frame mid-scan: pulse out, ring filling, panel about to land.
      for (let extra = 0; extra < Math.floor(0.9 / STEP); extra += 1) {
        world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, target: null }, false);
        if (!state.scan) break;
      }
      return { screen: SCREEN_PLAY, best: 0 };
    }
    if (name === 'play' && scanned >= 2) break;
    if (events & EVENT_OVER) break;
  }
  const over = state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over && state.over === 'win' ? 100 : state.data };
}
