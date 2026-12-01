// Verdant Vale — one small seeded random source, so a ?seed=N visit always
// grows the same garden. Mulberry32: tiny, fast, deterministic.

/**
 * Make a random-number source from a 32-bit seed. Every method draws from the
 * same stream, so two runs with the same seed take the same path.
 */
export function createRandom(seed) {
  let state = seed >>> 0;
  /** Next float in [0, 1). */
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Integer in [min, max]. */
  function int(min, max) {
    return min + Math.floor(next() * (max - min + 1));
  }
  /** True with probability `p` (0-1). */
  function chance(p) {
    return next() < p;
  }
  /** One item from an array, uniformly. */
  function pick(items) {
    return items[Math.floor(next() * items.length)];
  }
  return { next, int, chance, pick };
}
