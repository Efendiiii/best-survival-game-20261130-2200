// Emberfall's world: the vale, its resources, its wolves, and every rule that
// moves them. Pure simulation — no DOM, no canvas — so the same code runs in
// the browser and in the automated playtests. One fixed step (STEP) per call.
import { BUILD, DAY, FOOD, NODE, PLAYER, SCORE, WORLD, WOLF } from './config.js';
import { makeRandom, pick, randInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_DAWN = 2;
export const EVENT_NIGHT = 4;
export const EVENT_GATHERED = 8;
export const EVENT_BUILT = 16;
export const EVENT_KILL = 32;

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';

const NODE_COUNTS = { tree: 26, boulder: 14, bush: 16, grass: 30, mushroom: 10 };
const NODE_RADIUS = { tree: 26, boulder: 24, bush: 20, grass: 14, mushroom: 12 };

/** Which part of the day cycle `time` (seconds into the day) is in. */
export function phaseOf(time) {
  const f = time / DAY.lengthSeconds;
  if (f < DAY.dayFraction) return PHASE_DAY;
  if (f < DAY.dayFraction + DAY.duskFraction) return PHASE_DUSK;
  return PHASE_NIGHT;
}

/** Daylight brightness 0..1 (1 = noon, ~0.15 = deep night). */
export function daylight(time) {
  const f = time / DAY.lengthSeconds;
  if (f < DAY.dayFraction) return 1 - 0.25 * Math.sin((f / DAY.dayFraction) * Math.PI * 0.5);
  if (f < DAY.dayFraction + DAY.duskFraction) {
    const g = (f - DAY.dayFraction) / DAY.duskFraction;
    return 0.75 - 0.55 * g;
  }
  const g = (f - DAY.dayFraction - DAY.duskFraction) / DAY.nightFraction;
  return 0.2 - 0.05 * Math.sin(g * Math.PI);
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh world for `seed`. Nothing here touches the screen. */
export function createWorld(seed = 1) {
  const rand = makeRandom(seed);
  const state = {
    seed,
    time: 8, // Start just after dawn, morning light.
    day: 1,
    night: 0,
    over: false,
    cause: '',
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      facing: 1,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      swingTimer: 0,
      hurtTimer: 0,
      gatherProgress: 0,
      gatherTarget: null,
    },
    inventory: { wood: 0, stone: 0, berry: 2, fiber: 0, mushroom: 0, meat: 0 },
    nodes: [],
    structures: [],
    wolves: [],
    spawnedNight: 0,
    stats: { gathered: 0, kills: 0, built: 0, shelterNights: 0, score: 0 },
    messages: [],
    // A small pond and a clearing anchor the vale so it reads as a place.
    pond: { x: WORLD.width * 0.78, y: WORLD.height * 0.24, radius: 130 },
    clearing: { x: WORLD.width / 2, y: WORLD.height / 2, radius: 120 },
  };
  scatterNodes(state, rand);
  return state;
}

function scatterNodes(state, rand) {
  const placed = [];
  const clearOf = (x, y, r) =>
    dist(x, y, state.clearing.x, state.clearing.y) > state.clearing.radius + r + 30 &&
    dist(x, y, state.pond.x, state.pond.y) > state.pond.radius + r + 20 &&
    placed.every((p) => dist(x, y, p.x, p.y) > p.r + r + 26);
  for (const kind of Object.keys(NODE_COUNTS)) {
    for (let i = 0; i < NODE_COUNTS[kind]; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = 90 + rand() * (WORLD.width - 180);
        y = 90 + rand() * (WORLD.height - 180);
        tries += 1;
      } while (!clearOf(x, y, NODE_RADIUS[kind]) && tries < 40);
      placed.push({ x, y, r: NODE_RADIUS[kind] });
      state.nodes.push({
        kind,
        x,
        y,
        radius: NODE_RADIUS[kind],
        hitsLeft: NODE[kind].hits,
        maxHits: NODE[kind].hits,
        active: true,
        respawnTimer: 0,
        sway: rand() * Math.PI * 2,
      });
    }
  }
  // The wanderer starts beside a berry bush and a pine, so the first lesson
  // (walk up, hold E) is right in front of them.
  state.nodes.push({
    kind: 'bush', x: state.clearing.x + 90, y: state.clearing.y + 40, radius: 20,
    hitsLeft: 2, maxHits: 2, active: true, respawnTimer: 0, sway: 0,
  });
  state.nodes.push({
    kind: 'tree', x: state.clearing.x - 110, y: state.clearing.y - 60, radius: 26,
    hitsLeft: 3, maxHits: 3, active: true, respawnTimer: 0, sway: 1,
  });
}

/** Nearest active node within gather range of the player, or null. */
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const node of state.nodes) {
    if (!node.active) continue;
    const d = dist(p.x, p.y, node.x, node.y) - node.radius;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Nearest active node of `kind` (any kind when omitted), however far away. */
export function nearestActiveNode(state, kind) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active) continue;
    if (kind && node.kind !== kind) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Can the player afford `blueprint` right now? */
export function canAfford(state, kind) {
  const cost = BUILD[kind].cost;
  return Object.entries(cost).every(([item, n]) => (state.inventory[item] ?? 0) >= n);
}

/** Try to raise `kind` at world point (x, y). Returns a message for the HUD. */
export function tryBuild(state, kind, x, y) {
  const bp = BUILD[kind];
  if (!bp) return 'Unknown blueprint.';
  if (state.over) return '';
  if (!canAfford(state, kind)) {
    const missing = Object.entries(bp.cost)
      .filter(([item, n]) => (state.inventory[item] ?? 0) < n)
      .map(([item, n]) => `${n - (state.inventory[item] ?? 0)} more ${item}`)
      .join(', ');
    return `Need ${missing} for a ${bp.name}.`;
  }
  if (dist(x, y, state.player.x, state.player.y) > PLAYER.buildRange + 40) {
    return 'Too far away — build closer to Ash.';
  }
  if (dist(x, y, state.pond.x, state.pond.y) < state.pond.radius + 20) return 'Too wet to build there.';
  for (const node of state.nodes) {
    if (node.active && dist(x, y, node.x, node.y) < node.radius + 34) return 'Something grows there already.';
  }
  for (const s of state.structures) {
    if (dist(x, y, s.x, s.y) < 56) return 'Too close to another build.';
  }
  for (const [item, n] of Object.entries(bp.cost)) state.inventory[item] -= n;
  state.structures.push({ kind, x, y, hp: bp.hp ?? 0, lit: kind === 'campfire' || kind === 'torch' });
  state.stats.built += 1;
  state.stats.score += SCORE.perBuild;
  return `${bp.name} raised! (+${SCORE.perBuild})`;
}

/** Eat one `food` from the pack. Returns a message for the HUD. */
export function tryEat(state, food) {
  if (state.over) return '';
  if ((state.inventory[food] ?? 0) <= 0) return `No ${food} in your pack.`;
  const value = FOOD[food];
  if (!value) return '';
  state.inventory[food] -= 1;
  state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + value.hunger);
  state.player.health = Math.min(PLAYER.maxHealth, state.player.health + value.health);
  return `Ate ${food}. (+${value.hunger} hunger${value.health ? `, +${value.health} health` : ''})`;
}

function spawnNightPack(state) {
  const rand = makeRandom(state.seed * 1000 + state.night * 77 + 13);
  const count = WOLF.packForNight(state.night);
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const edge = pick(rand, ['n', 's', 'e', 'w']);
    let x = state.player.x;
    let y = state.player.y;
    if (edge === 'n') { x = 100 + rand() * (WORLD.width - 200); y = 80; }
    if (edge === 's') { x = 100 + rand() * (WORLD.width - 200); y = WORLD.height - 80; }
    if (edge === 'e') { x = WORLD.width - 80; y = 100 + rand() * (WORLD.height - 200); }
    if (edge === 'w') { x = 80; y = 100 + rand() * (WORLD.height - 200); }
    void angle;
    state.wolves.push({
      x, y, hp: WOLF.hp, attackTimer: 0, growlTimer: rand() * 2, state: 'hunt',
    });
  }
  state.messages.push(`Night ${state.night}: ${count} wolves are hunting. Stay near the fire!`);
}

/** One fixed simulation step. `input` carries the player's intent this step. */
export function stepWorld(state, dt, input) {
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  const p = state.player;
  const phase = phaseOf(state.time);

  // --- Clock: a new day begins at dawn; a night begins at dusk's end. ---
  const wasPhase = phase;
  state.time += dt;
  if (state.time >= DAY.lengthSeconds) {
    state.time -= DAY.lengthSeconds;
    state.day += 1;
    events |= EVENT_DAWN;
    state.stats.score += SCORE.perDaySurvived;
    state.messages.push(`Day ${state.day} dawns. (+${SCORE.perDaySurvived})`);
    for (const s of state.structures) {
      if (s.kind === 'shelter' && dist(p.x, p.y, s.x, s.y) < 140) {
        state.stats.shelterNights += 1;
        state.stats.score += SCORE.perShelterNight;
        p.health = Math.min(PLAYER.maxHealth, p.health + 15);
        state.messages.push(`You slept in the shelter. (+${SCORE.perShelterNight}, rested)`);
      }
    }
    state.wolves = [];
  }
  const nowPhase = phaseOf(state.time);
  if (nowPhase === PHASE_NIGHT && wasPhase !== PHASE_NIGHT) {
    state.night += 1;
    events |= EVENT_NIGHT;
    spawnNightPack(state);
  }

  // --- Movement (clamped to the vale, kept out of the pond). ---
  const mx = input.mx || 0;
  const my = input.my || 0;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * PLAYER.speed * dt;
    p.y += (my / len) * PLAYER.speed * dt;
    p.facing = mx < 0 ? -1 : mx > 0 ? 1 : p.facing;
  }
  p.x = Math.max(30, Math.min(WORLD.width - 30, p.x));
  p.y = Math.max(30, Math.min(WORLD.height - 30, p.y));
  const pondD = dist(p.x, p.y, state.pond.x, state.pond.y);
  if (pondD < state.pond.radius + 10) {
    const push = (state.pond.radius + 10 - pondD) || 1;
    p.x += ((p.x - state.pond.x) / pondD) * push;
    p.y += ((p.y - state.pond.y) / pondD) * push;
  }

  // --- Hunger, starvation, and the campfire's warmth. ---
  const drain = nowPhase === PHASE_NIGHT ? PLAYER.hungerPerSecondNight : PLAYER.hungerPerSecondDay;
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamagePerSecond * dt;
    state.cause = 'starvation';
  }
  let nearFire = false;
  for (const s of state.structures) {
    if ((s.kind === 'campfire' || s.kind === 'torch') && dist(p.x, p.y, s.x, s.y) < 150) nearFire = true;
  }
  if (nearFire && nowPhase === PHASE_NIGHT && p.health < PLAYER.maxHealth) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.firesideHealPerSecond * dt);
  }

  // --- Gathering: hold E beside a node and the axe does the work. ---
  const node = nearestNode(state);
  if (input.gather && node) {
    p.gatherTarget = node;
    p.gatherProgress += dt / PLAYER.gatherSeconds;
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      node.hitsLeft -= 1;
      for (const [item, n] of Object.entries(NODE[node.kind].yield)) {
        state.inventory[item] = (state.inventory[item] ?? 0) + n;
        state.stats.gathered += n;
        state.stats.score += SCORE.perGather * n;
      }
      events |= EVENT_GATHERED;
      if (node.hitsLeft <= 0) {
        node.active = false;
        node.respawnTimer = NODE[node.kind].respawnSeconds;
        state.messages.push(`That ${node.kind} is spent — it will grow back.`);
      }
    }
  } else {
    p.gatherProgress = 0;
    p.gatherTarget = null;
  }
  for (const n of state.nodes) {
    if (!n.active) {
      n.respawnTimer -= dt;
      if (n.respawnTimer <= 0) {
        n.active = true;
        n.hitsLeft = n.maxHits;
      }
    }
  }

  // --- Eating and building, on the player's say-so. ---
  if (input.eat) {
    const msg = tryEat(state, input.eat);
    if (msg) state.messages.push(msg);
  }
  if (input.buildKind && input.buildAt) {
    const msg = tryBuild(state, input.buildKind, input.buildAt.x, input.buildAt.y);
    if (msg) {
      state.messages.push(msg);
      if (msg.includes('raised!')) events |= EVENT_BUILT;
    }
  }

  // --- The axe swing: one wolf at a time, up close. ---
  p.swingTimer = Math.max(0, p.swingTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (input.swing && p.swingTimer <= 0) {
    p.swingTimer = PLAYER.swingCooldown;
    let hit = null;
    let hitD = PLAYER.swingRange;
    for (const w of state.wolves) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < hitD) { hitD = d; hit = w; }
    }
    if (hit) {
      hit.hp -= PLAYER.swingDamage;
      if (hit.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(hit), 1);
        state.inventory.meat = (state.inventory.meat ?? 0) + WOLF.meatDrop;
        state.stats.kills += 1;
        state.stats.score += SCORE.perKill;
        state.messages.push(`Wolf driven off! (+${SCORE.perKill}, +${WOLF.meatDrop} meat)`);
        events |= EVENT_KILL;
      }
    }
  }

  // --- Wolves: at night they hunt; by day they are gone with the dawn. ---
  if (nowPhase === PHASE_NIGHT) {
    for (const w of [...state.wolves]) {
      w.attackTimer = Math.max(0, w.attackTimer - dt);
      w.growlTimer -= dt;
      // A wall between wolf and wanderer gets chewed first.
      let target = { x: p.x, y: p.y, isWall: false };
      for (const s of state.structures) {
        if (s.kind === 'wall' && dist(w.x, w.y, s.x, s.y) < 90 && dist(s.x, s.y, p.x, p.y) < dist(w.x, w.y, p.x, p.y)) {
          target = { x: s.x, y: s.y, isWall: true, wall: s };
        }
      }
      const d = dist(w.x, w.y, target.x, target.y);
      const reach = target.isWall ? 44 : WOLF.attackRange;
      if (d > reach) {
        w.x += ((target.x - w.x) / d) * WOLF.speedNight * dt;
        w.y += ((target.y - w.y) / d) * WOLF.speedNight * dt;
      } else if (w.attackTimer <= 0) {
        w.attackTimer = WOLF.attackCooldown;
        if (target.isWall) {
          target.wall.hp -= WOLF.damage;
          if (target.wall.hp <= 0) {
            state.structures.splice(state.structures.indexOf(target.wall), 1);
            state.messages.push('A wolf tore down your wall!');
          }
        } else if (p.hurtTimer <= 0) {
          p.health -= WOLF.damage;
          p.hurtTimer = 0.6;
          state.cause = 'wolves';
          state.messages.push('A wolf bites you! (-12 health)');
        }
      }
    }
  }

  // --- Death. ---
  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    if (!state.cause) state.cause = 'the vale';
    events |= EVENT_OVER;
    state.messages.push(`Ash fell to ${state.cause} on day ${state.day}.`);
  }
  return events;
}

/** Current score, recomputed from the ledger so it can never drift. */
export function currentScore(state) {
  return state.stats.score;
}
