// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the system's scatter. ?shot=start|play|discovery|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SCAN_START, EVENT_SCANNED } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playDiscovery, playEnd, playHit, playScanStart, unlockAudio } from './audio.js';
import { distance } from './ship.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best survey then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.flareX());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  // Clicks on the canvas become chart points: convert client pixels to field points.
  const input = createInput(canvas, (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (clientX - ox) / scale, y: (clientY - oy) / scale };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each scan.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.clearTarget();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all six sites before the flare arrives.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const data = Math.round(world.state.data);
    if (data > best) {
      best = data;
      saveBest(best);
    }
    playEnd(world.state.over === 'win');
    announce(world.state.over === 'win'
      ? `Survey complete. ${data} percent. Best ${best}.`
      : `Mission lost. ${world.state.overReason} Survey reached ${data} percent.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, target: null }, true);
      return;
    }
    // A clicked chart point becomes the navigation target until the ship arrives.
    const clicked = input.target();
    if (clicked) world.state.target = clicked;
    if (world.state.target && distance(world.state.ship.x, world.state.ship.y, world.state.target.x, world.state.target.y) < 50) {
      world.state.target = null;
      input.clearTarget();
    }
    const scanPressed = (input.takeActions() & ACTION_SCAN) !== 0;
    const events = world.step(STEP, {
      turn: input.turn(),
      thrust: input.thrusting(),
      brake: input.braking(),
      scan: scanPressed,
      target: world.state.target,
    }, false);
    if (events & EVENT_SCAN_START) {
      playScanStart();
      announce('Scanning.');
    } else if (events & EVENT_SCANNED) {
      playDiscovery();
      const site = world.state.result ? world.state.result.site : null;
      if (site) announce(`Discovered ${site.name}: ${site.title}. Survey ${Math.round(world.state.data)} percent.`);
    } else if (events & EVENT_HIT) {
      playHit();
      announce(`Hull hit. ${Math.round(world.state.hull)} percent hull left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.flareX());
  }

  // Leaving the tab pauses a running game rather than letting the flare advance unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lumen Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
