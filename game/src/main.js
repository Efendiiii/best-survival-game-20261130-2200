// Emberfall — Last Hearth of the Ashen Vale. Entry point: the loop, the
// screens, and the wiring between input, world and renderer. The world itself
// lives in world.js; this file only drives it, one fixed step at a time.
import { FIELD, STEP } from './config.js';
import {
  createWorld, phaseOf, stepWorld, tryBuild, tryEat,
  EVENT_DAWN, EVENT_GATHERED, EVENT_KILL, EVENT_NIGHT, EVENT_OVER,
} from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const state = createWorld(seed);
const renderer = createRenderer(canvas, seed);
const input = createInput(canvas);
const audio = createAudio();

let view = 'title'; // 'title' | 'play' | 'paused' | 'over'
let selectedBuild = null;
let best = 0;
try { best = Number(window.localStorage.getItem('emberfall-best') || '0') || 0; } catch { best = 0; }
let swingAnim = 0;
let elapsed = 0;
let accumulator = 0;
let last = performance.now();

/** Canvas (CSS) pixels -> world coordinates, through the camera. */
function mouseToWorld() {
  const rect = canvas.getBoundingClientRect();
  const cam = renderer.camera(state);
  return {
    x: ((input.mouseX / rect.width) * FIELD.width) + cam.x,
    y: ((input.mouseY / rect.height) * FIELD.height) + cam.y,
  };
}

function announce() {
  if (!statusEl) return;
  const p = state.player;
  statusEl.textContent = `Day ${state.day}, ${phaseOf(state.time)}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}, score ${state.stats.score}.`;
}

function saveBest() {
  if (state.stats.score <= best) return;
  best = state.stats.score;
  try { window.localStorage.setItem('emberfall-best', String(best)); } catch { /* private mode */ }
}

function startGame() {
  audio.unlock();
  view = 'play';
  announce();
}

function restart() {
  const fresh = createWorld(seed);
  Object.assign(state, fresh);
  state.messages = ['A new dawn. Gather, build, survive.'];
  selectedBuild = null;
  view = 'play';
  announce();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += dt;
  input.poll();
  const once = input.consume();

  if (view === 'title') {
    if (once.startPressed || once.clicked) startGame();
  } else if (view === 'play') {
    if (once.pausePressed) { view = 'paused'; }
    if (once.restartPressed) restart();
    if (once.buildKey) {
      selectedBuild = selectedBuild === once.buildKey ? null : once.buildKey;
      audio.unlock();
    }
    if (once.eatKey) {
      const before = state.player.hunger;
      const msg = tryEat(state, once.eatKey);
      if (msg) { state.messages.push(msg); if (state.player.hunger > before) audio.eat(); }
    }
    if (once.clicked && selectedBuild) {
      const at = mouseToWorld();
      const msg = tryBuild(state, selectedBuild, at.x, at.y);
      if (msg) {
        state.messages.push(msg);
        if (msg.includes('raised!')) { audio.build(); selectedBuild = null; }
      }
    }
    if (input.swing) swingAnim = 1;
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = stepWorld(state, STEP, {
        mx: input.mx, my: input.my,
        gather: input.gather,
        swing: input.swing,
        eat: null, buildKind: null, buildAt: null,
      });
      if (events & EVENT_GATHERED) audio.chop();
      if (events & EVENT_KILL) audio.hurt();
      if (events & EVENT_NIGHT) audio.night();
      if (events & EVENT_DAWN) audio.dawn();
      if (events & EVENT_OVER) { audio.over(); saveBest(); view = 'over'; }
    }
    if (state.over && view === 'play') { saveBest(); view = 'over'; }
  } else if (view === 'paused') {
    if (once.pausePressed) view = 'play';
    if (once.restartPressed) restart();
  } else if (view === 'over') {
    if (once.restartPressed || once.clicked) restart();
  }

  swingAnim = Math.max(0, swingAnim - dt * 2.2);
  const ghost = view === 'play' && selectedBuild ? mouseToWorld() : null;
  renderer.draw(state, view, selectedBuild, state.messages, best, elapsed, swingAnim, ghost);
  if (Math.floor(elapsed * 2) !== Math.floor((elapsed - dt) * 2)) announce();
}

// Mute on M, anywhere.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM') {
    const on = audio.toggle();
    state.messages.push(on ? 'Sound on.' : 'Sound off.');
  }
});

// Screenshot mode: stage the named scene once, draw it, and stop the sim.
if (shotName) {
  const staged = stageShot(shotName, state);
  view = staged.screen;
  best = staged.best;
  renderer.draw(state, view, null, state.messages, best, 12.4, 0, null);
  document.title = `Emberfall — ${shotName}`;
  window.__emberfall = { state, view, shot: shotName };
} else {
  window.__emberfall = { state, get view() { return view; }, get best() { return best; } };
  requestAnimationFrame(frame);
}
