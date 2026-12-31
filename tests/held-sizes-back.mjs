// Thickness and Height, as well as Length, go back on a gun's part when the gun is drawn again (a swap and back, a reload).
// Run: node tests/held-sizes-back.mjs
// Covers: src/features/models/held/stretches.ts, src/features/models/held/HeldView.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { putBackSizes } from "../src/features/models/held/stretches.ts";
const saved = { "Barrel Thick": "150%", "Barrel Tall": "80%", "Grip Stretch": "120%" };
const run = (all) => { const l = []; putBackSizes(["Barrel", "Grip"], (p, f) => saved[`${p} ${f}`], (...a) => l.push(a.join(" ")), all); return l; };
test("each size saved goes back on its own side", () => assert.deepEqual(run(false), ["Barrel 150 thickness", "Barrel 80 height", "Grip 120 length"]));
test("after an assembly every side is set, saved or not", () => assert.deepEqual(run(true), ["Barrel 100 length", "Barrel 150 thickness", "Barrel 80 height", "Grip 120 length", "Grip 100 thickness", "Grip 100 height"]));
test("the view puts all of them back in both places, and none by hand", () => {
  const src = readFileSync(new URL("../src/features/models/held/HeldView.tsx", import.meta.url), "utf8");
  assert.equal(src.match(/putBackSizes\(on\.partNames\(\)/g)?.length, 2);
  assert.doesNotMatch(src, /draft\(p,\s*"Stretch"\)/);
});
