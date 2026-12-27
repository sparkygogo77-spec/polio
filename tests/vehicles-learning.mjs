#!/usr/bin/env node
/**
 * US Vehicle Engineering 3D (`/vehicles`): data, sums, 3D rig, page wiring and paper.
 * Answers are held against figures worked out by hand here, never against the code's own output.
 *
 *   node tests/vehicles-learning.mjs
 *
 * Covers: src/features/vehicles/**, src/features/research/reports/usVehicleEngineering.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

import * as D from "../src/features/vehicles/data/vehicles.ts";
import * as M from "../src/features/vehicles/data/engineering.ts";
import * as Scene from "../src/features/vehicles/scene.ts";
import { isShownInScene } from "../src/features/ocmap/stageKit.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (...p) => readFileSync(join(ROOT, "src", "features", ...p), "utf8");
const code = (...p) => read(...p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

let passed = 0, failed = 0;
const check = (name, fn) => {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (err) { failed++; console.error(` FAIL  ${name}\n       ${err?.message ?? err}`); }
};
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, want ${want} ± ${tol}`);
const must = (r) => { assert.ok(r.ok, r.error); return r.value; };
const refused = (r, what) => { assert.equal(r.ok, false, `${what} should have been refused`); assert.ok(r.error.length > 10, what); };
const car = (id) => D.getVehicle(id);
const BAD = [NaN, Infinity, -Infinity, -1];
const drive = (v, patch = {}) => ({
  throttle: 1, brake: 0, rpm: 3000, mph: 30, gear: 1, gearboxId: v.gearboxes[0].id, lowRange: false, loadLb: 0, ...patch,
});

/* ---------- data ---------- */

check("six cars, and every number has a source or says it is estimated", () => {
  assert.deepEqual(D.VEHICLES.map((v) => v.id), ["f150", "wrangler", "civic", "camry", "model-y", "mustang"]);
  const specs = [...D.collectSpecs(D.VEHICLES), ...D.collectSpecs(D.POWER_SPLIT)];
  assert.ok(specs.length > 120, `only ${specs.length} numbers found`);
  for (const { path, spec } of specs) {
    /* The EPA's B figure is one term of a curve fit and is truly below zero for three cars. The total is checked on its own. */
    assert.ok(Number.isFinite(spec.value) && (spec.value > 0 || /roadLoad\.b$/.test(path)), path);
    assert.ok(spec.unit.length > 0, path);
    if (spec.status === "sourced") assert.match(spec.source, /^https:\/\//, path);
    else { assert.equal(spec.status, "estimated", path); assert.ok(spec.source.length > 15 && !spec.source.startsWith("http"), path); }
  }
  for (const v of D.VEHICLES) for (const row of D.COMPARE_ROWS) {
    const fact = v.compare[row.key];
    assert.ok(fact.text && fact.source && row.why, `${v.id} ${row.key}`);
    if (fact.status === "sourced") assert.match(fact.source, /^https:\/\//); else assert.doesNotMatch(fact.source, /^https:/);
  }
});

check("what the coordinator could not confirm is not shown as fact", () => {
  assert.equal(car("f150").gcwrLb.status, "estimated");
  assert.equal(car("f150").gearboxes[0].axle.status, "estimated");
  assert.equal(car("f150").curbLb.status, "estimated");
  assert.equal(car("f150").lowRange, null);
  for (const m of [car("model-y").motors.front, car("model-y").motors.rear, car("camry").motors.front]) {
    assert.equal(m.torqueNm.status, "estimated");
    assert.equal(m.powerKw.status, "estimated");
  }
  assert.match(D.POWER_SPLIT.note, /2007 Camry.*2025 unit is not confirmed/);
  assert.match(car("model-y").notes.join(" "), /2170 cells and is not structural/);
  assert.match(car("mustang").notes.join(" "), /2024 car.*2026 sheet/);
  assert.doesNotMatch(JSON.stringify(D.VEHICLES), /carbon/i);
});

/* ---------- 1. curves ---------- */

check("torque at the power peak matches hp x 5252 / rpm", () => {
  for (const [id, want] of [["f150", 350.1], ["wrangler", 233.9], ["civic", 123.1], ["mustang", 352.6], ["camry", 161.1]]) {
    const e = car(id).engine;
    near(must(M.torqueAtPower(e.hp.value, e.hpRpm.value)), want, want * 0.005, id);
    near(must(M.engineTorque(e, e.hpRpm.value)), want, want * 0.005, `${id} curve`);
  }
});

check("engine curves touch both published peaks, stay under them elsewhere, and have no jumps", () => {
  const PEAKS = { f150: [500, 3100, 400, 6000], wrangler: [260, 4800, 285, 6400], civic: [133, 4000, 150, 6400], camry: [163, 5200, 184, 6000], mustang: [415, 4900, 480, 7150] };
  for (const [id, [tq, tqRpm, hp, hpRpm]] of Object.entries(PEAKS)) {
    const e = car(id).engine;
    near(must(M.engineTorque(e, tqRpm)), tq, 1e-9, `${id} torque peak`);
    near((must(M.engineTorque(e, hpRpm)) * hpRpm) / 5252, hp, 1e-9, `${id} power peak`);
    let last = null;
    for (let rpm = e.idleRpm.value; rpm <= e.redlineRpm.value; rpm += 5) {
      const t = must(M.engineTorque(e, rpm));
      assert.ok(t > 0 && t <= tq + 1e-9, `${id} torque ${t} at ${rpm}`);
      assert.ok((t * rpm) / 5252 <= hp + 1e-9, `${id} power at ${rpm}`);
      if (last !== null) assert.ok(Math.abs(t - last) < tq * 0.01, `${id} jumps at ${rpm}`);
      last = t;
    }
  }
  near(must(M.engineTorque(car("civic").engine, 5000)), 133, 1e-9, "Civic flat top");
});

check("an electric motor is flat, then constant power", () => {
  /* 200 N·m and 100 kW meet at 100000 / 200 = 500 rad/s = 4774.6 rpm. */
  assert.equal(must(M.motorTorque(200, 100, 0)), 200);
  assert.equal(must(M.motorTorque(200, 100, 4700)), 200);
  near(must(M.motorTorque(200, 100, 9549.3)), 100, 0.01, "twice base speed");
});

/* ---------- 2. gears ---------- */

check("Rubicon crawl ratios: 84.13 manual, 77.24 automatic", () => {
  const v = car("wrangler");
  for (const [id, want] of [["manual", 84.132], ["auto", 77.244]]) {
    const box = v.gearboxes.find((g) => g.id === id);
    near(must(M.crawlRatio(box.ratios[0].value, v.lowRange.value, box.axle.value)), want, 0.001, id);
  }
});

check("road speed is right and doubles with engine speed", () => {
  /* 1000 rpm, 1:1, 33.6135 in tyre: 105.6 in round, so 100 mph. */
  near(must(M.roadSpeed(1000, 1, 105.6 / Math.PI)), 100, 1e-9, "hand sum");
  near(must(M.roadSpeed(4000, 9, 28)), 2 * must(M.roadSpeed(2000, 9, 28)), 1e-9, "doubling");
  const v = car("mustang");
  near(must(M.solveDrive(v, drive(v, { rpm: 6000 }))).mph, 2 * must(M.solveDrive(v, drive(v, { rpm: 3000 }))).mph, 1e-9, "whole car");
  near(must(M.wheelTorque(100, 3, 4, 2, 0.5)), 1200, 1e-9, "wheel torque");
});

check("shift points sit between the torque peak and the redline, one per change", () => {
  for (const id of ["f150", "wrangler", "mustang"]) for (const box of car(id).gearboxes) {
    const pts = must(M.shiftPoints(car(id).engine, box.ratios.map((r) => r.value)));
    assert.equal(pts.length, box.ratios.length - 1);
    for (const p of pts) assert.ok(p >= car(id).engine.torqueRpm.value && p <= car(id).engine.redlineRpm.value, `${id} ${p}`);
  }
  refused(M.shiftPoints(car("mustang").engine, [1, 2]), "gears in the wrong order");
});

check("a CVT slides inside its range and stops at its ends", () => {
  near(must(M.cvtRatio([2.526, 0.408], 3000, 2000)), 1.5, 1e-12, "middle");
  assert.equal(must(M.cvtRatio([2.526, 0.408], 6000, 100)), 2.526);
  assert.equal(must(M.cvtRatio([2.526, 0.408], 1000, 9000)), 0.408);
});

/* ---------- 3. hybrid and braking ---------- */

check("the planetary gears obey 30 x sun + 78 x ring = 108 x carrier", () => {
  assert.equal(must(M.sunSpeed(30, 78, 1000, 0)), 3600);
  assert.equal(must(M.sunSpeed(30, 78, 0, 1000)), -2600);
  assert.equal(must(M.sunSpeed(30, 78, 1500, 1500)), 1500);
  const split = must(M.splitTorque(30, 78, 100));
  near(split.ring, 72.2, 0.05, "ring share");
  near(split.sun, 27.8, 0.05, "sun share");
  near(split.ring + split.sun, 100, 1e-12, "all of it");
});

check("hybrid power in equals power out, at every speed and throttle", () => {
  const v = car("camry");
  let engineRan = false;
  for (let mph = 0; mph <= 100; mph += 5) for (const throttle of [0, 0.1, 0.4, 1]) {
    const s = must(M.solveDrive(v, drive(v, { mph, throttle })));
    near(s.engineHp * M.KW_PER_HP + s.batteryKw, s.wheelKw, 1e-6, `${mph} mph at ${throttle}`);
    near(s.motorKw - s.generatorKw, s.batteryKw, 1e-6, "electric side");
    near(30 * s.sunRpm + 78 * s.ringRpm, 108 * s.carrierRpm, 1e-6, "gear speeds");
    assert.ok(s.engineHp <= 184 + 1e-9 && s.wheelKw <= 225 * M.KW_PER_HP + 1e-6, "limits");
    engineRan ||= s.engineHp > 100;
  }
  assert.ok(engineRan);
});

check("energy recovery never passes the motor, the battery, the grip or the driver's foot", () => {
  const base = { demandLbf: 2000, mph: 30, motorForceLbf: 1500, motorKw: 200, batteryKw: 100, gripLbf: 1800 };
  /* 1 lbf at 1 mph is 1.98848 W. */
  const kw = (lbf, mph) => (lbf * mph * 1.98848) / 1000;
  for (const [patch, limit] of [[{}, "motor"], [{ demandLbf: 300 }, "demand"], [{ batteryKw: 20 }, "battery"], [{ gripLbf: 400 }, "grip"], [{ mph: 0 }, "stopped"]]) {
    const i = { ...base, ...patch };
    const r = must(M.splitBraking(i));
    assert.equal(r.limit, limit);
    assert.ok(r.regenLbf >= 0 && r.regenLbf <= Math.min(i.demandLbf, i.motorForceLbf, i.gripLbf));
    near(r.regenKw, kw(r.regenLbf, i.mph), 0.01, "power");
    assert.ok(r.regenKw <= Math.min(i.motorKw, i.batteryKw) + 1e-9);
    near(r.regenLbf + r.frictionLbf, i.demandLbf, 1e-9, "friction makes up the rest");
  }
  for (const id of ["camry", "model-y"]) for (let mph = 0; mph <= 100; mph += 10) for (const brake of [0.1, 0.5, 1]) {
    const v = car(id), s = must(M.solveDrive(v, drive(v, { mph, brake })));
    assert.ok(-s.batteryKw <= v.batteryChargeKw.value + 1e-9 && s.frictionLbf >= -1e-9, `${id} ${mph}`);
    if (mph > 0) assert.deepEqual(s.flow, { engine: 0, drive: -1, battery: -1 }, "arrows run backwards");
  }
  const m = car("mustang");
  assert.equal(must(M.solveDrive(m, drive(m, { brake: 0.5 }))).regenLbf, 0);
});

/* ---------- 4. weight and grip ---------- */

check("weight moves, never appears or vanishes, and a lifted axle carries nothing", () => {
  /* 4000 lb, 0.5 g, 20 in high, 100 in long: 400 lb moves. */
  const r = must(M.axleLoads(4000, 0.5, 0.5, 20, 100));
  near(r.frontLb, 1600, 1e-9, "front"); near(r.rearLb, 2400, 1e-9, "rear");
  for (const v of D.VEHICLES) for (const g of [-3, -1, 0, 0.5, 1, 4]) {
    const x = must(M.axleLoads(v.curbLb.value, v.frontShare.value, g, v.cgHeightIn.value, v.wheelbaseIn.value));
    near(x.frontLb + x.rearLb, v.curbLb.value, 1e-9, v.id);
    assert.ok(x.frontLb >= 0 && x.rearLb >= 0);
  }
  assert.equal(must(M.axleLoads(4000, 0.5, 4, 20, 100)).lifted, "front");
  assert.equal(must(M.axleLoads(4000, 0.5, -4, 20, 100)).lifted, "rear");
  const jeep = car("wrangler");
  const s = must(M.solveDrive(jeep, drive(jeep, { gearboxId: "auto", throttle: 0 })));
  near((s.frontLb / (s.frontLb + s.rearLb)) * 100, 53.0, 0.05, "Rubicon automatic front share");
});

check("braking a parked car moves no weight; braking a moving one still does", () => {
  for (const id of ["civic", "camry", "model-y"]) {
    const v = car(id);
    const parked = must(M.solveDrive(v, drive(v, { mph: 0, brake: 0.5 })));
    assert.equal(parked.accelG, 0, id);
    near(parked.frontLb, v.curbLb.value * v.frontShare.value, 1e-9, `${id} front at rest`);
    near(parked.rearLb, v.curbLb.value * (1 - v.frontShare.value), 1e-9, `${id} rear at rest`);
    /* Half the pedal of 0.9 g grip. */
    near(must(M.solveDrive(v, drive(v, { mph: 30, brake: 0.5 }))).accelG, -0.45, 1e-9, `${id} at 30 mph`);
  }
});

check("grip-limited pull agrees with the weight it moves", () => {
  const args = [4000, 0.5, 20, 100, 0.9];
  /* Front: 1800 / 1.18. Rear: 1800 / 0.82. */
  near(must(M.gripLimitedPull("front", ...args)), 1525.42, 0.01, "front");
  near(must(M.gripLimitedPull("rear", ...args)), 2195.12, 0.01, "rear");
  near(must(M.gripLimitedPull("all", ...args)), 3600, 1e-9, "all");
});

/* ---------- 5. suspension and 6. towing ---------- */

check("only a solid axle passes the tilt across, and a sway bar cuts body roll", () => {
  const solid = must(M.bumpTilt("solid", 4, 64, 8)), indep = must(M.bumpTilt("independent", 4, 64, 8));
  near(solid.hitWheelDeg, 3.576, 0.001, "atan(4 / 64)");
  assert.equal(solid.otherWheelDeg, solid.hitWheelDeg);
  assert.equal(indep.otherWheelDeg, 0);
  const over = must(M.bumpTilt("solid", 20, 64, 8));
  assert.ok(over.atLimit && over.usedIn === 8);
  /* 4000 lb x 0.5 g x 2 ft = 4000 lb-ft over 1000, or over 1600 with the bar. */
  near(must(M.bodyRoll(4000, 0.5, 24, 1000, 600, false)), 4, 1e-9, "without");
  near(must(M.bodyRoll(4000, 0.5, 24, 1000, 600, true)), 2.5, 1e-9, "with");
});

check("towing: the hitch lightens the front, loads the rear, and the limit check is honest", () => {
  /* 5000 lb truck, 60% front, 500 cargo, 6000 trailer at 10%, 150 in long, hitch 50 in back: front loses 200. */
  const i = { truckLb: 5000, frontShare: 0.6, cargoLb: 500, trailerLb: 6000, tongueShare: 0.1, wheelbaseIn: 150, hitchBehindAxleIn: 50, gcwrLb: 11500 };
  const r = must(M.towing(i));
  near(r.tongueLb, 600, 1e-9, "tongue"); near(r.frontLb, 2800, 1e-9, "front"); near(r.rearLb, 3300, 1e-9, "rear");
  assert.equal(r.combinedLb, 11500); assert.equal(r.withinGcwr, true);
  assert.equal(must(M.towing({ ...i, trailerLb: 6001 })).withinGcwr, false);
});

/* ---------- 7. drag and speeding up ---------- */

const everyBox = D.VEHICLES.flatMap((v) => v.gearboxes.map((box) => [v, box]));

check("road drag matches the EPA rows at 70 mph, and names the row it came from", () => {
  for (const [id, boxId, lbf, hp] of [["f150", "auto", 212.6, 39.7], ["civic", "cvt", 109.6, 20.5], ["camry", "split", 114.1, 21.3], ["model-y", "single", 127.2, 23.7], ["mustang", "manual", 145.6, 27.2], ["wrangler", "auto", 217.2, 40.5]]) {
    const box = car(id).gearboxes.find((b) => b.id === boxId), r = must(M.roadLoad(box.roadLoad, 70));
    near(r.lbf, lbf, lbf * 0.005, `${id} lbf`); near(r.hp, hp, hp * 0.005, `${id} hp`);
  }
  for (const [v, box] of everyBox) for (const spec of Object.values(box.roadLoad)) {
    if (v.id === "wrangler") { assert.equal(spec.status, "estimated"); assert.match(spec.source, /Wrangler Unlimited 4X4.*Rubicon.*likely drags more/); }
    else { assert.match(spec.source, /^https:\/\/www\.epa\.gov\//); assert.match(spec.note, /^Row /); }
  }
});

check("drag is nothing when parked, above zero at every speed, and always takes some of the pull", () => {
  for (const [v, box] of everyBox) {
    assert.deepEqual(must(M.roadLoad(box.roadLoad, 0)), { lbf: 0, hp: 0 });
    for (let mph = 1; mph <= 150; mph++) assert.ok(must(M.roadLoad(box.roadLoad, mph)).lbf > 0, `${v.id} ${mph}`);
    const s = must(M.solveDrive(v, drive(v, { gearboxId: box.id, mph: 40 })));
    assert.ok(s.netG < s.accelG && s.dragLbf > 0, v.id);
    near(s.netG * (s.frontLb + s.rearLb), s.forceLbf - s.dragLbf, 1e-6, `${v.id} force adds up`);
    assert.ok(must(M.accelerationRun(v, box.id)).seconds > must(M.accelerationRun(v, box.id, undefined, 60, false)).seconds, `${v.id} drag slows it`);
    const meet = must(M.balanceSpeed(v, box.id));
    near(M.forceCurve(v, box.id, undefined, meet.mph, meet.mph).at(-1).lbf, meet.lbf, 0.5, `${v.id} pull equals drag`);
  }
  refused(M.roadLoad(car("civic").gearboxes[0].roadLoad, -1), "backwards"); refused(M.roadLoad(car("civic").gearboxes[0].roadLoad, NaN), "NaN");
  refused(M.accelerationRun(car("civic"), "cvt", undefined, 0), "to standstill"); refused(M.accelerationRun(car("civic"), "cvt", undefined, 190), "faster than it can go");
});

check("the 0 to 60 sum agrees with a hand sum when the pull never changes", () => {
  /* The Civic's pull is flat to 28 mph: 133 lb-ft x 2.526 x 3.941 x 0.85 / (25.3 / 24 ft) = 1067.6 lbf. (2877 + 180) x 1.04 / 32.174 = 98.82 slugs; 28 mph = 41.07 ft/s. */
  near(must(M.accelerationRun(car("civic"), "cvt", undefined, 28, false)).seconds, (98.82 * 41.07) / 1067.6, 0.01, "constant pull");
});

check("the Civic's pull never rises with speed, and gentle driving still reads as before", () => {
  const v = car("civic"), pts = M.forceCurve(v, "cvt", undefined, 200);
  for (let i = 1; i < pts.length; i++) assert.ok(pts[i].lbf <= pts[i - 1].lbf + 1e-6, `rises at ${pts[i].mph} mph: ${pts[i - 1].lbf} to ${pts[i].lbf}`);
  assert.equal(must(M.solveDrive(v, drive(v, { mph: 0, throttle: 0.3 }))).engineRpm, 700);
  assert.equal(must(M.solveDrive(v, drive(v, { mph: 0, throttle: 0.5 }))).engineRpm, 700);
});

check("the Model Y's motors add up to the EPA's 390 hp", () => {
  const { front, rear } = car("model-y").motors;
  assert.equal(front.powerKw.value + rear.powerKw.value, 291);
  near(291 / M.KW_PER_HP, 390, 0.5, "hp");
  assert.match(front.powerKw.source + rear.powerKw.source, /our guess/);
});

/* ---------- 8. power chart and 9. brake heat ---------- */

check("every power chart passes through its published points, and power is torque x rpm / 5252 all along", () => {
  for (const v of D.VEHICLES.filter((x) => x.engine)) {
    const e = v.engine, pts = M.enginePowerCurve(e), at = (rpm) => pts.find((p) => p.at === rpm);
    near(at(e.torqueRpm.value).lbft, e.torqueLbFt.value, 1e-9, `${v.id} torque point`);
    near(at(e.hpRpm.value).hp, e.hp.value, 1e-9, `${v.id} power point`);
    assert.equal(pts[0].at, e.idleRpm.value); assert.equal(pts.at(-1).at, e.redlineRpm.value);
    for (let i = 0; i < pts.length; i++) { near(pts[i].hp, (pts[i].lbft * pts[i].at) / 5252, 1e-9, v.id); if (i) assert.ok(pts[i].at > pts[i - 1].at); }
  }
  const motors = M.motorPowerCurve(car("model-y"));
  assert.equal(motors[0].hp, 0);
  near(motors[0].lbft, 550 / 1.35582, 0.01, "550 N·m at a standstill");
  near(Math.max(...motors.map((p) => p.hp)), 390, 1, "flat top");
});

const stopFor = (v, patch = {}) => ({ gearboxId: v.gearboxes[0].id, loadLb: 0, mph: 60, brakeG: 0.6, frontDiscLb: 20, rearDiscLb: 15, stops: 1, ...patch });

check("the energy of a stop is all accounted for, and motors keep some out of the discs", () => {
  /* 1305 kg from 60 mph (26.82 m/s). */
  near(must(M.motionEnergyKj(1305 / 0.45359237, 60)), 469.4, 0.1, "Civic-sized car");
  for (const v of D.VEHICLES) for (const mph of [10, 60, 100]) for (const brakeG of [0.1, 0.6, 0.9]) {
    const r = must(M.brakeStop(v, stopFor(v, { mph, brakeG }))), none = must(M.brakeStop(v, stopFor(v, { mph, brakeG, motorsHelp: false })));
    near(r.frontKj + r.rearKj + r.recoveredKj, r.energyKj, 1e-6, `${v.id} ${mph}`);
    near(r.energyKj, none.energyKj, 1e-9, "same stop");
    if (v.motors) assert.ok(r.frontKj < none.frontKj && r.rearKj < none.rearKj && r.frontF < none.frontF && r.recoveredKj > 0 && r.frontKj >= -1e-9, v.id);
    else { assert.equal(r.recoveredKj, 0); assert.deepEqual(r, none); }
  }
  /* Gentle stops give the battery time, so it catches a larger share. */
  const y = car("model-y"), share = (g) => { const r = must(M.brakeStop(y, stopFor(y, { brakeG: g }))); return r.recoveredKj / r.energyKj; };
  assert.ok(share(0.1) > share(0.6));
});

check("disc heat follows the hand sum, stacks up stop by stop, and falls with a heavier disc", () => {
  const v = car("civic"), one = must(M.brakeStop(v, stopFor(v)));
  /* Two 20 lb discs are 18.144 kg; heat / (18.144 x 460) in C, x 1.8 in F. */
  near(one.frontF - 70, ((one.frontKj * 1000) / (18.1437 * 460)) * 1.8, 0.01, "front");
  near(must(M.brakeStop(v, stopFor(v, { stops: 10 }))).frontF - 70, 10 * (one.frontF - 70), 1e-6, "ten stops");
  near(must(M.brakeStop(v, stopFor(v, { frontDiscLb: 40 }))).frontF - 70, (one.frontF - 70) / 2, 1e-6, "twice the disc");
  assert.equal(must(M.brakeStop(v, stopFor(v, { mph: 0 }))).frontF, 70);
  for (const x of BAD) for (const k of ["loadLb", "mph", "brakeG", "frontDiscLb", "rearDiscLb", "stops"]) refused(M.brakeStop(v, stopFor(v, { [k]: x })), k);
  refused(M.brakeStop(v, stopFor(v, { brakeG: 1.2 })), "past the grip");
  for (const x of D.VEHICLES) for (const d of Object.values(x.discLb)) assert.equal(d.status, "estimated");
});

check("a gentle stop the motors handle alone leaves no minus-zero heat", () => {
  const v = car("camry");
  for (const loadLb of [0, 200, 1200]) for (const mph of [5, 10, 15]) {
    const r = must(M.brakeStop(v, stopFor(v, { mph, brakeG: 0.1, loadLb })));
    for (const k of ["frontKj", "rearKj"]) assert.ok(r[k] >= 0 && !Object.is(r[k], -0), `${k} ${r[k]} at ${mph} mph, ${loadLb} lb`);
  }
});

/* ---------- bad input ---------- */

check("zero, negative, NaN and Infinity give an error, never a wild number", () => {
  const e = car("mustang").engine;
  for (const x of [...BAD, 0]) {
    refused(M.torqueAtPower(x, 5000), "power"); refused(M.torqueAtPower(400, x), "rpm"); refused(M.engineTorque(e, x), "engine");
    refused(M.motorTorque(x, 100, 10), "motor"); refused(M.wheelTorque(100, x, 1, 3, 0.9), "gear"); refused(M.crawlRatio(x, 1, 1), "crawl");
    refused(M.roadSpeed(1000, x, 28), "ratio"); refused(M.roadSpeed(1000, 3, x), "tyre"); refused(M.sunSpeed(x, 78, 1, 1), "teeth");
    refused(M.axleLoads(x, 0.5, 0, 20, 100), "weight"); refused(M.axleLoads(4000, 0.5, 0, 20, x), "wheelbase");
    refused(M.gripLimitedPull("rear", 4000, x, 20, 100, 0.9), "share"); refused(M.bumpTilt("solid", 1, x, 8), "track");
    refused(M.bodyRoll(4000, 0.5, 20, x, 0, true), "springs");
    refused(M.cvtRatio([x, 0.4], 1000, 1000), "cvt"); refused(M.shiftPoints(e, [3, x]), "gears");
  }
  for (const x of BAD) {
    refused(M.splitTorque(30, 78, x), "engine torque"); refused(M.powerSplit(30, 78, x, 1000, 1000, 10), "split");
    refused(M.splitBraking({ demandLbf: x, mph: 1, motorForceLbf: 1, motorKw: 1, batteryKw: 1, gripLbf: 1 }), "braking");
    refused(M.towing({ truckLb: 5000, frontShare: 0.6, cargoLb: 0, trailerLb: x, tongueShare: 0.1, wheelbaseIn: 150, hitchBehindAxleIn: 50, gcwrLb: 9000 }), "trailer");
    for (const v of D.VEHICLES) for (const k of ["throttle", "brake", "rpm", "mph", "loadLb"]) refused(M.solveDrive(v, drive(v, { [k]: x })), `${v.id} ${k}`);
  }
  refused(M.powerSplit(30, 78, 50, 0, 1000, 50), "power from a stopped engine");
  refused(M.solveDrive(car("f150"), drive(car("f150"), { gear: 11 })), "an eleventh gear");
});

check("every slider position gives real numbers for every car and gearbox", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) for (const throttle of [0, 0.5, 1]) for (const brake of [0, 0.6]) for (const f of [0, 0.25, 0.5, 1]) {
    const rpm = v.engine ? v.engine.idleRpm.value + f * (v.engine.redlineRpm.value - v.engine.idleRpm.value) : 0;
    for (const gear of [1, Math.max(1, box.ratios.length)]) {
      const s = must(M.solveDrive(v, drive(v, { gearboxId: box.id, throttle, brake, rpm, mph: f * 100, gear: v.kind === "stepped" ? gear : 1, loadLb: 400 })));
      for (const [k, n] of Object.entries(s)) if (typeof n === "number") assert.ok(Number.isFinite(n), `${v.id} ${k}`);
    }
  }
  for (const v of D.VEHICLES) {
    const pts = M.forceCurve(v, v.gearboxes[0].id);
    assert.ok(pts.length > 20 && pts.every((p) => Number.isFinite(p.lbf) && p.lbf > 0), `${v.id} chart`);
    assert.ok(pts.at(-1).lbf < pts[0].lbf, `${v.id} pulls less when fast`);
  }
});

/* ---------- 3D rig, no browser ---------- */

const ALL = { body: true, frame: true, power: true, driveline: true, suspension: true, brakes: true };
const stateFor = (id, patch = {}) => ({
  vehicleId: id, layers: { ...ALL }, solution: must(M.solveDrive(car(id), drive(car(id)))), bumpIn: 0, cornerG: 0, rollDeg: 0, discF: { front: 70, rear: 70 }, selectedId: null, ...patch,
});
const rig = Scene.createVehicleRig();
const kinds = (id) => [...rig.cars[id].parts.values()].map((p) => p.kind);
const only = (kind, ids) => assert.deepEqual(D.VEHICLES.map((v) => v.id).filter((id) => kinds(id).includes(kind)), ids, kind);
const partGroup = (id, partId) => { let found = null; rig.cars[id].group.traverse((o) => { if (o.userData.partId === partId) found ??= o; }); return found; };

check("all six rigs build in Node, one on show at a time, each with the parts that define it", () => {
  only("leaf-spring", ["f150"]);
  only("ladder-frame", ["f150", "wrangler"]);
  only("unibody", ["civic", "camry", "model-y", "mustang"]);
  only("transfer-case", ["f150", "wrangler"]);
  only("battery-floor", ["model-y"]);
  only("heat-pump", ["model-y"]);
  only("planetary", ["camry"]);
  only("cvt", ["civic"]);
  only("exhaust", ["f150", "wrangler", "civic", "camry", "mustang"]);
  only("engine", ["f150", "wrangler", "civic", "camry", "mustang"]);
  assert.deepEqual(D.VEHICLES.map((v) => kinds(v.id).filter((k) => k === "solid-axle").length), [1, 2, 0, 0, 0, 0]);
  assert.deepEqual([...rig.cars["model-y"].parts.values()].filter((p) => p.kind === "motor").length, 2);
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0.016);
    assert.deepEqual(D.VEHICLES.filter((x) => rig.cars[x.id].group.visible).map((x) => x.id), [v.id]);
    for (const p of rig.cars[v.id].parts.values()) assert.ok(p.name && p.job.length > 15, p.id);
  }
});

check("the drawn engine really lies the way the data says", () => {
  for (const [id, long] of [["f150", "x"], ["wrangler", "x"], ["mustang", "x"], ["civic", "z"], ["camry", "z"]]) {
    rig.cars[id].group.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(partGroup(id, "engine")).getSize(new THREE.Vector3());
    assert.equal(size.x > size.z ? "x" : "z", long, `${id}: ${size.x.toFixed(2)} by ${size.z.toFixed(2)}`);
  }
});

check("wheels sit on the road, the wheelbase is to scale and no part has a broken position", () => {
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0);
    rig.scene.updateMatrixWorld(true);
    const front = partGroup(v.id, "front-left-wheel"), rear = partGroup(v.id, "rear-left-wheel");
    const a = front.getWorldPosition(new THREE.Vector3()), b = rear.getWorldPosition(new THREE.Vector3());
    near(a.x - b.x, v.wheelbaseIn.value * 0.0254, 1e-9, v.id);
    near(new THREE.Box3().setFromObject(front).min.y, 0, 0.05, `${v.id} tyre on the road`);
    const all = new THREE.Box3().setFromObject(rig.cars[v.id].group);
    assert.ok([...all.min, ...all.max].every(Number.isFinite), v.id);
    assert.ok(all.min.y > -0.06, `${v.id} pokes through the road: ${all.min.y}`);
  }
});

check("a bump tilts the far wheel on the F-150 and Jeep only", () => {
  for (const v of D.VEHICLES) {
    const measure = (bumpIn) => {
      rig.apply(stateFor(v.id, { bumpIn }), 0);
      rig.scene.updateMatrixWorld(true);
      const q = (side) => { const g = partGroup(v.id, `rear-${side}-wheel`).parent.parent; return { y: g.getWorldPosition(new THREE.Vector3()).y, up: new THREE.Vector3(0, 1, 0).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())) }; };
      const wheelY = (side) => partGroup(v.id, `rear-${side}-wheel`).getWorldPosition(new THREE.Vector3()).y;
      return { lean: Math.abs(q("right").up.z), left: wheelY("left"), right: wheelY("right") };
    };
    const flat = measure(0), hit = measure(4);
    near(hit.left - flat.left, 4 * 0.0254, 1e-6, `${v.id} left wheel climbs the bump`);
    near(hit.right, flat.right, 1e-6, `${v.id} right wheel stays down`);
    assert.equal(hit.lean > 0.01, v.rearAxle === "solid", `${v.id} lean ${hit.lean}`);
  }
});

check("wheels and shafts turn at the solved speeds", () => {
  const v = car("mustang");
  const st = stateFor("mustang");
  const at = (key) => rig.cars.mustang.spinners.find((s) => s.key === key);
  rig.apply(st, 0);
  const shaft = at("shaftRpm"), wheel = at("wheelRpm");
  const s0 = shaft.node.rotation[shaft.axis], w0 = wheel.node.rotation[wheel.axis];
  rig.apply(st, 0.01);
  const ds = Math.abs(shaft.node.rotation[shaft.axis] - s0), dw = Math.abs(wheel.node.rotation[wheel.axis] - w0);
  near(ds / dw, v.gearboxes[0].axle.value, 1e-6, "driveshaft turns per wheel turn");
  near(dw, (st.solution.wheelRpm * 2 * Math.PI * 0.01) / 60 / Scene.SLOW_MOTION, 1e-9, "wheel speed");
});

const poses = (id) => { const out = []; rig.cars[id].group.updateMatrixWorld(true); rig.cars[id].group.traverse((o) => { if (!o.isInstancedMesh) out.push([o, o.matrixWorld.toArray()]); }); return out; };
const leanOf = (id) => new THREE.Vector3(0, 1, 0).applyQuaternion(rig.cars[id].sprung.getWorldQuaternion(new THREE.Quaternion())).z;

check("the body leans out of the turn, more with more g and with the bar unhooked, and comes back exactly", () => {
  for (const v of D.VEHICLES) {
    const roll = (g, on) => must(M.bodyRoll(v.curbLb.value, g, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, on));
    const at = (cornerG, on, bumpIn = 0) => { rig.apply(stateFor(v.id, { cornerG, rollDeg: roll(cornerG, on), bumpIn }), 0); rig.scene.updateMatrixWorld(true); return leanOf(v.id); };
    at(0, true);
    const before = poses(v.id);
    const small = at(0.2, true), big = at(0.6, true), off = at(0.6, false);
    /* Left is +z, so a left turn throws the roof toward -z. */
    assert.ok(small < 0 && big < small && off < big, `${v.id} ${small} ${big} ${off}`);
    near(-big, Math.sin((Scene.leanDrawn(roll(0.6, true)) * Math.PI) / 180), 1e-9, "drawn as leanDrawn says");
    at(0.8, false);
    for (const part of rig.cars[v.id].parts.values()) {
      const low = new THREE.Box3().setFromObject(partGroup(v.id, part.id), true).min.y;
      assert.ok(low > -0.06, `${v.id} ${part.id} digs into the road at full lean: ${low}`);
    }
    assert.ok(new THREE.Box3().setFromObject(partGroup(v.id, "body"), true).min.y > 0, `${v.id} shell`);
    at(0, true);
    for (const [o, m] of before) assert.deepEqual(o.matrixWorld.toArray(), m, `${v.id} moved at 0 g`);
  }
});

check("the drawn lean is close to 3x when small, always grows, and never passes 24 degrees", () => {
  assert.equal(Scene.leanDrawn(0), 0);
  assert.ok(Scene.leanDrawn(1) > 2.9 && Scene.leanDrawn(1) < 3, `${Scene.leanDrawn(1)}`);
  for (let d = 0.25; d <= 20; d += 0.25) assert.ok(Scene.leanDrawn(d) > Scene.leanDrawn(d - 0.25) && Scene.leanDrawn(d) < 24, `${d} degrees`);
});

check("a loaded car in a hard turn still shows the sway bar, and stays under 24 degrees in the 3D view", () => {
  for (const v of D.VEHICLES) {
    const shown = (on) => {
      const rollDeg = must(M.bodyRoll(v.curbLb.value + 1500, 0.8, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, on));
      rig.apply(stateFor(v.id, { cornerG: 0.8, rollDeg }), 0);
      rig.scene.updateMatrixWorld(true);
      return (Math.asin(-leanOf(v.id)) * 180) / Math.PI;
    };
    const on = shown(true), off = shown(false);
    assert.ok(off > on && on > 0 && off < 24, `${v.id}: ${on.toFixed(1)} with the bar, ${off.toFixed(1)} without`);
  }
});

check("cars open standing level, and the page says how much larger the lean is drawn", () => {
  const page = code("vehicles", "VehiclesPage.tsx");
  assert.match(page, /\[cornerG, setCornerG\] = React\.useState\(0\)/);
  assert.match(page, /leanDrawn\(roll\.value\) \/ roll\.value/);
});

check("wheels and solid axles stay put when the body leans, with or without a bump, and no spring or link comes off", () => {
  for (const v of D.VEHICLES) for (const bumpIn of [0, 4]) {
    rig.apply(stateFor(v.id, { bumpIn }), 0);
    const stay = [...rig.cars[v.id].parts.values()].filter((p) => ["wheel", "solid-axle", "brake"].includes(p.kind)).map((p) => partGroup(v.id, p.id));
    const spots = () => { rig.scene.updateMatrixWorld(true); return stay.map((g) => g.matrixWorld.toArray()); };
    const flat = spots();
    rig.apply(stateFor(v.id, { bumpIn, cornerG: 0.6, rollDeg: 5 }), 0);
    assert.deepEqual(spots(), flat, v.id);
    const { sprung, ties } = rig.cars[v.id];
    assert.ok(ties.length >= 8, `${v.id} ${ties.length}`);
    for (const t of ties) {
      /* Where the two ends sit in the part's own space at rest, then where the part has carried them. */
      const own = new THREE.Matrix4().compose(t.at, t.turn, new THREE.Vector3(1, 1, 1)).invert();
      const wheelEnd = t.a.clone().applyMatrix4(own).applyMatrix4(t.node.matrixWorld), bodyEnd = t.b.clone().applyMatrix4(own).applyMatrix4(t.node.matrixWorld);
      near(wheelEnd.distanceTo(t.a), 0, 1e-6, `${v.id} wheel end`);
      near(bodyEnd.distanceTo(t.b.clone().applyMatrix4(sprung.matrixWorld)), 0, 1e-6, `${v.id} body end`);
    }
  }
});

check("six different shells: cheap, with real wheel openings, inside the camera box, each with its own marks", () => {
  const seen = new Set();
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0);
    rig.scene.updateMatrixWorld(true);
    const { outline, fit } = rig.cars[v.id], body = partGroup(v.id, "body");
    seen.add(JSON.stringify([outline.lower, outline.cabin].map((o) => o.map((p) => p.map((n) => +n.toFixed(2))))));
    let triangles = 0;
    body.traverse((o) => { if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3; });
    assert.ok(triangles > 200 && triangles < 6000, `${v.id} ${triangles} triangles`);
    const whole = new THREE.Box3().setFromCenterAndSize(fit.center, fit.half.clone().multiplyScalar(2)).expandByScalar(1e-6);
    assert.ok(whole.containsBox(new THREE.Box3().setFromObject(body)), `${v.id} shell outside the camera box`);
    /* The outline has points round each wheel, and none inside the tyre. */
    const r = (v.tyreDiameterIn.value * 0.0254) / 2, half = (v.wheelbaseIn.value * 0.0254) / 2;
    for (const x of [half, -half]) {
      const gaps = outline.lower.map(([px, py]) => Math.hypot(px - x, py - r));
      assert.ok(Math.min(...gaps) > r && gaps.filter((g) => Math.abs(g - r - 0.05) < 1e-6).length >= 10, `${v.id} wheel opening`);
      /* A ray across the car just above the hub meets no shell there. */
      const ray = new THREE.Raycaster(new THREE.Vector3(x, r + 0.22, 5), new THREE.Vector3(0, 0, -1), 0, 5);
      assert.equal(ray.intersectObject(body, true).length, 0, `${v.id} opening is filled in`);
    }
  }
  assert.equal(seen.size, 6);
  const marks = (id, key) => { let n = 0; partGroup(id, "body").traverse((o) => { if (o.userData[key]) n++; }); return n; };
  assert.equal(marks("wrangler", "grilleSlot"), 7);
  assert.equal(marks("model-y", "grille"), 0);
  const top = (id) => Math.max(...rig.cars[id].outline.cabin.map((p) => p[1]));
  assert.ok(top("mustang") < top("civic") && top("camry") < top("model-y") && top("model-y") < top("f150"));
});

check("the fuel tank tucks inside the frame rails on both trucks, clear of the driveshaft", () => {
  for (const id of ["f150", "wrangler"]) {
    rig.apply(stateFor(id), 0);
    rig.scene.updateMatrixWorld(true);
    const tank = new THREE.Box3().setFromObject(partGroup(id, "fuel-tank"));
    assert.ok(tank.max.z <= 0.42 - 0.045 && tank.min.z > 0.07, `${id} ${tank.min.z} to ${tank.max.z}`);
    for (const other of ["front-shaft", "transfer-case", "exhaust", "rear-links"]) {
      const g = partGroup(id, other);
      if (g) g.traverse((o) => { if (o.isMesh) assert.ok(!tank.intersectsBox(new THREE.Box3().setFromObject(o)), `${id} tank hits ${other}`); });
    }
  }
});

check("the manual Wrangler may tow 3,500 lb and the automatic 5,000 lb", () => {
  const v = car("wrangler"), limit = (id) => { const b = v.gearboxes.find((g) => g.id === id); return (b.towingLb ?? v.towingLb).value; };
  assert.equal(limit("manual"), 3500);
  assert.equal(limit("auto"), 5000);
  assert.doesNotMatch(v.notes.join(" "), /3,500/);
  assert.match(code("vehicles", "VehiclesPage.tsx"), /const towLimit = box\.towingLb \?\? v\.towingLb/);
});

check("brake discs stay grey under 900 F, then glow dull red, then orange, each end on its own", () => {
  assert.deepEqual(Scene.discGlow(70), [0, 0, 0]); assert.deepEqual(Scene.discGlow(900), [0, 0, 0]); assert.deepEqual(Scene.discGlow(NaN), [0, 0, 0]);
  const dull = Scene.discGlow(1150), hot = Scene.discGlow(1600);
  assert.ok(dull[0] > 0.3 && dull[1] < 0.1 && hot[0] > dull[0] && hot[1] > 0.25 && hot[2] < 0.1);
  rig.apply(stateFor("civic", { discF: { front: 1400, rear: 300 } }), 0);
  const { front, rear } = rig.cars.civic.discs;
  assert.ok(front.emissive.r > 0.4 && rear.emissive.r === 0);
  let used = 0;
  partGroup("civic", "front-left-brake").traverse((o) => { if (o.material === front) used++; });
  assert.equal(used, 1);
  rig.apply(stateFor("civic"), 0);
  assert.equal(front.emissive.r, 0);
});

check("arrows flip while energy is recovered and hide when nothing flows", () => {
  const v = car("model-y");
  const phaseStep = (patch) => {
    const st = stateFor("model-y", { solution: must(M.solveDrive(v, drive(v, patch))) });
    const run = rig.cars["model-y"].arrows[0];
    run.phase = 0.5;
    rig.apply(st, 0.05);
    return { visible: run.mesh.visible, step: run.phase - 0.5 };
  };
  assert.ok(phaseStep({ throttle: 1 }).step > 0);
  assert.ok(phaseStep({ brake: 0.4 }).step < 0);
  assert.equal(phaseStep({ throttle: 0 }).visible, false);
});

check("hidden parts cannot be picked, and the see-through shell never blocks what is inside", () => {
  rig.apply(stateFor("model-y"), 0);
  rig.scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.05, 5, 0.05), new THREE.Vector3(0, -1, 0));
  const first = rig.pick(ray);
  assert.equal(first, "battery-floor", "nothing but the shell may cover the Tesla's battery from above");
  const layers = { ...ALL };
  const seen = [];
  for (let i = 0; i < 8; i++) {
    const id = rig.pick(ray);
    if (!id) break;
    seen.push(id);
    layers[rig.cars["model-y"].parts.get(id).layer] = false;
    rig.apply(stateFor("model-y", { layers }), 0);
    assert.equal(isShownInScene(partGroup("model-y", id)), false);
    assert.notEqual(rig.pick(ray), id, `${id} was picked while hidden`);
  }
  assert.ok(seen.includes("battery-floor") && seen.at(-1) === "body", seen.join(", "));
  assert.equal(rig.pick(ray), null);
  /* A hidden parent hides its children too, and the cars not on show are never hit. */
  rig.apply(stateFor("model-y"), 0);
  rig.cars["model-y"].group.visible = false;
  assert.equal(rig.pick(ray), null);
});

check("selecting a part lights it, and letting go puts every colour back", () => {
  const meshes = [];
  rig.apply(stateFor("civic"), 0);
  partGroup("civic", "engine").traverse((o) => { if (o.isMesh) meshes.push([o, o.material]); });
  rig.apply(stateFor("civic", { selectedId: "engine" }), 0);
  assert.ok(meshes.every(([o, m]) => o.material !== m));
  rig.apply(stateFor("camry"), 0);
  assert.ok(meshes.every(([o, m]) => o.material === m));
});

check("every car stays whole and large in all four views, from a phone strip to a wide screen", () => {
  assert.deepEqual(Object.keys(Scene.VIEWS), ["three-quarter", "side", "top", "front"]);
  assert.equal(Scene.FOV, 38);
  const point = new THREE.Vector3(), wrong = [];
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0);
    rig.scene.updateMatrixWorld(true);
    const { center, half } = rig.cars[v.id].fit;
    const points = [];
    rig.cars[v.id].group.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const p = o.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    });
    assert.ok(points.length > 1000, v.id);
    for (const [view, dir] of Object.entries(Scene.VIEWS)) for (const [w, h] of [[285, 650], [405, 650], [700, 650], [1000, 650], [1600, 600]]) {
      const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 120);
      camera.position.set(...dir).normalize().multiplyScalar(Scene.fitDistance(half, dir, 38, w / h)).add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      let x = 0, y = 0;
      for (const at of points) {
        point.copy(at).project(camera);
        x = Math.max(x, Math.abs(point.x));
        y = Math.max(y, Math.abs(point.y));
      }
      if (!(x <= 1 && y <= 1 && Math.max(x, y) >= 0.6)) wrong.push(`${v.id} ${view} ${w}x${h}: ${x.toFixed(2)} across, ${y.toFixed(2)} up`);
    }
  }
  assert.deepEqual(wrong, []);
});

check("disposing twice is safe and frees every shape once", () => {
  const r = Scene.createVehicleRig();
  let freed = 0, shapes = new Set(), paints = new Set(), unpainted = 0;
  r.scene.traverse((o) => { if (o.isMesh) { shapes.add(o.geometry); paints.add(o.material); } });
  paints.forEach((m) => m.addEventListener("dispose", () => unpainted++));
  shapes.forEach((g) => g.addEventListener("dispose", () => freed++));
  r.dispose();
  const once = freed;
  r.dispose();
  assert.ok(once >= shapes.size);
  assert.equal(unpainted, paints.size, "every material freed once");
  assert.equal(freed, once);
  assert.equal(r.scene.children.length, 0);
});

/* ---------- page and wiring ---------- */

check("the page loads lazily, never reloads itself, and the data files know no browser", () => {
  const index = code("vehicles", "index.ts");
  assert.match(index, /dynamic[\s\S]*?import\("\.\/VehiclesPage"\)[\s\S]*?ssr:\s*false/);
  assert.match(index, /path: "\/vehicles"/);
  assert.match(index, /fullBleed: true, workspace: true/);
  assert.match(code("index.ts"), /import \{ vehicles \} from "\.\/vehicles"/);
  const page = code("vehicles", "VehiclesPage.tsx"), scene = code("vehicles", "scene.ts");
  for (const src of [page, scene]) {
    assert.doesNotMatch(src, /location\s*\.\s*reload/);
    assert.doesNotMatch(src, /createElement\(\s*["']canvas/);
    assert.doesNotMatch(src, /CanvasTexture|\.glb|GLTFLoader/);
  }
  for (const file of ["types.ts", "data/vehicles.ts", "data/engineering.ts"]) assert.doesNotMatch(code("vehicles", ...file.split("/")), /\b(window|document|navigator|localStorage)\b/, file);
});

check("the page keeps the rules learned from the other 3D pages", () => {
  const page = code("vehicles", "VehiclesPage.tsx"), scene = code("vehicles", "scene.ts");
  assert.match(page, /usePageDrawers\(rootRef/);
  assert.match(page, /visibilitychange/);
  assert.match(page, /try \{\s*stage = new VehiclesStage/);
  assert.equal((page.match(/<aside onWheel=\{stopWheel\}/g) ?? []).length, 2);
  for (const m of page.matchAll(/text-\[(\d+(?:\.\d+)?)px\]|fontSize="(\d+)"/g)) assert.ok(Number(m[1] ?? m[2]) >= 11, m[0]);
  assert.match(scene, /if \(w === this\.lastW && h === this\.lastH && dpr === this\.lastDpr\) return;/);
  assert.match(scene, /setSize\(w, h, false\);\s*if \(!this\.contextLost\) this\.renderer\.render/);
  assert.match(scene, /"pointerleave", this\.handleLeave/);
  assert.match(scene, /addEventListener\("start", this\.cancelFlight\)/);
  assert.match(scene, /forceContextLoss\(\)/);
});

let report = null;
try { report = (await import("../src/features/research/reports/usVehicleEngineering.ts")).US_VEHICLE_REPORT; } catch (err) { console.error(String(err)); }
check("the paper uses the page's own figures and never cites a page it did not open", () => {
  assert.ok(report, "the paper did not load");
  assert.equal(report.id, "us-vehicle-engineering");
  const text = JSON.stringify(report);
  for (const figure of ["84.1", "72.2%", "27.8%", "3.542", "9:1", "2170", "213 lbf", "469 kJ", "three times larger"]) assert.ok(text.includes(figure), figure);
  for (const url of [D.SOURCES.epa2024, D.SOURCES.epa2025]) assert.ok(report.sources.some((x) => x.url === url), url);
  const known = new Set(report.sources.map((x) => x.id));
  for (const c of report.sections.flatMap((x) => x.claims)) for (const id of c.sources) assert.ok(known.has(id), `${c.id} cites ${id}`);
  /* These were read in search results only. */
  for (const url of [D.SOURCES.f150Towing, D.SOURCES.f150Specs, D.SOURCES.camryPress, D.SOURCES.teslaManual, D.SOURCES.teslaPack, D.SOURCES.mustangSpecs]) assert.ok(!report.sources.some((x) => x.url === url), url);
});

rig.dispose();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
