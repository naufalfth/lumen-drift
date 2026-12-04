// The survey scan: get close to a site, start a scan, and the answer arrives a moment
// later as a pulse, a result panel and a log entry. A scan is the game's one verb that
// changes the next move: ice refuels, the derelict repairs, the anomaly folds the chart.

import { SCAN } from './config.js';
import { logEntry } from './log.js';
import { distance } from './ship.js';

export const EVENT_SCANNED = 1;
export const EVENT_JUMP = 2;

/** The nearest unscanned site within scan range of the ship, or null. */
export function siteInRange(state) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = distance(state.ship.x, state.ship.y, site.x, site.y) - site.radius;
    if (d < SCAN.range && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

/** Begin a scan of `site`. Returns false when a scan is already running. */
export function startScan(state, site) {
  if (state.scan) return false;
  state.scan = { site, progress: 0 };
  state.pulse = { x: state.ship.x, y: state.ship.y, radius: 0 };
  return true;
}

/**
 * Advance an open scan one fixed step. The ship must hold position: drifting out of
 * range stalls the scan and its progress bleeds away. When it resolves, the site is
 * surveyed, its data joins the map, its effect applies, and the log records it.
 * Returns event flags.
 */
export function updateScan(state, dt) {
  if (!state.scan) return 0;
  const scan = state.scan;
  const inRange = distance(state.ship.x, state.ship.y, scan.site.x, scan.site.y) - scan.site.radius <= SCAN.range;
  if (!inRange) {
    // The beam loses lock: progress bleeds away instead of advancing.
    scan.progress = Math.max(0, scan.progress - (dt / SCAN.duration) * 0.5);
    return 0;
  }
  scan.progress += dt / SCAN.duration;
  if (state.pulse) state.pulse.radius = Math.min(SCAN.pulseRadius, state.pulse.radius + (SCAN.pulseRadius / SCAN.duration) * dt);
  if (scan.progress < 1) return 0;

  const site = scan.site;
  site.surveyed = true;
  state.scan = null;
  state.pulse = null;
  state.data = Math.min(100, state.data + site.value);
  state.stats.scans += 1;
  if (site.effect.fuel) state.fuel = Math.min(100, state.fuel + site.effect.fuel);
  if (site.effect.hull) state.hull = Math.min(100, state.hull + site.effect.hull);
  state.result = { site, until: state.time + 6 };
  state.toast = { text: `Discovered: ${site.name} — ${site.title}`, until: state.time + 3.5 };
  logEntry(state, `${site.name}: ${site.title}. ${site.detail}`);

  let events = EVENT_SCANNED;
  if (site.effect.jump) {
    // The anomaly folds the chart: the ship jumps beside the farthest unsurveyed site,
    // or, when none is left, beside the star's far side. A shortcut that rewrites the route.
    let far = null;
    let farDist = -1;
    for (const other of state.sites) {
      if (other.surveyed || other === site) continue;
      const d = distance(site.x, site.y, other.x, other.y);
      if (d > farDist) { far = other; farDist = d; }
    }
    const anchor = far ?? { x: 150, y: 130 };
    state.ship.x = Math.min(1240, Math.max(40, anchor.x + 120));
    state.ship.y = Math.min(680, Math.max(40, anchor.y - 60));
    state.ship.vx = 0;
    state.ship.vy = 0;
    logEntry(state, `Wormhole: KS Lumen emerges near ${far ? far.name : 'Halcyon Prime'}.`);
    events |= EVENT_JUMP;
  }
  return events;
}
