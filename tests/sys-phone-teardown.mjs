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

test("active thermal excludes passive plates, and battery never overlaps logic board or vapor chamber in 3D", () => {
  const s24 = PHONES["galaxy-s24-plus"];
  const ip17 = PHONES["iphone-17"];
  // Active sum excludes passive vapor chamber / graphene plate
  assert.ok(totalThermalWatts(s24) > 15 && totalThermalWatts(s24) < 25, `S24+ active watts should exclude vapor chamber, got ${totalThermalWatts(s24)}`);
  assert.ok(totalThermalWatts(ip17) > 14 && totalThermalWatts(ip17) < 22, `iPhone 17 active watts should exclude passive plate, got ${totalThermalWatts(ip17)}`);

  const boxesOverlap3d = (a, b) => {
    const ax0 = a.offsetMm[0] - a.dimsMm[0] / 2, ax1 = a.offsetMm[0] + a.dimsMm[0] / 2;
    const ay0 = a.offsetMm[1] - a.dimsMm[1] / 2, ay1 = a.offsetMm[1] + a.dimsMm[1] / 2;
    const az0 = a.restZMm - a.dimsMm[2] / 2, az1 = a.restZMm + a.dimsMm[2] / 2;
    const bx0 = b.offsetMm[0] - b.dimsMm[0] / 2, bx1 = b.offsetMm[0] + b.dimsMm[0] / 2;
    const by0 = b.offsetMm[1] - b.dimsMm[1] / 2, by1 = b.offsetMm[1] + b.dimsMm[1] / 2;
    const bz0 = b.restZMm - b.dimsMm[2] / 2, bz1 = b.restZMm + b.dimsMm[2] / 2;
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0 && az0 < bz1 && az1 > bz0;
  };
  assert.equal(boxesOverlap3d(findLayer(s24, "s24-battery"), findLayer(s24, "s24-vapor")), false);
  assert.equal(boxesOverlap3d(findLayer(ip17, "ip17-battery"), findLayer(ip17, "ip17-logic")), false);
  // Rear cameras sit on same +X front-view side for both phones
  assert.ok(findLayer(s24, "s24-cameras").offsetMm[0] > 0 && findLayer(ip17, "ip17-cameras").offsetMm[0] > 0);
  const diffs = comparePhones();
  assert.ok(diffs.length >= 6);
});

test("thermal transparency is independent of previous mode and slow orbit is not a tap", () => {
  const src = readFileSync("src/systems/phone-teardown/PhoneTeardownCanvas.tsx","utf8");
  assert.match(src,/const transparent = entry.mainMat.opacity < 1;[\s\S]*mainMat.needsUpdate = true/);
  assert.match(src,/Math.hypot\(e.clientX - startX, e.clientY - startY\)/);
});

console.log(`All ${passed} checks passed.`);
