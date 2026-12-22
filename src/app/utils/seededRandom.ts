/**
 * Creates a seeded LCG pseudo-random number generator.
 * Returns a function that produces the next random value in [0, 1) on each call.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) & 2_147_483_647;
    return state / 2_147_483_647;
  };
}
