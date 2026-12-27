#!/usr/bin/env node
/**
 * 🔧 VEHICLE-SPECIFIC SERVICE PROCEDURES (2023 BMW M340i + 2023 Ford Mustang GT) — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-car-service.mjs
 */
import {readFileSync} from "node:fs";
import * as THREE from "three";
import assert from "node:assert/strict";
import "./lib/ts-resolve.mjs"; // so plain `node tests/sys-car-service.mjs` works too
const { BMW_M340I_2023_PACK } = await import("../src/systems/car-service/bmwM340i2023.ts");
const { FORD_MUSTANG_GT_2023_PACK: FORD } = await import("../src/systems/car-service/fordMustangGt2023.ts");
const { VEHICLE_PACKS } = await import("../src/systems/car-service/vehiclePacks.ts");
const { bayLayoutFor } = await import("../src/systems/car-service/bayLayouts.ts");
const { CAMERA_FOV_DEG, easePose, isPieceVisible, orbitPosition, resolveStepFocus, validateCameraPresets } = await import("../src/systems/car-service/cameraPresets.ts");
const { evaluateFord10R80CheckTemp, evaluateZfFillTemp, findCrossVehicleLeaks, nmToFtLb, validateVehicleProcedure } = await import("../src/systems/car-service/schema.ts");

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

const allSteps = VEHICLE_PACKS.flatMap((pack) =>
  pack.procedures.flatMap((proc) => proc.steps.map((step) => ({ pack, proc, step, where: `${proc.id} step ${step.stepNumber}` }))));
const fordProc = (id) => FORD.procedures.find((p) => p.id === id);

test("both cars load and all six procedures pass the vehicle-locked schema", () => {
  assert.deepEqual(VEHICLE_PACKS, [BMW_M340I_2023_PACK, FORD]);
  assert.equal(FORD.procedures.length, 3);
  for (const { vehicle, procedures } of VEHICLE_PACKS)
    for (const proc of procedures) assert.deepEqual(validateVehicleProcedure(vehicle, proc), [], proc.id);
});

test("Mustang oil change: 10 qt, FL-500S, quarter-turn plug with no bolt torque or crush washer to fit", () => {
  const oil = fordProc("mustang-gt-oil-change");
  assert.equal(FORD.vehicle.dipstickPresent, true);
  assert.match(oil.partsAndFluids[0].quantity, /^10\.0 US qt/);
  assert.match(oil.partsAndFluids[1].oemSpec, /FL-500S/);
  const plug = oil.steps.filter((s) => s.highlightPartId === "coyote-drain-plug");
  assert.equal(plug.length, 2);
  for (const s of plug) {
    assert.equal(s.torque, undefined, "a twist-lock plug has no torque");
    assert.match(s.title, /quarter turn/i);
  }
  assert.doesNotMatch(JSON.stringify(oil), /M12|17 mm|25 Nm/);
});

test("Mustang plugs: 8 cylinders in two banks, right firing order, draft torque labelled", () => {
  assert.equal(FORD.vehicle.firingOrder.join("-"), "1-5-4-8-6-3-7-2");
  for (const [pack, n] of [[FORD, 8], [BMW_M340I_2023_PACK, 6]])
    assert.deepEqual([...pack.vehicle.firingOrder].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1));
  for (const part of ["coyote-coils", "coyote-plug-wells"]) {
    const pieces = bayLayoutFor(FORD.vehicle.vehicleId).filter((p) => p.id === part);
    assert.deepEqual(pieces.map((p) => p.callout), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Cyl ${n}`));
    pieces.forEach((p, i) => assert.ok(i < 4 ? p.pos[0] < 0 : p.pos[0] > 0, `${p.callout} on the wrong side`));
    for (const i of [1, 2, 3, 5, 6, 7]) assert.ok(pieces[i].pos[2] < pieces[i - 1].pos[2], "numbering must run front to back");
  }
  const torque = fordProc("mustang-gt-spark-plugs").steps.find((s) => s.torque?.nm === 15).torque;
  assert.match(torque.fastener, /draft/i);
});

test("10R80 check: hot, idling, on the stub dipstick, and the disputed plug torque is not presented as fact", () => {
  const trans = fordProc("mustang-gt-10r80-fluid-check");
  assert.equal(trans.fluidTempSim, "ford-10r80-hot-check");
  const last = trans.steps.at(-1);
  assert.equal(last.torque, undefined);
  assert.match(last.measurement.label, /disagree/i);
  for (const [c, status] of [[NaN, "too-cold"], [35, "too-cold"], [95.9, "too-cold"], [96, "optimal-check"], [101, "optimal-check"], [101.1, "too-hot"], [Infinity, "too-cold"]])
    assert.equal(evaluateFord10R80CheckTemp(c).status, status, String(c));
  // The same temperature must never be right for both gearboxes.
  for (let c = 10; c <= 130; c++)
    assert.ok(!(evaluateZfFillTemp(c).status === "optimal-fill" && evaluateFord10R80CheckTemp(c).status === "optimal-check"));
});

test("every unconfirmed torque says so and names the factory manual", () => {
  for (const { vehicle, procedures } of VEHICLE_PACKS)
    for (const p of procedures) {
      assert.equal(p.specVerifiedAgainstOemDoc, false);
      assert.match(p.verificationNote, /^Draft/);
      assert.match(p.verificationNote, vehicle === FORD.vehicle ? /WSM/ : /ISTA/);
    }
  for (const p of FORD.procedures)
    for (const s of p.steps) if (s.torque) assert.match(s.torque.sequenceNote, /WSM/);
});

test("zero spec leakage: no car's text, parts or ids appear in the other, and planted leaks are caught", () => {
  for (const pack of VEHICLE_PACKS) assert.deepEqual(findCrossVehicleLeaks(pack, VEHICLE_PACKS), []);
  const plant = (pack, text) => ({ ...pack, procedures: [{ ...pack.procedures[0], summary: text }] });
  for (const [pack, text] of [[FORD, "Fill with ZF fluid"], [FORD, "see the iDrive screen"], [BMW_M340I_2023_PACK, "use an FL-500S"], [BMW_M340I_2023_PACK, "10R80 stub"]]) {
    const bad = plant(pack, text);
    assert.ok(findCrossVehicleLeaks(bad, VEHICLE_PACKS.map((p) => (p === pack ? bad : p))).some((e) => e.startsWith("SPEC_LEAK")), text);
  }
  const partIds = VEHICLE_PACKS.map((p) => new Set(bayLayoutFor(p.vehicle.vehicleId).map((x) => x.id)));
  for (const id of partIds[0]) assert.equal(partIds[1].has(id), false, `shared 3D part ${id}`);
  for (const a of VEHICLE_PACKS) for (const b of VEHICLE_PACKS) if (a !== b)
    for (const proc of a.procedures) {
      assert.ok(validateVehicleProcedure(b.vehicle, proc).length >= 3);
      for (const s of proc.steps) assert.equal(resolveStepFocus(b.vehicle.vehicleId, proc.id, s.stepNumber, s.highlightPartId), null);
    }
  const swapped = { ...fordProc("mustang-gt-10r80-fluid-check"), fluidTempSim: "zf-8hp51-fill" };
  assert.ok(validateVehicleProcedure(FORD.vehicle, swapped).some((e) => e.startsWith("TEMP_SIM_MISMATCH")));
  assert.deepEqual(bayLayoutFor("unknown-car"), []);
  assert.deepEqual(bayLayoutFor("constructor"), []);
});

test("every step of both cars has a valid camera preset", () => {
  for (const pack of VEHICLE_PACKS) assert.deepEqual(validateCameraPresets(pack), []);
});

test("every step's camera really sees every ringed part: in frame, nothing in the way", () => {
  const problems = [];
  for (const { pack, step, proc, where } of allSteps) {
    const focus = resolveStepFocus(pack.vehicle.vehicleId, proc.id, step.stepNumber, step.highlightPartId);
    const meshes = bayLayoutFor(pack.vehicle.vehicleId)
      .filter((p) => isPieceVisible(p, step.highlightPartId, focus.preset))
      .map((p) => {
        const mesh = new THREE.Mesh(p.shape === "box" ? new THREE.BoxGeometry(...p.size) : new THREE.CylinderGeometry(...p.size));
        mesh.position.set(...p.pos);
        if (p.rot) mesh.rotation.set(...p.rot);
        mesh.name = p.id;
        mesh.updateMatrixWorld();
        return mesh;
      });
    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1.6, 0.1, 100);
    const { azimuth, elevation, distance } = focus.preset;
    camera.position.set(...orbitPosition({ look: focus.look, azimuth, elevation, distance }));
    camera.lookAt(...focus.look);
    camera.updateMatrixWorld();
    for (const c of focus.callouts) {
      const at = new THREE.Vector3(...c.at);
      const hit = new THREE.Raycaster(camera.position, at.clone().sub(camera.position).normalize()).intersectObjects(meshes)[0];
      if (hit?.object.name !== step.highlightPartId) problems.push(`${where}: ${c.label} hidden behind ${hit?.object.name}`);
      const ndc = at.project(camera);
      if (Math.abs(ndc.x) > 0.9 || Math.abs(ndc.y) > 0.85) problems.push(`${where}: ${c.label} out of frame (${ndc.x.toFixed(2)}, ${ndc.y.toFixed(2)})`);
    }
  }
  assert.deepEqual(problems, []);
});

test("camera easing: same at 60 and 144 Hz, short way round, safe with bad time steps", () => {
  const from = { look: [0, 0, 0], azimuth: 170, elevation: 40, distance: 6 };
  const to = { look: [1, 2, 3], azimuth: -170, elevation: -40, distance: 4 };
  const run = (hz) => { let p = from; for (let i = 0; i < hz; i++) p = easePose(p, to, 1 / hz); return p; };
  assert.ok(Math.abs(run(60).elevation - run(144).elevation) < 1e-6);
  assert.ok(easePose(from, to, 0.05).azimuth > 170, "must turn through 180, not back through 0");
  assert.ok(Math.abs(run(600).distance - 4) < 0.1);
  for (const dt of [NaN, -1, 0]) assert.deepEqual(easePose(from, to, dt), from);
});

test("the car picker resets the bay per car and hands the canvas only that car's data", () => {
  const ui = readFileSync("src/systems/car-service/CarServiceSystem.tsx", "utf8");
  const canvas = readFileSync("src/systems/car-service/CarBay3DCanvas.tsx", "utf8");
  assert.match(ui, /<VehicleBay key=\{pack\.vehicle\.vehicleId\}/);
  assert.match(ui, /vehicleId=\{pack\.vehicle\.vehicleId\}/);
  assert.match(canvas, /bayLayoutFor\(vehicleId\)/);
  assert.doesNotMatch(ui + canvas, /BMW|Mustang GT|b58-|coyote-/, "shared screens must not name one car");
});
console.log(`All ${passed} checks passed.`);
