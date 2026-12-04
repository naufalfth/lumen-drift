// The Halcyon system: its state, its rules, and one fixed step that advances all of
// them. No drawing and no browser in here: the ship flies in ship.js, scans resolve
// in scan.js, and this module owns the clock, the flare front, the hazards and the
// win/lose conditions. step() returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens.

import { ASTEROIDS, FIELD, HAZARD, MISSION_SECONDS, SHIP, SITES, STAR } from './config.js';
import { range } from './random.js';
import { logEntry } from './log.js';
import { siteInRange, startScan, updateScan, EVENT_SCANNED } from './scan.js';
import { stepShip, distance } from './ship.js';

export const EVENT_SCAN_START = 8;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export { EVENT_SCANNED };

/** The flare front starts off the right edge and crosses the chart over the mission. */
function flareXAt(time) {
  return 1420 - (1520 * time) / MISSION_SECONDS;
}

export function createWorld(random) {
  const state = {
    time: 0,
    fuel: 100,
    hull: 100,
    data: 0,
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: 0, thrusting: false, braking: false },
    sites: [],
    asteroids: [],
    stars: [],
    nebulas: [],
    scan: null,
    pulse: null,
    result: null,
    toast: null,
    log: [],
    over: null,
    overReason: '',
    target: null,
    stats: { scans: 0, fuelBurned: 0, distance: 0 },
    targetReached: null,
  };

  function reset() {
    state.time = 0;
    state.fuel = 100;
    state.hull = 100;
    state.data = 0;
    state.ship.x = 640;
    state.ship.y = 620;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.ship.thrusting = false;
    state.ship.braking = false;
    state.sites = SITES.map((s) => ({ ...s, effect: { ...s.effect }, surveyed: false }));
    state.asteroids = [];
    for (let i = 0; i < ASTEROIDS.count; i += 1) {
      // The reef drifts around Koral Reef; a few rocks wander the open chart.
      const inReef = i < 10;
      const cx = inReef ? 420 : range(random, 120, 1160);
      const cy = inReef ? 300 : range(random, 120, 600);
      const angle = random() * Math.PI * 2;
      const speed = range(random, 4, ASTEROIDS.maxSpeed);
      state.asteroids.push({
        x: cx + range(random, -130, 130),
        y: cy + range(random, -110, 110),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: range(random, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
        spin: range(random, -1.2, 1.2),
        rot: random() * Math.PI * 2,
      });
    }
    state.stars = [];
    for (let i = 0; i < 170; i += 1) {
      state.stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        layer: 1 + Math.floor(random() * 3),
        radius: range(random, 0.6, 2.1),
        twinkle: random() * Math.PI * 2,
      });
    }
    state.nebulas = [
      { x: 300, y: 180, radius: 260, color: 0 },
      { x: 980, y: 560, radius: 300, color: 1 },
      { x: 700, y: 420, radius: 200, color: 2 },
      { x: 1100, y: 120, radius: 180, color: 0 },
    ];
    state.scan = null;
    state.pulse = null;
    state.result = null;
    state.toast = null;
    state.log = [];
    state.over = null;
    state.overReason = '';
    state.target = null;
    state.stats = { scans: 0, fuelBurned: 0, distance: 0 };
    logEntry(state, 'KS Lumen enters the Halcyon system. Six sites to survey before the flare arrives.');
    logEntry(state, 'Click a site on the chart to set a course. Press E near a site to scan it.');
  }

  function flareX() {
    return flareXAt(state.time);
  }

  function damageHull(amount, cause) {
    if (state.over) return;
    state.hull = Math.max(0, state.hull - amount);
    if (state.hull <= 0) {
      state.over = 'hull';
      state.overReason = cause;
    }
  }

  /**
   * One fixed step. `ctl` is { turn, thrust, brake, scan, target } from the player or
   * the autopilot. With `harmless` set (the title screen's backdrop) the ship drifts
   * and nothing can hurt it or end the mission.
   */
  function step(dt, ctl, harmless) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    state.time += dt;

    if (state.result && state.time > state.result.until) state.result = null;
    if (state.toast && state.time > state.toast.until) state.toast = null;

    stepShip(state, ctl, dt);

    // The flare front advances; caught inside it, the hull burns.
    if (!harmless && state.ship.x > flareX()) {
      damageHull(SHIP.flareDamagePerSecond * dt, 'The flare front overtook KS Lumen.');
      if (state.over) return EVENT_OVER;
    }
    // The mission clock itself is the other loss: flare reaches the chart's edge.
    if (!harmless && state.time >= MISSION_SECONDS) {
      state.over = 'flare';
      state.overReason = 'The solar flare swallowed the Halcyon system before the survey finished.';
      return EVENT_OVER;
    }

    // Asteroids drift and bounce off the chart edges; a hit hurts and shoves the ship.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < rock.radius || rock.x > FIELD.width - rock.radius) rock.vx *= -1;
      if (rock.y < rock.radius || rock.y > FIELD.height - rock.radius) rock.vy *= -1;
      if (harmless) continue;
      const d = distance(state.ship.x, state.ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius) {
        damageHull(HAZARD.asteroidHit, 'KS Lumen broke apart on the Koral Reef rocks.');
        const push = Math.atan2(state.ship.y - rock.y, state.ship.x - rock.x);
        state.ship.vx += Math.cos(push) * 120;
        state.ship.vy += Math.sin(push) * 120;
        // Shove the rock away so one hit is one hit.
        rock.x += Math.cos(push + Math.PI) * (rock.radius + SHIP.radius - d + 4);
        rock.y += Math.sin(push + Math.PI) * (rock.radius + SHIP.radius - d + 4);
        events |= EVENT_HIT;
        if (state.over) return EVENT_OVER;
      }
    }

    // Varkas' turbulence and the star's radiation chew the hull up close.
    if (!harmless) {
      const varkas = state.sites.find((s) => s.id === 'varkas');
      if (varkas && distance(state.ship.x, state.ship.y, varkas.x, varkas.y) < HAZARD.stormRadius) {
        damageHull(HAZARD.stormPerSecond * dt, 'Varkas’ storms tore KS Lumen apart.');
        if (state.over) return EVENT_OVER;
      }
      if (distance(state.ship.x, state.ship.y, STAR.x, STAR.y) < HAZARD.starRadius) {
        damageHull(HAZARD.starPerSecond * dt, 'Halcyon Prime’s radiation burned KS Lumen out.');
        if (state.over) return EVENT_OVER;
      }
    }

    // Scanning: a press near a site starts one; an open one resolves on its own.
    if (!harmless && ctl.scan) {
      const site = siteInRange(state);
      if (site && startScan(state, site)) events |= EVENT_SCAN_START;
    }
    if (state.scan) {
      const scanned = updateScan(state, dt);
      if (scanned & EVENT_SCANNED) {
        events |= EVENT_SCANNED;
        if (state.data >= 100) {
          state.over = 'win';
          state.overReason = '';
          return EVENT_OVER;
        }
      }
    }

    // Stranded: no fuel and barely moving means the mission is over.
    if (!harmless && state.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 5) {
      state.over = 'stranded';
      state.overReason = 'Fuel exhausted. KS Lumen drifts, dark, between the stars.';
      return EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, flareX };
}
