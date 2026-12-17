/**
 * 🧟 ZOMBIES: the round mode's numbers (zombies.json, kept the same as the game's by sync.mjs) with the rules bound to
 * them, for the Builder's sandbox. Pure maths lives in rules.ts (no imports, run by Node in tests/zombies-rules.mjs).
 */
import raw from "./zombies.json";
import * as R from "./rules";

export const ZOMBIES = raw as unknown as R.ZombieNumbers;

export * from "./rules";
