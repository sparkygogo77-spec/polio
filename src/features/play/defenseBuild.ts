// Kept standalone for headless match hosts. The proof checks density parity.
export const DEFENSE_DENSITY = Object.freeze({
  planks: 0.5, sand: 0.75, brick: 1.5, log: 2, iron_block: 8,
});
export type DefenseBlock = keyof typeof DEFENSE_DENSITY;
type Counts = Record<DefenseBlock, number>;
const blocks = Object.keys(DEFENSE_DENSITY) as DefenseBlock[];
const empty: Counts = { planks: 0, sand: 0, brick: 0, log: 0, iron_block: 0 };
const presets: Record<string, Counts> = {
  nuketown:    { planks: 8, sand: 4, brick: 2, log: 1, iron_block: 1 },
  hijacked:    { planks: 6, sand: 3, brick: 1, log: 1, iron_block: 1 },
  arena:       { planks: 10, sand: 6, brick: 4, log: 2, iron_block: 2 },
  moon_crater: { planks: 12, sand: 8, brick: 6, log: 4, iron_block: 2 },
};

export type DefenseSnapshot = { version: 1; map: string; remaining: Counts };

/** One player's supply per round. The sum of the material limits is the map cap. */
export function createDefenseBuild(map: string) {
  const limits: Counts = Object.hasOwn(presets, map) ? presets[map]! : empty;
  let remaining: Counts = { ...limits };
  const canPlace = (block: DefenseBlock) => Object.hasOwn(limits, block) && remaining[block] > 0;
  return {
    cap: blocks.reduce((sum, block) => sum + limits[block], 0),
    inventory: () => blocks.map(block => ({
      block, density: DEFENSE_DENSITY[block], limit: limits[block], count: remaining[block],
    })),
    canPlace,
    consume(block: DefenseBlock) {
      if (!canPlace(block)) return false;
      remaining[block]--;
      return true;
    },
    refund(block: DefenseBlock) {
      if (!Object.hasOwn(limits, block) || remaining[block] >= limits[block]) return false;
      remaining[block]++;
      return true;
    },
    reset() { remaining = { ...limits }; },
    snapshot(): DefenseSnapshot { return { version: 1, map, remaining: { ...remaining } }; },
    restore(snapshot: DefenseSnapshot) {
      if (snapshot?.version !== 1 || snapshot.map !== map) return false;
      const counts = snapshot.remaining;
      if (!counts || Object.keys(counts).length !== blocks.length) return false;
      const next: Counts = { ...empty };
      for (const block of blocks) {
        const count = counts[block];
        if (!Object.hasOwn(counts, block) || !Number.isInteger(count) || count < 0 || count > limits[block]) return false;
        next[block] = count;
      }
      remaining = next;
      return true;
    },
  };
}
