#!/usr/bin/env node
/**
 * Circuits & Radio Waves 3D (`/circuits`): solver, fields, scene, page and paper.
 * Answers are held against textbook formulas written out here, never against the solver itself.
 *
 *   node tests/circuits-learning.mjs
 *
 * Covers: src/features/circuits/**, src/features/research/reports/electronicCircuitsRf.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

import * as S from "../src/features/circuits/data/solver.ts";
import * as F from "../src/features/circuits/data/fields.ts";
import * as P from "../src/features/circuits/data/presets.ts";
import * as LabM from "../src/features/circuits/data/lab.ts";
import { formatSI, formatTimes } from "../src/features/circuits/data/units.ts";
import { createCircuitsRig } from "../src/features/circuits/scene.ts";
import { ELECTRONIC_CIRCUITS_REPORT } from "../src/features/research/reports/electronicCircuitsRf.ts";
import { readDoc } from "../src/features/research/format.ts";

const DIR = join(dirname(dirname(fileURLToPath(import.meta.url))), "src", "features", "circuits");
const read = (...p) => readFileSync(join(DIR, ...p), "utf8");
const code = (...p) => read(...p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

let passed = 0, failed = 0;
const check = (name, fn) => {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (err) { failed++; console.error(` FAIL  ${name}\n       ${err?.message ?? err}`); }
};
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, want ${want} ± ${tol}`);
const must = (r) => { assert.ok(r.ok, r.error); return r.value; };
const refused = (r, codeName) => { assert.equal(r.ok, false, "should have been refused"); assert.equal(r.code, codeName, r.error); assert.ok(r.error.length > 10); };

const C = 299792458;
const divider = (v, r1, r2) => [
  { id: "V", kind: "V", a: "in", b: "0", value: v },
  { id: "R1", kind: "R", a: "in", b: "mid", value: r1 },
  { id: "R2", kind: "R", a: "mid", b: "0", value: r2 },
];
const tank = (l, c, v) => [
  { id: "C", kind: "C", a: "t", b: "0", value: c, initial: v },
  { id: "L", kind: "L", a: "t", b: "0", value: l },
];
const rc = (v, r, c, v0 = 0) => [
  { id: "V", kind: "V", a: "in", b: "0", value: v },
  { id: "R", kind: "R", a: "in", b: "cap", value: r },
  { id: "C", kind: "C", a: "cap", b: "0", value: c, initial: v0 },
];

console.log("\nCircuits & Radio Waves 3D\n");

/* ---------------- Solver ---------------- */
check("9 V across 1k + 2k gives 6 V and 3 mA, and the battery reads minus 3 mA", () => {
  const s = must(S.solveDC(divider(9, 1000, 2000)));
  near(s.voltages.mid, 6, 1e-9, "middle");
  near(s.currents.R1, 0.003, 1e-12, "R1");
  near(s.currents.V, -0.003, 1e-12, "battery");
  near(S.dividerOutput(9, 1000, 2000), 6, 1e-12, "helper");
});

check("A bridge with no series or parallel shortcut matches its hand-solved answer", () => {
  /* Balanced bridge: 100/200 against 300/600, so no current crosses, whatever the bridge resistor is. */
  const s = must(S.solveDC([
    { id: "V", kind: "V", a: "top", b: "0", value: 12 },
    { id: "A", kind: "R", a: "top", b: "l", value: 100 }, { id: "B", kind: "R", a: "l", b: "0", value: 200 },
    { id: "D", kind: "R", a: "top", b: "r", value: 300 }, { id: "E", kind: "R", a: "r", b: "0", value: 600 },
    { id: "X", kind: "R", a: "l", b: "r", value: 47 },
  ]));
  near(s.voltages.l, 8, 1e-9, "left");
  near(s.voltages.r, 8, 1e-9, "right");
  near(s.currents.X, 0, 1e-12, "bridge");
});

check("DC treats a coil as wire and a capacitor as a gap", () => {
  const s = must(S.solveDC([
    { id: "V", kind: "V", a: "in", b: "0", value: 10 }, { id: "R", kind: "R", a: "in", b: "x", value: 5 },
    { id: "L", kind: "L", a: "x", b: "0", value: 1 }, { id: "C", kind: "C", a: "x", b: "0", value: 1e-6 },
  ]));
  near(s.currents.L, 2, 1e-9, "coil");
  assert.equal(s.currents.C, 0);
});

check("Partial pivoting solves a system whose first pivot is zero or tiny", () => {
  const x = must(S.solveLinear([[0, 2], [3, 1]], [4, 5]));
  near(x[0], 1, 1e-12, "x"); near(x[1], 2, 1e-12, "y");
  const y = must(S.solveLinear([[1e-20, 1], [1, 1]], [1, 2]));
  near(y[0], 1, 1e-9, "x"); near(y[1], 1, 1e-9, "y");
  refused(S.solveLinear([[1, 2], [2, 4]], [1, 2]), "singular");
  refused(S.solveLinear([[NaN]], [1]), "bad-input");
});

check("RC reaches 63.2% after one time constant, follows the whole curve, and discharges the same way", () => {
  const r = 10_000, c = 100e-6, tau = r * c;
  near(S.rcTimeConstant(r, c), 1, 1e-12, "tau");
  const up = must(S.createSim(rc(9, r, c), tau / 200));
  must(S.advanceSim(up, tau));
  near(up.voltages.cap / 9, 0.6321205588, 0.6321205588 * 0.005, "one tau");
  must(S.advanceSim(up, 2 * tau));
  near(up.voltages.cap / 9, 1 - Math.exp(-3), 1e-4, "three tau");
  const down = must(S.createSim(rc(0, r, c, 9), tau / 200));
  must(S.advanceSim(down, tau));
  near(down.voltages.cap / 9, Math.exp(-1), 1e-4, "discharge");
  assert.ok(down.currents.R < 0, "discharge current runs backwards");
});

check("A coil through a resistor follows 1 - exp(-t R / L)", () => {
  const sim = must(S.createSim([
    { id: "V", kind: "V", a: "in", b: "0", value: 5 }, { id: "R", kind: "R", a: "in", b: "x", value: 10 },
    { id: "L", kind: "L", a: "x", b: "0", value: 0.1 },
  ], 0.01 / 200));
  assert.equal(sim.currents.L, 0);
  near(sim.voltages.x, 5, 1e-9, "all of the voltage at first");
  must(S.advanceSim(sim, 0.01));
  near(sim.currents.L, 0.5 * (1 - Math.exp(-1)), 1e-4, "one L/R");
});

check("An ideal LC tank keeps its energy within 0.1% over 20 cycles and its period within 0.5%", () => {
  const l = 250e-6, c = 100e-12, period = 2 * Math.PI * Math.sqrt(l * c);
  near(S.resonantFrequency(l, c), 1 / period, 1e-3, "helper");
  const sim = must(S.createSim(tank(l, c, 5), period / 400));
  const start = 0.5 * c * 25;
  let last = sim.voltages.t, lastAt = 0, worst = 0;
  const rises = [];
  for (let k = 0; k < 400 * 20 + 40; k++) {
    must(S.advanceSim(sim, sim.step));
    const energy = 0.5 * c * sim.voltages.t ** 2 + 0.5 * l * sim.currents.L ** 2;
    worst = Math.max(worst, Math.abs(energy / start - 1));
    if (last < 0 && sim.voltages.t >= 0) rises.push(lastAt + (sim.time - lastAt) * (-last / (sim.voltages.t - last)));
    last = sim.voltages.t; lastAt = sim.time;
  }
  assert.ok(worst < 0.001, `energy strayed by ${worst}`);
  assert.equal(rises.length, 20);
  const measured = (rises.at(-1) - rises[0]) / (rises.length - 1);
  near(measured, period, period * 0.005, "period");
  /* A quarter turn in, the coil holds everything: I = V sqrt(C / L). */
  const q = must(S.createSim(tank(l, c, 5), period / 400));
  must(S.advanceSim(q, period / 4));
  near(Math.abs(q.currents.L), 5 * Math.sqrt(c / l), 5 * Math.sqrt(c / l) * 1e-3, "peak current");
});

check("Kirchhoff residuals stay under 1e-9 in every circuit, all the way through", () => {
  const all = [
    [divider(9, 1000, 2000), 0.01], [rc(9, 10_000, 1e-4), 0.005], [tank(250e-6, 100e-12, 5), 2.5e-9],
    [[...rc(9, 100, 1e-6), { id: "L", kind: "L", a: "cap", b: "y", value: 1e-3 }, { id: "R2", kind: "R", a: "y", b: "0", value: 50 }], 1e-6],
  ];
  for (const [parts, h] of all) {
    const sim = must(S.createSim(parts, h));
    for (let k = 0; k < 500; k++) {
      /* Joint sums and loop sums taken here by hand as well, from the raw answers. */
      const sums = {};
      for (const p of parts) { sums[p.a] = (sums[p.a] ?? 0) + sim.currents[p.id]; sums[p.b] = (sums[p.b] ?? 0) - sim.currents[p.id]; }
      for (const n in sums) assert.ok(Math.abs(sums[n]) < 1e-9, `KCL at ${n}: ${sums[n]}`);
      for (const p of parts) near(sim.own[p.id], sim.voltages[p.a] - sim.voltages[p.b], 1e-9, `${p.id} own law`);
      assert.ok(S.kclResidual(parts, sim.currents) < 1e-9);
      assert.ok(S.kvlResidual(sim) < 1e-9);
      must(S.advanceSim(sim, h));
    }
    assert.ok(sim.loops.length > 0, "a circuit has a loop to check");
  }
  assert.ok(S.kclResidual(divider(9, 1, 1), { V: 0, R1: 1, R2: 0.5 }) >= 0.5, "a broken answer shows up");
});

check("One large step equals many small ones", () => {
  const h = 1 / 200;
  const once = must(S.createSim(rc(9, 10_000, 1e-4), h));
  const many = must(S.createSim(rc(9, 10_000, 1e-4), h));
  assert.equal(must(S.advanceSim(once, 1.5)), 300);
  for (let k = 0; k < 1000; k++) must(S.advanceSim(many, 0.0015));
  assert.equal(many.index, once.index);
  near(many.voltages.cap, once.voltages.cap, 1e-12, "volts");
  assert.equal(must(S.advanceSim(once, h / 3)), 0, "less than a sub-step waits");
  near(once.pending, h / 3, 1e-9, "and is kept");
});

check("Singular and floating circuits are refused with a reason", () => {
  refused(S.solveDC([{ id: "A", kind: "V", a: "x", b: "0", value: 5 }, { id: "B", kind: "V", a: "x", b: "0", value: 9 }]), "singular");
  refused(S.solveDC(tank(1e-3, 1e-9, 0).concat({ id: "V", kind: "V", a: "t", b: "0", value: 1 })), "singular");
  refused(S.solveDC([...divider(9, 1, 1), { id: "Z", kind: "R", a: "p", b: "q", value: 5 }]), "floating");
  refused(S.solveDC([{ id: "R", kind: "R", a: "p", b: "q", value: 5 }]), "floating");
  refused(S.solveDC([{ id: "V", kind: "V", a: "x", b: "0", value: 5 }, { id: "C", kind: "C", a: "x", b: "y", value: 1e-6 }]), "floating");
  refused(S.createSim([{ id: "V", kind: "V", a: "x", b: "0", value: 5 }, { id: "C", kind: "C", a: "x", b: "0", value: 1e-6 }], 1e-3), "singular");
});

check("NaN, infinite, zero and negative values are refused", () => {
  for (const bad of [NaN, Infinity, -Infinity, 0, -5]) refused(S.solveDC(divider(9, bad, 1000)), "bad-input");
  refused(S.solveDC(divider(NaN, 1, 1)), "bad-input");
  refused(S.solveDC([]), "bad-input");
  refused(S.createSim(tank(1e-3, 1e-9, NaN), 1e-9), "bad-input");
  for (const h of [0, -1, NaN]) refused(S.createSim(tank(1e-3, 1e-9, 1), h), "bad-input");
  const sim = must(S.createSim(tank(1e-3, 1e-9, 1), 1e-8));
  for (const dt of [NaN, -1, Infinity]) refused(S.advanceSim(sim, dt), "bad-input");
  for (const v of [S.dividerOutput(9, 0, 1), S.rcTimeConstant(NaN, 1), S.resonantFrequency(-1, 1), S.wavelength(0), S.halfWaveLength(Infinity), S.copperDriftSpeed(1, 0)]) assert.equal(v, null);
});

check("Wavelength, half-wave length and copper drift match their formulas", () => {
  near(S.halfWaveLength(100e6), 1.499, 0.0005, "100 MHz half-wave");
  near(S.wavelength(1e6), C / 1e6, 1e-9, "1 MHz");
  near(S.copperDriftSpeed(1, 1e-6) * 1000, 0.07, 0.01, "mm/s for 1 A in 1 mm²");
  /* OpenStax University Physics 2, example 9.3: 20 A in 12-gauge wire, 4.54e-4 m/s. */
  near(S.copperDriftSpeed(20, Math.PI * (2.053e-3 / 2) ** 2), 4.54e-4, 0.03e-4, "textbook example");
});

/* ---------------- Fields ---------------- */
check("E and B are at right angles, E x B points outward and |E| / |B| = c", () => {
  const src = { frequencyHz: 100e6, currentA: 2 }, f = F.createFieldSample();
  let seen = 0;
  for (let k = 0; k < 400; k++) {
    const p = new THREE.Vector3(Math.sin(k * 1.7), Math.cos(k * 2.3) * 0.9, Math.cos(k * 0.9)).multiplyScalar(5 + (k % 40));
    F.sampleDipoleField(src, p.x, p.y, p.z, k * 1.3e-9, f);
    const e = new THREE.Vector3(...f.e), b = new THREE.Vector3(...f.b);
    if (e.length() < 1e-6) continue;
    seen++;
    const r = p.clone().normalize();
    near(e.clone().normalize().dot(b.clone().normalize()), 0, 1e-9, "E.B");
    near(e.clone().normalize().dot(r), 0, 1e-9, "E along travel");
    near(e.clone().cross(b).normalize().dot(r), 1, 1e-9, "E x B outward");
    near(e.length() / b.length() / C, 1, 1e-9, "ratio");
  }
  assert.ok(seen > 300);
});

check("The pattern, the 1/r fall and the size follow the half-wave dipole formula", () => {
  for (const deg of [10, 30, 45, 60, 90, 135]) {
    const th = (deg * Math.PI) / 180;
    near(F.dipolePattern(th), Math.cos((Math.PI / 2) * Math.cos(th)) / Math.sin(th), 1e-12, `${deg} degrees`);
  }
  near(F.dipolePattern(Math.PI / 2), 1, 1e-12, "broadside");
  const src = { frequencyHz: 1e8, currentA: 1 };
  near(F.peakFieldAt(src, 1000, Math.PI / 2), 0.05996, 1e-5, "60 I / r at 1 km");
  near(F.peakFieldAt(src, 200, 1) / F.peakFieldAt(src, 400, 1), 2, 1e-12, "half at twice as far");
});

check("There is no field on the antenna's axis, at its centre, or for junk input", () => {
  const src = { frequencyHz: 1e8, currentA: 1 }, f = F.createFieldSample();
  for (const [x, y, z, t, s] of [[0, 50, 0, 1e-9, src], [0, -50, 0, 1e-9, src], [0, 0, 0, 0, src], [NaN, 1, 1, 0, src], [9, 1, 1, NaN, src], [9, 1, 1, 0, { ...src, frequencyHz: 0 }]]) {
    F.sampleDipoleField(s, x, y, z, t, f);
    assert.deepEqual([...f.e, ...f.b].map(Math.abs), [0, 0, 0, 0, 0, 0]);
  }
  for (const th of [0, Math.PI, 1e-9, NaN]) assert.equal(F.dipolePattern(th), 0);
  assert.ok(F.dipolePattern(1e-3) < 1e-3, "and it closes in smoothly");
});

check("The wave moves outward at the speed of light", () => {
  const src = { frequencyHz: 1e8, currentA: 1 }, a = F.createFieldSample(), b = F.createFieldSample();
  F.sampleDipoleField(src, 30, 0, 0, 2e-9, a);
  F.sampleDipoleField(src, 31, 0, 0, 2e-9 + 1 / C, b);
  near(b.eSigned * 31, a.eSigned * 30, Math.abs(a.eSigned * 30) * 1e-6, "same crest, one metre on");
});

/* ---------------- Presets and the running lab ---------------- */
check("Four presets, each with values, a lesson, and a paper section that exists", () => {
  assert.deepEqual(P.CIRCUIT_PRESETS.map((p) => p.id), ["divider", "rc", "lc", "dipole"]);
  const sections = new Set(ELECTRONIC_CIRCUITS_REPORT.sections.map((s) => s.id));
  for (const p of P.CIRCUIT_PRESETS) {
    assert.ok(p.lesson.length > 20 && p.lookAt.length > 20 && p.params.length >= 2, p.id);
    assert.ok(sections.has(p.paperSection), p.paperSection);
    for (const s of p.params) {
      assert.ok(s.min < s.initial && s.initial < s.max, `${p.id}.${s.id}`);
      assert.equal(P.clampParam(s, NaN), s.initial);
      assert.equal(P.clampParam(s, 1e99), s.max);
      near(P.fromNotch(s, P.toNotch(s, s.initial)) / s.initial, 1, 0.02, `${p.id}.${s.id} slider round trip`);
    }
  }
  assert.equal(P.getPreset("toString").id, "divider");
});

check("Every preset solves at the ends of every slider", () => {
  for (const p of P.CIRCUIT_PRESETS) {
    for (let mask = 0; mask < 2 ** p.params.length; mask++) {
      const lab = LabM.createLab(p.id);
      p.params.forEach((s, i) => LabM.setLabParam(lab, s.id, mask & (1 << i) ? s.max : s.min));
      for (let k = 0; k < 3; k++) LabM.advanceLab(lab, 1 / 60);
      const r = LabM.readLab(lab, 100, 50);
      assert.equal(r.error, null, `${p.id} ${mask}: ${r.error}`);
      assert.ok([...r.voltages, ...r.currents, ...r.energies].every((v) => Number.isFinite(v.value)));
      assert.ok(r.kcl < 1e-9 && r.kvl < 1e-9, `${p.id} ${mask}: ${r.kcl} ${r.kvl}`);
      assert.ok(!r.trace.join().includes("NaN"));
    }
  }
});

check("Slow frames and fast frames show the same experiment", () => {
  for (const id of ["rc", "lc"]) {
    const slow = LabM.createLab(id), fast = LabM.createLab(id);
    for (let k = 0; k < 10; k++) LabM.advanceLab(slow, 0.2);
    for (let k = 0; k < 200; k++) LabM.advanceLab(fast, 0.01);
    const a = LabM.readLab(slow, 1, 1).voltages[0].value, b = LabM.readLab(fast, 1, 1).voltages[0].value;
    const x = Object.values(slow.sim.voltages), y = Object.values(fast.sim.voltages);
    assert.ok(Math.abs(slow.sim.index - fast.sim.index) <= 1, id);
    x.forEach((v, k) => near(v, y[k], 0.1, `${id} node ${k}`));
    assert.ok(Number.isFinite(a) && Number.isFinite(b));
  }
});

check("Discharge starts from the charge that is there, and changing a value does not jump it", () => {
  const lab = LabM.createLab("rc");
  for (let k = 0; k < 20; k++) LabM.advanceLab(lab, 0.1);
  const before = lab.sim.voltages.cap;
  near(before, 9 * (1 - Math.exp(-2)), 0.01, "two time constants");
  LabM.setLabCharging(lab, false);
  near(lab.sim.voltages.cap, before, 1e-9, "at the switch");
  LabM.setLabParam(lab, "r", 20_000);
  near(lab.sim.voltages.cap, before, 1e-9, "after a new resistor");
  for (let k = 0; k < 20; k++) LabM.advanceLab(lab, 0.1);
  near(lab.sim.voltages.cap, before * Math.exp(-1), 0.01, "one new time constant");
  LabM.resetLab(lab);
  near(lab.sim.voltages.cap, 0, 1e-12, "reset empties it");
  assert.equal(lab.charging, true);
});

check("Meter readings use the right unit prefix", () => {
  assert.equal(formatSI(0.003, "A"), "3.00 mA");
  assert.equal(formatSI(0.99996, "A"), "1.00 A");
  assert.equal(formatSI(-12.34, "V"), "−12.3 V");
  assert.equal(formatSI(1.0066e6, "Hz", 4), "1.007 MHz");
  assert.equal(formatSI(0, "V"), "0.00 V");
  assert.equal(formatSI(NaN, "V"), "– V");
});

/* ---------------- Scene ---------------- */
const beadXs = (rig, id) => {
  const mesh = rig.circuits[id].beads, m = new THREE.Matrix4(), at = new THREE.Vector3();
  return Array.from({ length: mesh.count }, (_, k) => { mesh.getMatrixAt(k, m); return at.setFromMatrixPosition(m).clone(); });
};

check("The scene builds with no browser and shows only the chosen experiment", () => {
  assert.equal(typeof document, "undefined");
  const rig = createCircuitsRig();
  for (const p of P.CIRCUIT_PRESETS) {
    rig.apply(LabM.createLab(p.id).bench, 1 / 60);
    for (const id in rig.circuits) assert.equal(rig.circuits[id].group.visible, id === p.id);
    assert.equal(rig.dipole.group.visible, p.id === "dipole");
  }
  rig.dispose();
});

check("Beads follow the current, reverse for electrons, and stop when nothing flows", () => {
  const rig = createCircuitsRig(), lab = LabM.createLab("divider");
  rig.apply(lab.bench, 0);
  const a = beadXs(rig, "divider");
  rig.apply(lab.bench, 0.05);
  const b = beadXs(rig, "divider");
  /* A bead partway along the first wire, which runs away from the battery toward R1. */
  const k = 1, forward = b[k].clone().sub(a[k]);
  assert.ok(forward.length() > 0.01, "beads move");
  lab.bench.electrons = true;
  rig.apply(lab.bench, 0.05);
  const c = beadXs(rig, "divider");
  near(c[k].distanceTo(a[k]), 0, 1e-6, "electrons run the same path backwards");
  rig.apply(lab.bench, 0);
  near(beadXs(rig, "divider")[k].distanceTo(c[k]), 0, 1e-9, "paused");
  /* Ten times the resistance, a tenth of the current, a tenth of the speed. */
  lab.bench.electrons = false;
  const w = rig.circuits.divider.wires[0];
  const move = (dt) => { const from = w.offset; rig.apply(lab.bench, dt); return w.offset - from; };
  w.offset = 0; const full = move(0.05);
  LabM.setLabParam(lab, "r1", 10_000); LabM.setLabParam(lab, "r2", 20_000);
  w.offset = 0; near(move(0.05) / full, 0.1, 1e-6, "speed follows current");
  rig.dispose();
});

check("Conventional current leaves the battery's + end", () => {
  const rig = createCircuitsRig(), lab = LabM.createLab("divider");
  const w = rig.circuits.divider.wires[0];
  assert.equal(w.node, "in");
  assert.ok(w.points[0].x < 0, "the first wire starts at the battery");
  rig.apply(lab.bench, 0.05);
  assert.ok(w.offset > 0 && w.offset < 0.2, "and beads move away from it");
  rig.dispose();
});

check("Energy bars trade places in the tank", () => {
  const rig = createCircuitsRig(), lab = LabM.createLab("lc"), bars = rig.circuits.lc.bars;
  rig.apply(lab.bench, 0);
  assert.ok(bars.C1.scale.y > 1.4 && bars.L1.scale.y < 0.01, "all in the capacitor at first");
  /* A quarter turn is a quarter of 2.5 s on screen. */
  for (let k = 0; k < 5; k++) LabM.advanceLab(lab, 0.125);
  rig.apply(lab.bench, 0);
  assert.ok(bars.L1.scale.y > 1.4 && bars.C1.scale.y < 0.01, "then all in the coil");
  rig.dispose();
});

check("Antenna arrows point along the solved fields and shrink with distance", () => {
  const rig = createCircuitsRig(), lab = LabM.createLab("dipole");
  LabM.advanceLab(lab, 0.2);
  rig.apply(lab.bench, 0);
  const m = new THREE.Matrix4(), up = (mesh, k) => { mesh.getMatrixAt(k, m); return new THREE.Vector3(0, 1, 0).applyMatrix4(m).sub(new THREE.Vector3().setFromMatrixPosition(m)); };
  let seen = 0, inner = 0, outer = 0;
  for (let k = 0; k < rig.dipole.e.count; k++) {
    const e = up(rig.dipole.e, k), b = up(rig.dipole.b, k);
    const at = new THREE.Vector3().fromArray(rig.dipole.spots, k * 3);
    assert.ok(at.length() > 0.999, "no arrow in the near field");
    if (at.length() < 1.6) inner = Math.max(inner, e.length());
    if (at.length() > 2.9) outer = Math.max(outer, e.length());
    if (e.length() < 0.05 || b.length() < 0.05) continue;
    seen++;
    near(e.length() / b.length(), 1, 1e-4, "same drawn length");
    near(e.clone().cross(b).normalize().dot(at.normalize()), 1, 1e-4, "outward");
  }
  assert.ok(seen > 100 && outer < inner * 0.65, `${seen} arrows, ${inner} then ${outer}`);
  rig.dispose();
});

check("Parts can be picked, hidden ones cannot", () => {
  const rig = createCircuitsRig(), ray = new THREE.Raycaster();
  const down = (x, z) => { rig.scene.updateMatrixWorld(true); ray.set(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0)); return rig.pick(ray); };
  rig.apply(LabM.createLab("divider").bench, 0);
  assert.equal(down(0, -1.8), "R1");
  assert.equal(down(3, 0.02), "R2");
  assert.equal(down(-3, 0), "V1");
  assert.equal(down(0, 1.8), "node:0");
  assert.equal(down(0, 0), null, "bare bench");
  rig.apply(LabM.createLab("lc").bench, 0);
  assert.equal(down(3, 0), "L1", "not the hidden R2 in the same place");
  assert.equal(down(0, -1.8), "node:tank", "not the hidden R1");
  rig.apply(LabM.createLab("dipole").bench, 0);
  assert.equal(down(3, 0), null, "no circuit parts behind the antenna");
  assert.equal(down(0, 0), "antenna");
  rig.dispose();
});

check("Dispose frees everything once and is safe twice", () => {
  const rig = createCircuitsRig(), count = new Map();
  rig.scene.traverse((o) => {
    for (const r of [o.geometry, ...[o.material ?? []].flat()]) {
      if (!r || count.has(r)) continue;
      count.set(r, 0);
      r.addEventListener("dispose", () => count.set(r, count.get(r) + 1));
    }
  });
  assert.ok(count.size > 10);
  rig.dispose();
  rig.dispose();
  for (const [r, times] of count) assert.equal(times, 1, `${r.type} freed ${times} times`);
});

check("How far the clock is slowed reads as words, never as an exponent", () => {
  assert.equal(formatTimes(2.5e8), "250 million times");
  assert.equal(formatTimes(2.5e6), "2.5 million times");
  assert.equal(formatTimes(1e3), "1 thousand times");
  assert.equal(formatTimes(9.996e8), "1 billion times");
  assert.equal(formatTimes(1e15), "1 quadrillion times");
  assert.equal(formatTimes(40), "40 times");
  for (let p = 3; p <= 15; p += 0.05) {
    const n = 10 ** p, text = formatTimes(n);
    const m = /^(\d{1,3}(?:\.\d)?) (thousand|million|billion|trillion|quadrillion) times$/.exec(text);
    assert.ok(m, `${n} reads "${text}"`);
    const back = Number(m[1]) * { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, quadrillion: 1e15 }[m[2]];
    near(back / n, 1, 0.051, text);
  }
});

/* ---------------- Source rules ---------------- */
check("Data files never touch the browser, React or Three.js", () => {
  for (const f of ["solver.ts", "fields.ts", "presets.ts", "lab.ts", "units.ts"]) {
    const src = code("data", f);
    assert.doesNotMatch(src, /\b(window|document|localStorage|requestAnimationFrame)\b/, f);
    assert.doesNotMatch(src, /from\s+["'](react|three)/, f);
  }
});

check("No canvas creation, no page reload, no wheel or key listener on the window", () => {
  for (const src of [code("scene.ts"), code("CircuitsPage.tsx"), code("index.ts")]) {
    assert.doesNotMatch(src, /createElement\(\s*["']canvas|OffscreenCanvas|CanvasTexture/);
    assert.doesNotMatch(src, /location\.reload/);
    assert.doesNotMatch(src, /window\.addEventListener/);
  }
  const page = code("CircuitsPage.tsx");
  assert.match(page, /Restart 3D view/);
  assert.match(page, /openFloatPaper\(CIRCUITS_REPORT_ID/);
  assert.match(page, /openPage\("\/learn"/);
  assert.match(page, /Beads are sped up/);
  assert.equal((page.match(/overflow-y-auto/g) ?? []).length, (page.match(/<aside[^>]*onWheel=\{stopWheel\}/g) ?? []).length, "each scrolling panel keeps its wheel");
});

check("A narrow page opens with its controls only when at least 260 px of bench is left beside them", () => {
  const page = code("CircuitsPage.tsx");
  assert.match(page, /const MIN_BENCH = 260;/);
  /* Measured from the laid-out row, so the panel's width is written in one place only. */
  assert.match(page, /row\.offsetLeft \+ row\.offsetWidth - gap\.offsetLeft/);
  assert.match(page, /setOpen\(\{ controls: bench >= MIN_BENCH, readings: false \}\)/);
});

check("The stage skips no-op resizes, redraws after a real one, and lets go of the graphics card", () => {
  const src = code("scene.ts");
  const resize = src.slice(src.indexOf("private resize()"), src.indexOf("private pickAt"));
  assert.match(resize, /w === this\.lastW && h === this\.lastH && dpr === this\.lastDpr\) return/);
  assert.match(resize, /setSize\(w, h, false\);\s*if \(!this\.contextLost\) this\.renderer\.render/);
  assert.match(src, /if \(this\.disposed \|\| this\.contextLost\) return;/);
  assert.match(src, /addEventListener\("pointerleave", this\.handleLeave\)/);
  assert.match(src, /addEventListener\("start", this\.cancelFlight\)/);
  const end = src.slice(src.lastIndexOf("public dispose()"));
  assert.ok(end.indexOf("if (this.disposed) return") > 0 && end.indexOf("renderer.dispose()") < end.indexOf("forceContextLoss()"));
  for (const [, name] of src.matchAll(/dom\.addEventListener\("(\w+)"/g)) assert.ok(end.includes(`removeEventListener("${name}"`), name);
});

check("The route loads its page on demand and the feature is registered", () => {
  const src = code("index.ts");
  assert.match(src, /dynamic[\s\S]*?import\("\.\/CircuitsPage"\)[\s\S]*?ssr:\s*false/);
  assert.doesNotMatch(src, /from\s+["'](three|\.\/scene|\.\/CircuitsPage)/);
  for (const re of [/path: "\/circuits"/, /fullBleed: true/, /workspace: true/, /group: "Studio"/, /navigate\("\/circuits"\)/]) assert.match(src, re);
  const list = readFileSync(join(DIR, "..", "index.ts"), "utf8");
  assert.match(list, /import \{ circuits \} from "\.\/circuits"/);
  assert.match(list, /modules: FeatureModule\[\] = \[[^\]]*\bcircuits\b/);
});

/* ---------------- Paper ---------------- */
check("The paper reads cleanly, cites enough, and its numbers match the formulas", () => {
  const doc = readDoc(ELECTRONIC_CIRCUITS_REPORT);
  assert.equal(doc.id, P.CIRCUITS_REPORT_ID);
  assert.ok(doc.sources.length >= 10 && doc.glossary.length >= 12 && doc.sections.length >= 5);
  const ids = new Set(doc.sources.map((s) => s.id)), terms = new Set(doc.glossary.map((t) => t.id));
  for (const s of doc.sources) assert.match(s.url, /^https:\/\//);
  for (const t of doc.thinking) for (const s of t.sources ?? []) assert.ok(ids.has(s), s);
  for (const t of doc.glossary) { for (const s of t.sources) assert.ok(ids.has(s), s); for (const s of t.see) assert.ok(terms.has(s), s); }
  near(C / 1e6 / 2, 150, 0.2, "AM length in the text");
  near((C / 2.437e9 / 2) * 100, 6.2, 0.06, "Wi-Fi length in the text");
  near(1 / (2 * Math.PI * Math.sqrt(250e-6 * 100e-12)) / 1e6, 1.007, 0.0005, "tank frequency in the text");
  near(1 / (P.getPreset("lc").timeScale(P.defaultParams(P.getPreset("lc")))) / 1e6, 2.5, 0.05, "slow-down in the text");
});

console.log(`\nResult: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
