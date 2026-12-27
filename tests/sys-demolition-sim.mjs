#!/usr/bin/env node
/**
 * 💥 SIMULATED REAL-LIFE STRUCTURAL DEMOLITION PHYSICS — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-demolition-sim.mjs
 */
import assert from "node:assert/strict";
import { createBuildingWorld, recomputeStructuralLoads, stepDemolition } from "../src/systems/demolition-sim/physics.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Real-Life Structural Demolition Physics — unit checks");

test("undetonated 6-story building stands safely below 1.0 DCR across all 48 columns", () => {
  const w = createBuildingWorld("center-implosion", 1.0);
  assert.equal(w.columns.length, 48);
  assert.equal(w.slabs.length, 6);
  assert.ok(w.peakStressRatio > 0.45 && w.peakStressRatio < 0.85, `Expected safe DCR ~0.6, got ${w.peakStressRatio}`);
});

test("blasting asymmetric columns conserves vertical equilibrium weight while spiking inner column stress", () => {
  const w = createBuildingWorld("directional-topple", 1.0);
  const initialStress = w.columns.find((c) => c.floor === 0 && c.colX === 1 && c.colZ === 0).stressRatio;
  // Knock out East-most columns (colX=3) on floor 0
  for (const c of w.columns) {
    if (c.floor === 0 && c.colX === 3) c.intact = false;
  }
  recomputeStructuralLoads(w);
  const f0Alive = w.columns.filter((c) => c.floor === 0 && c.intact);
  const sumKn = f0Alive.reduce((s, c) => s + c.loadKn, 0);
  const expectedKn = 6 * 140 * w.gravity;
  assert.ok(Math.abs(sumKn - expectedKn) / expectedKn < 0.05, `Column loads must sum to building weight (${sumKn.toFixed(0)} vs ${expectedKn.toFixed(0)} kN)`);
  const innerStress = w.columns.find((c) => c.floor === 0 && c.colX === 2 && c.colZ === 0).stressRatio;
  const farHinge = w.columns.find((c) => c.floor === 0 && c.colX === 0 && c.colZ === 0).stressRatio;
  assert.ok(innerStress > initialStress * 1.3 && farHinge < 1.0, `Inner column spikes (${innerStress.toFixed(2)}) while West hinge survives (${farHinge.toFixed(2)})`);
});

test("center-first implosion triggers progressive collapse with high footprint containment", () => {
  const w = createBuildingWorld("center-implosion", 1.0);
  w.detonated = true;
  let peakKe = 0;
  for (let i = 0; i < 240; i++) {
    stepDemolition(w, 0.02);
    if (w.kineticEnergyMj > peakKe) peakKe = w.kineticEnergyMj;
  }
  const intact = w.columns.filter((c) => c.intact).length;
  assert.ok(intact < 15, `Expected progressive collapse leaving few intact cols, got ${intact}`);
  assert.ok(peakKe > 2.0, `Expected multi-megajoule collapse kinetic energy, got ${peakKe}`);
  assert.ok(w.slabs[5].y < 14, `Top slab should have dropped significantly from 21.6 m, got ${w.slabs[5].y}`);
  assert.ok(w.footprintContainmentPct >= 80, `Center implosion should stay inside blast footprint, got ${w.footprintContainmentPct}%`);
});

test("directional East topple imparts real positive-X lateral drift and negative-Z tilt torque", () => {
  const w = createBuildingWorld("directional-topple", 1.0);
  w.detonated = true;
  for (let i = 0; i < 160; i++) stepDemolition(w, 0.02);
  const top = w.slabs[5];
  assert.ok(top.x > 0.25 || top.rotZ < -0.05, `Expected Eastward topple motion/tilt (x=${top.x.toFixed(2)}, rotZ=${top.rotZ.toFixed(2)})`);
});

test("reset matches live strength, worlds stay independent and invalid time cannot poison motion", () => {
  const live = createBuildingWorld(), reset = createBuildingWorld("center-implosion", 1.5);
  live.concreteStrength = 1.5;
  recomputeStructuralLoads(live);
  assert.equal(live.peakStressRatio, reset.peakStressRatio);
  live.detonated = true;
  for (const dt of [NaN, Infinity, null, -1]) stepDemolition(live, dt);
  assert.equal(live.elapsedMs, 0);
  stepDemolition(live, 0.02);
  assert.ok(reset.columns.every(c => c.intact));
  assert.ok(Number.isFinite(createBuildingWorld("center-implosion",NaN).peakStressRatio));
});

console.log(`All ${passed} checks passed.`);
