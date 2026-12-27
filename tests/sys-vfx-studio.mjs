#!/usr/bin/env node
/**
 * ✨ LIVE VFX STUDIO — unit checks
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/sys-vfx-studio.mjs
 */
import assert from "node:assert/strict";
import {
  limitEffects,
  acesToneMap,
  DEFAULT_VFX_PARAMS,
  spawnBurst,
  stepVfxWorld,
  VFX_PASSES,
  VFX_PRESETS,
} from "../src/systems/vfx-studio/pipeline.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

console.log("Live VFX Studio — unit checks");

test("defines all 5 sequential learning passes and 4 presets with GLSL teaching snippets", () => {
  assert.equal(VFX_PASSES.length, 5);
  VFX_PASSES.forEach((p, idx) => {
    assert.equal(p.step, idx + 1);
    assert.ok(p.glslSnippet.length > 30);
    assert.ok(p.whyEnginesDoThis.length > 30);
  });
  assert.equal(Object.keys(VFX_PRESETS).length, 4);
});

test("ACES filmic tone-mapper stays monotonically bounded in [0, 1] and handles NaN safely", () => {
  assert.equal(acesToneMap(0), 0);
  assert.equal(acesToneMap(NaN), 0);
  assert.ok(acesToneMap(1.0) > 0.7 && acesToneMap(1.0) < 0.9);
  assert.ok(acesToneMap(5.0) > acesToneMap(1.0) && acesToneMap(5.0) <= 1.0);
});

test("deterministic burst spawning and simulation step advance particles and shockwaves cleanly", () => {
  const seed = { v: 42 };
  const burst = spawnBurst(400, 225, 30, seed, 1.0);
  assert.equal(burst.length, 30);
  const waves = [{ x: 400, y: 225, radius: 10, maxRadius: 200, strength: 1 }];
  const s1 = stepVfxWorld(burst, waves, 0.016, DEFAULT_VFX_PARAMS, 0.5);
  assert.ok(s1.particles.length === 30);
  assert.ok(s1.waves[0].radius > 10 && s1.waves[0].strength < 1);
  // Stepping far past lifetime expires all particles & shockwaves cleanly
  let cur = s1;
  for (let i = 0; i < 80; i++) {
    cur = stepVfxWorld(cur.particles, cur.waves, 0.04, DEFAULT_VFX_PARAMS, i * 0.04);
  }
  assert.equal(cur.particles.length, 0);
  assert.equal(cur.waves.length, 0);
});

test("paused bursts stay bounded, invalid clock and particle counts cannot break the renderer", () => {
  const seed = {v:42};
  const particles = spawnBurst(0,0,550,seed);
  const waves = Array.from({length:50}, (_,i) => ({radius:i,maxRadius:200}));
  limitEffects(particles,waves);
  assert.equal(particles.length,520);
  assert.equal(waves.length,32);
  assert.equal(waves[0].radius,18);
  assert.deepEqual(spawnBurst(0,0,Infinity,seed),[]);
  assert.deepEqual(stepVfxWorld(particles,waves,NaN,DEFAULT_VFX_PARAMS,0),{particles,waves});
  const result = stepVfxWorld(particles,waves,0.01,{timeScale:null,turbulence:NaN},Infinity);
  assert.ok(result.particles.every(p => Number.isFinite(p.x)));
});

console.log(`All ${passed} checks passed.`);
