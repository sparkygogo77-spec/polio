#!/usr/bin/env node
/**
 * 🌬️ AERODYNAMICS & WIND TUNNEL SOLVER — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-aero-sim.mjs
 */
import assert from "node:assert/strict";
import { AERO_PROFILES, DEFAULT_AERO_INPUTS, generateNacaContour, solveAero, tunnelVelocityAt } from "../src/systems/aero-sim/solver.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Aerodynamics & Wind Tunnel Solver — unit checks");

test("symmetric NACA 0012 produces exact 0.000 lift at 0° AoA and positive lift at +8° AoA", () => {
  const zero = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-0012", aoaDeg: 0 });
  assert.equal(zero.cl, 0);
  assert.equal(zero.stalled, false);
  const pos = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-0012", aoaDeg: 8 });
  assert.ok(pos.cl > 0.6 && pos.cl < 1.0, `Expected CL ~0.7-0.85 at 8°, got ${pos.cl}`);
  assert.ok(pos.liftN > 0 && pos.ldRatio > 10);
});

test("cambered NACA 2412 produces positive lift at 0° AoA and stalls past 16° with drag surge", () => {
  const zero = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-2412", aoaDeg: 0 });
  assert.ok(zero.cl > 0.12, `Cambered airfoil should lift at 0° AoA, got ${zero.cl}`);

  const cruise = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-2412", aoaDeg: 8 });
  const preStall = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-2412", aoaDeg: 14 });
  const postStall = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-2412", aoaDeg: 23 });
  assert.equal(preStall.stalled, false);
  assert.equal(postStall.stalled, true);
  assert.ok(postStall.cl < preStall.cl, `CL must drop after stall (${preStall.cl} -> ${postStall.cl})`);
  assert.ok(postStall.cd > preStall.cd * 2.0 && postStall.cd > cruise.cd * 4.5, `CD must surge sharply in separated stall (cruise ${cruise.cd}, pre ${preStall.cd} -> post ${postStall.cd})`);
});

test("inverted GT3 rear wing & ground-effect diffuser generate real downforce (negative lift) boosted by lower ride height", () => {
  const high = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "ground-diffuser", speedMs: 65, aoaDeg: 5, groundClearanceMm: 260 });
  const low = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "ground-diffuser", speedMs: 65, aoaDeg: 5, groundClearanceMm: 95 });
  assert.ok(high.liftN < 0 && low.liftN < 0, "Inverted automotive profile must generate negative lift (downforce)");
  assert.ok(low.downforceLbf > high.downforceLbf, `Lower ground clearance should increase Venturi downforce (${high.downforceLbf} -> ${low.downforceLbf} lbf)`);
});

test("NACA contour generator and 2D streamline velocity field stay finite and non-NaN", () => {
  const c = generateNacaContour(AERO_PROFILES["naca-2412"], 24);
  assert.equal(c.upper.length, 25);
  assert.equal(c.lower.length, 25);
  const out = solveAero(DEFAULT_AERO_INPUTS);
  const [u, v] = tunnelVelocityAt(0.2, 0.15, DEFAULT_AERO_INPUTS, out, 1.2);
  assert.ok(Number.isFinite(u) && Number.isFinite(v) && u > 0);
});

test("pressure follows lift reversal and remains symmetric at zero", () => {
  const run = aoaDeg => solveAero({...DEFAULT_AERO_INPUTS, profileId:"naca-0012", aoaDeg});
  assert.deepEqual(run(-8).cpUpper, run(8).cpLower);
  assert.deepEqual(run(0).cpUpper, run(0).cpLower);
});
test("bad profile, angle, ride height, speed and contour steps stay finite", () => {
  for (const profileId of ["ground-diffuser", "constructor", null]) {
    const input = {profileId, aoaDeg:Infinity, speedMs:NaN, groundClearanceMm:NaN};
    const out = solveAero(input);
    assert.ok([out.cl, out.cd, ...out.cpUpper, ...tunnelVelocityAt(0,0,input,out,0)].every(Number.isFinite));
  }
  assert.ok(generateNacaContour(AERO_PROFILES["naca-0012"],0).upper.flat().every(Number.isFinite));
});

test("pressure integrates cleanly to match CL, GT3 wing ignores ride-height Venturi, and diffuser choke blends smoothly", () => {
  const pos = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "naca-2412", aoaDeg: 6 });
  const integralCl = pos.cpLower.reduce((s, v, i) => s + (v - pos.cpUpper[i]), 0) / pos.cpLower.length;
  assert.ok(Math.abs(integralCl - pos.cl) < 0.05, `Integrated Cp area (${integralCl.toFixed(3)}) must match CL (${pos.cl})`);

  const wingLow = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "gt3-rear-wing", groundClearanceMm: 60 });
  const wingHigh = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "gt3-rear-wing", groundClearanceMm: 260 });
  assert.equal(wingLow.groundEffectGain, 1);
  assert.equal(wingLow.cl, wingHigh.cl);

  const d41 = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "ground-diffuser", groundClearanceMm: 41 });
  const d42 = solveAero({ ...DEFAULT_AERO_INPUTS, profileId: "ground-diffuser", groundClearanceMm: 42 });
  assert.ok(Math.abs(d42.cl - d41.cl) < 0.05, `Diffuser choke must blend smoothly (41mm=${d41.cl} vs 42mm=${d42.cl})`);
});

console.log(`All ${passed} checks passed.`);
