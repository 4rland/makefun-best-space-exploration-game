// The scenes the screenshots come from. Each one sets the ship down beside a chosen world and lets
// the game's own scan run, so every picture is the game playing: no panel is painted by hand, the
// scan ring is the real progress figure and the log rows are the real records the scan wrote.
import { FUEL, SCAN, SHIP, VIEW } from './config.js';

/** Put the ship a given distance off a world, pointing at it, with the drift the scene wants. */
function place(world, body, gap, speed) {
  const state = world.state;
  const angle = Math.atan2(body.y - state.ship.y, body.x - state.ship.x) || 0;
  const distance = body.radius + gap + SHIP.radius;
  state.ship.x = body.x - Math.cos(angle) * distance;
  state.ship.y = body.y - Math.sin(angle) * distance;
  state.ship.angle = angle;
  state.ship.vx = Math.cos(angle) * speed;
  state.ship.vy = Math.sin(angle) * speed;
}

function pickBody(world, index) {
  const bodies = world.state.sector.bodies;
  return bodies[index % bodies.length];
}

/** Hold the scanner on the world under the ship for a number of ticks, so the scan really fills. */
function holdScan(world, ticks) {
  for (let tick = 0; tick < ticks; tick += 1) {
    world.step(1 / 60, { turn: 0, thrust: false, retro: false, scan: true, jump: false });
  }
}

/** Survey a world to completion, so the log gets the row the scan itself writes. */
function survey(world, body) {
  place(world, body, SCAN.range * 0.55, 0);
  holdScan(world, Math.ceil(SCAN.seconds * 60) + 6);
}

const SCENES = {
  // A scan in progress: the ring is part filled and the world is about to be logged.
  scan: { setup: (world) => {
    survey(world, pickBody(world, 3));
    place(world, pickBody(world, 1), SCAN.range * 0.55, 8);
    world.state.ship.fuel = FUEL.max * 0.78;
  }, hold: Math.round(SCAN.seconds * 60 * 0.62) },
  // The sector as a map: the ship drifting between worlds worth reaching, gate in view.
  sector: { setup: (world) => {
    const state = world.state;
    state.ship.x = VIEW.width / 2 - 40;
    state.ship.y = VIEW.height / 2 + 90;
    state.ship.angle = -0.55;
    state.ship.vx = 46;
    state.ship.vy = -18;
    state.ship.fuel = FUEL.max * 0.92;
  }, hold: 30, drift: true },
  // A worked sector: three worlds already in the log, the next one being surveyed.
  log: { setup: (world) => {
    survey(world, pickBody(world, 0));
    survey(world, pickBody(world, 4));
    survey(world, pickBody(world, 6));
    place(world, pickBody(world, 1), SCAN.range * 0.55, 6);
    world.state.ship.fuel = FUEL.max * 0.64;
  }, hold: Math.round(SCAN.seconds * 60 * 0.34) },
};

export function stageShot(world, name) {
  const scene = SCENES[name] || SCENES.sector;
  world.reset();
  scene.setup(world);
  if (scene.hold > 0) {
    if (scene.drift) {
      for (let tick = 0; tick < scene.hold; tick += 1) {
        world.step(1 / 60, { turn: 0.12, thrust: true, retro: false, scan: false, jump: false });
      }
    } else {
      holdScan(world, scene.hold);
    }
  }
  return world.state;
}