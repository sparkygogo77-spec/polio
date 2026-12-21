// node tests/chip10-ui.mjs
// Covers: src/features/play/debris.ts, src/features/play/gun.ts, src/features/play/gunRules.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";
const { ChipVolume, ChippedBlock } = await import("../src/features/play/debris.ts");
const { materialOf } = await import("../src/features/play/shred.ts");
const { GunState } = await import("../src/features/play/gunRules.ts");

const stone = materialOf("stone");
const source = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
const group = new THREE.Group();
for (const left of [2048, 1024, 614, 410, 409, 0]) {
  const volume = new ChipVolume();
  volume.remaining = left;
  volume.cut.fill(1, left);
  const block = new ChippedBlock(source, 0, volume);
  assert.equal(block.draw(stone, group), left > 409, left + " voxels left");
  block.dispose();
  assert.equal(group.children.length, 0);
}
for (const energy of [1, 6]) {
  const volume = new ChipVolume();
  let shots = 0;
  while (!volume.collapsed) {
    const before = volume.remaining;
    volume.carve(new THREE.Vector3(8, 8, 16), new THREE.Vector3(0, 0, -1), energy, ++shots * energy, stone);
    assert.ok(volume.remaining < before);
    assert.equal(volume.remaining, 4096 - volume.cut.reduce((a, b) => a + b));
  }
  assert.ok(shots > 1 && volume.remaining <= 409);
}
console.log("PASS continuous cuts and 50%, 25%, 15%, 10% boundary");

const gun = new GunState();
gun.mag = 0;
gun.reserve = 0;
gun.stepSandboxAmmo(2);
assert.equal(gun.mag, 0, "one round still chambered");
assert.equal(gun.pull(), "last");
gun.stepSandboxAmmo(1.49);
assert.ok(gun.refilling && gun.loaded === 0);
gun.stepSandboxAmmo(.01);
assert.ok(!gun.refilling && gun.chambered && !gun.slideLocked);
assert.equal(gun.mag, gun.w.magazine);
assert.equal(gun.reserve, gun.w.reserve);
gun.mag = 0;
gun.chambered = false;
gun.stepSandboxAmmo(2);
assert.equal(gun.loaded, 0, "normal reload when reserve remains");
console.log("PASS sandbox refill after 1.5 seconds empty");
