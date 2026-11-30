// Emberfall — every tuning number and colour in one place.
// The world is a 2400x1600 vale; the camera shows a 1280x720 window of it and
// the renderer scales that window to the browser, so no rule below depends on
// the screen size. All times are seconds, all distances are world pixels.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger falls slowly in daylight, faster at night (cold burns calories).
  hungerPerSecondDay: 0.45,
  hungerPerSecondNight: 0.8,
  starveDamagePerSecond: 2.5,
  // Standing near a lit campfire slowly warms you back up.
  firesideHealPerSecond: 1.2,
  swingCooldown: 0.55,
  swingRange: 62,
  swingDamage: 25,
  gatherRange: 78,
  gatherSeconds: 0.8,
  buildRange: 150,
};

export const DAY = {
  // One full day/night cycle, in seconds. Dawn breaks at t=0.
  lengthSeconds: 120,
  dayFraction: 0.62,
  duskFraction: 0.12,
  nightFraction: 0.26,
};

// What a resource node gives, and how many hits it takes to empty it.
export const NODE = {
  tree: { hits: 3, yield: { wood: 2 }, respawnSeconds: 90 },
  boulder: { hits: 3, yield: { stone: 2 }, respawnSeconds: 120 },
  bush: { hits: 2, yield: { berry: 3 }, respawnSeconds: 60 },
  grass: { hits: 1, yield: { fiber: 2 }, respawnSeconds: 35 },
  mushroom: { hits: 1, yield: { mushroom: 1 }, respawnSeconds: 75 },
};

// Blueprints: what each build costs and what it does.
export const BUILD = {
  campfire: {
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    lightRadius: 190,
    description: 'Light and warmth. Heals you nearby at night.',
  },
  wall: {
    name: 'Palisade Wall',
    cost: { wood: 4 },
    hp: 120,
    description: 'Blocks wolves. They chew through it, slowly.',
  },
  torch: {
    name: 'Torch Post',
    cost: { wood: 2, fiber: 1 },
    lightRadius: 120,
    description: 'A small light that keeps the dark — and wolves — back.',
  },
  shelter: {
    name: 'Lean-to Shelter',
    cost: { wood: 8, fiber: 4 },
    description: 'Sleep here at dawn to bank the day. +50 score a night.',
  },
};

// Food values: hunger restored (mushroom also heals a little).
export const FOOD = {
  berry: { hunger: 16, health: 0 },
  mushroom: { hunger: 12, health: 6 },
  meat: { hunger: 24, health: 0 },
};

export const WOLF = {
  radius: 15,
  hp: 40,
  speedDay: 0, // Wolves only hunt at night.
  speedNight: 165,
  damage: 12,
  attackCooldown: 1.1,
  attackRange: 34,
  // How many wolves prowl each night (night 1, 2, 3, then capped).
  packForNight: (night) => Math.min(2 + night, 6),
  meatDrop: 1,
};

export const SCORE = {
  perDaySurvived: 100,
  perGather: 2,
  perKill: 25,
  perBuild: 15,
  perShelterNight: 50,
};

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#1d2f22',
  grassDusk: '#7a6a4a',
  dirt: '#8a6f4d',
  water: '#3f7d8c',
  tree: '#2f6b2f',
  treeTrunk: '#6b4a2f',
  boulder: '#8d8d94',
  bush: '#3f7d3a',
  berry: '#c94f6d',
  grassTuft: '#c9b458',
  mushroomCap: '#d95f4b',
  player: '#e8b64c',
  playerCoat: '#3e6fb0',
  wolf: '#5a5a66',
  wolfEye: '#ff5a3c',
  fireCore: '#ffb347',
  fireOuter: '#ff6b2c',
  wall: '#8a6a42',
  torch: '#ffb347',
  shelter: '#a08050',
};
