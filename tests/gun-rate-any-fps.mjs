// A gun held on Auto keeps its rounds a minute at any frame rate, a burst its gap; a bolt is still worked in full.
// Run: node tests/gun-rate-any-fps.mjs
// Covers: src/features/play/gunRules.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { GunState, GUN_1911 } from "../src/features/play/gunRules.ts";
const gun = (rpm_max) => new GunState({ ...GUN_1911, magazine: 900, reserve: 900, rpm_max });
for (const rpm of [750, 1200]) for (const fps of [144, 60, 45, 30]) test(`${rpm} a minute at ${fps} frames a second`, () => {
  const g = gun(rpm);
  g.pull(rpm);
  let n = 0;
  for (let i = 0; i < 4 * fps; i++) { g.step(1 / fps, 1 / fps); if (g.pull(rpm) === "shot") n++; }
  assert.ok(Math.abs(n - rpm / 15) <= 1, `${n} of ${rpm / 15}`);
});
test("two pulls in one instant are one round, and a pause is not saved up", () => {
  const g = gun(750);
  assert.equal(g.pull(750), "shot"); assert.equal(g.pull(750), "wait");
  g.step(5, 5);
  assert.equal(g.pull(750), "shot"); assert.equal(g.pull(750), "wait");
  g.step(0.079, 0.079);
  assert.equal(g.pull(750), "wait");
});
test("a bolt gun never fires before its bolt is worked", () => {
  const g = gun(60); g.len = { g_fire: 1.2 };
  g.pull(60);
  let since = 0;
  for (let i = 0; i < 300; i++) { g.step(1 / 30, 1 / 30); since += 1 / 30; if (g.pull(60) === "shot") { assert.ok(since >= 1.2 - 1e-6, String(since)); since = 0; } }
});
