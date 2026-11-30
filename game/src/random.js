// A tiny seeded random generator (mulberry32), so a seed always grows the
// same vale: the same trees, rocks and bushes, the same wolves at night.
// The screenshot scenes and the playtests both rely on that determinism.

export function makeRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from `rand`. */
export function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Pick one element of `items` from `rand`. */
export function pick(rand, items) {
  return items[Math.floor(rand() * items.length)];
}
