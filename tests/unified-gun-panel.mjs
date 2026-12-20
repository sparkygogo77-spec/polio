// node --import ./tests/lib/ts-resolve.mjs tests/unified-gun-panel.mjs
// Covers: src/features/play/ballistics.ts, src/features/models/anvil/AnvilUi.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { defaultsFor, deriveBallistics, useBallistics } from "../src/features/play/ballistics.ts";

const saved = new Map([["polio.ballistics.v1.test", JSON.stringify({ mode: "Burst", rpm: 420 })]]);
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: key => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
} });
const gun = () => useBallistics.getState().load("test", "1911");
assert.equal(gun().mode, "Burst");
assert.equal(gun().rpm, 420);
for (const [key, min, max, initial] of [
  ["kickScale", .2, 3, 1], ["flashScale", 0, 3, 1], ["chipScale", .2, 3, 1],
  ["handX", -.25, .25, 0], ["handY", -.25, .25, 0], ["handZ", -.25, .25, 0],
]) {
  assert.equal(defaultsFor("1911")[key], initial);
  assert.equal(gun()[key], initial, key + " legacy default");
  for (const [input, expected] of [[-10, min], [10, max], [NaN, initial], [Infinity, initial], ["1", initial], [.21, .21]]) {
    useBallistics.getState().update("test", "1911", { [key]: input });
    assert.equal(gun()[key], expected, key + " input " + input);
  }
}
const before = gun();
useBallistics.setState({ guns: {} });
assert.deepEqual(gun(), before);
const shot = { bulletMm: 10, power: 4 };
const normal = deriveBallistics("rifle", shot);
assert.equal(normal.radius, 1);
for (const [chipScale, radius] of [[.2, 0], [1, 1], [3, 2]]) {
  assert.deepEqual(deriveBallistics("rifle", { ...shot, chipScale }), { ...normal, radius });
}
console.log("ok  per-gun defaults, validation, persistence and terrain radius");

// Isolate the pure helper because Anvil's UI imports the Next-only @site alias.
const source = readFileSync(new URL("../src/features/models/anvil/AnvilUi.tsx", import.meta.url), "utf8");
const file = ts.createSourceFile("AnvilUi.tsx", source, ts.ScriptTarget.Latest);
const helper = file.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "boxStep");
assert.ok(helper);
const js = ts.transpile(helper.getText(file), { module: ts.ModuleKind.ESNext });
const { boxStep } = await import("data:text/javascript," + encodeURIComponent(js));
for (const [boxes, step] of [[20, 2], [460, 46], [4, 1], [15, 2], [1, 1]]) {
  assert.equal(boxStep(boxes), step);
}
console.log("ok  proportional box steps with rounding and a one-box minimum");
