/**
 * 🧟 ZOMBIES: the round mode's numbers (zombies.json, kept the same as the game's by sync.mjs) with the rules bound to
 * them, for the Builder's sandbox. Pure maths lives in rules.ts (no imports, run by Node in tests/zombies-rules.mjs).
 */
import raw from "./zombies.json";
import * as R from "./rules";

export const ZOMBIES = raw as unknown as R.ZombieNumbers;

export const zombieHealth = (round: number) => R.health(round, ZOMBIES);
export const zombieCount = (round: number, players = 1) => R.count(round, players, ZOMBIES);
export const zombieSpawnGap = (round: number) => R.spawnGap(round, ZOMBIES);
export const zombieMix = (round: number) => R.tierMix(round, ZOMBIES);
export const newZombieGame = (players = 1, seed = Date.now() & 0xffff, start = 1) => R.newDirector(ZOMBIES, players, seed, start);

export * from "./rules";
