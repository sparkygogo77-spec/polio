// Run with node tests/c115-models-here.mjs. Pure data checks plus popup wiring checks.
// Covers: src/features/models/modelGrid.ts, src/features/hub/ModelGridAdd.tsx, src/features/hub/BehaviourPane.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DOMINO, DOMINO_LOOKS, DOMINO_PICK, readDominoLook, plainName, modelDisplayName,
  modelSections, newestRounds, sorted, readSorting,
} from "../src/features/models/modelGrid.ts";

assert.equal(plainName("arch_hijacked_helium_core.glb"), "Hijacked helium core");
assert.equal(plainName("rn_deagle_2_C.glb"), "Desert Eagle 2 · C");
for (const prefix of ["arch", "rn", "gr", "exp_solo", "opus56", "neon", "astra", "helium", "arch_neon"]) {
  assert.equal(plainName(prefix + "_ice_wolf.baked.glb"), "Ice wolf");
}
assert.equal(modelDisplayName("Foundry96", "creatures/foundry96/neon_ice_wolf.glb"), "Ice wolf");
assert.equal(modelDisplayName("Godzilla", "creatures/godzilla/take.glb"), "Godzilla");
assert.equal(modelDisplayName("Archicewolf", "creatures/arch_ice_wolf/take.glb"), "Ice wolf");

const folders = ["Foundry96", "Motion96", "Magnum96", "Armory96", "Astra96gun", "Abilities96", "Ringredo", "Ringten"];
const input = ["Wolf", ...folders, "Foundry96 Dragon", "Godzilla"].map((name, at) => ({ id: name, name, at }));
const { current, legacy } = modelSections(input);
assert.deepEqual(current.map(x => x.name), ["Godzilla", "Foundry96 Dragon", "Wolf"]);
assert.deepEqual(legacy.map(x => x.name), folders.toReversed());
assert.equal(input[0].name, "Wolf");
const sorting = readSorting(null);
sorting.moved.Armory96 = "Guns";
const groups = sorted(input, sorting, x => x.name.startsWith("Ring") ? "Items" : "Mobs");
const expanded = groups.flatMap(({ items }) => {
  const parts = modelSections(items);
  return [...parts.current, ...parts.legacy];
});
assert.deepEqual(expanded.map(x => x.id).sort(), input.map(x => x.id).sort());
assert.equal(modelSections(groups[1].items).legacy[0].name, "Armory96");
const versions = [{ name: "rn_deagle_1_A" }, { name: "rn_deagle_2_C" }];
assert.deepEqual(newestRounds(versions), { now: [versions[1]], old: [versions[0]] });

assert.equal(readDominoLook(null), DOMINO_PICK);
assert.ok(DOMINO[DOMINO_PICK].wrap && DOMINO[DOMINO_PICK].named);
assert.deepEqual(DOMINO_LOOKS.map(readDominoLook), ["tall", "small", "side", "wrap"]);
const source = file => readFileSync(new URL("../src/features/hub/" + file, import.meta.url), "utf8");
const add = source("ModelGridAdd.tsx").split("function DominoList")[1].split("export function useBoxResize")[0];
assert.match(add, /expanded\[kind\] && tiles\(legacy\)/);
assert.match(add, /n: c\.choices\.length/);
assert.match(add, /x\.n > 1/);
assert.match(add, /\{x\.n\}v/);
assert.match(add, /repeat\(auto-fill, minmax/);
assert.match(add, /overflowWrap: "anywhere"/);
assert.doesNotMatch(add, /overflow-x-auto|maxHeight:|overflow: "hidden"/);
assert.match(source("BehaviourPane.tsx"), /\[data-scene-name\]\]:whitespace-normal/);
console.log("PASS Models here names, current and legacy order, expanded inventory, versions and layout wiring");
