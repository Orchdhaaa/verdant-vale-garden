// Verdant Vale — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps for its ambient motion (the rules themselves
// move on clicks and days), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the rain pattern. ?shot=cover|planting|harvest|season (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, CROP_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COIN, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER,
  EVENT_PLANT, EVENT_RAIN, EVENT_WATER, TOOL_WATER,
} from './world.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageDemo, stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const audio = createAudio();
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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Turn a rules event into its sound. */
function soundFor(events) {
  if (events & EVENT_ERROR) audio.play('error');
  else if (events & EVENT_PLANT) audio.play('plant');
  else if (events & EVENT_WATER) audio.play('water');
  else if (events & EVENT_HARVEST) audio.play('harvest');
  else if (events & EVENT_COIN) audio.play('coin');
  if (events & EVENT_RAIN) audio.play('rain');
  else if (events & EVENT_DAY) audio.play('day');
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (clientX, clientY) => renderer.toLogical(clientX, clientY));
  let screen = SCREEN_TITLE;
  let helpOpen = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each day.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, end the day to grow them.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score() > best) {
      best = world.score();
      saveBest(best);
    }
    announce(`The year is over. Final score ${world.score()}. Best ${best}.`);
  }

  function handleClicks() {
    for (const point of input.takeClicks()) {
      audio.unlock();
      // On the title and game-over screens any click starts a new year.
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      const hit = renderer.hitTest(world.state, point.x, point.y);
      if (!hit) continue;
      if (screen !== SCREEN_PLAY) continue;
      if (hit.kind === 'plot') {
        const events = world.clickPlot(hit.index);
        soundFor(events);
        announce(world.state.message);
        if (events & EVENT_OVER) endGame();
      } else if (hit.kind === 'shop') {
        const events = world.buySeed(hit.crop);
        if (!(events & EVENT_ERROR)) world.state.selected = hit.crop;
        soundFor(events);
        announce(world.state.message);
      } else if (hit.kind === 'tool') {
        world.state.selected = hit.tool;
        announce(hit.tool === TOOL_WATER ? 'Watering can in hand.' : `${hit.tool} seed in hand.`);
      } else if (hit.kind === 'sell') {
        soundFor(world.sellAll());
        announce(world.state.message);
      } else if (hit.kind === 'endDay') {
        const events = world.endDay();
        soundFor(events);
        announce(world.state.message);
        if (events & EVENT_OVER) endGame();
      }
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_HELP && screen === SCREEN_PLAY) {
      helpOpen = !helpOpen;
      announce(helpOpen ? 'Help open.' : 'Help closed.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY && !helpOpen) {
        const events = world.endDay();
        soundFor(events);
        announce(world.state.message);
        if (events & EVENT_OVER) endGame();
      }
    }
    for (const key of input.takeKeys()) {
      if (screen !== SCREEN_PLAY || helpOpen) continue;
      if (key >= '1' && key <= '5') {
        world.state.selected = CROP_ORDER[Number(key) - 1];
        announce(`${CROP_ORDER[Number(key) - 1]} seed in hand.`);
      } else if (key === 'w' || key === 'W') {
        world.state.selected = TOOL_WATER;
        announce('Watering can in hand.');
      } else if (key === 'm' || key === 'M') {
        announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
      }
    }
  }

  function step() {
    world.step(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleKeys();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const pointer = input.pointer();
    const hover = pointer ? { ...pointer, plot: world.plotAt(pointer.x, pointer.y) } : null;
    renderer.draw(world.state, screen, best, hover, helpOpen);
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The title opens on a lived-in garden, not empty beds.
  stageDemo(world);
  announce('Verdant Vale. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
