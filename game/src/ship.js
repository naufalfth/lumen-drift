// The survey ship KS Lumen: Newtonian drift on a star chart. Thrust pushes along the
// nose, turning rotates the nose, the brake kills velocity, and a navigation target
// steers the nose toward a chart point on its own. Nothing here knows about screens,
// drawing or sound: it takes a control object and advances the ship one fixed step.

import { FIELD, SHIP } from './config.js';

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDifference(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * One fixed step of ship physics. `ctl` is { turn, thrust, brake, target } where
 * turn is -1/0/1, thrust and brake are booleans, and target is a chart point
 * {x, y} (or null) the ship steers toward when the player is not turning by hand.
 * Returns nothing; the ship, fuel and stats on `state` are updated in place.
 */
export function stepShip(state, ctl, dt) {
  const ship = state.ship;
  let turn = ctl.turn;

  // Navigation target: turn toward the point, and burn when the nose is close to it.
  // Hand steering always wins over the autopilot.
  let autoThrust = false;
  if (ctl.target && turn === 0) {
    const want = Math.atan2(ctl.target.y - ship.y, ctl.target.x - ship.x);
    const diff = angleDifference(ship.angle, want);
    const maxTurn = SHIP.turn * dt;
    if (Math.abs(diff) > 0.02) {
      if (Math.abs(diff) < maxTurn) ship.angle = want;
      else ship.angle += (diff > 0 ? 1 : -1) * maxTurn;
    }
    const dist = distance(ship.x, ship.y, ctl.target.x, ctl.target.y);
    // Burn while far and roughly aligned; coast in close so the ship can stop.
    autoThrust = dist > 60 && Math.abs(angleDifference(ship.angle, want)) < 0.5;
    if (dist < 40 && state.targetReached) state.targetReached();
  }
  if (turn !== 0) {
    ship.angle += turn * SHIP.turn * dt;
  }

  const burning = (ctl.thrust || autoThrust) && state.fuel > 0;
  ship.thrusting = burning;
  if (burning) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelPerSecond * dt);
    state.stats.fuelBurned += SHIP.fuelPerSecond * dt;
  }
  if (ctl.brake && state.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.thrust * 1.4 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      state.fuel = Math.max(0, state.fuel - SHIP.brakeFuelPerSecond * dt);
      state.stats.fuelBurned += SHIP.brakeFuelPerSecond * dt;
    }
    ship.braking = true;
  } else {
    ship.braking = false;
  }

  // Drag and the speed cap keep a drift manageable.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  state.stats.distance += Math.hypot(ship.vx, ship.vy) * dt;

  // The chart has edges: bounce softly off them instead of leaving the map.
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }
}
