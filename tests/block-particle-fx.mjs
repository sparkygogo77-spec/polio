// node --import ./tests/lib/ts-resolve.mjs tests/block-particle-fx.mjs
// Covers: src/features/play/debris.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { Debris } from "../src/features/play/debris.ts";
import { materialOf } from "../src/features/play/shred.ts";

const position = new THREE.Vector3(.5, 1.06, .5);
const up = new THREE.Vector3(0, 2, 0);
const fx = new Debris(8, "test");
const { mesh, dustMesh, sparkMesh } = fx;
const layers = [mesh, dustMesh, sparkMesh];
function transform(layer, i = 0) {
  const m = new THREE.Matrix4();
  layer.getMatrixAt(i, m);
  return { p: new THREE.Vector3().setFromMatrixPosition(m), size: new THREE.Vector3().setFromMatrixScale(m) };
}
function tint(layer, i = 0) {
  const c = new THREE.Color();
  layer.getColorAt(i, c);
  return c;
}
function empty() {
  assert.deepEqual([fx.count, fx.dustCount, fx.sparkCount], [0, 0, 0]);
  assert.ok(layers.every(layer => layer.count === 0));
  assert.equal(fx.step(1/60, null, null), false);
}
assert.equal(typeof document, "undefined");
assert.equal(mesh.name, "test");
assert.ok(layers.every(layer => layer.isInstancedMesh));
assert.equal(dustMesh.parent, mesh);
assert.equal(sparkMesh.parent, mesh);
for (const layer of [mesh, dustMesh]) {
  const { map } = layer.material;
  assert.ok(map instanceof THREE.DataTexture);
  assert.deepEqual([map.image.width, map.image.height, map.format], [16, 16, THREE.RGBAFormat]);
  assert.equal(map.magFilter, THREE.NearestFilter);
  assert.equal(map.minFilter, THREE.NearestFilter);
  assert.equal(map.generateMipmaps, false);
  const channel = index => new Set(map.image.data.filter((_, i) => i % 4 === index));
  assert.ok(channel(0).size > 16);
  assert.equal(channel(3).size, layer === mesh ? 1 : 2);
}
assert.equal(dustMesh.material.transparent, true);
assert.equal(dustMesh.material.opacity, .72);
assert.ok(sparkMesh.material.isMeshBasicMaterial);
assert.equal(sparkMesh.material.blending, THREE.AdditiveBlending);

for (const kind of ["stone", "dirt", "grass", "sand", "gravel", "brick", "plaster", "clay", "wood", "log"]) {
  fx.reset();
  fx.throw(position, up, materialOf(kind), 8, 1, undefined, true);
  assert.equal(fx.count, 8);
  assert.ok(fx.dustCount > 0, kind);
  assert.equal(fx.sparkCount, 0);
  fx.step(0, null, null);
  const start = transform(dustMesh), { size } = transform(mesh);
  assert.ok(size.x >= 1/16 && size.x <= 3/16);
  if (kind === "wood" || kind === "log") assert.ok(size.x > 2 * size.y);
  if (kind === "sand" || kind === "gravel") assert.ok(size.x < 1.5/16);
  if (kind === "grass") {
    const colours = Array.from({ length: 8 }, (_, i) => tint(mesh, i));
    assert.equal(colours.filter(c => c.g > c.r).length, 4);
    assert.equal(colours.filter(c => c.r > c.g && c.g > c.b).length, 4);
  }
  fx.step(.12, null, null);
  const puff = transform(dustMesh);
  assert.ok(puff.p.y > start.p.y && puff.size.x > start.size.x, kind);
  fx.step(.74, null, null);
  assert.equal(fx.dustCount, 0);
}
console.log("ok  Headless grain, dither, rising dust and two-tone grass");

for (const kind of ["steel", "ore", "bedrock", "glass"]) {
  fx.reset();
  fx.throw(position, up, materialOf(kind), 4, 1, undefined, true);
  assert.ok(fx.sparkCount > 0);
  assert.equal(fx.dustCount, 0);
  fx.step(0, null, null);
  const start = transform(sparkMesh), hot = tint(sparkMesh);
  assert.ok(hot.r > .55 && hot.g > .8);
  if (kind === "glass") {
    assert.ok(hot.b > hot.r);
    const { size } = transform(mesh);
    assert.ok(size.z < .3 * size.x);
  }
  fx.step(.1, null, null);
  const streak = transform(sparkMesh);
  assert.ok(streak.p.y > start.p.y && streak.size.x < start.size.x);
  assert.ok(tint(sparkMesh).r < hot.r);
  fx.step(.46, null, null);
  assert.equal(fx.sparkCount, 0);
}
fx.reset();
const before = fx.thrown;
fx.throw(position, up.clone().multiplyScalar(4), { ...materialOf("stone"), life: .01 }, 40);
assert.equal(fx.thrown - before, 40);
assert.equal(fx.count, 8);
assert.equal(fx.step(.05, null, null), true);
assert.ok(!fx.count && fx.sparkCount && fx.dustCount);
assert.equal(fx.step(.81, null, null), false);
empty();
fx.reset();
fx.throw(new THREE.Vector3(.5, .1, .5), new THREE.Vector3(0, -3, 0), materialOf("steel"), 1, 0, undefined, true);
fx.step(.04, null, () => 0);
const rebound = transform(sparkMesh).p.y;
fx.step(.04, null, () => 0);
assert.ok(rebound >= 0 && transform(sparkMesh).p.y > rebound);
console.log("ok  Glints, bouncing sparks, bounded blasts and independent layer lifetimes");

for (const solid of [null, (_x, y) => y < 0]) {
  fx.reset();
  const floor = solid ? null : () => 0;
  fx.throw(position, up, materialOf("stone"), 1, 0, undefined, true);
  const d = fx.pieces[0], initial = d.v.y;
  fx.step(1/60, solid, floor);
  assert.ok(Math.abs(initial - d.v.y - 14.5/60) < 1e-6);
  const width = transform(mesh).size.x;
  let bounced = false;
  for (let i = 0; i < 180 && !d.still; i++) {
    const vy = d.v.y;
    fx.step(1/60, solid, floor);
    assert.ok(d.p.y >= 0);
    if (vy < 0 && d.v.y > 0) bounced = true;
  }
  assert.ok(bounced && d.still && !d.spin.lengthSq());
  fx.step(.95 * d.life - d.age, solid, floor);
  assert.ok(transform(mesh).size.x < width * .5);
  assert.equal(fx.step(.06 * d.life, solid, floor), false);
  empty();
}
const scene = new THREE.Scene();
scene.add(mesh);
const burst = () => {
  fx.throw(position, up, materialOf("steel"), 4);
  fx.step(.01, null, null);
  assert.ok(layers.every(layer => layer.count > 0));
};
burst();
fx.reset();
empty();
burst();
const resources = new Set([...layers, ...layers.map(l => l.geometry), ...layers.map(l => l.material),
  mesh.material.map, dustMesh.material.map]);
for (const item of resources) item.addEventListener("dispose", () => assert.ok(resources.delete(item)));
fx.dispose();
empty();
assert.equal(resources.size, 0);
assert.equal(scene.children.length, 0);
console.log("ok  Floor and voxel bounce, settling, shrink, reset and disposal");
