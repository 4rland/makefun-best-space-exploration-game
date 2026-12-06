// The sector: where the stars, the worlds and the jump gate are, and the names the survey gives
// them. Everything comes from the sector seed, so sector 1 of seed 7 is the same sector every run.
import { BODIES_PER_SECTOR, KINDS, RESOURCES, VIEW } from './config.js';

const NAMES_A = ['Kepler', 'Tycho', 'Vela', 'Orion', 'Lyra', 'Carina', 'Draco', 'Hydra', 'Norma', 'Cygnus', 'Pavo', 'Mensa'];
const NAMES_B = ['Reach', 'Drift', 'Shoal', 'Deep', 'Verge', 'Basin', 'Hollow', 'Span', 'Rise', 'Expanse'];

const GREEK = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'];

/** A sector's gate sits on a ring around the middle of the map, inside the clear corridor. */
const GATE_RING = 170;

/** The corridor the worlds and the gate live in, clear of the readouts, the log and the controls. */
const FIELD = { left: 412, right: 906, top: 208, bottom: 596 };

function bodyName(random, index) {
  const a = GREEK[index % GREEK.length];
  const b = random.pick(NAMES_A);
  const c = random.pick(NAMES_B);
  return `${a} ${b} ${c}`;
}

function makeStars(random, count) {
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    stars.push({
      x: random.range(0, VIEW.width),
      y: random.range(0, VIEW.height),
      size: random.range(0.6, 2.1),
      alpha: random.range(0.25, 0.95),
    });
  }
  return stars;
}

/** A body's radius, kind and yield, drawn so a sector always holds a mix of worlds worth reaching. */
function makeBody(random, index, sector) {
  const kind = random.pick(Object.keys(KINDS));
  const radius = kind === 'gas' ? random.range(30, 46) : kind === 'moon' ? random.range(10, 15) : random.range(16, 30);
  const resource = random.pick(RESOURCES);
  const richness = random.range(0.25, 1);
  return {
    id: `${sector}-${index}`,
    x: random.range(FIELD.left, FIELD.right),
    y: random.range(FIELD.top, FIELD.bottom),
    radius,
    kind,
    resource,
    worth: Math.round(40 + richness * 260),
    fuel: resource === 'water ice' || resource === 'deuterium' ? Math.round(4 + richness * 10) : 0,
    name: bodyName(random, index),
    scanned: false,
    ring: random.chance(0.35),
  };
}

/** Keep the worlds apart and off the ship's start, so a sector reads as a map and not a cluster. */
function placeBodies(random, count, sector) {
  const bodies = [];
  let guard = 0;
  while (bodies.length < count && guard < 4000) {
    guard += 1;
    const candidate = makeBody(random, bodies.length, sector);
    const clearOfShip = Math.hypot(candidate.x - VIEW.width / 2, candidate.y - VIEW.height / 2) > 128;
    const clearOfBodies = bodies.every((other) => Math.hypot(other.x - candidate.x, other.y - candidate.y) > other.radius + candidate.radius + 92);
    const clearOfGate = Math.hypot(candidate.x - VIEW.width / 2 - GATE_RING, candidate.y - VIEW.height / 2) > candidate.radius + 70;
    if (clearOfShip && clearOfBodies && clearOfGate) bodies.push(candidate);
  }
  return bodies;
}

export function createSector(random, sector) {
  const gateAngle = random.range(0, Math.PI * 2);
  return {
    number: sector,
    name: `${random.pick(NAMES_A)} ${random.pick(NAMES_B)}`,
    stars: makeStars(random, 190),
    nebulae: [
      { x: random.range(0, VIEW.width), y: random.range(0, VIEW.height), radius: random.range(230, 380), color: random.int(0, 2) },
      { x: random.range(0, VIEW.width), y: random.range(0, VIEW.height), radius: random.range(200, 340), color: random.int(0, 2) },
    ],
    gate: {
      x: VIEW.width / 2 + Math.cos(gateAngle) * GATE_RING,
      y: VIEW.height / 2 + Math.sin(gateAngle) * GATE_RING,
      radius: 34,
    },
    bodies: placeBodies(random, BODIES_PER_SECTOR, sector),
  };
}
