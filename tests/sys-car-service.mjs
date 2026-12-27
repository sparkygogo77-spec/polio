#!/usr/bin/env node
/**
 * 🔧 VEHICLE-SPECIFIC SERVICE PROCEDURES (2023 BMW M340i G20) — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-car-service.mjs
 */
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import { BMW_M340I_2023_PACK } from "../src/systems/car-service/bmwM340i2023.ts";
import { evaluateZfFillTemp, nmToFtLb, validateVehicleProcedure } from "../src/systems/car-service/schema.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Vehicle-Specific Car Service — unit checks");

test("all three 2023 BMW M340i procedures pass strict chassis-locked schema validation with 0 errors", () => {
  const { vehicle, procedures } = BMW_M340I_2023_PACK;
  assert.equal(vehicle.chassisCode, "G20");
  assert.equal(vehicle.dipstickPresent, false);
  assert.equal(procedures.length, 3);
  for (const proc of procedures) {
    const errs = validateVehicleProcedure(vehicle, proc);
    assert.deepEqual(errs, [], `Unexpected errors in ${proc.id}: ${errs.join("; ")}`);
  }
});

test("cross-vehicle mismatch guard REJECTS attaching a BMW procedure to a different car/chassis", () => {
  const wrongCar = {
    ...BMW_M340I_2023_PACK.vehicle,
    vehicleId: "honda-2023-civic-si-fe1",
    make: "Honda",
    model: "Civic Si",
    chassisCode: "FE1",
  };
  const errs = validateVehicleProcedure(wrongCar, BMW_M340I_2023_PACK.procedures[0]);
  assert.ok(errs.some((e) => e.includes("CROSS_VEHICLE_MISMATCH")));
  assert.ok(errs.some((e) => e.includes("CHASSIS_MISMATCH")));
});

test("torque specs match exact B58 / ZF 8HP51 factory values (25 Nm oil, 23 Nm plugs, 10 Nm pan, 35 Nm fill)", () => {
  const oil = BMW_M340I_2023_PACK.procedures.find((p) => p.id === "m340i-oil-change");
  const plugs = BMW_M340I_2023_PACK.procedures.find((p) => p.id === "m340i-spark-plugs");
  const trans = BMW_M340I_2023_PACK.procedures.find((p) => p.id === "m340i-zf8-trans-fluid");

  assert.ok(oil.steps.some((s) => s.torque?.nm === 25));
  assert.ok(plugs.steps.some((s) => s.torque?.nm === 23 && s.tools.some((t) => /14 mm.*12-p/i.test(t))));
  assert.ok(trans.steps.some((s) => s.torque?.nm === 10));
  assert.ok(trans.steps.some((s) => s.torque?.nm === 35));
  // Golden rule: fill plug cracked before drain step!
  const fillCrackIdx = trans.steps.findIndex((s) => /FILL PLUG FIRST/i.test(s.title));
  const drainIdx = trans.steps.findIndex((s) => /Drain Old Fluid/i.test(s.title));
  assert.ok(fillCrackIdx >= 0 && drainIdx > fillCrackIdx, "Fill plug must be cracked before draining!");
  assert.equal(nmToFtLb(23), 17.0);
});

test("ZF 8HP51 live fluid-temperature window accurately flags cold / 30-40°C optimal / >50°C abort", () => {
  assert.equal(evaluateZfFillTemp(22).status, "too-cold");
  assert.equal(evaluateZfFillTemp(35).status, "optimal-fill");
  assert.equal(evaluateZfFillTemp(35).estimatedLevelErrorMl, 0);
  assert.equal(evaluateZfFillTemp(45).status, "warm-borderline");
  assert.equal(evaluateZfFillTemp(56).status, "too-hot-abort");
  assert.ok(evaluateZfFillTemp(56).estimatedLevelErrorMl < -300);
});

test("wrong powertrain, missing steps, blank tools and invalid torque cannot pass validation", () => {
  const {vehicle, procedures:[proc]} = BMW_M340I_2023_PACK;
  for (const patch of [{engineOrTransCode:"B58"}, {steps:null}, {steps:[null]},
    ...[NaN, null, 0, Infinity].map(nm => ({steps:[{...proc.steps[0], torque:{nm,ftLb:0}}]})),
    {steps:[{...proc.steps[0], tools:[" "]}]}])
    assert.ok(validateVehicleProcedure(vehicle, {...proc,...patch}).length);
});

test("all steps have bay meshes and covered fasteners have a clear camera view", () => {
  const src = readFileSync("src/systems/car-service/CarBay3DCanvas.tsx","utf8");
  for (const proc of BMW_M340I_2023_PACK.procedures)
    for (const step of proc.steps) assert.ok(src.includes('registerPart("' + step.highlightPartId + '"'));
  assert.match(src, /"underbody-trans": \{ pos: \[-/);
  assert.match(src, /m.visible = !\(id === "undertray-hatch" && activeId === "oil-drain-plug"\)/);
  assert.match(src, /activeId === "spark-plug-wells".*"ignition-coils"/);
});
console.log(`All ${passed} checks passed.`);
