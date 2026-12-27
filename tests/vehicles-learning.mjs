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
import { OBB } from "three/examples/jsm/math/OBB.js";

import * as D from "../src/features/vehicles/data/vehicles.ts";
import * as M from "../src/features/vehicles/data/engineering.ts";
import * as T from "../src/features/vehicles/data/traction.ts";
import * as E from "../src/features/vehicles/data/energy.ts";
import * as S from "../src/features/vehicles/data/steering.ts";
import * as Gears from "../src/features/vehicles/data/gears.ts";
import * as Kit from "../src/features/vehicles/gearboxModels.ts";
import * as En from "../src/features/vehicles/data/engines.ts";
import * as Em from "../src/features/vehicles/engineModels.ts";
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

check("the speed chart uses the 0 to 60 sum's own steps, always climbs, and ends on its number", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) {
    const { seconds, steps } = must(M.accelerationRun(v, box.id));
    assert.deepEqual(steps[0], { seconds: 0, mph: 0 }); assert.equal(steps.at(-1).seconds, seconds); near(steps.at(-1).mph, 60, 1e-9, v.id);
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].seconds > steps[i - 1].seconds && steps[i].mph > steps[i - 1].mph, v.id);
    assert.equal(M.sameTest(v, box.id).find((r) => r.key === "sixty").value, seconds);
  }
});

/* ---------- grip on each side ---------- */

const ON = { front: true, rear: true };
const open = { kind: "open" }, locked = { kind: "locked" }, limited = (bias) => ({ kind: "limited", bias });
const pullOf = (v, diff, left, right) => {
  const c = must(T.axleGrip(diff, left, right)).share, e = M.emptyWeight(v, v.gearboxes[0]);
  return must(T.tractionPull({ weightLb: e.lb, frontShare: e.frontShare, cgIn: v.cgHeightIn.value, wheelbaseIn: v.wheelbaseIn.value, front: v.driven === "rear" ? 0 : c, rear: v.driven === "front" ? 0 : c })).lbf;
};

check("left tyres at 0.1 and right at 0.9 give the worked-out pull for open, limited-slip and locked", () => {
  for (const [id, diff, want] of [["civic", open, 172.1], ["civic", locked, 799.5], ["mustang", open, 179.1], ["mustang", limited(2.5), 318], ["mustang", locked, 969.4],
    ["wrangler", open, 459.4], ["wrangler", locked, 2297], ["model-y", open, 440], ["f150", open, 495], ["f150", locked, 2475]]) near(pullOf(car(id), diff, 0.1, 0.9), want, 0.2, `${id} ${diff.kind}`);
  /* The page's own route to the same numbers. */
  for (const [id, lockers, want] of [["civic", T.LOCKERS_OFF, 172.1], ["mustang", T.LOCKERS_OFF, 318], ["wrangler", T.LOCKERS_OFF, 459.4], ["wrangler", ON, 2297], ["model-y", T.LOCKERS_OFF, 440], ["f150", ON, 495]]) {
    const g = must(T.carTraction(car(id), car(id).gearboxes[0].id, "left", lockers, { loadLb: 0, mph: 0 }));
    near(g.holdLbf, want, 0.2, id); near(g.leftLbf + g.rightLbf, g.holdLbf, 1e-6, `${id} sides add up`);
  }
});

check("equal grip gives today's grip limit, and a differential only matters when the sides differ", () => {
  for (const v of D.VEHICLES) for (const grip of [0.05, 0.3, 0.9, 1.4, 6]) for (const diff of [open, limited(2.5), locked]) {
    const e = M.emptyWeight(v, v.gearboxes[0]);
    near(pullOf(v, diff, grip, grip), must(M.gripLimitedPull(v.driven, e.lb, e.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, grip)), 0.01, `${v.id} ${grip}`);
  }
  for (const v of D.VEHICLES) for (const a of [0, 0.1, 0.4, 0.9]) for (const b of [0, 0.1, 0.4, 0.9]) {
    const [o, l, k] = [open, limited(2.5), locked].map((d) => pullOf(v, d, a, b));
    assert.ok([o, l, k].every(Number.isFinite) && o <= l + 1e-9 && l <= k + 1e-9, `${v.id} ${a} ${b}`);
    near(pullOf(v, limited(1), a, b), o, 1e-9, "bias 1 is open");
    if (Math.min(a, b) > 0) near(pullOf(v, limited(1e9), a, b), k, 1e-9, "a huge bias is locked");
    for (const d of [open, limited(2.5), locked]) assert.equal(pullOf(v, d, a, b), pullOf(v, d, b, a), "left and right swapped");
  }
  for (const v of D.VEHICLES) assert.equal(pullOf(v, locked, 0, 0), 0);
});

check("bad grip numbers are refused in plain words", () => {
  for (const x of BAD) {
    refused(T.axleGrip(open, x, 0.9), "grip"); refused(T.axleGrip(limited(x), 0.1, 0.9), "bias");
    refused(T.carTraction(car("civic"), "cvt", "left", ON, { loadLb: x, mph: 0 }), "load"); refused(T.carTraction(car("civic"), "cvt", "left", ON, { loadLb: 0, mph: x }), "speed");
    for (const key of ["weightLb", "frontShare", "cgIn", "wheelbaseIn", "front", "rear"]) refused(T.tractionPull({ weightLb: 3000, frontShare: 0.5, cgIn: 20, wheelbaseIn: 110, front: 0.5, rear: 0.5, [key]: x }), key);
  }
  refused(T.axleGrip(limited(0.5), 0.1, 0.9), "bias under 1");
  refused(T.carTraction(car("civic"), "cvt", "moon", ON, { loadLb: 0, mph: 0 }), "surface");
});

check("on a dry road the new sums are today's numbers, for every car, gearbox and speed", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) for (const mph of [0, 5, 30, 70]) for (const lowRange of [false, true]) for (const lockers of [T.LOCKERS_OFF, ON]) {
    const g = must(T.carTraction(v, box.id, "dry", lockers, { loadLb: 300, mph, lowRange }));
    near(g.hillPct, must(M.steepestHill(v, box.id, mph, 300, lowRange)).percent, 1e-6, `${v.id} hill at ${mph}`);
    if (!lowRange) near(g.usableLbf, must(M.driveAt(v, box.id, 0, 1, 300)).forceLbf, mph ? Infinity : 1e-6, `${v.id} setting off`);
    assert.equal(must(T.sceneGrip(v, box.id, "dry", lockers, must(M.driveAt(v, box.id, mph, 1, 300)), 300)), null);
  }
  const page = code("vehicles", "VehiclesPage.tsx");
  assert.match(page, /React\.useState<SurfaceId>\("dry"\)/);
});

check("the pull that gets used is never more than the engine or the tyres can give, and each Tesla motor only drives its own end", () => {
  for (const v of D.VEHICLES) for (const { id } of T.SURFACES) for (const mph of [0, 20, 80]) for (const lockers of [T.LOCKERS_OFF, ON]) {
    const g = must(T.carTraction(v, v.gearboxes[0].id, id, lockers, { loadLb: 0, mph }));
    assert.ok(g.usableLbf <= g.holdLbf + 1e-6 && g.usableLbf <= g.engineLbf + 1e-6 && g.hillPct >= 0, `${v.id} ${id}`);
  }
  /* Front left on ice: the rear motor gives its most, 330 N·m x 9 x 0.92 at a 14 in radius = 1,727 lbf. The front adds 0.1 x what it carries. */
  const y = must(T.carTraction(car("model-y"), "single", "front-one", T.LOCKERS_OFF, { loadLb: 0, mph: 0 }));
  near(y.usableLbf, (1727.4 + 0.1 * 4400 * 0.48) / (1 + 0.1 * (20 / 114)), 1, "Model Y");
  assert.deepEqual(y.spinning, ["front-left"]);
  /* One icy front wheel does not trouble a rear-drive car, nor a rear one a front-drive car. */
  const same = (id, surface) => { const v = car(id), at = (s) => must(T.carTraction(v, v.gearboxes[0].id, s, T.LOCKERS_OFF, { loadLb: 0, mph: 5 })); assert.deepEqual(at(surface), at("dry"), id); };
  same("mustang", "front-one"); same("civic", "rear-one"); same("camry", "rear-one");
});

check("open axles spin the icy wheel only, locked axles spin both, and the two new table lines are direct calls", () => {
  const spin = (id, lockers) => must(T.carTraction(car(id), car(id).gearboxes[0].id, "left", lockers, { loadLb: 0, mph: 0 })).spinning;
  assert.deepEqual(spin("civic", ON), ["front-left"]); assert.deepEqual(spin("mustang", ON), ["rear-left"]);
  assert.deepEqual(spin("wrangler", T.LOCKERS_OFF), ["front-left", "rear-left"]);
  assert.deepEqual(spin("wrangler", { front: false, rear: true }), ["front-left", "rear-left", "rear-right"]);
  for (const v of D.VEHICLES) for (const lockers of [T.LOCKERS_OFF, ON]) {
    const box = v.gearboxes[0].id, [pull, hill] = T.iceTest(v, box, lockers);
    assert.equal(pull.value, must(T.carTraction(v, box, "left", lockers, { loadLb: 0, mph: 0 })).usableLbf);
    assert.equal(hill.value, must(T.carTraction(v, box, "left", lockers, { loadLb: 0, mph: 5, lowRange: true })).hillPct);
    assert.ok(pull.est && hill.est); assert.equal(Boolean(pull.note), v.id === "wrangler");
  }
});

/* ---------- steering ---------- */

const STEER = { f150: [30.4, 38.8, 3.28, 1.20], wrangler: [30.6, 41.0, 2.70, 1.11], civic: [29.8, 40.4, 2.39, 1.46], camry: [29.1, 39.2, 2.40, 1.47], "model-y": [28.5, 38.0, 2.41, 1.60], mustang: [28.2, 38.1, 2.24, 1.59] };

check("steering angles, cut-in and tipping point match the worked-out figures for all six cars", () => {
  for (const v of D.VEHICLES) {
    const [outer, inner, cut, tip] = STEER[v.id], full = must(S.carSteer(v));
    near(full.outerDeg, outer, 0.1, `${v.id} outer`); near(full.innerDeg, inner, 0.1, `${v.id} inner`); near(full.cutIn, cut, 0.02, `${v.id} cut-in`);
    near(must(S.bendAtSpeed(30, 200, 4000, v.cgHeightIn.value, v.trackIn.value)).tipG, tip, 0.01, `${v.id} tips`);
    near(full.path.outerFront * 2, v.steering.circleFt.value, 1e-9, `${v.id} circle comes back`);
  }
  const jeep = S.averageAngleCheck(car("wrangler")), civic = S.averageAngleCheck(car("civic"));
  near(jeep.fromRatioDeg, 38.7, 0.05, "Jeep"); near(jeep.oursDeg, 35.8, 0.1, "Jeep"); near(civic.fromRatioDeg, 36.6, 0.05, "Civic"); near(civic.oursDeg, 35.1, 0.1, "Civic");
  for (const id of ["f150", "camry", "model-y", "mustang"]) assert.equal(S.averageAngleCheck(car(id)), null, id);
});

check("all four wheels roll round one turning centre, the inner one turns more, and straight is exactly zero", () => {
  for (const v of D.VEHICLES) {
    const L = v.wheelbaseIn.value / 12, T = v.trackIn.value / 12;
    for (const s of [0.05, 0.25, 0.5, 0.75, 1]) {
      const a = must(S.carSteer(v, s)), rad = Math.PI / 180;
      /* Each front wheel's own axle line, followed back to the line of the rear axle. */
      const fromOuter = -T / 2 + L / Math.tan(a.outerDeg * rad), fromInner = T / 2 + L / Math.tan(a.innerDeg * rad);
      near(fromOuter, a.path.centre, 1e-8, `${v.id} ${s} outer`); near(fromInner, a.path.centre, 1e-8, `${v.id} ${s} inner`);
      assert.ok(a.innerDeg > a.outerDeg);
      near(a.cutIn, a.path.outerFront - a.path.outerRear, 1e-8, `${v.id} cut-in`);
    }
    assert.deepEqual(must(S.carSteer(v, 0)), { outerDeg: 0, innerDeg: 0, cutIn: 0, path: null });
    assert.ok(Number.isFinite(must(S.carSteer(v, 1e-320)).innerDeg));
  }
});

check("a bend: the hand sum, one speed limit for all six cars, and plain errors for bad numbers", () => {
  /* 40 mph is 17.8816 m/s and 200 ft is 60.96 m: 319.75 / 597.81 = 0.535 g. */
  const b = must(S.bendAtSpeed(40, 200, 4000, 20, 64));
  near(b.g, 0.535, 0.001, "g"); near(b.movedLb, 4000 * 0.5349 * 20 / 64, 1, "moved"); near(b.limitMph, 51.9, 0.1, "limit"); assert.equal(b.tooFast, false);
  assert.equal(new Set(D.VEHICLES.map((v) => must(S.bendAtSpeed(40, 200, v.curbLb.value, v.cgHeightIn.value, v.trackIn.value)).limitMph)).size, 1);
  const fast = must(S.bendAtSpeed(60, 200, 4000, 20, 64));
  assert.equal(fast.tooFast, true); near(fast.movedLb, 4000 * 0.9 * 20 / 64, 1e-9, "held at the grip limit");
  assert.equal(must(S.bendAtSpeed(0, 200, 4000, 20, 64)).g, 0);
  for (const x of [...BAD, 0]) {
    for (let i = 0; i < 3; i++) refused(S.steerAngles(...[10, 5, 20].map((n, k) => (k === i ? x : n))), `angle ${i} ${x}`);
    for (let i = 1; i < 5; i++) refused(S.bendAtSpeed(...[40, 200, 4000, 20, 64].map((n, k) => (k === i ? x : n))), `bend ${i} ${x}`);
    if (x !== 0) { refused(S.steerAngles(10, 5, 20, x), `share ${x}`); refused(S.bendAtSpeed(x, 200, 4000, 20, 64), `speed ${x}`); }
  }
  refused(S.steerAngles(10, 5, 9), "shorter than the car"); refused(S.steerAngles(10, 5, 11), "narrower than the car"); refused(S.steerAngles(10, 5, 20, 1.1), "past full");
});

check("steering facts are marked, unknown ones stay empty, and the table lines are direct calls", () => {
  const of = (key) => D.VEHICLES.map((v) => v.steering[key]?.value ?? null);
  assert.deepEqual(of("circleFt"), [47.8, 38.8, 36.1, 38, 39.8, 37.8]); assert.deepEqual(of("ratio"), [null, 14.9, 11.3, null, null, 15.5]); assert.deepEqual(of("turns"), [null, 3.2, 2.3, null, 2.4, null]);
  assert.deepEqual(D.VEHICLES.filter((v) => v.steering.circleFt.status === "estimated").map((v) => v.id), ["camry"]);
  assert.match(car("camry").steering.circleFt.source, /37\.4 ft and 38\.1/);
  for (const id of ["f150", "model-y", "mustang"]) assert.match(car(id).steering.circleFt.note, /Read in search results/);
  assert.deepEqual(D.VEHICLES.filter((v) => v.compare.steering.status === "sourced").map((v) => v.id), ["model-y", "mustang"]);
  for (const v of D.VEHICLES) { const [circle, cut] = S.steeringTest(v); assert.equal(circle.value, v.steering.circleFt.value); assert.equal(cut.value, must(S.carSteer(v)).cutIn); assert.ok(cut.est); }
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

/** Where a bump carries a wheel end, by hand: a solid axle turns about its right tyre, an independent left wheel goes straight up. */
const footAt = (v, a, bumpIn) => {
  const track = v.trackIn.value * 0.0254, r = (v.tyreDiameterIn.value * 0.0254) / 2, rise = Math.min(bumpIn, 8) * 0.0254;
  if (a.x > 0 || !rise) return a.clone();
  if (v.rearAxle !== "solid") return a.z > 0 ? a.clone().setY(a.y + rise) : a.clone();
  const t = Math.asin(rise / track), dy = a.y - r;
  return new THREE.Vector3(a.x, r + rise / 2 + dy * Math.cos(t) + a.z * Math.sin(t), a.z * Math.cos(t) - dy * Math.sin(t));
};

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
      near(wheelEnd.distanceTo(footAt(v, t.a, bumpIn)), 0, 1e-6, `${v.id} wheel end`);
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
  /* pick() now names the car too, because two can be on show; these lines only look at the part. */
  const pickId = () => rig.pick(ray)?.id ?? null;
  const first = pickId();
  assert.equal(first, "battery-floor", "nothing but the shell may cover the Tesla's battery from above");
  const layers = { ...ALL };
  const seen = [];
  for (let i = 0; i < 8; i++) {
    const id = pickId();
    if (!id) break;
    seen.push(id);
    layers[rig.cars["model-y"].parts.get(id).layer] = false;
    rig.apply(stateFor("model-y", { layers }), 0);
    assert.equal(isShownInScene(partGroup("model-y", id)), false);
    assert.notEqual(pickId(), id, `${id} was picked while hidden`);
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

/* ---------- two cars side by side ---------- */

const PAIRS = D.VEHICLES.flatMap((a, i) => D.VEHICLES.slice(i + 1).map((b) => [a.id, b.id]));
const at = (id, mph, throttle = 0.5, extra) => must(M.driveAt(car(id), car(id).gearboxes[0].id, mph, throttle, 0, extra));
const besideOf = (id, patch = {}) => ({ vehicleId: id, solution: at(id, 40), rollDeg: 0, discF: { front: 70, rear: 70 }, ...patch });
const boxOf = (o) => new THREE.Box3().setFromObject(o, true);

check("two cars stand side by side: exactly two on show, on the road, 0.8 m apart, never touching even at full lean", () => {
  for (const [a, b] of [...PAIRS, ...PAIRS.map(([x, y]) => [y, x])]) {
    for (const lean of [0, 12]) {
      rig.apply(stateFor(a, { cornerG: lean ? 0.8 : 0, rollDeg: lean, second: besideOf(b) }), 0);
      rig.scene.updateMatrixWorld(true);
      assert.deepEqual(D.VEHICLES.map((v) => v.id).filter((id) => rig.cars[id].group.visible).sort(), [a, b].sort());
      const A = boxOf(rig.cars[a].group), B = boxOf(rig.cars[b].group);
      assert.ok(!A.intersectsBox(B), `${a} + ${b} overlap at lean ${lean}`);
      if (lean) continue;
      for (const id of [a, b]) near(boxOf(partGroup(id, "front-left-wheel")).min.y, 0, 0.05, `${id} on the road`);
      const gap = boxOf(partGroup(a, "body")).min.z - boxOf(partGroup(b, "body")).max.z;
      near(gap, 0.8, 0.001, `${a} + ${b} gap`);
      near(A.max.z + B.min.z, 0, 0.02, `${a} + ${b} centred`);
    }
  }
});

check("each car turns at its own wheel and engine speed, and the bump lifts a wheel on both", () => {
  const st = stateFor("mustang", { second: besideOf("f150"), bumpIn: 4 });
  rig.apply(st, 0);
  const turned = (id, key) => { const s = rig.cars[id].spinners.find((x) => x.key === key); return [s, s.node.rotation[s.axis]]; };
  const before = [["mustang", st.solution], ["f150", st.second.solution]].flatMap(([id, sol]) => ["wheelRpm", "engineRpm"].map((k) => [...turned(id, k), sol[k], `${id} ${k}`]));
  rig.apply(st, 0.01);
  for (const [s, was, rpm, name] of before) { assert.ok(rpm > 0, name); near(Math.abs(s.node.rotation[s.axis] - was), (rpm * 2 * Math.PI * 0.01) / 60 / Scene.SLOW_MOTION, 1e-9, name); }
  assert.notEqual(before[1][2], before[3][2]);
  rig.scene.updateMatrixWorld(true);
  const tilt = (id) => Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(partGroup(id, "rear-right-wheel").parent.parent.getWorldQuaternion(new THREE.Quaternion())).z);
  assert.ok(tilt("f150") > 0.01 && tilt("mustang") < 1e-9, "solid axle tilts its far wheel, independent does not");
});

check("each car leans and heats its discs by its own numbers", () => {
  rig.apply(stateFor("civic", { cornerG: 0.5, rollDeg: 2, second: besideOf("wrangler", { rollDeg: 5, discF: { front: 1400, rear: 70 } }) }), 0);
  rig.scene.updateMatrixWorld(true);
  near(-leanOf("civic"), Math.sin((Scene.leanDrawn(2) * Math.PI) / 180), 1e-9, "civic");
  near(-leanOf("wrangler"), Math.sin((Scene.leanDrawn(5) * Math.PI) / 180), 1e-9, "wrangler");
  assert.ok(rig.cars.wrangler.discs.front.emissive.r > 0.4 && rig.cars.civic.discs.front.emissive.r === 0);
});

check("taking the second car away puts every piece of the first back exactly", () => {
  for (const [a, b] of PAIRS) {
    rig.apply(stateFor(a), 0);
    const before = poses(a);
    rig.apply(stateFor(a, { second: besideOf(b), cornerG: 0.5, rollDeg: 4, bumpIn: 3 }), 0);
    rig.apply(stateFor(a), 0);
    rig.cars[a].group.updateMatrixWorld(true);
    for (const [o, m] of before) assert.deepEqual(o.matrixWorld.toArray(), m, `${a} after ${b}`);
    assert.equal(rig.cars[b].group.visible, false);
  }
});

check("every pair fits in all four views, from a phone strip to a wide screen", () => {
  const point = new THREE.Vector3(), wrong = [];
  for (const [a, b] of PAIRS) {
    rig.apply(stateFor(a, { second: besideOf(b) }), 0);
    rig.scene.updateMatrixWorld(true);
    /* A box round each mesh is a little larger than the mesh, so this is the stricter check. */
    const points = [];
    for (const id of [a, b]) rig.cars[id].group.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const x = boxOf(o);
      for (let i = 0; i < 8; i++) points.push(new THREE.Vector3(i & 1 ? x.max.x : x.min.x, i & 2 ? x.max.y : x.min.y, i & 4 ? x.max.z : x.min.z));
    });
    const { center, half } = rig.fit;
    for (const [view, dir] of Object.entries(Scene.VIEWS)) for (const [w, h] of [[285, 650], [405, 650], [700, 650], [1000, 650], [1600, 600]]) {
      const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 120);
      const back = Scene.fitDistance(half, dir, 38, w / h);
      camera.position.set(...dir).normalize().multiplyScalar(back).add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      let far = 0;
      for (const p of points) { point.copy(p).project(camera); far = Math.max(far, Math.abs(point.x), Math.abs(point.y)); }
      if (!(far <= 1 && far >= 0.6 && back < 40)) wrong.push(`${a}+${b} ${view} ${w}x${h}: ${far.toFixed(2)} at ${back.toFixed(1)} m`);
    }
  }
  assert.deepEqual(wrong, []);
});

check("a click names the right car when both have a part with the same id, and lights only that one", () => {
  const layers = { ...ALL, body: false };
  rig.apply(stateFor("civic", { layers, second: besideOf("camry") }), 0);
  rig.scene.updateMatrixWorld(true);
  for (const id of ["civic", "camry"]) for (const part of ["front-left-wheel", "engine"]) {
    const from = boxOf(partGroup(id, part)).getCenter(new THREE.Vector3());
    /* Straight down on a wheel's tread or the engine block. */
    const got = rig.pick(new THREE.Raycaster(new THREE.Vector3(from.x, 6, from.z), new THREE.Vector3(0, -1, 0)));
    assert.equal(got?.vehicleId, id, part);
    if (part === "front-left-wheel") assert.equal(got.id, part);
  }
  const paint = (id) => { const out = []; partGroup(id, "engine").traverse((o) => { if (o.isMesh) out.push(o.material); }); return out; };
  const [one, two] = [paint("civic"), paint("camry")];
  rig.apply(stateFor("civic", { selectedId: "engine", selectedCar: "camry", second: besideOf("camry") }), 0);
  assert.deepEqual(paint("civic"), one);
  assert.ok(paint("camry").every((m, i) => m !== two[i]));
  rig.apply(stateFor("civic"), 0);
  assert.ok(paint("camry").every((m, i) => m === two[i]));
  /* From the side, a click on the near car's shell is the near car, not the one behind it. */
  rig.apply(stateFor("mustang", { second: besideOf("f150") }), 0);
  rig.scene.updateMatrixWorld(true);
  const box = boxOf(partGroup("mustang", "body"));
  for (let x = box.min.x + 0.2; x < box.max.x; x += 0.1) for (let y = 0.3; y < box.max.y; y += 0.1) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 9), new THREE.Vector3(0, 0, -1));
    if (ray.intersectObject(partGroup("mustang", "body"), true).length) assert.equal(rig.pick(ray).vehicleId, "mustang", `${x} ${y}`);
  }
});

check("names stay inside the view, hide when they would leave it, and never cover each other", () => {
  const view = { w: 400, h: 300 }, tag = (x, y, ahead = true) => ({ x, y, w: 80, h: 20, ahead });
  assert.deepEqual(Scene.placeNames([tag(100, 100), tag(300, 100)], view), [{ left: 60, top: 80 }, { left: 260, top: 80 }]);
  assert.deepEqual(Scene.placeNames([tag(20, 100), tag(300, 10)], view), [null, null]);
  assert.deepEqual(Scene.placeNames([tag(100, 100, false), tag(NaN, 100)], view), [null, null]);
  const [a, b] = Scene.placeNames([tag(200, 100), tag(205, 95)], view);
  assert.ok(b.top + 20 < a.top, "stacked");
});

check("the page shows the second car only while comparing, and says which car a part is on", () => {
  const page = code("vehicles", "VehiclesPage.tsx");
  assert.match(page, /if \(!comparing\) return null;/);
  assert.match(page, /second: beside\?\.car \?\? null/);
  assert.match(page, /\{selected\.name\}.*carName\(picked!\)/);
  assert.match(page, /Hill is in the numbers only/);
  assert.match(page, /no engine braking is counted/);
  assert.doesNotMatch(page, /winner|better car/i);
});

/* ---------- same speed, same test, hills ---------- */

check("driveAt: first gear when parked, never lugs above first, never passes the redline, and says so when a car cannot go that fast", () => {
  let refusedOnce = false;
  for (const v of D.VEHICLES) for (const box of v.gearboxes) for (const throttle of [0, 0.5, 1]) {
    const parked = must(M.driveAt(v, box.id, 0, throttle, 0));
    assert.equal(parked.gear, 1); assert.equal(parked.mph, 0); assert.equal(parked.wheelRpm, 0);
    for (let mph = 0; mph <= 320; mph += 2) {
      const r = M.driveAt(v, box.id, mph, throttle, 200);
      if (!r.ok) { refusedOnce = true; assert.match(r.error, /cannot go/); continue; }
      near(r.value.mph, mph, 1e-9, v.id);
      for (const n of Object.values(r.value)) if (typeof n === "number") assert.ok(Number.isFinite(n));
      if (v.kind !== "stepped") continue;
      if (r.value.gear > 1) assert.ok(r.value.engineRpm >= 1500, `${v.id} ${mph}`);
      assert.ok(r.value.engineRpm <= v.engine.redlineRpm.value + 1e-9, `${v.id} ${mph}`);
      const next = box.ratios[r.value.gear];
      if (next) assert.ok(r.value.wheelRpm * next.value * box.axle.value < 1500, `${v.id} could use a higher gear at ${mph}`);
      near(r.value.shaftRpm, r.value.wheelRpm * box.axle.value, 1e-6, "shaft follows the wheels");
    }
  }
  assert.ok(refusedOnce);
  refused(M.driveAt(car("wrangler"), "manual", 260, 1, 0), "a Jeep at 260 mph");
  for (const x of BAD) { refused(M.driveAt(car("civic"), "cvt", x, 1, 0), "speed"); refused(M.driveAt(car("f150"), "auto", 30, x, 0), "throttle"); refused(M.driveAt(car("f150"), "auto", 30, 1, x), "load"); }
});

check("every number in the same-test table is a direct call to its own sum", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) {
    const rows = Object.fromEntries(M.sameTest(v, box.id).map((r) => [r.key, r]));
    const empty = M.emptyWeight(v, box), drag = must(M.roadLoad(box.roadLoad, 70));
    const stop = must(M.brakeStop(v, { gearboxId: box.id, loadLb: 0, mph: 60, brakeG: 0.6, stops: 1, frontDiscLb: v.discLb.front.value, rearDiscLb: v.discLb.rear.value }));
    const want = {
      weight: empty.lb, share: empty.frontShare * 100, pull: must(M.driveAt(v, box.id, 0, 1, 0)).forceLbf, sixty: must(M.accelerationRun(v, box.id)).seconds,
      drag: drag.lbf, hold: drag.hp, lean: must(M.bodyRoll(empty.lb, 0.5, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, true)),
      disc: stop.frontF, recovered: stop.recoveredKj, hill: must(M.steepestHill(v, box.id, 5, 0, v.lowRange !== null)).percent,
    };
    assert.deepEqual(Object.keys(rows), Object.keys(want));
    for (const [k, n] of Object.entries(want)) assert.equal(rows[k].value, n, `${v.id} ${k}`);
    for (const k of ["pull", "sixty", "lean", "disc", "hill"]) assert.equal(rows[k].est, true, k);
    assert.equal(rows.drag.est, v.id === "wrangler");
  }
  assert.equal(M.sameTest(car("civic"), "cvt")[0].est, false);
  assert.equal(M.sameTest(car("f150"), "auto")[0].est, true);
});

check("a hill pulls back by weight x sin(atan(grade)), and the Civic needs 52.6 hp at 70 mph on 6%", () => {
  near(must(M.gradePull(2877, 6)), 172.3, 172.3 * 0.005, "Civic hill");
  const s = must(M.solveDrive(car("civic"), drive(car("civic"), { mph: 70, gradePct: 6 })));
  near(s.gradeLbf, 172.3, 0.9, "in the whole car"); near(s.dragLbf, 109.6, 0.55, "drag"); near(s.holdHp, 52.6, 0.26, "power");
  assert.equal(must(M.gradePull(4000, 0)), 0);
  for (const x of BAD) { refused(M.gradePull(4000, x), "hill"); refused(M.solveDrive(car("civic"), drive(car("civic"), { gradePct: x })), "hill"); }
});

check("0% changes nothing, more hill never means more speed, and every slider still gives real numbers", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) for (const throttle of [0, 0.5, 1]) for (const brake of [0, 0.05, 0.6]) for (const f of [0, 0.4, 1]) for (const lowRange of [false, true]) {
    const rpm = v.engine ? v.engine.idleRpm.value + f * (v.engine.redlineRpm.value - v.engine.idleRpm.value) : 0;
    const i = drive(v, { gearboxId: box.id, throttle, brake, rpm, mph: f * 100, loadLb: 400, lowRange });
    const flat = must(M.solveDrive(v, i));
    assert.deepEqual(must(M.solveDrive(v, { ...i, gradePct: 0 })), flat);
    assert.equal(flat.holdHp, flat.dragHp);
    let last = flat.netG;
    for (let gradePct = 1; gradePct <= 30; gradePct++) {
      const s = must(M.solveDrive(v, { ...i, gradePct }));
      for (const [k, n] of Object.entries(s)) if (typeof n === "number") assert.ok(Number.isFinite(n), `${v.id} ${k}`);
      assert.ok(s.netG <= last + 1e-12, `${v.id} ${gradePct}%`);
      last = s.netG;
    }
  }
  /* Parked on its brakes a car stays put; parked with weak brakes on a steep hill it rolls. */
  const c = car("civic");
  near(must(M.solveDrive(c, drive(c, { mph: 0, brake: 0.6, gradePct: 20 }))).netG, 0, 1e-12, "held");
  assert.ok(must(M.solveDrive(c, drive(c, { mph: 0, brake: 0.1, gradePct: 30 }))).netG < -0.1);
});

check("the steepest hill never beats grip, balances the pull it uses, and the Jeep climbs more in low range", () => {
  for (const v of D.VEHICLES) for (const box of v.gearboxes) for (let mph = 0; mph <= 120; mph += 5) for (const low of [false, true]) {
    const h = must(M.steepestHill(v, box.id, mph, 0, low)), empty = M.emptyWeight(v, box), lb = empty.lb;
    const grip = must(M.gripLimitedPull(v.driven, lb, empty.frontShare, v.cgHeightIn.value, v.wheelbaseIn.value, 0.9));
    assert.ok(h.percent >= 0 && h.percent <= (grip / lb) * 100 + 1e-9, `${v.id} ${mph}`);
    if (h.heldBy === "pull" && h.percent > 0 && mph > 0 && !low) {
      const pull = M.forceCurve(v, box.id, undefined, mph, mph).at(-1).lbf;
      if (pull < grip * 0.98) near(must(M.gradePull(lb, h.percent)) + must(M.roadLoad(box.roadLoad, mph)).lbf, pull, 0.5, `${v.id} ${mph}`);
    }
  }
  for (const box of car("wrangler").gearboxes) {
    const high = must(M.steepestHill(car("wrangler"), box.id, 5, 0, false)), low = must(M.steepestHill(car("wrangler"), box.id, 5, 0, true));
    assert.ok(low.percent > high.percent || low.heldBy === "grip", box.id);
  }
  assert.ok(must(M.steepestHill(car("wrangler"), "manual", 5, 0, true)).percent > must(M.steepestHill(car("wrangler"), "manual", 5, 0, false)).percent);
  for (const x of BAD) refused(M.steepestHill(car("civic"), "cvt", x, 0), "speed");
});

check("a long downhill: the heat matches a hand sum, and motors take some of it", () => {
  /* Civic, 6%, 70 mph: (172.3 - 109.6) lbf x 70 mph x 1.98848 W = 8.73 kW. */
  const down = (id, patch = {}) => must(M.downhillHeat(car(id), { gearboxId: car(id).gearboxes[0].id, loadLb: 0, mph: 70, gradePct: 6, frontDiscLb: 16, ...patch }));
  const c = down("civic");
  near(c.totalKw, 8.73, 0.05, "kW"); assert.equal(c.motorsKw, 0);
  /* 0.0626 g moves 2877 x 0.0218 x 21 / 107.7 = 12 lb: the front share is 0.614. 8.73 kW for 51.43 s into 14.515 kg of iron. */
  near(c.frontF - 70, ((8.73 * 51.43 * 0.614 * 1000) / (14.515 * 460)) * 1.8, 1.5, "disc");
  for (const id of ["camry", "model-y"]) { const d = down(id, { gradePct: 15 }); near(d.motorsKw + d.brakesKw, d.totalKw, 1e-9, id); assert.ok(d.motorsKw > 0 && d.motorsKw <= car(id).batteryChargeKw.value + 1e-9); }
  assert.deepEqual(down("f150", { gradePct: 1 }), { totalKw: 0, motorsKw: 0, brakesKw: 0, frontF: 70 });
  for (const v of D.VEHICLES) for (const mph of [0, 1, 40, 100]) for (const gradePct of [0, 10, 30]) for (const n of Object.values(down(v.id, { mph, gradePct }))) assert.ok(Number.isFinite(n) && n >= 0, v.id);
});

check("front lamps lie on the shell instead of sticking out past the nose, and the Jeep keeps its round ones", () => {
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0);
    rig.scene.updateMatrixWorld(true);
    const lamps = [];
    partGroup(v.id, "body").traverse((o) => { if (o.userData.headlamp) lamps.push(boxOf(o)); });
    assert.equal(lamps.length, v.id === "wrangler" ? 0 : 4, v.id);
    const { lower } = rig.cars[v.id].outline, nose = Math.max(...lower.map((p) => p[0]));
    for (const l of lamps) {
      assert.ok(l.max.x <= nose + 0.006, `${v.id} past the nose by ${l.max.x - nose}`);
      assert.ok(l.max.x > nose - 0.25 && l.max.x - l.min.x < 0.25, `${v.id} lamp depth`);
    }
  }
});

/* ---------- ice, frame, tyres and springs in 3D ---------- */

const iced = (id, surface, lockers = T.LOCKERS_OFF, patch = {}) => { const v = car(id), solution = must(M.driveAt(v, v.gearboxes[0].id, 20, 1, 0, patch)); return { solution, grip: must(T.sceneGrip(v, v.gearboxes[0].id, surface, lockers, solution, 0)) }; };
/** Real turning speed of every piece, read off the 3D parts, in rpm. */
const turning = (id, state) => {
  const all = rig.cars[id].spinners;
  rig.apply(state, 0);
  const was = all.map((s) => s.node.rotation[s.axis]);
  rig.apply(state, 0.001);
  return all.map((s, i) => { let d = s.node.rotation[s.axis] - was[i]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return { ...s, rpm: (d * s.sign * 60 * Scene.SLOW_MOTION) / (2 * Math.PI * 0.001) }; });
};
const wheelRpm = (list, end, side) => { const got = list.filter((s) => s.key === "wheelRpm" && s.end === end && s.side === side).map((s) => s.rpm); for (const g of got) near(g, got[0], 1e-6, "half shaft turns with its wheel"); return got[0]; };

check("on ice an open axle spins one wheel, a locked axle turns as one, and the ring is always the average", () => {
  for (const v of D.VEHICLES) for (const surface of ["left", "front-one", "rear-one"]) for (const lockers of [T.LOCKERS_OFF, ON]) {
    const { solution, grip } = iced(v.id, surface, lockers), list = turning(v.id, stateFor(v.id, { solution, grip }));
    for (const end of ["front", "rear"]) {
      const l = wheelRpm(list, end, "left"), r = wheelRpm(list, end, "right"), driven = v.driven === "all" || v.driven === end;
      near((l + r) / 2, grip.ring[end], 1e-6, `${v.id} ${end} ring`);
      if (!driven) { near(l, solution.wheelRpm, 1e-6, "free wheel"); continue; }
      const icy = surface === "left" || surface === `${end}-one`;
      if (T.differentials(v, lockers)[end].kind === "locked") near(l, r, 1e-6, `${v.id} ${end} locked`);
      /* With only one tyre on ice the others may still hold everything the engine has; with a whole side they never can here. */
      else if (icy && surface !== "left" && !grip.spinning.length) near(l, r, 1e-6, `${v.id} ${end} holds`);
      else if (icy) { assert.ok(l > r + 1, `${v.id} ${end} icy wheel slips: ${l} ${r}`); near(r, solution.wheelRpm, 1e-6, `${v.id} ${end} gripping wheel`); }
    }
    const shaft = list.find((s) => s.key === "shaftRpm");
    if (shaft) near(shaft.rpm, Math.max(grip.ring.front, grip.ring.rear) * v.gearboxes[0].axle.value, 1e-6, `${v.id} shaft meshes with the ring`);
    /* `turning` multiplies by the sign once more, so a gear that runs at a third or a ninth of the motor counts it twice. */
    for (const m of list.filter((s) => s.key === "motorRpm" && v.kind === "electric")) near(m.rpm, grip.ring[m.end] * 9 * m.sign ** 2, 1e-5, `${v.id} ${m.end} motor`);
    if (v.kind === "hybrid") { const of = (key) => list.find((s) => s.key === key).rpm; near(30 * of("sunRpm") + 78 * of("ringRpm"), 108 * of("carrierRpm"), 1e-3, "planetary still meshes"); }
  }
  /* No throttle, or the brake on, and nothing slips. */
  const v = car("civic"), idle = must(M.driveAt(v, "cvt", 20, 0, 0));
  assert.deepEqual(must(T.sceneGrip(v, "cvt", "left", ON, idle, 0)).spinning, []);
});

check("half shafts turn the same way as their wheels", () => {
  for (const id of ["civic", "model-y", "mustang", "f150"]) {
    rig.apply(stateFor(id), 0); rig.scene.updateMatrixWorld(true);
    const turns = rig.cars[id].spinners.filter((s) => s.key === "wheelRpm").map((s) => new THREE.Vector3(s.axis === "x" ? 1 : 0, 0, s.axis === "z" ? 1 : 0).applyQuaternion(s.node.parent.getWorldQuaternion(new THREE.Quaternion())).z * s.sign);
    assert.ok(turns.length > 4 && turns.every((t) => Math.abs(t + 1) < 1e-6), `${id} ${turns}`);
  }
});

check("ice lies under the right tyres, goes when the road is dry, and each of two cars has its own", () => {
  const shown = (n) => Object.entries(rig.ice[n]).filter(([, m]) => m.visible).map(([id]) => id);
  for (const { id: surface, icy } of T.SURFACES) for (const [a, b] of PAIRS) {
    const one = iced(a, surface), two = iced(b, surface);
    rig.apply(stateFor(a, { ...one, second: besideOf(b, { solution: two.solution }), secondGrip: two.grip }), 0);
    rig.scene.updateMatrixWorld(true);
    for (const [n, id] of [[0, a], [1, b]]) {
      assert.deepEqual(shown(n), [...icy]);
      for (const w of icy) { const p = rig.ice[n][w].getWorldPosition(new THREE.Vector3()), t = partGroup(id, `${w}-wheel`).getWorldPosition(new THREE.Vector3()); near(Math.hypot(p.x - t.x, p.z - t.z), 0, 1e-6, `${id} ${w}`); assert.ok(p.y > 0 && p.y < 0.02); }
    }
    rig.apply(stateFor(a), 0);
    assert.deepEqual([...shown(0), ...shown(1)], []);
  }
  /* Same road, different sums: the Jeep's lockers do not reach the Civic beside it. */
  const jeep = iced("wrangler", "left", ON), civic = iced("civic", "left", ON);
  const st = stateFor("wrangler", { ...jeep, second: besideOf("civic", { solution: civic.solution }), secondGrip: civic.grip });
  const j = turning("wrangler", st), c = turning("civic", st);
  near(wheelRpm(j, "front", "left"), wheelRpm(j, "front", "right"), 1e-6, "Jeep locked");
  assert.ok(wheelRpm(c, "front", "left") > wheelRpm(c, "front", "right") + 1);
});

check("nothing on any frame floats: every piece is joined to all the others", () => {
  const loose = [];
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0); rig.scene.updateMatrixWorld(true);
    const boxes = [];
    partGroup(v.id, "frame").traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const b = new OBB().fromBox3(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      b.halfSize.addScalar(0.0005);
      boxes.push(b);
    });
    const joined = new Set([0]);
    for (const i of joined) boxes.forEach((b, k) => { if (!joined.has(k) && b.intersectsOBB(boxes[i])) joined.add(k); });
    if (joined.size !== boxes.length) loose.push(`${v.id}: ${boxes.length - joined.size} of ${boxes.length} loose`);
  }
  assert.deepEqual(loose, []);
});

check("tyres are round, on the road, to scale and shared, and the disc shows from outside", () => {
  assert.ok(Scene.TYRE_SIDES >= 28);
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0); rig.scene.updateMatrixWorld(true);
    const shapes = new Set(), r = (v.tyreDiameterIn.value * 0.0254) / 2;
    for (const end of ["front", "rear"]) for (const side of ["left", "right"]) {
      const wheel = partGroup(v.id, `${end}-${side}-wheel`), at = wheel.getWorldPosition(new THREE.Vector3());
      const tyres = wheel.children.filter((o) => o.geometry?.type === "LatheGeometry");
      assert.equal(tyres.length, 1); shapes.add(tyres[0].geometry);
      const b = boxOf(tyres[0]); near(b.min.y, 0, 0.004, `${v.id} on the road`); near(b.max.y, 2 * r, 0.004, `${v.id} height`);
      /* Between the spokes, straight in from outside: the first thing hit is the brake. */
      const out = side === "left" ? 1 : -1; let seen = 0;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, ray = new THREE.Raycaster(new THREE.Vector3(at.x + Math.cos(a) * r * 0.4, at.y + Math.sin(a) * r * 0.4, at.z + out), new THREE.Vector3(0, 0, -out), 0, 2);
        const hit = ray.intersectObjects([wheel, partGroup(v.id, `${end}-${side}-brake`)], true)[0];
        if (hit && Scene.partOf(hit.object).endsWith("-brake")) seen++;
      }
      assert.ok(seen >= 12, `${v.id} ${end} ${side}: disc seen in ${seen} of 24`);
    }
    assert.equal(shapes.size, 1, `${v.id} shares one tyre`);
  }
});

check("each spring is one spiral that meets the wheel and the body over the whole bump, and rises with the F-150's axle", () => {
  for (const v of D.VEHICLES) for (let bumpIn = 0; bumpIn <= 10; bumpIn++) {
    rig.apply(stateFor(v.id, { bumpIn }), 0); rig.scene.updateMatrixWorld(true);
    const springs = rig.cars[v.id].ties.filter((t) => t.along === "y");
    assert.equal(springs.length, v.rearSprings === "leaf" ? 2 : 4, v.id);
    for (const t of springs) {
      const wire = t.node.children.filter((o) => o.geometry.type === "TubeGeometry");
      assert.equal(wire.length, 1);
      const foot = footAt(v, t.a, bumpIn), length = foot.distanceTo(t.b), g = wire[0].geometry;
      g.computeBoundingBox();
      const ends = [g.boundingBox.min.y, g.boundingBox.max.y].map((y) => new THREE.Vector3(0, y, 0).applyMatrix4(wire[0].matrixWorld));
      near(ends[0].distanceTo(foot), 0, 0.006, `${v.id} bottom at ${bumpIn} in`); near(ends[1].distanceTo(t.b), 0, 0.006, `${v.id} top at ${bumpIn} in`);
      assert.ok(length > 0.08, `${v.id} squashed flat at ${bumpIn} in: ${length}`);
    }
  }
  const strip = () => { rig.scene.updateMatrixWorld(true); let y = 0; rig.cars.f150.rear.axle.traverse((o) => { if (o.isMesh && o.parent.userData.partId === "rear-springs") y ||= boxOf(o).getCenter(new THREE.Vector3()).y; }); return y; };
  rig.apply(stateFor("f150"), 0); const flat = strip();
  rig.apply(stateFor("f150", { bumpIn: 4 }), 0); assert.ok(flat > 0 && strip() > flat + 0.03, "leaf strips rise with the axle");
});

check("each car is lighter to draw than the last version, and under 12,000 triangles", () => {
  const before = { f150: 215, wrangler: 221, civic: 205, camry: 225, "model-y": 237, mustang: 216 };
  for (const [id, was] of Object.entries(before)) {
    let meshes = 0, triangles = 0;
    rig.cars[id].group.traverse((o) => { if (!o.isMesh) return; meshes++; triangles += ((o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3) * (o.isInstancedMesh ? o.count : 1); });
    assert.ok(meshes <= was - 40 && triangles < 12000, `${id}: ${meshes} meshes, ${triangles} triangles`);
  }
});

/* ---------- fuel, heat and the radiator ---------- */

const use = (id, mph, patch = {}) => E.steadyUse(car(id), { gearboxId: car(id).gearboxes[0].id, mph, ...patch });

check("steady-speed fuel and charge match the worked-out figures at 35, 55 and 70 mph", () => {
  for (const [id, ...want] of [["f150", 36.6, 29.5, 22.0], ["wrangler", 33.4, 26.7, 20.3], ["civic", 63.3, 54.6, 41.8], ["camry", 106.7, 68.5, 50.0], ["mustang", 30.1, 31.4, 26.0], ["model-y", 13.8, 20.6, 28.2]])
    [35, 55, 70].forEach((mph, i) => { const u = must(use(id, mph)); near(id === "model-y" ? u.kwhPer100 : u.mpg, want[i], want[i] * 0.005, `${id} at ${mph}`); });
  /* One by hand: the Civic at 70. 109.62 lbf x 70 x 1.98848 W = 15.26 kW at the wheels, / 0.85 + 0.5 = 18.45 kW. Its tallest ratio turns the engine 1,495 rpm at least. */
  const c = must(use("civic", 70));
  near(c.needKw, 18.45, 0.03, "power"); near(c.totalKw, (18.45 + (150 * 2 * c.rpm) / 120000) / 0.4, 0.1, "fuel"); assert.ok(c.rpm >= 1495 - 1);
});

check("the five parts add up to the whole, for every car, gearbox, speed and hill", () => {
  for (const [v, box] of everyBox) for (let mph = 0; mph <= 85; mph += 5) for (let gradePct = 0; gradePct <= 10; gradePct += 2) {
    const r = E.steadyUse(v, { gearboxId: box.id, mph, gradePct });
    if (!r.ok) { assert.fail(`${v.id} ${mph} mph ${gradePct}%: ${r.error}`); }
    const u = r.value, parts = Object.values(u.parts);
    assert.ok(parts.every((n) => Number.isFinite(n) && n >= -1e-9), `${v.id} ${mph}`);
    near(parts.reduce((a, b) => a + b, 0), u.totalKw, u.totalKw * 0.001, `${v.id} ${mph} ${gradePct}`);
    assert.equal(u.parts.climbing > 0, mph > 0 && gradePct > 0);
    if (v.engine) assert.ok(u.parts.engine > u.needKw, `${v.id}: an engine wastes more than it gives`); else assert.equal(u.parts.engine, 0);
  }
});

check("more hill never uses less, and more speed above 45 mph never does except at a change up", () => {
  const changes = new Set();
  for (const [v, box] of everyBox) {
    for (let mph = 1; mph <= 85; mph += 4) { let last = 0; for (let gradePct = 0; gradePct <= 10; gradePct += 0.5) { const u = must(E.steadyUse(v, { gearboxId: box.id, mph, gradePct })); assert.ok(u.totalKw >= last - 1e-9, `${v.id} ${mph} mph ${gradePct}%`); last = u.totalKw; } }
    for (const gradePct of [0, 3, 6, 10]) {
      let last = null;
      for (let mph = 45; mph <= 85; mph++) {
        const u = must(E.steadyUse(v, { gearboxId: box.id, mph, gradePct }));
        if (last && u.kwhPer100 < last.kwhPer100 - 1e-9) { assert.ok(v.kind === "stepped" && u.gear > last.gear, `${v.id} uses less at ${mph} mph, ${gradePct}%, with no change up`); if (!gradePct) changes.add(`${v.id} ${box.id} ${last.gear} to ${u.gear} at ${mph}`); }
        last = u;
      }
    }
  }
  /* Where it happens on the flat. */
  for (const line of ["f150 auto 8 to 9 at 49", "f150 auto 9 to 10 at 53", "mustang manual 5 to 6 at 48"]) assert.ok(changes.has(line), `${line} not in ${[...changes].join("; ")}`);
});

check("standing still has gallons an hour but no mpg, and bad numbers or too steep a hill give a plain error", () => {
  for (const v of D.VEHICLES) for (const gradePct of [0, 8]) {
    const u = must(use(v.id, 0, { gradePct }));
    assert.equal(u.mpg, null); assert.equal(u.kwhPer100, null);
    if (v.engine) assert.ok(u.gallonsPerHour > 0 && u.gallonsPerHour < 0.6, `${v.id} ${u.gallonsPerHour}`); else assert.equal(u.gallonsPerHour, null);
  }
  for (const v of D.VEHICLES) {
    for (const x of BAD) { refused(use(v.id, x), "speed"); refused(use(v.id, 50, { gradePct: x }), "hill"); refused(use(v.id, 50, { loadLb: x }), "load"); refused(use(v.id, 50, { axleRatio: x }), "axle"); }
    refused(use(v.id, 70, { gradePct: 60 }), `${v.id} on a 60% hill`); refused(use(v.id, 10, { gradePct: 95 }), `${v.id} on a 95% hill`);
    assert.doesNotMatch(use(v.id, 70, { gradePct: 60 }).error, /NaN|Infinity|undefined/);
  }
  refused(use("wrangler", 250), "a Jeep at 250 mph");
});

check("the hybrid's engine runs part of the time below 15 kW, and use is smooth across that line", () => {
  let crossed = false, last = null;
  for (let mph = 20; mph <= 85; mph += 0.25) { const u = must(use("camry", mph)); if (last) { near(u.totalKw, last.totalKw, 0.8, `jump at ${mph}`); if (last.partTime && !u.partTime) { crossed = true; near(u.needKw, 15, 0.2, "where it changes"); } } last = u; }
  assert.ok(crossed);
});

check("one stop from 30 mph: what the brakes burn and what goes back to the battery", () => {
  for (const [id, brakes, battery] of [["f150", 205, 0], ["wrangler", 188, 0], ["civic", 121, 0], ["mustang", 156, 0], ["camry", 4, 141], ["model-y", 5, 163]]) {
    const v = car(id), s = must(E.townStop(v, v.gearboxes[0].id)), tol = (n) => Math.max(1, n * 0.02);
    near(s.brakesKj, brakes, tol(brakes), `${id} brakes`); near(s.batteryKj, battery, tol(battery), `${id} battery`);
    near(s.dragKj + s.brakesKj + s.batteryKj + s.lostKj, s.wheelsKj, 1e-6, `${id} adds up`);
    assert.ok(s.brakesKj + s.batteryKj + s.lostKj < s.motionKj, `${id}: drag does part of the slowing`);
  }
});

check("every new number is marked, the official figures carry links, and the Civic's says not confirmed", () => {
  const specs = [...D.collectSpecs(E.ENERGY), ...D.collectSpecs(E.OFFICIAL), ...D.VEHICLES.flatMap((v) => (v.engine ? [{ path: `${v.id}.litres`, spec: v.engine.litres }] : []))];
  assert.equal(specs.length, 12 + 13 + 5);
  for (const { path, spec } of specs) { assert.ok(spec.value > 0 && spec.unit, path); if (spec.status === "sourced") assert.match(spec.source, /^https:\/\//, path); else assert.match(spec.source, /^Estimate: .{10,}/, path); }
  assert.deepEqual(D.VEHICLES.map((v) => v.engine?.litres.value ?? null), [3.5, 3.6, 2, 2.5, null, 5]);
  const said = (id) => { const o = E.OFFICIAL[id]; return [o.city?.value, o.highway?.value, o.combined?.value]; };
  assert.deepEqual(D.VEHICLES.map((v) => said(v.id)), [[16, 24, 19], [16, 22, 19], [undefined, undefined, undefined], [53, 50, 51], [undefined, undefined, 29], [14, 23, 17]]);
  assert.match(E.OFFICIAL.civic.about, /not confirmed/); assert.match(E.OFFICIAL.mustang.about, /not on the EPA's page/);
  const section = code("vehicles", "EnergySection.tsx");
  assert.match(section, /if \(!o\.combined\) return[^\n]*\{o\.about\}/); assert.match(section, /it will not match a label/); assert.match(section, /not a town mpg/);
  assert.doesNotMatch(section, /winner|better car/i);
  for (const m of section.matchAll(/text-\[(\d+)px\]/g)) assert.ok(Number(m[1]) >= 11);
  assert.doesNotMatch(code("vehicles", "data", "energy.ts"), /\b(window|document|navigator|localStorage)\b/);
});

check("the two new table lines are direct calls, in one unit for gas and electric", () => {
  for (const [v, box] of everyBox) {
    const [burn, stop] = E.energyTest(v, box.id), u = must(E.steadyUse(v, { gearboxId: box.id, mph: 70 }));
    assert.equal(burn.value, u.kwhPer100); assert.equal(burn.unit, "kWh per 100 miles"); assert.equal(burn.note, v.engine ? `${u.mpg.toFixed(1)} mpg` : undefined);
    assert.equal(stop.value, must(E.townStop(v, box.id)).brakesKj); assert.ok(burn.est && stop.est);
  }
  assert.match(code("vehicles", "VehiclesPage.tsx"), /\.\.\.iceTest\([^)]*\), \.\.\.energyTest\(/);
});

const obbOf = (o) => { o.geometry.computeBoundingBox(); return new OBB().fromBox3(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); };
const meshesOf = (g) => { const out = []; g.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) out.push(o); }); return out; };
const insideOutline = (poly, x, y) => { let inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };

check("each radiator is inside its shell, touches nothing but its own hoses, and both hoses meet it and the engine", () => {
  const wrong = [];
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0); rig.scene.updateMatrixWorld(true);
    const group = partGroup(v.id, "radiator"), own = meshesOf(group), hoses = own.filter((o) => o.userData.hose), core = own.find((o) => o.material === rig.cars[v.id].radiator.paint);
    assert.ok(core && own.some((o) => o.userData.fan), v.id); assert.equal(hoses.length, 2, v.id);
    /* The outline is cut away over the wheels. A hose may cross that gap in the middle of the car, where the engine is. */
    const r = (v.tyreDiameterIn.value * 0.0254) / 2, half = (v.wheelbaseIn.value * 0.0254) / 2;
    /* The Jeep's nose is 1.16 m wide; the others draw in 0.1 m a side toward the front. */
    const wide = v.id === "wrangler" ? 0.58 : (v.trackIn.value * 0.0254 + 0.12) / 2 - 0.1, point = new THREE.Vector3();
    for (const o of own) { const p = o.geometry.getAttribute("position"); for (let i = 0; i < p.count; i++) { point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const arch = o.userData.hose && Math.hypot(point.x - half, point.y - r) < r + 0.06; if (!(arch || insideOutline(rig.cars[v.id].outline.lower, point.x, point.y)) || Math.abs(point.z) > wide) { wrong.push(`${v.id} pokes out at ${point.toArray().map((n) => n.toFixed(2))}`); break; } } }
    const source = v.engine ? "engine" : "front-motor", boxes = own.map((o) => [o, obbOf(o)]);
    for (const o of meshesOf(rig.cars[v.id].group)) {
      const id = Scene.partOf(o), lamp = o.userData.headlamp || (v.id === "wrangler" && id === "body" && o.geometry.type === "CylinderGeometry");
      if (id === "radiator" || (id === "body" && !lamp)) continue;
      const other = obbOf(o);
      for (const [mine, b] of boxes) if (b.intersectsOBB(other) && !(mine.userData.hose && id === source)) wrong.push(`${v.id} ${mine.userData.hose ? "hose" : mine.userData.fan ? "fan" : "core"} touches ${id}`);
    }
    for (const h of hoses) {
      const b = obbOf(h);
      if (!b.intersectsOBB(obbOf(core))) wrong.push(`${v.id} hose misses the radiator`);
      if (!meshesOf(partGroup(v.id, source)).some((o) => b.intersectsOBB(obbOf(o)))) wrong.push(`${v.id} hose misses the ${source}`);
      const fan = own.find((o) => o.userData.fan); if (b.intersectsOBB(obbOf(fan))) wrong.push(`${v.id} hose touches the fan`);
    }
  }
  assert.deepEqual([...new Set(wrong)], []);
});

check("the radiator can be picked from the front, says what it does, and goes with the Power layer", () => {
  for (const v of D.VEHICLES) {
    const layers = { ...ALL, frame: false };
    rig.apply(stateFor(v.id, { layers }), 0); rig.scene.updateMatrixWorld(true);
    const at = boxOf(partGroup(v.id, "radiator")).getCenter(new THREE.Vector3()), ray = new THREE.Raycaster(new THREE.Vector3(9, at.y, 0.05), new THREE.Vector3(-1, 0, 0));
    assert.equal(rig.pick(ray)?.id, "radiator", v.id);
    const info = rig.cars[v.id].parts.get("radiator"); assert.equal(info.layer, "power"); assert.ok(info.job.length > 40 && info.job.length < 200);
    rig.apply(stateFor(v.id, { layers: { ...layers, power: false } }), 0);
    assert.equal(isShownInScene(partGroup(v.id, "radiator")), false); assert.notEqual(rig.pick(ray)?.id, "radiator");
  }
});

check("the radiator warms and cools smoothly, and each of two cars shows its own heat", () => {
  const red = (id) => rig.cars[id].radiator.paint.color, close = (c, kw) => near(Math.hypot(...["r", "g", "b"].map((k) => c[k] - Scene.radiatorColor(kw)[k])), 0, 1e-6, `${kw} kW`);
  /* Never a jump along the scale. */
  for (let kw = 1; kw <= 300; kw++) { const a = Scene.radiatorColor(kw - 1), b = Scene.radiatorColor(kw); assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) < 0.06, `${kw} kW`); }
  rig.apply(stateFor("civic", { heatKw: 5 }), 0); close(red("civic"), 5);
  const run = (kw) => { const seen = []; for (let i = 0; i < 300; i++) { rig.apply(stateFor("civic", { heatKw: kw }), 0.016); seen.push(rig.cars.civic.radiator.heatKw); } return seen; };
  const up = run(90), down = run(5);
  assert.ok(up[0] < 15 && up.every((n, i) => !i || n >= up[i - 1]) && up.at(-1) > 89.9, "warms bit by bit"); assert.ok(down[0] > 80 && down.every((n, i) => !i || n <= down[i - 1]) && down.at(-1) < 5.1, "and cools");
  const heat = (id) => must(use(id, 70)).heatKw;
  rig.apply(stateFor("f150", { heatKw: heat("f150"), second: besideOf("model-y", { heatKw: heat("model-y") }) }), 0);
  close(red("f150"), heat("f150")); close(red("model-y"), heat("model-y")); assert.ok(red("f150").r > red("model-y").r && red("model-y").b > red("f150").b);
  /* No answer for a hill it cannot climb: the colour stays where it was. */
  rig.apply(stateFor("f150"), 0); close(red("f150"), heat("f150"));
  const page = code("vehicles", "VehiclesPage.tsx"); assert.match(page, /heatKw: heatOf\(0\)/); assert.match(page, /heatKw: heatOf\(1\)/);
});

check("with the steering, both rings and the gearbox works in, every car stays within 250 pieces to draw and 14,000 triangles", () => {
  for (const v of D.VEHICLES) {
    let meshes = 2, triangles = [rig.rings[0].outer, rig.rings[0].inner].reduce((n, o) => n + o.geometry.index.count / 3, 0);
    rig.cars[v.id].group.traverse((o) => { if (!o.isMesh) return; meshes++; triangles += ((o.geometry.index?.count ?? o.geometry.getAttribute("position").count) / 3) * (o.isInstancedMesh ? o.count : 1); });
    assert.ok(meshes <= 250 && triangles <= 14000, `${v.id}: ${meshes}, ${triangles}`);
  }
});

/* ---------- steering in 3D ---------- */

const SHARES = [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1];
const capped = (id, s) => Math.min(s, Scene.STEER_DRAWN[id]);
const headingOf = (id, side) => { const x = new THREE.Vector3(1, 0, 0).applyQuaternion(rig.cars[id].steer[side].getWorldQuaternion(new THREE.Quaternion())); return Math.atan2(x.z, x.x) * 180 / Math.PI; };
/** Parts a front tyre cuts into: points spread over every other mesh, held against the hollow tyre itself. */
const tyreTouches = (v) => {
  rig.scene.updateMatrixWorld(true);
  const r = v.tyreDiameterIn.value * 0.0127, w = (v.frame === "ladder" ? 0.27 : 0.22) / 2, hit = new Set(), tri = [0, 1, 2].map(() => new THREE.Vector3()), p = new THREE.Vector3();
  const tyre = new THREE.Box3(new THREE.Vector3(-r, -r, -w), new THREE.Vector3(r, r, w));
  for (const side of ["left", "right"]) {
    const corner = rig.cars[v.id].steer[side], inverse = corner.matrixWorld.clone().invert();
    for (const o of meshesOf(rig.cars[v.id].group)) {
      let own = false; for (let q = o; q; q = q.parent) own ||= q === corner;
      const m = inverse.clone().multiply(o.matrixWorld), at = o.geometry.getAttribute("position"), ix = o.geometry.index;
      if (own || !new THREE.Box3().setFromBufferAttribute(at).applyMatrix4(m).intersectsBox(tyre)) continue;
      for (let i = 0; i < (ix?.count ?? at.count) && !hit.has(Scene.partOf(o)); i += 3) {
        tri.forEach((c, k) => c.fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(m));
        const n = Math.min(120, Math.ceil(Math.max(tri[0].distanceTo(tri[1]), tri[1].distanceTo(tri[2]), tri[2].distanceTo(tri[0])) / 0.012));
        for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
          p.set(0, 0, 0).addScaledVector(tri[0], a / n).addScaledVector(tri[1], b / n).addScaledVector(tri[2], 1 - (a + b) / n);
          const d = Math.hypot(p.x, p.y); if (Math.abs(p.z) < w && d < r && d > r - 0.13) hit.add(Scene.partOf(o));
        }
      }
    }
  }
  return [...hit];
};

check("front wheels turn by the solved angles, stay on their pivots at the same track, and keep spinning", () => {
  for (const v of D.VEHICLES) for (const steer of SHARES) {
    rig.apply(stateFor(v.id), 0); rig.scene.updateMatrixWorld(true);
    const at = (side) => partGroup(v.id, `front-${side}-wheel`).getWorldPosition(new THREE.Vector3()), rest = ["left", "right"].map(at);
    rig.apply(stateFor(v.id, { steer }), 0.01); rig.scene.updateMatrixWorld(true);
    const want = must(S.carSteer(v, capped(v.id, steer)));
    near(headingOf(v.id, "left"), want.innerDeg, 1e-6, `${v.id} left`); near(headingOf(v.id, "right"), want.outerDeg, 1e-6, `${v.id} right`);
    ["left", "right"].forEach((side, i) => near(at(side).distanceTo(rest[i]), 0, 1e-9, `${v.id} ${side} pivot`));
    near(new THREE.Box3().setFromObject(partGroup(v.id, "front-left-wheel"), true).min.y, 0, 0.004, `${v.id} on the road`);
  }
  const wheel = rig.cars.civic.spinners.find((s) => s.key === "wheelRpm" && s.end === "front" && s.axis === "z"), was = wheel.node.rotation.z;
  rig.apply(stateFor("civic", { steer: 0.5 }), 0.01); assert.notEqual(wheel.node.rotation.z, was);
});

check("rods, racks and half shafts meet both ends at every slider position, with a bump and with the body leaning", () => {
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const v of D.VEHICLES) for (const steer of SHARES) for (const patch of [{}, { bumpIn: 6 }, { cornerG: 0.6, rollDeg: 5 }]) {
    rig.apply(stateFor(v.id, { steer, ...patch }), 0); rig.scene.updateMatrixWorld(true);
    const { rods, rack, arm, halves } = rig.cars[v.id].steer;
    assert.equal(rods.length, 2); assert.equal(Boolean(rack), v.id !== "wrangler"); assert.equal(Boolean(arm), v.id === "wrangler");
    for (const rod of rods) for (const [end, x] of [[rod.from, -1], [rod.to, 1]]) {
      p.set((x * rod.length) / 2, 0, 0).applyMatrix4(rod.mesh.matrixWorld); q.copy(end.at).applyMatrix4(end.on.matrixWorld);
      near(p.distanceTo(q), 0, 0.002, `${v.id} at ${steer}`);
      if (!patch.rollDeg) near(rod.mesh.scale.x, 1, 0.03, `${v.id} rod keeps its length at ${steer}`);
    }
    for (const h of halves) { p.set(h.length / 2, 0, 0).applyMatrix4(h.holder.matrixWorld); q.copy(h.outer).applyMatrix4(h.corner.matrixWorld); near(p.distanceTo(q), 0, 0.002, `${v.id} half shaft at ${steer}`); }
    if (steer && rack) assert.ok(Math.abs(rack.position.z) > 0.01, `${v.id} rack slides`);
  }
});

/** Points spread over the edges of every triangle in a mesh, in world space. */
const skinOf = (o, step = 0.01) => {
  const g = o.geometry, at = g.getAttribute("position"), ix = g.index, out = [], tri = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < (ix?.count ?? at.count); i += 3) {
    tri.forEach((c, k) => c.fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld));
    for (let k = 0; k < 3; k++) { const a = tri[k], b = tri[(k + 1) % 3], n = Math.max(1, Math.ceil(a.distanceTo(b) / step)); for (let j = 0; j <= n; j++) out.push(a.clone().lerp(b, j / n)); }
  }
  return out;
};

check("every tyre turns all the way without touching anything, with a bump and with the body leaning", () => {
  const before = { f150: 0.55, wrangler: 0.6, civic: 0.65, camry: 0.65, "model-y": 0.65, mustang: 0.7 }, wrong = [];
  for (const v of D.VEHICLES) {
    /* Its own lean in a 0.6 g bend. The view draws lean three times larger, so the see-through shell dips over the tyres even with the wheels straight: only the shell is let off, and only while leaning. */
    const lean = { cornerG: 0.6, rollDeg: must(M.bodyRoll(v.curbLb.value, 0.6, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, true)) };
    for (const steer of [0.3, 0.65, 1]) for (const patch of [{}, { bumpIn: 8 }, lean, { bumpIn: 8, ...lean }]) {
      rig.apply(stateFor(v.id, { steer, ...patch }), 0); const hit = tyreTouches(v).filter((id) => !(patch.rollDeg && id === "body")); if (hit.length) wrong.push(`${v.id} at ${steer} ${JSON.stringify(patch)}: ${hit}`);
    }
    if (!(Scene.STEER_DRAWN[v.id] > before[v.id])) wrong.push(`${v.id} still stops at ${Scene.STEER_DRAWN[v.id]}`);
  }
  assert.deepEqual(wrong, []);
  console.log(`       drawn limits: ${D.VEHICLES.map((v) => `${v.id} ${Scene.STEER_DRAWN[v.id] * 100}%`).join(", ")}`);
  assert.doesNotMatch(code("vehicles", "SteeringSection.tsx"), /3D wheels stop/);
});

check("the front sway bar is one part, joined to its links or axle, and clear of the shafts and engine", () => {
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0); rig.scene.updateMatrixWorld(true);
    assert.equal(rig.cars[v.id].layered.filter((g) => g.userData.partId === "sway-bar").length, 1);
    const skin = meshesOf(partGroup(v.id, "sway-bar")).flatMap((o) => skinOf(o)), hits = new Set();
    for (const o of meshesOf(rig.cars[v.id].group)) { const id = Scene.partOf(o); if (id === "sway-bar" || id === "body") continue; const b = obbOf(o); for (const z of [1, -1]) if (skin.some((p) => p.z * z > 0.2 && b.containsPoint(p))) hits.add(`${id} ${z}`); }
    const hold = v.id === "wrangler" ? "front-solid-axle" : "front-links";
    assert.ok(hits.has(`${hold} 1`) && hits.has(`${hold} -1`), `${v.id}: ${[...hits]}`);
    for (const id of ["engine", "gearbox", "front-half-shafts", "radiator", "steering-rack", "tie-rods"]) assert.ok(!hits.has(`${id} 1`) && !hits.has(`${id} -1`), `${v.id} bar hits ${id}`);
  }
});

check("steering straight puts every piece back exactly, and two cars turn by their own angles", () => {
  for (const v of D.VEHICLES) {
    rig.apply(stateFor(v.id), 0); const before = poses(v.id);
    rig.apply(stateFor(v.id, { steer: 0.8, bumpIn: 3, cornerG: 0.4, rollDeg: 3, rings: true }), 0);
    rig.apply(stateFor(v.id), 0); rig.cars[v.id].group.updateMatrixWorld(true);
    for (const [o, m] of before) assert.deepEqual(o.matrixWorld.toArray(), m, v.id);
    assert.ok(rig.rings.every((pair) => !pair.outer.visible && !pair.inner.visible));
  }
  rig.apply(stateFor("f150", { steer: 0.5, second: besideOf("civic") }), 0); rig.scene.updateMatrixWorld(true);
  for (const id of ["f150", "civic"]) near(headingOf(id, "left"), must(S.carSteer(car(id), 0.5)).innerDeg, 1e-6, id);
});

check("turning circles pass through their wheels, fit the Top view, and stay off until asked for", () => {
  const p = new THREE.Vector3(), nearest = (mesh, at) => { const g = mesh.geometry.getAttribute("position"); let best = Infinity; for (let i = 0; i < g.count; i++) best = Math.min(best, Math.hypot(p.fromBufferAttribute(g, i).applyMatrix4(mesh.matrixWorld).x - at.x, p.z - at.z)); return best; };
  for (const [a, b] of [["f150", "civic"], ["wrangler", null], ["model-y", "mustang"], ["camry", null]]) for (const steer of [0.05, 0.5, 1]) {
    const second = b ? besideOf(b) : null;
    rig.apply(stateFor(a, { steer, second }), 0); assert.ok(rig.rings.every((x) => !x.outer.visible));
    assert.deepEqual(rig.wideFit.half.toArray().map((n) => n.toFixed(6)), rig.fit.half.toArray().map((n) => n.toFixed(6)));
    rig.apply(stateFor(a, { steer, second, rings: true }), 0); rig.scene.updateMatrixWorld(true);
    [a, b].forEach((id, i) => {
      const { outer, inner } = rig.rings[i];
      assert.equal(outer.visible, Boolean(id)); assert.equal(inner.visible, Boolean(id)); if (!id) return;
      assert.equal(`#${outer.material.color.getHexString()}`, car(id).color);
      const at = (part) => partGroup(id, part).getWorldPosition(new THREE.Vector3());
      near(nearest(outer, at("front-right-wheel")), 0.025, 0.001, `${id} outer front at ${steer}`); near(nearest(inner, at("rear-left-wheel")), 0.025, 0.001, `${id} inner rear at ${steer}`);
      if (steer < 0.5) return;
      const camera = new THREE.PerspectiveCamera(38, 1.4, 0.1, 300), { center, half } = rig.wideFit;
      camera.position.set(...Scene.VIEWS.top).normalize().multiplyScalar(Scene.fitDistance(half, Scene.VIEWS.top, 38, 1.4)).add(center); camera.lookAt(center); camera.updateMatrixWorld(true);
      const g = outer.geometry.getAttribute("position");
      for (let k = 0; k < g.count; k++) { p.fromBufferAttribute(g, k).applyMatrix4(outer.matrixWorld).project(camera); assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, `${id} ring leaves the Top view at ${steer}`); }
    });
  }
  rig.apply(stateFor("f150", { rings: true }), 0); assert.ok(!rig.rings[0].outer.visible, "straight has no circle");
});

check("steering parts can be picked, sit in the Suspension layer, and the page wires the section", () => {
  for (const v of D.VEHICLES) {
    const parts = [...rig.cars[v.id].parts.values()].filter((x) => x.kind === "steering");
    assert.deepEqual(parts.map((x) => x.id), v.id === "wrangler" ? ["steering-box", "drag-link", "tie-rod"] : ["steering-rack", "tie-rods"]);
    for (const x of parts) {
      assert.equal(x.layer, "suspension");
      rig.apply(stateFor(v.id, { layers: { ...ALL, body: false } }), 0); rig.scene.updateMatrixWorld(true);
      /* From below, where nothing hides them. */
      const seen = meshesOf(partGroup(v.id, x.id)).some((o) => { const c = boxOf(o).getCenter(new THREE.Vector3()); return rig.pick(new THREE.Raycaster(new THREE.Vector3(c.x, -1, c.z), new THREE.Vector3(0, 1, 0)))?.id === x.id; });
      assert.ok(seen, `${v.id} ${x.id}`);
      rig.apply(stateFor(v.id, { layers: { ...ALL, suspension: false } }), 0); assert.ok(meshesOf(partGroup(v.id, x.id)).every((o) => !isShownInScene(o)), x.id);
    }
  }
  const page = code("vehicles", "VehiclesPage.tsx"), section = code("vehicles", "SteeringSection.tsx");
  assert.match(page, /<SteeringSection/); assert.match(page, /setSteer\(0\);/); assert.match(page, /const \[rings, setRings\] = React\.useState\(false\)/);
  assert.match(section, /"not confirmed"/); assert.match(section, /same for all six cars/); assert.match(section, /real tipping point is lower/); assert.doesNotMatch(section, /understeer|oversteer|winner|better car/i);
  for (const m of section.matchAll(/text-\[(\d+)px\]/g)) assert.ok(Number(m[1]) >= 11);
});

/* ---------- gears: the sums ---------- */

/* mph = rpm x tyre inches / (total ratio x 336.135), worked out by hand for one gear of each car. */
const HAND = 336.135;
check("road speed in one gear of each car matches the hand sum", () => {
  for (const [id, box, gear, mph] of [["f150", "auto", 1, 35.33], ["wrangler", "manual", 3, 102.35], ["wrangler", "auto", 8, 233.7], ["mustang", "manual", 2, 80.81], ["mustang", "auto", 4, 108.1]]) {
    const row = must(Gears.gearTable(car(id), { gearboxId: box })).rows[gear - 1];
    near(row.topMph, mph, mph * 0.005, `${id} ${box} gear ${gear}`);
    const v = car(id), b = M.getGearbox(v, box); near(must(Gears.rpmAt(50, b.ratios[gear - 1].value * b.axle.value, v.tyreDiameterIn.value)), (50 * HAND * b.ratios[gear - 1].value * b.axle.value) / v.tyreDiameterIn.value, 1, id);
  }
  const band = must(Gears.cvtBand(car("civic"), 4000, { gearboxId: "cvt" })); near(band.lowMph, 30.24, 0.15, "civic lowest ratio"); near(band.highMph, 187.2, 0.9, "civic highest ratio"); assert.equal(band.est, false);
  near(must(Gears.rpmLine(car("model-y"), { gearboxId: "single" }, 1, 60)).points.at(-1)[1], 6483, 32, "Model Y motor at 60 mph");
  const split = must(Gears.hybridSpeeds(car("camry"), 60, 0.5)); near(split.ringRpm, 2696, 13, "Camry ring at 60 mph"); near(30 * split.sunRpm + 78 * split.ringRpm, 108 * split.engineRpm, 0.01, "Camry gear rule");
});

check("each change up drops the engine by exactly the step in the ratios, and the spread is first over top", () => {
  for (const [v, box] of everyBox) {
    const t = Gears.gearTable(v, { gearboxId: box.id }); if (v.kind !== "stepped") { refused(t, v.id); continue; }
    const { rows, spread, spreadEst } = must(t), red = v.engine.redlineRpm;
    near(spread, box.ratios[0].value / box.ratios.at(-1).value, 1e-12, v.id); assert.equal(spreadEst, false); assert.equal(rows.at(-1).drop, null);
    rows.slice(0, -1).forEach((r, n) => { const share = 1 - box.ratios[n + 1].value / box.ratios[n].value; near(r.drop.pct, share * 100, 1e-9, v.id); near(r.drop.rpm, share * red.value, 1e-6, v.id); assert.equal(r.drop.pctEst, false); assert.equal(r.drop.rpmEst, red.status === "estimated", `${v.id} drop mark`); });
    /* The speed also uses the axle, tyre and redline: all four are sourced only on the Jeep. */
    for (const r of rows) assert.equal(r.topEst, v.id !== "wrangler", v.id);
  }
  near(must(Gears.gearTable(car("wrangler"), { gearboxId: "manual" })).spread, 7.125, 0.001, "Jeep manual"); near(must(Gears.gearTable(car("mustang"), { gearboxId: "manual" })).spread, 5.21, 0.001, "Mustang manual");
  const jeep = (patch) => must(Gears.gearTable(car("wrangler"), { gearboxId: "manual", ...patch })).rows[0];
  near(jeep({}).topMph / jeep({ lowRange: true }).topMph, 4, 1e-9, "low range"); assert.equal(jeep({ lowRange: true }).topEst, false); assert.equal(jeep({ axleRatio: 3.5 }).topEst, true, "a ratio you typed in is not a published one");
});

check("the saw-tooth stays under the redline and never runs back, the belt box stays in its band, and one gear is a straight line", () => {
  for (const [v, box] of everyBox) for (const throttle of [0, 0.5, 1]) for (const to of [120, 280]) {
    const { points } = must(Gears.rpmLine(v, { gearboxId: box.id }, throttle, to)), what = `${v.id} ${box.id} ${throttle}`;
    points.forEach(([mph, rpm], n) => { assert.ok(Number.isFinite(rpm) && rpm >= 0 && mph <= to + 1e-9, what); assert.ok(!n || mph >= points[n - 1][0], `${what} runs back`); if (v.engine) assert.ok(rpm <= v.engine.redlineRpm.value + 1e-6, `${what}: ${rpm}`); });
    if (v.kind === "stepped" && to === 280) {
      const drops = points.filter(([mph], n) => n && mph === points[n - 1][0]); assert.equal(drops.length, box.ratios.length - 1, what);
      const shifts = must(M.shiftPoints(v.engine, box.ratios.map((r) => r.value))); points.filter((p, n) => points[n + 1]?.[0] === p[0]).forEach(([, rpm], n) => near(rpm, shifts[n], 1e-6, what));
    }
    if (v.kind === "cvt") for (const [mph, rpm] of points) { const ratio = rpm / (must(M.wheelRpmAt(mph, v.tyreDiameterIn.value)) * box.axle.value); /* Until then the converter slips at its own speed, so engine and belt do not match. */ if (rpm > points[0][1] + 1e-6) assert.ok(ratio <= 2.526 + 1e-9 && ratio >= 0.408 - 1e-9, `${what} at ${mph}: ${ratio}`); }
  }
  const { points } = must(Gears.rpmLine(car("model-y"), { gearboxId: "single" }, 1, 120)); assert.equal(points.length, 2); assert.deepEqual(points[0], [0, 0]);
});

check("bad gear inputs give plain errors, and figures that do not apply are said in words, never 0", () => {
  const v = car("f150"), setup = { gearboxId: "auto" };
  for (const x of [NaN, Infinity, -1, 0, undefined]) {
    refused(Gears.changeUp(x, 2, 1), "rpm"); refused(Gears.changeUp(3000, x, 1), "ratio"); refused(Gears.changeUp(3000, 2, x), "next"); refused(Gears.rpmAt(50, x, 30), "ratio"); refused(Gears.rpmAt(50, 3, x), "tyre");
    refused(Gears.gearSpread([x, 1]), "spread"); refused(Gears.rpmLine(v, setup, 0.5, x), "chart"); refused(Gears.cvtBand(car("civic"), x, { gearboxId: "cvt" }), "band");
    if (x !== undefined) { refused(Gears.gearTable(v, { ...setup, axleRatio: x }), "axle"); refused(Gears.rpmLine(v, { ...setup, axleRatio: x }, 0.5, 120), "axle"); }
  }
  for (const x of BAD) { refused(Gears.rpmAt(x, 3, 30), "speed"); refused(Gears.rpmLine(v, setup, x, 120), "throttle"); refused(Gears.hybridSpeeds(car("camry"), x, 0.5), "speed"); }
  refused(Gears.gearSpread([]), "empty"); refused(Gears.gearSpread([1, 2]), "order"); refused(Gears.changeUp(3000, 1, 2), "order"); refused(Gears.rpmLine(v, setup, 2, 120), "throttle"); refused(Gears.cvtBand(v, 3000, setup), "band"); refused(Gears.hybridSpeeds(v, 50, 0.5), "split");
  for (const [w, box] of everyBox) { const [spread, rpm] = Gears.gearsTest(w, box.id); assert.ok(rpm.value > 1000 && rpm.est && rpm.note, w.id); if (box.ratios.length) assert.ok(spread.value > 1 && !spread.est); else { assert.equal(spread.value, null); assert.match(spread.says, /does not apply/); } }
  near(Gears.gearsTest(car("model-y"), "single")[1].value, (70 * HAND * 9) / 28, 5, "Model Y at 70"); assert.equal(Gears.gearsTest(car("f150"), "auto")[1].value, must(E.steadyUse(car("f150"), { gearboxId: "auto", mph: 70 })).rpm);
});

check("the Gears section is wired for every car, alone and in Compare, and says how each box works", () => {
  const page = code("vehicles", "VehiclesPage.tsx"), section = code("vehicles", "GearsSection.tsx");
  assert.match(page, /<GearsSection throttle=\{drive\.throttle\} cars=/); assert.match(page, /\.\.\.gearsTest\(c\.v, c\.gearboxId, c\.axleRatio\)/); assert.match(page, /row\.says \?\? "no answer"/);
  assert.match(page, /vehicleId, gearboxId: box\.id, layers/); assert.match(page, /vehicleId: other\.id, gearboxId, solution/);
  assert.match(read("vehicles", "GearsSection.tsx"), /not a claim the car can reach it/); assert.doesNotMatch(section, /winner|better car|useState<string>/);
  /* Outside both the Compare and the Readings branch, so it is always there. */
  assert.ok(page.indexOf("<GearsSection") > page.indexOf("<GripSection") && page.indexOf("<GearsSection") < page.indexOf("<SteeringSection"));
  const said = everyBox.map(([v, box]) => Gears.howItWorks(v, box.id)); assert.equal(new Set(said).size, 6, "the 10-speeds share a sentence, and so do the manuals"); for (const x of said) assert.equal((x.match(/\./g) ?? []).length, 1, x);
});

/* ---------- gearboxes in 3D ---------- */

const worksOf = (id, box) => { rig.apply(stateFor(id, { gearboxId: box }), 0); rig.scene.updateMatrixWorld(true); return meshesOf(rig.cars[id].group).filter((o) => /-gears$/.test(Scene.partOf(o) ?? "") && isShownInScene(o)); };
/** How far every spinner turns in a moment, in turns of its own axis. */
const turnsOf = (id, st) => { rig.apply(st, 0); const all = rig.cars[id].spinners, was = all.map((s) => s.node.rotation[s.axis]); rig.apply(st, 0.002); return (node) => { const n = all.findIndex((s) => s.node === node), s = all[n]; let d = s.node.rotation[s.axis] - was[n]; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }; };
const across = (o, axis = "z") => { const p = o.geometry.getAttribute("position"); let far = 0; for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getY(i), axis === "z" ? p.getX(i) : p.getZ(i))); return far; };

check("each car shows the right gearbox works and only those, following the gearbox choice, with a plain job line", () => {
  const want = { "f150 auto": ["auto-gears"], "wrangler manual": ["manual-gears"], "wrangler auto": ["auto-gears"], "civic cvt": ["belt-gears"], "camry split": [], "model-y single": ["front-gears", "rear-gears"], "mustang manual": ["manual-gears"], "mustang auto": ["auto-gears"] };
  for (const [v, box] of everyBox) {
    const seen = [...new Set(worksOf(v.id, box.id).map(Scene.partOf))]; assert.deepEqual(seen, want[`${v.id} ${box.id}`], `${v.id} ${box.id}`);
    for (const id of seen) { const p = rig.cars[v.id].parts.get(id); assert.equal(p.layer, "driveline"); assert.ok(p.job.length > 60 && p.job.length < 240, id); if (/auto|front|rear/.test(id)) assert.match(p.job, /est\./); }
  }
  /* Left out, or a gearbox the car does not have: the first one. */
  for (const odd of [undefined, "none"]) assert.equal(Scene.partOf(worksOf("mustang", odd)[0]), "manual-gears");
  rig.apply(stateFor("f150", { second: besideOf("wrangler", { gearboxId: "auto" }) }), 0); assert.ok(isShownInScene(partGroup("wrangler", "auto-gears")) && !isShownInScene(partGroup("wrangler", "manual-gears")));
  rig.apply(stateFor("f150", { layers: { ...ALL, driveline: false } }), 0); assert.ok(!isShownInScene(partGroup("f150", "auto-gears")));
});

check("the works sit inside the old gearbox outline, clear of the frame, the engine and the shafts", () => {
  const wrong = [];
  for (const [v, box] of everyBox) {
    if (v.kind === "hybrid") continue;
    const own = worksOf(v.id, box.id), half = (v.wheelbaseIn.value * 0.0254) / 2, r = (v.tyreDiameterIn.value * 0.0254) / 2, e = v.engine && partGroup(v.id, "engine").position;
    const outlines = v.kind === "stepped" ? [new THREE.Box3(new THREE.Vector3(e.x - 0.62 - 0.57, e.y - 0.27, -0.16), new THREE.Vector3(e.x - 0.31, e.y + 0.03, 0.16))]
      : v.kind === "cvt" ? [new THREE.Box3(new THREE.Vector3(half - 0.17, r - 0.06, -0.37), new THREE.Vector3(half + 0.33, r + 0.32, -0.08))]
        : [1, -1].map((d) => new THREE.Box3(new THREE.Vector3(Math.min(d * (half - 0.1), d * (half + 0.32)), r - 0.1, -0.18), new THREE.Vector3(Math.max(d * (half - 0.1), d * (half + 0.32)), r + 0.16, -0.06)));
    outlines.forEach((b) => b.expandByScalar(1e-6));
    const cases = []; rig.cars[v.id].group.traverse((o) => { if (o.userData.case) cases.push(o); }); assert.equal(cases.length, outlines.length, v.id);
    for (const o of [...own, ...cases]) if (!outlines.some((b) => b.containsBox(boxOf(o)))) wrong.push(`${v.id} ${box.id} ${Scene.partOf(o)} leaves the outline ${JSON.stringify(boxOf(o))}`);
    const others = meshesOf(rig.cars[v.id].group).filter((o) => ["frame", "engine", "rear-shaft", "front-shaft", "transfer-case", "front-half-shafts", "rear-half-shafts", "front-motor", "rear-motor", "exhaust", "fuel-tank"].includes(Scene.partOf(o))).map((o) => [Scene.partOf(o), obbOf(o)]);
    for (const o of own) {
      const skin = skinOf(o);
      /* The Model Y's last gear is fixed round the shaft it drives. */
      for (const [id, b] of others) if (!(/half-shafts/.test(id) && Math.abs(o.getWorldPosition(new THREE.Vector3()).x) - half < 1e-6 && v.kind === "electric") && skin.some((p) => b.containsPoint(p))) wrong.push(`${v.id} ${box.id} ${Scene.partOf(o)} touches ${id}`);
    }
  }
  assert.deepEqual([...new Set(wrong)], []);
});

check("gears that mesh turn opposite ways, at speeds that match their sizes, and the chosen gear matches the output shaft", () => {
  for (const [v, box] of everyBox) {
    if (v.kind === "hybrid" || v.kind === "cvt") continue;
    for (const gear of box.ratios.length ? [1, 3, box.ratios.length] : [1]) {
      const st = stateFor(v.id, { gearboxId: box.id, solution: must(M.solveDrive(v, drive(v, { gearboxId: box.id, gear, rpm: 3000 }))) }), what = `${v.id} ${box.id} ${gear}`;
      worksOf(v.id, box.id); const turn = turnsOf(v.id, st);
      const mesh = (a, ra, b, rb, name) => { assert.ok(a * b < 0, `${what} ${name} turn opposite ways`); near((a * ra) / (-b * rb), 1, 1e-6, `${what} ${name}`); };
      if (v.kind === "electric") {
        for (const end of ["front", "rear"]) {
          const [a, b, c] = partGroup(v.id, `${end}-gears`).children, size = (n) => across(n.children[0]) - 0.003;
          const at = (p, q) => Math.hypot(p.position.x - q.position.x, p.position.y - q.position.y), ra = size(a), rb = size(b), rc = size(c), small = rc / 3;
          near(at(a, b), ra + rb, 1e-4, `${end} first pair meets`); near(at(b, c), rc + small, 1e-4, `${end} second pair meets`); near(rb / ra, 3, 1e-2, "3 to 1");
          mesh(turn(a), ra, turn(b), rb, `${end} first pair`); mesh(turn(b), small, turn(c), rc, `${end} second pair`); near(turn(a) / turn(c), 9, 1e-6, "nine to one");
          assert.ok(turn(c) < 0, "the wheels' way when driving off");
        }
      } else if (box.id === "auto") {
        const nodes = partGroup(v.id, "auto-gears").children, [sun, carrier, ring] = nodes, planets = carrier.children.filter((o) => o.isGroup), s = turn(sun), c = turn(carrier), g = turn(ring); assert.equal(planets.length, 3);
        for (const p of planets) { near(p.position.length(), Kit.EPI.sun + Kit.EPI.planet, 1e-9, "planet meets sun"); if (Math.abs(s - c) > 1e-9) { mesh(s - c, Kit.EPI.sun, turn(p), Kit.EPI.planet, "sun and planet"); near((g - c) * Kit.EPI.ring, turn(p) * Kit.EPI.planet, 1e-9, `${what} planet and ring`); } }
        near(Kit.EPI.sun + 2 * Kit.EPI.planet, Kit.EPI.ring, 1e-9, "ring size");
      } else {
        const m = Kit.manualLayout(box.ratios.map((x) => x.value)), [input, lay, output, ...uppers] = partGroup(v.id, "manual-gears").children;
        mesh(turn(input), m.input, turn(lay), m.lay, "input pair"); assert.equal(uppers.length, box.ratios.length);
        uppers.forEach((u, n) => { near(across(u.children[0], "x") - 0.003, m.pairs[n].upper, 1e-3, "drawn size"); near(m.pairs[n].upper + m.pairs[n].lower, input.position.y - lay.position.y, 1e-9, "pair meets"); mesh(turn(lay), m.pairs[n].lower, turn(u), m.pairs[n].upper, `pair ${n + 1}`); near(turn(input) / turn(u), box.ratios[n].value, 1e-6, `gear ${n + 1} is its real ratio`); });
        near(turn(uppers[gear - 1]), turn(output), 1e-9, `${what} carries the drive`); assert.ok(m.pairs[0].upper / m.pairs[0].lower > 2, "sizes clearly differ");
      }
    }
  }
});

check("the Civic's belt touches both pulleys at five ratios, keeps its length, and runs at one speed", () => {
  const belt = rig.cars.civic.belt, axle = car("civic").gearboxes[0].axle.value, lengths = [], p = new THREE.Vector3();
  const set = (ratio, dt = 0) => rig.apply(stateFor("civic", { solution: { ...stateFor("civic").solution, ratio: ratio * axle, shaftRpm: 1500 } }), dt);
  for (const ratio of [2.526, 1.8, 1, 0.65, 0.408]) {
    set(ratio); const { first, second } = Kit.beltRadii(ratio, belt.apart, 2.526), g = belt.belt.getAttribute("position"), n = g.count / 4;
    near(second / first, ratio, 1e-9, "ratio"); let round = 0; const mid = (i) => { const k = (i % n) * 4; return p.fromBufferAttribute(g, k).clone().addScaledVector(p.fromBufferAttribute(g, k + 1).sub(new THREE.Vector3().fromBufferAttribute(g, k)).normalize(), 0.005); };
    for (let i = 0; i < n; i++) round += mid(i).distanceTo(mid(i + 1)); lengths.push(round);
    for (const [at, r, on] of [[belt.first, first, "first"], [belt.second, second, "second"]]) {
      const riding = Array.from({ length: n }, (_, i) => mid(i)).filter((q) => Math.abs(Math.hypot(q.x - at.x, q.y - at.y) - r) < 1e-4); assert.ok(riding.length >= 5, `${on} pulley at ${ratio}: ${riding.length}`);
      /* The cone face at that radius stands exactly at the belt's edge, and the two halves never meet. */
      for (const c of belt.cones.filter((x) => x.on === on)) { near(Math.abs(c.node.position.z) + r * Kit.BELT.slope, Kit.BELT.halfWide, 1e-9, "cone grips the belt"); assert.ok(c.node.position.z * c.side > 0, "halves apart"); }
      assert.ok(r + 0.005 <= Kit.BELT.cones[on === "first" ? 0 : 1] && r > 0.03, `${on} ${r}`);
    }
    const [b, a] = rig.cars.civic.spinners.filter((s) => s.node.parent === partGroup("civic", "belt-gears")).map((s) => { const was = s.node.rotation.z; return () => s.node.rotation.z - was; }); set(ratio, 0.0005); near(a() * first, b() * second, 1e-9, "one belt speed"); assert.ok(a() < 0 && b() < 0, "both the wheels' way");
  }
  for (const l of lengths) near(l / lengths[0], 1, 0.01, "belt length");
  for (const odd of [0.1, 9]) { set(odd); assert.ok(belt.ratio >= 0.408 && belt.ratio <= 2.526); }
  assert.ok([...belt.belt.getAttribute("position").array].every(Number.isFinite));
});

check("the works can be clicked through the cut side of each case", () => {
  for (const [v, box] of everyBox) {
    if (v.kind === "hybrid") continue;
    const layers = { ...ALL, body: false, frame: false, suspension: false, brakes: false, power: false }, own = worksOf(v.id, box.id), z = v.kind === "stepped" ? 1 : -1;
    rig.apply(stateFor(v.id, { gearboxId: box.id, layers }), 0); rig.scene.updateMatrixWorld(true);
    for (const id of new Set(own.map(Scene.partOf))) {
      const hits = own.filter((o) => Scene.partOf(o) === id).filter((o) => { const b = boxOf(o), c = b.getCenter(new THREE.Vector3()); return [0, 0.3, 0.6, -0.3, -0.6].some((k) => rig.pick(new THREE.Raycaster(new THREE.Vector3(c.x + 0.004, c.y + (k * (b.max.y - b.min.y)) / 2, z * 3), new THREE.Vector3(0, 0, -z)))?.id === id); });
      assert.ok(hits.length, `${v.id} ${box.id} ${id}`);
    }
  }
});

/* ---------- engines ---------- */

const WITH_ENGINE = ["f150", "wrangler", "civic", "camry", "mustang"];
check("swept size, push on the pistons and piston speed match the figures worked out by hand", () => {
  const want = { f150: [3.496, 353.0, 28.44], wrangler: [3.605, 178.5, 27.23], civic: [1.996, 164.3, 28.18], camry: [2.487, 161.1, 33.92], mustang: [5.038, 205.1, 30.41] };
  for (const [id, [litres, psi, feet]] of Object.entries(want)) {
    const v = car(id), { engine, shape } = must(En.engineOf(v)), got = must(En.sweptLitres(shape.boreMm.value, shape.strokeMm.value, v.cylinders));
    near(got, litres, 0.001, `${id} litres`); near(got, engine.litres.value, engine.litres.value * 0.01, `${id} against the listed size`);
    near(must(En.pistonPush(engine.torqueLbFt.value, engine.litres.value)), psi, psi * 0.005, `${id} push`); near(must(En.pushAt(engine, engine.torqueRpm.value)), psi, psi * 0.005, `${id} push at its peak`);
    near(must(En.pistonSpeed(shape.strokeMm.value, 3000)), feet, feet * 0.002, `${id} piston speed`);
    const strokes = must(En.powerStrokes(v.cylinders, 3000)); assert.equal(strokes.degreesApart, { 4: 180, 6: 120, 8: 90 }[v.cylinders]); assert.equal(strokes.perSecond, { 4: 100, 6: 150, 8: 200 }[v.cylinders]);
    const line = must(En.pushLine(v)); assert.equal(line[0][0], engine.idleRpm.value); assert.equal(line.at(-1)[0], engine.redlineRpm.value); near(Math.max(...line.map((p) => p[1])), psi, psi * 0.005, `${id} top of the chart`);
    for (const x of [shape.boreMm, shape.strokeMm, shape.rodMm, shape.vAngleDeg]) if (x) { assert.equal(x.status, "estimated"); assert.match(x.source, /^Estimate/); }
    assert.equal(shape.vAngleDeg?.value ?? null, { 4: null, 6: 60, 8: 90 }[v.cylinders]); near(shape.rodMm.value, shape.strokeMm.value * 1.65, 1e-9, "rod");
  }
});

check("a piston is highest at 0 degrees, one stroke lower at 180, and never outside that", () => {
  for (const id of WITH_ENGINE) {
    const { strokeMm: { value: stroke }, rodMm: { value: rod } } = En.ENGINES[id], h = (d) => must(En.pistonHeight(d, stroke, rod));
    near(h(0), rod + stroke / 2, 1e-9, id); near(h(0) - h(180), stroke, 1e-9, id); near(h(360), h(0), 1e-9, id);
    for (let d = -360; d <= 720; d += 5) assert.ok(h(d) <= h(0) + 1e-9 && h(d) >= h(180) - 1e-9, `${id} ${d}`);
    /* A quarter turn, by Pythagoras: the rod is the long side and the throw is one short side. */
    near(h(90), Math.sqrt(rod ** 2 - (stroke / 2) ** 2), 1e-9, id);
  }
});

check("bad engine inputs give plain errors, and the Model Y says no engine in words, never 0", () => {
  for (const x of [NaN, Infinity, -1, 0, undefined]) {
    refused(En.sweptLitres(x, 80, 4), "bore"); refused(En.sweptLitres(80, x, 4), "stroke"); refused(En.sweptLitres(80, 80, x), "cylinders"); refused(En.pistonSpeed(x, 3000), "stroke"); refused(En.pistonSpeed(80, x), "rpm");
    refused(En.pistonPush(x, 2), "torque"); refused(En.pistonPush(200, x), "litres"); refused(En.powerStrokes(x, 3000), "cylinders"); refused(En.powerStrokes(4, x), "rpm"); refused(En.pistonHeight(0, x, 140), "stroke"); refused(En.pistonHeight(0, 80, x), "rod"); refused(En.pushAt(car("civic").engine, x), "rpm");
    if (x !== 0 && x !== -1) refused(En.pistonHeight(x, 80, 140), "angle");
  }
  refused(En.pistonHeight(0, 100, 50), "a rod too short to turn"); refused(En.engineOf(car("model-y")), "no engine"); refused(En.pushLine(car("model-y")), "no engine"); assert.match(En.engineOf(car("model-y")).error, /has no engine/);
  for (const v of D.VEHICLES) {
    const [push, speed] = En.enginesTest(v);
    if (!v.engine) { for (const row of [push, speed]) { assert.equal(row.value, null); assert.equal(row.says, "does not apply: no engine"); } continue; }
    assert.equal(push.value, must(En.pistonPush(v.engine.torqueLbFt.value, v.engine.litres.value))); assert.equal(speed.value, must(En.pistonSpeed(En.ENGINES[v.id].strokeMm.value, v.engine.redlineRpm.value))); assert.equal(speed.est, true);
  }
});

check("the Engine section is there for all six cars, alone and in Compare, and long row values wrap", () => {
  const page = code("vehicles", "VehiclesPage.tsx"), section = code("vehicles", "EngineSection.tsx"), ui = code("vehicles", "ui.tsx");
  assert.ok(page.indexOf("<EngineSection") > page.indexOf("<GearsSection") && page.indexOf("<EngineSection") < page.indexOf("<SteeringSection"));
  assert.match(page, /<EngineSection cars=\{\[\{ v, rpm: s\.engineRpm \}, \.\.\.\(beside \? \[\{ v: other, rpm: beside\.solution\.engineRpm/); assert.match(page, /\.\.\.enginesTest\(c\.v\)/);
  assert.match(section, /"Engine and motors" : "Motors"/); assert.match(section, /not the peak pressure in a cylinder/); assert.match(section, /engine is off now/); assert.doesNotMatch(section, /winner|better car/);
  const said = D.VEHICLES.map(En.engineStory); assert.equal(new Set(said).size, 6); for (const x of said) assert.ok(x.length > 60 && !/undefined|NaN/.test(x), x);
  assert.match(said[4], /no pistons, no gears to change and no idle/); assert.match(said[3], /engine and the motors share the work/);
  const limit = Number(ui.match(/LONG_VALUE = (\d+)/)[1]); assert.ok("front left, front right, rear left, rear right".length > limit && "Average 1,234.5 ft/s".length <= limit);
  assert.match(ui, /long \? "min-w-0 text-right" : "shrink-0"/); assert.match(ui, /long \? "max-w-\[50%\] shrink-0" : "min-w-0"/);
});

/* ---------- engines in 3D ---------- */

/** One moving piece's place in the world. */
const instance = (mesh, n) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(n, m); return m.premultiply(mesh.matrixWorld); };
const pointIn = (m, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);
/** Turn a car's crankshaft to an angle and let the pistons follow. */
const crankTo = (id, deg) => { const e = rig.cars[id].engine; e.shaft.rotation.x = (deg * Math.PI) / 180; Em.poseEngine(e); rig.cars[id].group.updateMatrixWorld(true); return e; };
const banksOf = (id) => { const out = []; partGroup(id, "engine").traverse((o) => { if (o.userData.bank !== undefined) out.push(o); }); return out; };

check("the V is 60 degrees in both V6 engines and 90 in the V8, measured from the drawn parts", () => {
  for (const [id, want] of [["f150", 60], ["wrangler", 60], ["mustang", 90]]) {
    /* The cylinder heads are the only parts in this colour, one on each row: take the angle from them. */
    rig.cars[id].group.updateMatrixWorld(true);
    const ups = meshesOf(partGroup(id, "engine")).filter((o) => o.material.color.getHexString() === "fdba74").map((o) => new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld));
    const left = ups.filter((u) => u.z > 0), right = ups.filter((u) => u.z < 0); assert.deepEqual([left.length, right.length], [1, 1], id);
    for (const a of left) for (const b of right) near((a.angleTo(b) * 180) / Math.PI, want, 0.01, id);
  }
  for (const id of ["civic", "camry"]) near(banksOf(id)[0].rotation.x, 0, 1e-12, id);
});

check("every rod meets its crank pin and its piston, and every piston stays in its bore, at 24 crank angles", () => {
  for (const id of WITH_ENGINE) {
    const { layout: l, pistons, rods, shaft } = rig.cars[id].engine; assert.equal(l.cylinders.length, car(id).cylinders); assert.equal(pistons.count, car(id).cylinders); assert.equal(rods.count, car(id).cylinders);
    const crank = shaft.children.at(-1), p = crank.geometry.getAttribute("position"), v = new THREE.Vector3();
    /* The pin is really drawn there: the crankshaft has metal all round that place. */
    for (const c of l.cylinders) { let ring = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (Math.abs(v.x - c.x) < 0.035 && Math.abs(Math.hypot(v.y - Math.cos(c.pin) * l.throwLength, v.z - Math.sin(c.pin) * l.throwLength) - 0.011) < 1e-4) ring++; } assert.ok(ring >= 12, `${id} pin at ${c.x}`); }
    near(l.throwLength * 2, En.ENGINES[id].strokeMm.value * Em.ENGINE_SCALE, 1e-12, "one scale"); near(l.bore, En.ENGINES[id].boreMm.value * Em.ENGINE_SCALE, 1e-12, "one scale");
    for (let k = 0; k < 24; k++) {
      crankTo(id, k * 15); const banks = banksOf(id);
      l.cylinders.forEach((c, n) => {
        const rod = instance(rods, n), piston = instance(pistons, n), pin = pointIn(shaft.matrixWorld, c.x, Math.cos(c.pin) * l.throwLength, Math.sin(c.pin) * l.throwLength);
        near(pointIn(rod, 0, 0, 0).distanceTo(pin), 0, 0.001, `${id} rod on crank ${k}`); near(pointIn(rod, 0, l.rod, 0).distanceTo(pointIn(piston, 0, 0, 0)), 0, 0.001, `${id} rod on piston ${k}`);
        /* In its own row: straight up the middle line, under the head and inside the block's walls. */
        const own = piston.clone().premultiply(banks[c.bank].matrixWorld.clone().invert()), g = pistons.geometry.getAttribute("position");
        near(pointIn(own, 0, 0, 0).z, 0, 1e-6, `${id} leaves its bore`);
        for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g, i).applyMatrix4(own); assert.ok(Math.hypot(v.x - c.x, v.z) <= l.bore / 2 + 1e-6 && v.y < 0.338 && v.y > 0.09 && Math.abs(v.z) < 0.073 && Math.abs(v.x) < l.long / 2 - 0.012, `${id} ${k} ${v.toArray()}`); }
      });
    }
  }
  /* The long and the short stroke can be seen. */
  assert.ok(rig.cars.camry.engine.layout.throwLength > rig.cars.wrangler.engine.layout.throwLength * 1.2);
});

check("the pistons reach the top evenly, and each V6 row at 0, 120 and 240 degrees", () => {
  for (const id of WITH_ENGINE) {
    const { layout: l, pistons } = rig.cars[id].engine, best = l.cylinders.map(() => ({ h: -1, d: 0 })), banks = () => banksOf(id);
    for (let d = 0; d < 360; d += 3) { crankTo(id, d); const b = banks(); l.cylinders.forEach((c, n) => { const h = pointIn(instance(pistons, n).premultiply(b[c.bank].matrixWorld.clone().invert()), 0, 0, 0).y; if (h > best[n].h + 1e-9) best[n] = { h, d }; }); }
    /* Each fires every second time it is up, so over two turns there are as many even steps as cylinders. */
    const tops = best.map((x) => x.d).sort((a, b) => a - b), step = 720 / l.cylinders.length;
    assert.deepEqual(tops.map((d) => d - tops[0]), tops.map((_, n) => Math.floor(n / 2) * step), `${id}: ${tops}`);
    if (l.cylinders.length === 6) for (const row of [0, 1]) assert.deepEqual(best.filter((_, n) => l.cylinders[n].bank === row).map((x) => x.d).sort((a, b) => a - b), [0, 120, 240], id);
    if (l.cylinders.length === 4) assert.deepEqual(best.map((x) => x.d), [0, 180, 180, 0], id);
  }
});

check("the works stay inside the engine and touch nothing else, and the engines clear the towers, rails, radiator, turbos and gearbox", () => {
  const wrong = new Set();
  /* What each closed engine already rested against before it was opened. Nothing may be added to this. The rail runs into the solid end of a sideways engine. */
  const known = { f150: ["front-diff"], wrangler: ["front-diff", "front-links"], civic: ["frame", "front-half-shafts", "front-left-brake", "gearbox"], camry: ["frame", "front-half-shafts", "planetary"], mustang: ["gearbox", "sway-bar"] };
  for (const id of WITH_ENGINE) {
    rig.apply(stateFor(id), 0); rig.scene.updateMatrixWorld(true);
    const v = car(id), others = meshesOf(rig.cars[id].group).filter((o) => !["engine", "body"].includes(Scene.partOf(o)) && !o.userData.hose).map((o) => [Scene.partOf(o), obbOf(o)]), home = partGroup(id, "engine"), crank = rig.cars[id].engine.shaft.children.at(-1);
    for (const p of meshesOf(home).filter((o) => o !== crank).flatMap((o) => skinOf(o, 0.02))) {
      for (const [part, b] of others) if (!known[id].includes(part) && b.containsPoint(p)) wrong.add(`${id} touches ${part}`);
      /* No V comes up through the hood. Low down the outline is cut away over the wheels. */
      if (v.cylinders > 4 && p.y > v.tyreDiameterIn.value * 0.0254 + 0.06 && !insideOutline(rig.cars[id].outline.lower, p.x, p.y)) wrong.add(`${id} comes through the hood`);
    }
    const e = rig.cars[id].engine, l = e.layout, two = v.cylinders > 4, old = { side: v.cylinders === 8 ? 0.298 : two ? 0.268 : 0.12, top: two ? 0.337 : 0.385 };
    for (let d = 0; d < 360; d += 15) {
      crankTo(id, d); const back = home.matrixWorld.clone().invert(), p = new THREE.Vector3();
      const see = (geo, m, joins = []) => { const g = geo.getAttribute("position"); for (let i = 0; i < g.count; i++) {
        p.fromBufferAttribute(g, i).applyMatrix4(m); for (const [part, b] of others) if (!joins.includes(part) && b.containsPoint(p)) wrong.add(`${id} works touch ${part}`);
        p.applyMatrix4(back); if (Math.abs(p.z) > old.side || p.y > old.top || p.y < -0.168 || p.x < -l.long / 2 - 1e-6 || p.x > l.long / 2 + 0.065) wrong.add(`${id} works leave the engine at ${d}`);
      } };
      /* The crankshaft really does run into the gearbox. */ see(crank.geometry, crank.matrixWorld, ["gearbox", "planetary"]); for (const mesh of [e.pistons, e.rods]) for (let n = 0; n < mesh.count; n++) see(mesh.geometry, instance(mesh, n));
    }
    /* The rail beside a sideways engine meets only its solid end, never the hollow part. */
    if (!two) { const inv = home.matrixWorld.clone().invert(), box = new THREE.Box3(new THREE.Vector3(l.solid - l.long / 2, -0.18, -0.12), new THREE.Vector3(l.long / 2, 0.27, 0.12)); for (const o of meshesOf(partGroup(id, "frame"))) if (new THREE.Box3().setFromBufferAttribute(o.geometry.getAttribute("position")).applyMatrix4(inv.clone().multiply(o.matrixWorld)).intersectsBox(box)) wrong.add(`${id} rail in the open part`); }
  }
  assert.deepEqual([...wrong], []);
});

check("the crank turns at the engine's speed, stands still when the engine is off, and starts again without a jump", () => {
  const st = (engineRpm) => stateFor("camry", { solution: { ...stateFor("camry").solution, engineRpm } }), e = rig.cars.camry.engine, all = () => [...e.pistons.instanceMatrix.array, ...e.rods.instanceMatrix.array];
  rig.apply(st(2000), 0.05); const was = e.shaft.rotation.x, still = all(); for (let i = 0; i < 20; i++) rig.apply(st(0), 0.05); assert.equal(e.shaft.rotation.x, was); assert.deepEqual(all(), still);
  rig.apply(st(2000), 0.001); near(e.shaft.rotation.x - was, (2000 * Math.PI * 2 * 0.001) / 60 / Scene.SLOW_MOTION, 1e-9, "speed"); assert.ok(all().every((n, i) => Math.abs(n - still[i]) < 0.02) && all().some((n, i) => n !== still[i]));
});

check("the engine is one part that can be picked through its open side, lights whole, and the Model Y has none", () => {
  for (const id of WITH_ENGINE) {
    const c = rig.cars[id]; assert.equal(c.layered.filter((g) => g.userData.partId === "engine").length, 1); assert.match(c.parts.get("engine").job, /^Burns fuel to turn the crankshaft\./);
    rig.apply(stateFor(id, { layers: { ...ALL, body: false, frame: false, suspension: false, brakes: false, driveline: false } }), 0); rig.scene.updateMatrixWorld(true);
    const { engine: e } = c, way = new THREE.Vector3(...Scene.VIEWS["three-quarter"]).normalize(); let through = 0;
    for (let n = 0; n < e.pistons.count; n++) for (const up of [-0.01, 0.005, 0.02]) {
      const to = pointIn(instance(e.pistons, n), 0, up, 0), ray = new THREE.Raycaster(to.clone().addScaledVector(way, 4), way.clone().negate());
      const hit = ray.intersectObjects([partGroup(id, "engine")], true)[0]; if (hit?.object === e.pistons && rig.pick(ray)?.id === "engine") through++;
    }
    assert.ok(through >= 2, `${id}: a piston seen and picked ${through} times`);
    const plain = e.pistons.material; rig.apply(stateFor(id, { selectedId: "engine" }), 0); assert.notEqual(e.pistons.material, plain); rig.apply(stateFor(id), 0); assert.equal(e.pistons.material, plain);
  }
  assert.equal(rig.cars["model-y"].engine, null); assert.equal(partGroup("model-y", "engine"), null);
});

check("each motor is cut open: a still ring with copper windings, and a drum inside it that turns at the present speed", () => {
  for (const [id, parts] of [["model-y", ["front-motor", "rear-motor"]], ["camry", ["generator", "drive-motor"]]]) {
    rig.apply(stateFor(id), 0); rig.scene.updateMatrixWorld(true);
    for (const part of parts) {
      const own = meshesOf(partGroup(id, part)), copper = own.filter((o) => o.userData.windings), drum = own.filter((o) => o.userData.drum), shell = own.filter((o) => o.userData.motorCase); assert.deepEqual([copper.length, drum.length, shell.length], [1, 1, 1], part);
      const c = drum[0].getWorldPosition(new THREE.Vector3()), far = (o) => skinOf(o).map((p) => Math.hypot(p.x - c.x, p.y - c.y)), out = Math.max(...far(drum[0])), size = Math.max(...far(shell[0]));
      near(size, { "front-motor": 0.13, "rear-motor": 0.16, generator: 0.13, "drive-motor": 0.16 }[part], 0.001, `${part} outside size`); assert.ok(out < Math.min(...far(copper[0])) && Math.max(...far(copper[0])) < size, `${part}: drum, then copper, then case`);
      /* Down through the cut, the drum is the first thing met; it is open from the three-quarter view too. */
      const mid = boxOf(drum[0]).getCenter(new THREE.Vector3()), way = new THREE.Vector3(...Scene.VIEWS["three-quarter"]).setZ(0).normalize(), ray = new THREE.Raycaster(mid.clone().addScaledVector(way, 3), way.clone().negate());
      assert.equal(ray.intersectObjects([partGroup(id, part)], true)[0].object.userData.drum, true, part);
      const spun = rig.cars[id].spinners.find((s) => s.node === drum[0].parent), was = spun.node.rotation.z, still = copper[0].matrixWorld.toArray(), rpm = 1200; assert.equal(spun.key, part === "generator" ? "sunRpm" : "motorRpm");
      rig.apply(stateFor(id, { solution: { ...stateFor(id).solution, [spun.key]: rpm } }), 0.001); rig.scene.updateMatrixWorld(true);
      near(was - spun.node.rotation.z, (rpm * Math.PI * 2 * 0.001) / 60 / Scene.SLOW_MOTION, 1e-9, part); assert.deepEqual(copper[0].matrixWorld.toArray(), still);
    }
  }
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
  assert.equal(once, shapes.size, "every shape freed once, shared or not");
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
