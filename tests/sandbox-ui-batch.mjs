// Covers: src/features/hub/sandui/selection.ts, src/features/hub/sandui/SandUi.tsx, src/features/hub/sandui/SandWheel.tsx, src/features/models/anvil/AnvilUi.tsx, src/features/models/anvil/gunRatings.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { readOpacity, saveOpacity, selectMember, canInspectGun } from "../src/features/hub/sandui/selection.ts";
import { gunTarget, stampRating } from "../src/features/models/anvil/gunRatings.ts";

const values = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v),
}});
assert.equal(readOpacity(), .48);
for (const [input, expected] of [[-1,.15],[3,1],[.63,.63],[NaN,.48]]) {
  assert.equal(saveOpacity(input), expected);
  assert.equal(readOpacity(), expected);
}
values.set("polio.sandbox.selectionOpacity", "9");
assert.equal(readOpacity(), 1);

const gun = { id: "main", url: "neon_gun_thompson.glb" };
let panel = gun, actor = gun.id;
selectMember("lunar_stalker", () => { panel = null; }, id => {
  assert.equal(panel, null);
  actor = id;
  return true;
});
assert.equal(actor, "lunar_stalker");
assert.equal(canInspectGun(gun, actor, gun), false, "late load can't reopen Thompson");
assert.equal(canInspectGun(gun, "main", { ...gun, url: "lunar_stalker.glb" }), false);
assert.equal(canInspectGun(gun, "main", gun), true);

const round = { id: "vector", sets: [{ key: "stock", options: ["A"] }, { key: "compact", options: ["B"] }] };
const target = key => gunTarget({ round, option: { key } }, "");
assert.deepEqual(target("A"), { question: "vector/stock", option: "A" });
assert.deepEqual(target("B"), { question: "vector/compact", option: "B" });

// Load the production pure merge without starting the browser store or Helper timers.
const source = readFileSync(new URL("../src/features/verdict/verdictStore.ts", import.meta.url), "utf8");
const fn = source.match(/export function mergeRemoteVerdicts[\s\S]*?\n}/)[0];
const { mergeRemoteVerdicts } = await import("data:text/javascript," + encodeURIComponent(stripTypeScriptTypes(fn)));
const rating = (score, time) => ({ score, at: new Date(time).toISOString(), words: "", level: "again" });
const old = rating(4, 2000);
const optimistic = stampRating(rating(9, 1800), old, 1800);
const { question, option } = target("A");
const snapshot = value => ({ [question]: { [option]: value } });
const local = snapshot(optimistic);
assert.equal(mergeRemoteVerdicts(local, snapshot(old)).changed, false);
assert.equal(mergeRemoteVerdicts(local, snapshot(rating(3, 2200)), new Set([question + "\u0001" + option])).changed, false);
const saved = snapshot(stampRating(optimistic, old, 2300));
assert.equal(mergeRemoteVerdicts(saved, snapshot(rating(3, 2200))).changed, false);
assert.equal(mergeRemoteVerdicts(saved, snapshot(rating(7, 2400))).next[question][option].score, 7);
console.log("ok  sandbox-ui-batch");
