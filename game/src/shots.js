// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the
// real rules forward from a fresh world with a fixed seed, steered by a small
// autopilot (walk to the nearest useful node, gather it, raise a campfire,
// stand by the fire at night and swing at wolves), so every frame is what a
// real game looks like and the same seed always gives the same frame.
import { BUILD, FIELD, PLAYER, STEP, WORLD } from './config.js';
import { createWorld, nearestActiveNode, nearestNode, phaseOf, stepWorld, tryBuild, EVENT_OVER } from './world.js';

const SAMPLE = STEP;

/** Steer toward (tx, ty): a unit-ish move vector. */
function steerToward(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 8) return { mx: 0, my: 0 };
  return { mx: dx / d, my: dy / d };
}

/** The autopilot's intent for one step, given what it is trying to do. */
function autopilot(state, goal, kind) {
  const p = state.player;
  const input = { mx: 0, my: 0, gather: false, swing: false, eat: null, buildKind: null, buildAt: null };
  // A wolf in axe range always comes first.
  let wolf = null;
  let wolfD = PLAYER.swingRange;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf) {
    input.swing = true;
    return input;
  }
  if (goal === 'night') {
    // Stand by the fire and wait for the pack.
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      const mv = steerToward(state, fire.x + 60, fire.y + 40);
      input.mx = mv.mx; input.my = mv.my;
    }
    return input;
  }
  if (goal === 'gather') {
    // Gather when a node of the wanted kind is in reach, else walk to one.
    const near = nearestNode(state);
    if (near && (!kind || near.kind === kind)) {
      input.gather = true;
      return input;
    }
    const target = nearestActiveNode(state, kind);
    if (!target) return input;
    const mv = steerToward(state, target.x, target.y);
    input.mx = mv.mx; input.my = mv.my;
    return input;
  }
  return input;
}

function hasCampfire(state) {
  return state.structures.some((s) => s.kind === 'campfire');
}

/** Gather until the pack holds at least `amount` of `item` (or time runs out). */
function gatherUntil(state, item, amount, maxSeconds) {
  const kind = item === 'wood' ? 'tree' : item === 'stone' ? 'boulder' : item === 'berry' ? 'bush' : 'grass';
  for (let t = 0; t < maxSeconds; t += SAMPLE) {
    if ((state.inventory[item] ?? 0) >= amount) return true;
    if (state.over) return false;
    stepWorld(state, SAMPLE, autopilot(state, 'gather', kind));
  }
  return (state.inventory[item] ?? 0) >= amount;
}

/** Raise a campfire beside the player, gathering for it first if needed. */
function raiseCampfire(state) {
  if (hasCampfire(state)) return true;
  if (!gatherUntil(state, 'wood', BUILD.campfire.cost.wood, 90)) return false;
  if (!gatherUntil(state, 'stone', BUILD.campfire.cost.stone, 90)) return false;
  const p = state.player;
  // Try several clear spots around the player; the vale is crowded.
  for (const [dx, dy] of [[0, -100], [-100, 0], [0, 110], [100, 0], [-80, -80], [80, 80]]) {
    const before = state.structures.length;
    tryBuild(state, 'campfire', p.x + dx, p.y + dy);
    if (state.structures.length > before) return true;
  }
  return hasCampfire(state);
}

/** Step forward until the world is in `phase` (or the cap hits). */
function stepUntilPhase(state, phase, goal, maxSeconds) {
  for (let t = 0; t < maxSeconds; t += SAMPLE) {
    if (phaseOf(state.time) === phase) return true;
    stepWorld(state, SAMPLE, autopilot(state, goal));
    if (state.over) return false;
  }
  return phaseOf(state.time) === phase;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * start: title over a fresh dawn. day: mid-day, campfire built, pack filling.
 * night: deep night, wolves closing on the firelight. end: the game-over
 * screen after a night the wanderer did not survive.
 */
export function stageShot(name, state) {
  const fresh = createWorld(state.seed);
  Object.assign(state, fresh);
  state.messages = ['Gather by day — hold E beside a tree or rock.'];
  if (name !== 'day' && name !== 'night' && name !== 'end') {
    for (let t = 0; t < 5; t += SAMPLE) stepWorld(state, SAMPLE, { mx: 0, my: 0, gather: false, swing: false });
    return { screen: 'title', best: 0 };
  }
  raiseCampfire(state);
  gatherUntil(state, 'berry', 4, 40);
  if (name === 'day') {
    // Mid-morning, fire built, pack stocked, a pine half-chopped.
    for (let t = 0; t < 6; t += SAMPLE) stepWorld(state, SAMPLE, autopilot(state, 'gather'));
    state.messages = ['Campfire raised! (+15)', 'Gathered wood. (+4)', 'Wolves come at night — build walls!'];
    return { screen: 'play', best: 0 };
  }
  stepUntilPhase(state, 'night', 'night', 120);
  // Stand still and let the pack close in: the shot must show the threat
  // alive on screen, not a pile of kills. Seven seconds is enough for the
  // wolves to reach the firelight, not enough for them to finish Ash.
  for (let t = 0; t < 7; t += SAMPLE) {
    stepWorld(state, SAMPLE, { mx: 0, my: 0, gather: false, swing: false });
    if (state.over) break;
  }
  if (name === 'night') {
    state.messages = [
      `Night ${state.night}: ${state.wolves.length} wolves are hunting. Stay near the fire!`,
      state.player.health < 100 ? 'A wolf bites you! (-12 health)' : 'Torches and walls keep the pack at bay.',
    ];
    return { screen: 'play', best: 0 };
  }
  // end: the wanderer stops fighting and the pack closes in.
  for (let t = 0; t < 600; t += SAMPLE) {
    const ev = stepWorld(state, SAMPLE, { mx: 0, my: 0, gather: false, swing: false });
    if (ev & EVENT_OVER) break;
  }
  state.messages = [`Ash fell to ${state.cause} on day ${state.day}.`];
  return { screen: 'over', best: state.stats.score };
}

export { FIELD, WORLD };
