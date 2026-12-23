// A small seeded generator, so a raid plays out the same way from the same seed.

/** Advances the state held in `box` and returns a number from 0 up to (not including) 1. */
export function next(box: { seed: number }): number {
  box.seed = (box.seed + 0x6d2b79f5) | 0;
  let t = box.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A seed of its own for the `n`th thing worked out from one seed, so that none of them depends on another. */
export const fork = (seed: number, n: number) => (seed ^ Math.imul(n + 1, 0x9e3779b1)) | 0;

export const between = (box: { seed: number }, lo: number, hi: number) => lo + next(box) * (hi - lo);

/** Picks a key of `weights` with a chance in proportion to its weight. */
export function weighted<K extends string>(box: { seed: number }, weights: Partial<Record<K, number>>): K {
  const keys = Object.keys(weights) as K[];
  let total = 0;
  for (const k of keys) total += weights[k] ?? 0;
  let roll = next(box) * total;
  for (const k of keys) {
    roll -= weights[k] ?? 0;
    if (roll < 0) return k;
  }
  return keys[keys.length - 1];
}
