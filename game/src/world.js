// The rules and the state, with no drawing and no browser in it: the survey ship's drift, fuel and
// shield, the scan that fills while the ship sits close to a world, the log of what was found, and
// the jump that spends fuel to open the next sector. step() advances one fixed tick and returns
// what happened as bit flags, so the caller can react without the world knowing about screens.
import { FUEL, SCAN, SHIP, SECTOR_GOAL, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createSector } from './sector.js';

export const EVENT_SCANNED = 1;
export const EVENT_HIT = 2;
export const EVENT_JUMP = 4;
export const EVENT_STRANDED = 8;
export const EVENT_WIN = 16;
export const EVENT_REFUELLED = 32;

/** How close the ship must be to a world's surface to hold a scan on it. */
const SCAN_STANDOFF = 18;
/** The speed under which the scanner can lock: a drift past a world scans nothing. */
const SCAN_MAX_SPEED = 120;
/** Bumping a world costs hull, and the ship is shoved back out along the normal. */
const IMPACT_HULL = 14;

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    ship: { x: VIEW.width / 2, y: VIEW.height / 2, angle: -Math.PI / 2, vx: 0, vy: 0, fuel: FUEL.max, hull: 100, thrusting: false },
    sector: null,
    sectorNumber: 0,
    sectorSeed: seed,
    log: [],
    credits: 0,
    found: 0,
    target: null,
    scanProgress: 0,
    scanning: false,
    elapsed: 0,
    jumpFlash: 0,
    // The world draws its own notices from these, so the renderer never invents a number.
    notice: '',
    noticeAge: 99,
  };

  function reset() {
    state.ship.x = VIEW.width / 2;
    state.ship.y = VIEW.height / 2;
    state.ship.angle = -Math.PI / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.fuel = FUEL.max;
    state.ship.hull = 100;
    state.sectorNumber = 0;
    state.sectorSeed = seed;
    state.log.length = 0;
    state.credits = 0;
    state.found = 0;
    state.target = null;
    state.scanProgress = 0;
    state.scanning = false;
    state.elapsed = 0;
    state.jumpFlash = 0;
    state.notice = '';
    state.noticeAge = 99;
    loadSector(1);
  }

  function loadSector(number) {
    state.sectorNumber = number;
    state.sector = createSector(random, number);
    state.ship.x = VIEW.width / 2;
    state.ship.y = VIEW.height / 2;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.target = null;
    state.scanProgress = 0;
    state.jumpFlash = 1;
  }

  function say(message) {
    state.notice = message;
    state.noticeAge = 0;
  }

  /** The world the ship is closest to, with the distance from its surface, or null when far. */
  function nearest() {
    let best = null;
    let bestGap = Infinity;
    for (const body of state.sector.bodies) {
      const gap = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
      if (gap < bestGap) {
        bestGap = gap;
        best = body;
      }
    }
    return best === null ? null : { body: best, gap: bestGap };
  }

  function canJump() {
    const gate = state.sector.gate;
    return Math.hypot(gate.x - state.ship.x, gate.y - state.ship.y) <= gate.radius + SHIP.radius + 6;
  }

  /** One fixed tick: controls in, events out. `controls` is {turn, thrust, retro, scan, jump}. */
  function step(dt, controls) {
    let events = 0;
    state.elapsed += dt;
    state.noticeAge += dt;
    state.jumpFlash = Math.max(0, state.jumpFlash - dt * 1.4);
    const ship = state.ship;

    ship.angle += controls.turn * SHIP.turn * dt;

    const wantsThrust = controls.thrust && ship.fuel > 0;
    ship.thrusting = wantsThrust || (controls.retro && ship.fuel > 0);

    if (wantsThrust) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
    } else if (controls.retro && ship.fuel > 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const brake = Math.min(speed, SHIP.retro * dt);
        ship.vx -= (ship.vx / speed) * brake;
        ship.vy -= (ship.vy / speed) * brake;
        ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * 0.5 * dt);
      }
    }

    // Space drag, gentle enough that a thrust run coasts a long way: the drift is the game.
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;

    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // The map's edges are a soft wall: the drift comes back inside instead of leaving the frame.
    if (ship.x < SHIP.radius) {
      ship.x = SHIP.radius;
      ship.vx = Math.abs(ship.vx) * 0.35;
    } else if (ship.x > VIEW.width - SHIP.radius) {
      ship.x = VIEW.width - SHIP.radius;
      ship.vx = -Math.abs(ship.vx) * 0.35;
    }
    if (ship.y < SHIP.radius) {
      ship.y = SHIP.radius;
      ship.vy = Math.abs(ship.vy) * 0.35;
    } else if (ship.y > VIEW.height - SHIP.radius) {
      ship.y = VIEW.height - SHIP.radius;
      ship.vy = -Math.abs(ship.vy) * 0.35;
    }

    // Worlds are solid: a bump costs hull and pushes the ship out of the surface.
    for (const body of state.sector.bodies) {
      const dx = ship.x - body.x;
      const dy = ship.y - body.y;
      const distance = Math.hypot(dx, dy);
      const floor = body.radius + SHIP.radius;
      if (distance < floor && distance > 0.0001) {
        const nx = dx / distance;
        const ny = dy / distance;
        ship.x = body.x + nx * floor;
        ship.y = body.y + ny * floor;
        const inward = -(ship.vx * nx + ship.vy * ny);
        if (inward > 24) {
          ship.hull = Math.max(0, ship.hull - Math.min(IMPACT_HULL, inward / 6));
          events |= EVENT_HIT;
        }
        ship.vx += nx * Math.abs(inward) * 0.7;
        ship.vy += ny * Math.abs(inward) * 0.7;
      }
    }

    // The scan: it fills while the key is held, the ship is slow and close, and it holds its place
    // when the ship drifts off, so a careful approach is what a survey rewards.
    const near = nearest();
    state.target = near !== null && !near.body.scanned && near.gap <= SCAN.range ? near.body : null;
    const canScan = state.target !== null && state.target === near.body && near.gap <= SCAN.range && Math.hypot(ship.vx, ship.vy) < SCAN_MAX_SPEED;
    state.scanning = Boolean(controls.scan && canScan);
    if (state.scanning) {
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) {
        const body = state.target;
        body.scanned = true;
        const gain = body.worth;
        state.credits += gain;
        state.found += 1;
        state.log.unshift({
          name: body.name,
          kind: body.kind,
          resource: body.resource,
          worth: gain,
          sector: state.sectorNumber,
        });
        if (state.log.length > 9) state.log.length = 9;
        if (body.fuel > 0) {
          ship.fuel = Math.min(FUEL.max, ship.fuel + body.fuel);
          events |= EVENT_REFUELLED;
        }
        state.scanProgress = 0;
        state.target = null;
        events |= EVENT_SCANNED;
        say(`Survey logged: ${body.name} — ${body.resource}, ${gain} cr`);
      }
    } else if (state.scanProgress > 0) {
      state.scanProgress = Math.max(0, state.scanProgress - dt * SCAN.decay);
    }

    // The jump gate: fuel out, a new sector in.
    if (controls.jump) {
      if (!canJump()) {
        say('Jump gate out of range');
      } else if (ship.fuel < FUEL.jumpCost) {
        say('Not enough fuel to jump');
      } else {
        ship.fuel -= FUEL.jumpCost;
        loadSector(state.sectorNumber + 1);
        state.log.unshift({ name: `Sector ${state.sector.name}`, kind: 'jump', resource: '—', worth: 0, sector: state.sectorNumber });
        if (state.log.length > 9) state.log.length = 9;
        if (state.sectorNumber > SECTOR_GOAL) events |= EVENT_WIN;
        events |= EVENT_JUMP;
        say(`Jumped to Sector ${state.sectorNumber} — ${state.sector.name}`);
      }
    }

    if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4) {
      say('Adrift: out of fuel');
      events |= EVENT_STRANDED;
    }

    return events;
  }

  reset();
  return {
    state,
    step,
    reset,
    nearest,
    canJump,
    /** Determinism check helper: the visible state as plain numbers, in a fixed order. */
    snapshot() {
      return {
        ship: [state.ship.x, state.ship.y, state.ship.vx, state.ship.vy, state.ship.fuel, state.ship.hull].map((value) => Math.round(value * 1000) / 1000),
        sector: state.sectorNumber,
        found: state.found,
        credits: state.credits,
        scanned: state.sector.bodies.map((body) => (body.scanned ? 1 : 0)).join(''),
      };
    },
  };
}

export { STEP };