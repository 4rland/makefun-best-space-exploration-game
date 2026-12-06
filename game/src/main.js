// Boot: the canvas, the fixed-step loop, the title card and the two ends of a run. The loop runs the
// world at 60 ticks a second however fast the display draws, and a hidden tab does not advance it.
import { BEST_KEY, FONT, MONO, PALETTE, SECTOR_GOAL, VIEW } from './config.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_JUMP, EVENT_SCANNED, EVENT_STRANDED, EVENT_WIN } from './world.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_OVER = 'over';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(window);
const ctx = canvas.getContext('2d');

const app = {
  screen: SCREEN_TITLE,
  time: 0,
  accumulator: 0,
  lastFrame: 0,
  best: Number(window.localStorage.getItem(BEST_KEY) || 0) || 0,
  finalCause: '',
};

function announce(message) {
  if (statusLine) statusLine.textContent = message;
}

function startRun() {
  world.reset();
  app.screen = SCREEN_PLAY;
  app.finalCause = '';
  announce('Survey run started: fly to a world, hold E to scan it, reach the gate to jump on.');
}

function endRun(cause) {
  app.screen = SCREEN_OVER;
  app.finalCause = cause;
  if (world.state.credits > app.best) {
    app.best = world.state.credits;
    window.localStorage.setItem(BEST_KEY, String(app.best));
  }
  announce(cause === 'win' ? 'Charter complete' : 'Run ended: out of fuel');
}

function drawTitleCard() {
  ctx.fillStyle = 'rgba(5,8,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `800 58px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('SURVEY VANGUARD', VIEW.width / 2, 272);
  ctx.font = `600 17px ${MONO}`;
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText('charter a sector, log what you find, jump the gate', VIEW.width / 2, 306);
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('← →  turn   ·   ↑ thrust   ·   ↓ brake   ·   E  scan   ·   J  jump', VIEW.width / 2, 404);
  ctx.fillText(`Goal: survey ${SECTOR_GOAL} sectors before the fuel runs out.`, VIEW.width / 2, 432);
  ctx.font = `700 18px ${MONO}`;
  ctx.fillStyle = PALETTE.log;
  ctx.fillText('PRESS ENTER TO LAUNCH', VIEW.width / 2, 514);
  if (app.best > 0) {
    ctx.font = `600 13px ${MONO}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`best charter: ${app.best} cr`, VIEW.width / 2, 550);
  }
  ctx.textAlign = 'left';
}

function drawEndCard() {
  const state = world.state;
  ctx.fillStyle = 'rgba(5,8,16,0.76)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(app.finalCause === 'win' ? 'CHARTER COMPLETE' : 'RUN ENDED', VIEW.width / 2, 274);
  ctx.font = `600 17px ${MONO}`;
  ctx.fillStyle = PALETTE.log;
  ctx.fillText(`${state.credits} cr · ${state.found} worlds surveyed · sector ${state.sectorNumber}`, VIEW.width / 2, 314);
  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`best charter ${app.best} cr`, VIEW.width / 2, 346);
  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = PALETTE.scan;
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 428);
  ctx.textAlign = 'left';
}

function update() {
  const actions = input.takeActions();

  if (app.screen === SCREEN_TITLE) {
    if ((actions & ACTION_CONFIRM) !== 0) startRun();
    app.time += 1 / 60;
    return;
  }
  if (app.screen === SCREEN_OVER) {
    if ((actions & ACTION_CONFIRM) !== 0) startRun();
    return;
  }
  app.time += 1 / 60;
  if ((actions & ACTION_PAUSE) !== 0) app.paused = !app.paused;
  if (app.paused) return;

  const events = world.step(1 / 60, {
    turn: input.turn(),
    thrust: input.thrusting(),
    retro: input.retro(),
    scan: input.scanning(),
    jump: (actions & ACTION_JUMP) !== 0,
  });

  if ((events & (EVENT_SCANNED | EVENT_JUMP | EVENT_STRANDED)) !== 0) announce(world.state.notice);
  if ((events & EVENT_WIN) !== 0) endRun('win');
  else if (world.state.ship.fuel <= 0 && (events & EVENT_STRANDED) !== 0 && world.state.noticeAge > 2) endRun('stranded');
}

function frame(now) {
  const seconds = now / 1000;
  const delta = app.lastFrame === 0 ? 0 : Math.min(0.1, seconds - app.lastFrame);
  app.lastFrame = seconds;
  if (!document.hidden) {
    app.accumulator += delta;
    let ticks = 0;
    while (app.accumulator >= 1 / 60 && ticks < 6) {
      update();
      app.accumulator -= 1 / 60;
      ticks += 1;
    }
    renderer.draw(world.state, app.time);
    if (app.screen === SCREEN_TITLE) drawTitleCard();
    else if (app.screen === SCREEN_OVER) drawEndCard();
  }
  window.requestAnimationFrame(frame);
}

if (shotName) {
  // A staged scene: the world is flown forward by its own autopilot, then held still. It is redrawn
  // every frame rather than once, because a window resize clears the canvas and a capture can land
  // after one.
  const state = stageShot(world, shotName);
  if (statusLine) statusLine.style.display = 'none';
  const holdScene = () => {
    renderer.draw(state, 0.6);
    window.__shotReady = true;
    window.requestAnimationFrame(holdScene);
  };
  window.requestAnimationFrame(holdScene);
} else {
  world.reset();
  announce('Survey Vanguard — press Enter to launch.');
  window.requestAnimationFrame(frame);
}

export { app, world };
