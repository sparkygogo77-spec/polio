#!/usr/bin/env node
/**
 * 📱 DISSECTED PHONE 3D TEARDOWN (Galaxy S24+ & iPhone 17) — unit checks
 * Run: node tests/sys-phone-teardown.mjs
 */
import "./lib/ts-resolve.mjs";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

// Loaded after ts-resolve registers, so extensionless imports inside specs.ts resolve.
const {
  ambientTemps, batteryReleasePose, checkScrewFit, comparePhones, findLayer, findScrewGroup, heatRgb, layerExplodedZ, linkWatts,
  loadWatts, nodeForLayer, PHONES, SCREW_MAPS, screwPose, SKIN_SCALE, skinField, steadyTemps, stepTemps, THERMAL_LOADS,
  THERMAL_MODELS, THERMAL_NODES, totalScrews, totalThermalWatts,
} = await import("../src/systems/phone-teardown/specs.ts");
const IDS = ["galaxy-s24-plus", "iphone-17"];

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

test("screw maps match the published guides, and unpublished lengths stay blank", () => {
  assert.equal(totalScrews("galaxy-s24-plus"), 25);
  assert.equal(totalScrews("galaxy-s24-plus", true), 25);
  assert.ok(SCREW_MAPS["galaxy-s24-plus"].groups.every((g) => g.driver === "Phillips #00"));
  assert.deepEqual(SCREW_MAPS["galaxy-s24-plus"].groups.filter((g) => g.lengthMm !== 3.5).map((g) => [g.id, g.lengthMm, g.holesMm.length]), [["s24-antenna", 2.5, 2]]);
  const p2 = findScrewGroup("iphone-17", "ip17-p2");
  assert.deepEqual([p2.driver, p2.lengthMm, p2.axis, p2.holesMm.length], ["Pentalobe P2", 7.7, "bottom", 2]);
  const y = findScrewGroup("iphone-17", "ip17-connector");
  assert.deepEqual([y.driver, y.lengthMm, y.holesMm.length], ["Tri-point Y000", 1, 2]);
  assert.equal(findScrewGroup("iphone-17", "ip17-display-cowl").driver, "Tri-point Y000");
  for (const id of IDS) for (const g of SCREW_MAPS[id].groups) assert.equal(g.lengthMm === null, !g.verified, `${g.id}: only verified groups may state a length`);
});

test("every hole sits on the part it holds, no two share a spot, and every group has exactly one step", () => {
  for (const id of IDS) {
    const { groups, steps } = SCREW_MAPS[id];
    const seen = new Set();
    for (const g of groups) {
      const l = findLayer(PHONES[id], g.layerId);
      assert.ok(l, `${g.id} names a real layer`);
      for (const [x, y] of g.holesMm) {
        assert.ok(Math.abs(x - l.offsetMm[0]) <= l.dimsMm[0] / 2 && Math.abs(y - l.offsetMm[1]) <= l.dimsMm[1] / 2, `${g.id} hole ${x},${y} is off its part`);
        const key = `${g.layerId}:${x}:${y}`;
        assert.ok(!seen.has(key), `duplicate hole ${key}`);
        seen.add(key);
      }
      assert.equal(steps.filter((s) => s.screwGroupId === g.id).length, 1);
    }
    for (const s of steps) for (const lid of s.removesLayerIds) assert.ok(findLayer(PHONES[id], lid), lid);
  }
});

test("teardown order: no screw is under a part still in place, and the battery is unplugged before release", () => {
  for (const id of IDS) {
    const { groups, steps } = SCREW_MAPS[id];
    const gone = new Set();
    for (const s of steps) {
      const g = groups.find((x) => x.id === s.screwGroupId);
      if (g) assert.ok(!gone.has(g.layerId), `${s.id}: its part already left`);
      if (g && g.axis === "rear") assert.ok(gone.has(PHONES[id].layers[8].id), `${s.id}: back glass still on`);
      s.removesLayerIds.forEach((l) => gone.add(l));
    }
    assert.equal(steps.filter((s) => s.releasesBattery).length, 1);
    const at = steps.findIndex((s) => s.releasesBattery);
    assert.ok(steps.slice(0, at).some((s) => /unplug the battery/i.test(`${s.title} ${s.detail}`)), `${id}: battery unplugged first`);
  }
});

test("a long screw in a short hole warns about board damage; unknown lengths never pass", () => {
  const s = (g) => findScrewGroup("galaxy-s24-plus", g);
  const a = (g) => findScrewGroup("iphone-17", g);
  const long = checkScrewFit(s("s24-speaker"), s("s24-antenna"));
  assert.equal(long.status, "too-long");
  assert.equal(long.overMm, 1);
  assert.match(long.message, /Board damage risk: 1 mm too long/);
  assert.equal(checkScrewFit(s("s24-antenna"), s("s24-speaker")).status, "too-short");
  assert.equal(checkScrewFit(s("s24-speaker"), s("s24-coil")).status, "ok");
  const p2 = checkScrewFit(a("ip17-p2"), a("ip17-connector"));
  assert.equal(p2.status, "too-long");
  assert.equal(p2.overMm, 6.7);
  assert.equal(checkScrewFit(a("ip17-connector"), a("ip17-p2")).status, "wrong-type");
  assert.equal(checkScrewFit(a("ip17-board"), a("ip17-connector")).status, "unknown");
  assert.equal(checkScrewFit(a("ip17-board"), a("ip17-board")).status, "ok");
});

test("screw and battery animations run start to end without jumps, and bad input is safe", () => {
  assert.deepEqual(screwPose(0), { lift: 0, travel: 0, spinRad: 0 });
  assert.equal(screwPose(1).travel, 1);
  assert.equal(screwPose(0.45).travel, 0, "a screw is fully out before it moves sideways");
  assert.deepEqual(screwPose(NaN), screwPose(0));
  assert.deepEqual(batteryReleasePose(0), { tab: 0, bond: 1, lift: 0, phase: 0 });
  assert.deepEqual(batteryReleasePose(9), { tab: 1, bond: 0, lift: 1, phase: 2 });
  assert.deepEqual(batteryReleasePose(NaN), batteryReleasePose(0));
  let prev = batteryReleasePose(0);
  for (let i = 1; i <= 200; i++) {
    const p = batteryReleasePose(i / 200);
    assert.ok(p.tab >= prev.tab && p.bond <= prev.bond && p.lift >= prev.lift);
    assert.ok(p.lift === 0 || p.bond < 1e-9, "the cell never lifts while still glued");
    assert.ok(Math.abs(p.lift - prev.lift) < 0.05);
    prev = p;
  }
  assert.equal(SCREW_MAPS["galaxy-s24-plus"].battery.method, "pull-tab");
  assert.equal(SCREW_MAPS["iphone-17"].battery.method, "electrical");
});

test("settled heat: energy balances, heat runs chip to skin, and every load reads sensibly", () => {
  for (const id of IDS) {
    const peak = {};
    for (const { id: load } of THERMAL_LOADS) {
      const t = steadyTemps(id, load, 25);
      assert.ok(THERMAL_NODES.every((n) => Number.isFinite(t[n]) && t[n] > 25 && t[n] < 90), `${id} ${load}`);
      const out = Object.entries(THERMAL_MODELS[id].toAir).reduce((w, [n, g]) => w + g * (t[n] - 25), 0);
      assert.ok(Math.abs(out - loadWatts(id, load)) < 1e-6, `${id} ${load}: ${out} W out vs ${loadWatts(id, load)} W in`);
      assert.ok(t.soc > t.spreader && t.spreader > t.frame && t.frame > t.back, `${id} ${load}: gradient`);
      assert.ok(linkWatts(id, t, "soc", "spreader") > 0);
      assert.equal(linkWatts(id, t, "soc", "spreader"), -linkWatts(id, t, "spreader", "soc"));
      peak[load] = t;
    }
    assert.ok(peak.gaming.soc > peak.video4k.soc && peak.video4k.soc > peak.fastcharge.soc && peak.fastcharge.soc > peak.idle.soc);
    assert.ok(peak.video4k.camera > peak.gaming.camera, "video heats the cameras most");
    assert.ok(peak.fastcharge.battery > peak.fastcharge.spreader, "charging heat starts in the battery");
  }
});

test("live heat warms toward the settled answer and survives bad numbers", () => {
  for (const id of IDS) {
    const goal = steadyTemps(id, "gaming", 25);
    let t = ambientTemps(25);
    let last = t.soc;
    for (let i = 0; i < 30; i++) {
      t = stepTemps(id, t, "gaming", 25, 12);
      assert.ok(t.soc >= last - 1e-6 && t.soc <= goal.soc + 1e-6);
      last = t.soc;
    }
    for (let i = 0; i < 6; i++) t = stepTemps(id, t, "gaming", 25, 3600);
    for (const n of THERMAL_NODES) assert.ok(Math.abs(t[n] - goal[n]) < 0.05, `${id} ${n}: ${t[n]} vs ${goal[n]}`);
    const bad = stepTemps(id, { ...t, soc: NaN, back: Infinity }, "gaming", NaN, 60);
    assert.ok(THERMAL_NODES.every((n) => Number.isFinite(bad[n])));
    assert.deepEqual(stepTemps(id, t, "idle", 25, NaN), t);
    assert.ok(THERMAL_NODES.every((n) => Number.isFinite(steadyTemps(id, "gaming", NaN)[n])));
  }
});

test("back-glass map peaks over the chip, keeps its average, and the vapor chamber spreads heat wider", () => {
  const spread = {};
  for (const id of IDS) {
    const shell = PHONES[id].layers[8];
    const chip = PHONES[id].layers.find((l) => l.category === "silicon");
    const t = steadyTemps(id, "gaming", 25);
    const f = skinField(id, t, [shell.dimsMm[0], shell.dimsMm[1]], chip.offsetMm);
    assert.ok(f.cells.every(Number.isFinite));
    const mean = f.cells.reduce((a, b) => a + b, 0) / f.cells.length;
    assert.ok(Math.abs(mean - t.back) < 0.01, `mean ${mean} vs ${t.back}`);
    const hot = f.cells.indexOf(f.maxC);
    const x = (((hot % 20) + 0.5) / 20 - 0.5) * shell.dimsMm[0];
    const y = ((Math.floor(hot / 20) + 0.5) / 40 - 0.5) * shell.dimsMm[1];
    assert.ok(Math.hypot(x - chip.offsetMm[0], y - chip.offsetMm[1]) < 5, `${id} hot spot at ${x},${y}`);
    assert.ok(f.maxC < 50 && f.maxC < t.soc);
    spread[id] = f.maxC - f.minC;
    assert.deepEqual(new Set(PHONES[id].layers.map(nodeForLayer)), new Set(THERMAL_NODES));
  }
  assert.ok(spread["galaxy-s24-plus"] < spread["iphone-17"]);
  assert.deepEqual(heatRgb(NaN, SKIN_SCALE), heatRgb(-99, SKIN_SCALE));
  assert.deepEqual(heatRgb(999, SKIN_SCALE), [220, 38, 38]);
});

console.log(`All ${passed} checks passed.`);
