// No server. node --import ./tests/lib/ts-resolve.mjs tests/power-landing-sim.mjs
// Covers: src/features/play/powerSlam.ts, src/features/play/blocks.ts, src/features/playtest/physics.ts
import assert from "node:assert/strict";
import { Group, InstancedMesh, Matrix4, Vector3 } from "three";
import { BlockEdits } from "../src/features/play/blocks.ts";
import { STOP, DISSOLVE, PLOUGH, computePowerLanding, createLandingEffect,
  computeSlamShockwave, usePowerSlam } from "../src/features/play/powerSlam.ts";
import { newPlayer, step, TICK } from "../src/features/playtest/physics.ts";
import { Player } from "../src/features/world/player.ts";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " expected " + b);
const solid = (_, y) => y < 1;
const feet = [.5, 1, .5];
const plan = (mode, speed, dir = [1, 0], ground = solid) =>
  computePowerLanding(speed, dir, feet, mode, ground);
assert.equal(new Player().superSpeed, false);
assert.equal(usePowerSlam.getState().mode, "dissolve");

for (const stop of [plan(STOP, 40), plan("dissolve", 25), plan("plough", 15), plan(DISSOLVE, 40, [0, 0])]) {
  assert.equal(stop.take, 0);
  assert.equal(stop.length, 0);
  assert.equal(stop.cells.length, 8);
  assert.equal(new Set(stop.cells.map(c => c.at.join())).size, 8);
  for (const { at: [x, y, z], lit, cleared } of stop.cells) {
    assert.equal(y, 0);
    assert.equal(Math.max(Math.abs(x), Math.abs(z)), 1);
    assert.deepEqual([lit, cleared], x && z ? [1, 8] : [0, 6]);
  }
}

const trench = plan("dissolve", 28);
assert.equal(trench.take, 1);
assert.equal(trench.length, 5);
assert.equal(trench.ticks, 7);
assert.equal(trench.cells.length, 15);
assert.deepEqual(trench.cells.filter(c => !c.side).map(c => [c.lit, c.cleared]),
  [[-1, 1], [-1, 1], [-1, 2], [1, 3], [2, 4]]);
for (let x = 0; x < 5; x++) {
  const row = trench.cells.filter(c => c.at[0] === x);
  assert.deepEqual(row.map(c => c.at), [[x, 0, 0], [x, 0, -1], [x, 0, 1]]);
  for (const c of row.slice(1)) assert.deepEqual([c.lit, c.cleared], [row[0].lit + 1, row[0].cleared + 1]);
}
near(plan(DISSOLVE, 25.1).length, 5 * 25.1 / 28);
assert.equal(plan(DISSOLVE, 100).length, 5);
const diagonal = plan(DISSOLVE, 35, [-3, 0, 4]);
assert.equal(new Set(diagonal.cells.map(c => c.at.join())).size, diagonal.cells.length);
assert.ok(!diagonal.cells.some(c => c.at.join() === "-3,0,4"));
const uneven = plan("dissolve", 28, [1, 0], (x, y, z) => {
  if (z === 1) return false;
  if (z === -1) return y === 0 ? "protected" : y < 0;
  return y <= (x === 3 ? 1 : x === 2 ? -1 : 0);
});
assert.deepEqual(uneven.cells.map(c => c.at[1]), [0, 0, -1, 1, 0]);
assert.deepEqual([uneven.cells[3].lit, uneven.cells[3].cleared], [-1, 1]);
assert.equal(plan(PLOUGH, 30, [1, 0], (x, y) => y <= (x === 1 ? 2 : 0)).take, STOP);
const rock = plan(PLOUGH, 30, [1, 0], (x, y) => x === 2 && !y ? "unbreakable" : y <= 0);
near(rock.length, 2);
assert.ok(rock.cells.every(c => c.at[0] < 2));

for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const plough = plan("plough", 16, [dx, dz]);
  assert.equal(plough.take, 2);
  near(plough.length, 5 * 16 / 28);
  assert.equal(plough.cells.length, 9);
  for (const { side, throwVelocity: v } of plough.cells) {
    assert.ok(v.y >= .24 && v.y <= .30);
    assert.ok(v.x * dx + v.z * dz > 0);
    if (side) assert.ok((dx ? v.z : v.x) * side >= .24, "both banks fly out");
  }
  const fx = createLandingEffect(plough);
  fx.update(.05);
  assert.ok(fx.group.children[1].visible, "bow wave ahead of the foot");
  fx.update(2.5);
  assert.equal(fx.group.children[0].count, 0);
  fx.dispose();
}

const base = { solid, heightAt: () => 1, blockAt: () => "grass" };
const edits = new BlockEdits(), root = new Group();
const flowers = new InstancedMesh(undefined, undefined, 2);
flowers.name = "gen_flowers";
flowers.setMatrixAt(0, new Matrix4().makeTranslation(.5, 1.5, .5));
flowers.setMatrixAt(1, new Matrix4().makeTranslation(.5, 1.5, 2.5));
root.add(flowers);
edits.index(root, new Vector3());
assert.equal(edits.solid(base, 0, 1, 0), false);
edits.setModels([[6, 0, 0]]);
assert.deepEqual(edits.carveCells(base, [[0, 1, 0], [6, 0, 0]]), []);
const fx = createLandingEffect(trench);
const first = fx.update(.05);
assert.equal(first.length, 2);
assert.equal(edits.carveCells(base, first).length, 2);
assert.deepEqual(fx.update(.05), []);
assert.ok(fx.group.children[0].count >= 20, "ten pixels per cleared cell");
assert.equal(edits.carveCells(base, fx.update(.4)).length, 13);
assert.deepEqual(edits.carveCells(base, trench.cells), []);
assert.equal(edits.stats.broken, 15);
assert.equal(edits.broken.size, 15);
const edited = edits.world(base, () => 1);
for (const { at: [x,,z] } of trench.cells) assert.equal(edited.heightAt(x, z), 0);
assert.equal(edited.heightAt(5, 0), 1);
assert.equal(edited.heightAt(0, 2), 1);
assert.equal(edited.solid(0, 1, 2), false);
assert.equal(edits.target(base, new Vector3(.5, 3, 2.5), new Vector3(0, -1, 0)).kind, "plant");
fx.dispose();
edits.dispose();

const origin = new Vector3(1, 1, 1), mob = { position: new Vector3(4, 1, -3) };
const wave = computeSlamShockwave(origin, 28, [mob, mob, [-6, 1, 1], origin, [8.1, 1, 1], [1, 5, 1]]);
assert.equal(wave.hits.length, 3);
assert.equal(wave.hits[0].target, mob);
const kick = wave.hits[0].impulse;
near(kick.x, .6 * (.95 - .111 * 5) * 20);
near(kick.z, -.8 * (.95 - .111 * 5) * 20);
near(kick.y, (.65 - .0344 * 5) * 20);
assert.ok(wave.hits[1].impulse.x < 0 && wave.hits[2].impulse.x > 0);
assert.ok(wave.hits.every(hit => hit.impulse.y * TICK >= .1));
assert.equal(wave.mesh.geometry.type, "RingGeometry");
assert.equal(wave.mesh.children.length, 2);
near(wave.update(.05), .6);
wave.update(.25);
near(wave.mesh.scale.x, 3);
near(wave.update(1), 7);
assert.equal(wave.mesh.visible, false);
wave.dispose();

function touchdown(mode, speed, kind = "jump") {
  usePowerSlam.getState().setMode(mode);
  const p = newPlayer([0, 1.5, 0]), impacts = [];
  p.superAir = kind === "jump";
  p.vel = [speed, -40, 0];
  p.onLandingImpact = e => impacts.push(e);
  const input = { yaw: 0, pitch: 0, fly: kind === "dive", superSpeed: false };
  if (kind === "soft") p.wasFly = true;
  for (let i = 0; i < 12; i++) step({ solid }, p, input, TICK);
  return { p, impacts };
}
const stopped = touchdown("stop", 30);
assert.equal(stopped.impacts.length, 1);
assert.equal(stopped.p.landing.kind, "stop");
near(stopped.p.pos[0], stopped.impacts[0].pos[0]);
assert.equal(touchdown("plough", 15).impacts.length, 0);
assert.equal(touchdown("plough", 16).impacts.length, 1);
assert.equal(touchdown("dissolve", 25).impacts.length, 0);
const { impacts } = touchdown("dissolve", 26);
assert.equal(impacts.length, 1);
near(impacts[0].speed, 26);
near(impacts[0].pos[0], 1.3);
assert.deepEqual(impacts[0].dirXZ, [1, 0]);
const { speed, dirXZ, pos } = impacts[0];
const landed = computePowerLanding(speed, dirXZ, pos, usePowerSlam.getState().mode, solid);
assert.equal(landed.take, DISSOLVE);
assert.deepEqual(landed.cells[0].at, [1, 0, 0]);
assert.equal(touchdown("dissolve", 30, "fall").impacts.length, 0);
assert.equal(touchdown("dissolve", 30, "soft").impacts.length, 0);
const dive = touchdown("dissolve", 35, "dive");
assert.equal(dive.p.landing.kind, "slam");
assert.equal(dive.impacts.length, 1);
console.log("Power landings, timed block edits, plants, slam rings and touchdown events passed.");
