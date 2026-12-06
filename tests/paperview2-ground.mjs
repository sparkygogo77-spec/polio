// PAPERVIEW2 part 2: questions and rounds full screen stand on the workspace ground, not plain black. No server.
// Run: node tests/paperview2-ground.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");
const swap = read("agents/RoundSwap.tsx");
assert.match(swap, /\{inStage \? null : <Workspace \/>\}/, "the full-screen round view draws the workspace ground");
assert.doesNotMatch(swap, /background: inStage \? "transparent" : "#000"/, "and is not plain black");
assert.doesNotMatch(read("phone/PhonePage.tsx"), /rgba\(0,0,0,0\.94\)/, "the phone's full-screen picture is not plain black");
console.log("paperview2-ground: all checks passed");
