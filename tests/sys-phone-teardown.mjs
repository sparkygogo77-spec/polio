#!/usr/bin/env node
/**
 * 📱 DISSECTED PHONE 3D TEARDOWN (Galaxy S24+ & iPhone 17) — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-phone-teardown.mjs
 */
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import { comparePhones, findLayer, layerExplodedZ, PHONES, totalThermalWatts } from "../src/systems/phone-teardown/specs.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Dissected Phone Teardown — unit checks");

test("Galaxy S24+ and iPhone 17 both define 9 ordered physical Z-layers with real mm specs", () => {
  for (const id of ["galaxy-s24-plus", "iphone-17"]) {
    const p = PHONES[id];
    assert.equal(p.layers.length, 9, `${id} should have 9 hardware layers`);
    p.layers.forEach((l, i) => {
      assert.equal(l.order, i);
      assert.ok(l.dimsMm.every((v) => v > 0));
      assert.ok(l.specs.length >= 2);
      assert.ok(l.teardownTip.length > 15);
    });
  }
  assert.equal(PHONES["galaxy-s24-plus"].batteryMah, 4900);
  assert.match(PHONES["galaxy-s24-plus"].soc, /Snapdragon 8 Gen 3/i);
  assert.match(PHONES["iphone-17"].soc, /Apple A19/i);
});

test("Z-axis explosion monotonically separates front glass (+) from back glass (-)", () => {
  const s24 = PHONES["galaxy-s24-plus"];
  const front = s24.layers[0];
  const back = s24.layers[8];
  const zRestGap = layerExplodedZ(front, 0) - layerExplodedZ(back, 0);
  const zFullGap = layerExplodedZ(front, 1) - layerExplodedZ(back, 1);
  assert.ok(zFullGap > zRestGap + 80, `Expected full explosion gap > rest+80 mm (got ${zFullGap} vs ${zRestGap})`);
  // Clamps NaN / out-of-range explode inputs safely
  assert.equal(layerExplodedZ(front, NaN), front.restZMm);
  assert.equal(layerExplodedZ(front, 5), front.restZMm + front.explodeOffsetMm);
});

test("thermal budget, layer lookup, and S24+ vs iPhone 17 comparison return real architectural data", () => {
  assert.ok(totalThermalWatts(PHONES["galaxy-s24-plus"]) > 20);
  assert.ok(totalThermalWatts(PHONES["iphone-17"]) > 18);
  assert.equal(findLayer(PHONES["galaxy-s24-plus"], "s24-vapor")?.category, "thermal");
  const diffs = comparePhones();
  assert.ok(diffs.length >= 6);
  assert.ok(diffs.some((d) => /vapor chamber/i.test(d.s24Plus) && /graphene/i.test(d.iphone17)));
});

test("thermal transparency is independent of previous mode and slow orbit is not a tap", () => {
  const src = readFileSync("src/systems/phone-teardown/PhoneTeardownCanvas.tsx","utf8");
  assert.match(src,/const transparent = entry.mainMat.opacity < 1;[\s\S]*mainMat.needsUpdate = true/);
  assert.match(src,/Math.hypot\(e.clientX - startX, e.clientY - startY\)/);
});

console.log(`All ${passed} checks passed.`);
