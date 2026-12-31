// node --import ./tests/lib/ts-resolve.mjs tests/game-impact-physics.mjs
// Covers: src/features/play/gun.ts, src/features/play/debris.ts, src/features/play/shred.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { GunPlay } from "../src/features/play/gun.ts";
import { BlockEdits } from "../src/features/play/blocks.ts";
import { ChippedBlock, Debris } from "../src/features/play/debris.ts";
import { GRASS_BLOCK } from "../src/features/models/mcLook.ts";
import { TILE } from "../src/features/models/gameLook.ts";
import { materialOf } from "../src/features/play/shred.ts";
import { defaultsFor, useBallistics } from "../src/features/play/ballistics.ts";

// Only canvas painting needs a browser. Exercise the real trigger, raycast, block edits,
// recoil springs, hand camera and instanced meshes without a renderer.
globalThis.ImageData = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const random = Math.random;
let seed = 31;
Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

function fixture(kind = "stone", name = "1911", depth = 1) {
  const gun = new GunPlay(), blocks = new BlockEdits();
  gun.as = name;
  gun.show(true);
  const tune = patch => useBallistics.setState({ guns: { [name]: { ...defaultsFor(name), ...patch } } });
  tune({});
  const worldRoot = new THREE.Group();
  const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), depth);
  cubes.name = kind === "grass" ? "gen_grass" : "gen_blocks";
  for (let i = 0; i < depth; i++) {
    cubes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(.5, .5, .5 - i));
    cubes.setColorAt(i, new THREE.Color(kind === "grass" ? "white" : materialOf(kind).colour));
  }
  worldRoot.add(cubes);
  const world = {
    solid: (x, y, z) => x >= 0 && x < 1 && y >= 0 && y < 1 && z >= 1 - depth && z < 1,
    blockAt: () => kind,
  };
  const camera = new THREE.PerspectiveCamera(70, 1, .01, 150);
  camera.position.set(.5, .5, 4);
  const ctx = { dt: 1/60, camera, scene: new THREE.Scene(), worldRoot, world, blocks, extraRoots: [blocks.group],
    creatures: () => [], heightAt: () => -1, moving: false, bob: { x: 0, y: 0 }, sway: [0, 0] };
  const frame = () => { camera.rotation.set(0, 0, 0); gun.frame(ctx); };
  frame();
  const fire = () => {
    camera.rotation.set(0, 0, 0);
    gun.pull(true, ctx);
    gun.pull(false, ctx);
    frame();
  };
  const dispose = () => { gun.dispose(); blocks.dispose(); cubes.geometry.dispose(); cubes.material.dispose(); cubes.dispose(); };
  return { gun, blocks, cubes, world, camera, tune, fire, frame, dispose };
}

function volume(mesh) {
  const matrix = new THREE.Matrix4();
  let sum = 0;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    sum += matrix.determinant();
  }
  return sum;
}

/* Since 1eef19538 and C121 a block goes when a tenth or less of it is left, not after a count of hits, and a round down
   an open hole flies on. So the shots walk over the face, and only the ones that land may cut. */
{
  const { gun, blocks, cubes, world, camera, fire, frame, dispose } = fixture();
  const cut = () => gun.volumes.get("0,0,0"), hp = materialOf("stone").hp;
  let prior = 1, landed = 0, dealt = 0, missed = 0, before = 0;
  for (let n = 1; n <= 60 && blocks.solid(world, 0, 0, 0); n++) {
    camera.position.set(.1 + .2 * (n % 5), .1 + .2 * (Math.floor(n / 5) % 5), 4);
    gun.state.mag = 7;
    const impacts = gun.impacts;
    before = gun.debris.thrown;
    fire();
    if (!blocks.solid(world, 0, 0, 0)) { landed++; break; }
    const rest = gun.fx.getObjectByName("chipped_block");
    assert.ok(rest?.isInstancedMesh);
    const left = volume(cubes) + volume(rest);
    assert.ok(Math.abs(left - cut().remaining / 4096) < 1e-6, "what is drawn is what is left");
    assert.ok(left > .1, "a block with more than a tenth left stands, one with less does not");
    if (gun.impacts > impacts) {
      landed++;
      assert.ok(left > 0 && left < prior, "a hit removes more real box volume");
      dealt = dealt + 1 >= hp ? 0 : dealt + 1;
      assert.equal(gun.damage.get("0,0,0"), dealt);
      assert.ok(gun.live.some(f => f.kind === "spark") && gun.live.some(f => f.kind === "dust"));
    } else {
      missed++;
      assert.equal(left, prior, "a round down an open hole cuts nothing");
    }
    prior = left;
    for (let i = 0; i < 30; i++) frame();
  }
  assert.ok(landed > hp && missed > 0, `${landed} landed, ${missed} flew through`);
  assert.ok(prior < .2, `it went at the end of the cutting, from ${prior}`);
  assert.equal(blocks.solid(world, 0, 0, 0), false);
  assert.equal(blocks.stats.broken, 1);
  assert.equal(gun.info().shred.damaged, 0);
  assert.equal(gun.info().holes, 0);
  assert.equal(volume(cubes), 0);
  assert.ok(gun.debris.thrown - before >= 13);
  dispose();
}
console.log("ok  Pistol hits cut progressively into stone until a tenth is left, then shatter and clear it");

{
  const { gun, cubes, fire, frame, tune, dispose } = fixture("wood");
  const left = () => volume(cubes) + volume(gun.fx.getObjectByName("chipped_block"));
  tune({ chipScale: .5 });
  fire();
  const half = left();
  assert.ok(half < 1);
  assert.equal(gun.damage.get("0,0,0"), .5);
  assert.equal(gun.live.some(f => f.kind === "spark"), false);
  assert.equal(gun.live.find(f => f.kind === "dust").obj.material.color.getStyle(), new THREE.Color(materialOf("wood").colour).getStyle());
  gun.resetShred();
  assert.equal(volume(cubes), 1, "reset restores the original instance");
  for (const scale of [0, 3]) {
    for (let i = 0; i < 30; i++) frame();
    tune({ chipScale: scale });
    fire();
    assert.equal(gun.info().shred.damaged, 0);
    assert.equal(gun.info().shred.broke, 0, "one round never clears a whole wooden block");
    if (scale) assert.ok(left() < half, "a bigger chip setting cuts more"); else assert.equal(volume(cubes), 1);
  }
  dispose();
}
for (const kind of ["glass", "bedrock", "steel", "dirt", "grass"]) {
  const { gun, blocks, fire, dispose } = fixture(kind);
  fire();
  const hard = ["steel", "bedrock"].includes(kind), left = gun.volumes.get("0,0,0")?.remaining;
  /* Glass has no chipped state: the round that breaks it shatters the whole pane. */
  assert.equal(gun.shred.broke, kind === "glass" ? 1 : 0, kind === "glass" ? "one round shatters glass" : "one round leaves far more than a tenth of any other block");
  assert.equal(blocks.broken.has("0,0,0"), kind === "glass", kind + (kind === "glass" ? " is gone" : " still stands"));
  /* Glass takes less than a round, so its count starts again. Iron stops the round and keeps it, uncut (C121). */
  assert.equal(gun.info().shred.damaged, hard || kind === "glass" ? 0 : 1);
  if (hard || kind === "glass") assert.equal(left, undefined, kind + (hard ? " is never cut" : " leaves no half-cut block"));
  else assert.ok(left > 0 && left < 4096, kind + " is cut");
  assert.equal(gun.live.some(f => f.kind === "spark"), ["steel", "bedrock"].includes(kind));
  dispose();
}
{
  const { gun, blocks, fire, dispose } = fixture("stone", "awm", 4);
  fire();
  const cut = (key) => 4096 - (gun.volumes.get(key)?.remaining ?? 4096);
  assert.ok(cut("0,0,0") > 0 && cut("0,0,-1") > 0, "one heavy round goes through the first block into the next");
  assert.equal(blocks.broken.size, 0, "and leaves both standing");
  assert.ok(gun.shred.energy[1] > 0 && gun.shred.energy[1] < gun.shred.energy[0]);
  dispose();
}
console.log("ok  Live chip multiplier, protected rock, material effects and heavy penetration");

{
  const map = new THREE.Texture();
  const source = new THREE.InstancedMesh(GRASS_BLOCK, new THREE.MeshLambertMaterial({ map, vertexColors: true }), 1);
  source.setMatrixAt(0, new THREE.Matrix4().makeTranslation(.5, .5, .5));
  const cut = new ChippedBlock(source, 0), group = new THREE.Group(), grass = materialOf("grass");
  assert.ok(cut.chip(new THREE.Vector3(.5, 1, .5), new THREE.Vector3(0, -1, 0), 2.5, .6, grass, group));
  assert.equal(volume(source), 0, "the original grass cube no longer draws any faces");
  const { position, normal, uv } = group.getObjectByName("chipped_block").geometry.attributes;
  const seen = new Set();
  for (let i = 0; i < position.count; i += 4) {
    const center = new THREE.Vector3();
    let v = 0;
    for (let j = i; j < i + 4; j++) {
      center.add(new THREE.Vector3().fromBufferAttribute(position, j));
      v += uv.getY(j);
    }
    center.multiplyScalar(.25);
    const n = new THREE.Vector3().fromBufferAttribute(normal, i);
    const exterior = center.clone().subScalar(.5).dot(n) === .5;
    const top = n.y === 1 && exterior;
    const fringe = !n.y && exterior && center.y > .75;
    const tile = Math.floor((1 - v / 4) * 6);
    assert.equal(tile, top ? TILE.grassTop : fringe ? TILE.grassSide : TILE.dirt,
      `face at ${center.toArray()} facing ${n.toArray()}`);
    if (top) seen.add("top");
    if (fringe) seen.add("fringe");
    if (!exterior && !n.y && center.y > .75) seen.add("carved wall");
    if (center.y < .75) seen.add("lower");
  }
  assert.equal(seen.size, 4);
  cut.dispose();
  assert.equal(volume(source), 1);
  assert.equal(group.children.length, 0);
  source.material.dispose(); source.dispose(); map.dispose();

  const debris = new Debris(4);
  for (const [y, pushY, green] of [[.125, 0, 0], [.375, 0, 0], [.625, 0, 0], [.875, 0, 2], [1.06, 1, 2]]) {
    debris.throw(new THREE.Vector3(.5, y, .5), new THREE.Vector3(0, pushY, 1-pushY), grass, 4, 1, grass.colour, true);
    const c = new THREE.Color();
    let greens = 0;
    for (let i = 0; i < 4; i++) {
      debris.mesh.getColorAt(i, c);
      if (c.g > c.r) greens++;
      else assert.ok(c.r > c.g && c.g > c.b);
    }
    assert.equal(greens, green);
  }
  debris.dispose();
}
console.log("ok  Chipped grass keeps its outer cap and exposes dirt on cut faces and lower shards");

for (const kind of ["wood", "glass", "stone", "dirt", "grass", "steel"]) {
  const debris = new Debris(4), mat = materialOf(kind);
  debris.throw(new THREE.Vector3(0, .5, 0), new THREE.Vector3(1, 1, 0), mat, 4, .4);
  const piece = debris.pieces[0], colour = new THREE.Color();
  debris.mesh.getColorAt(0, colour);
  const lightness = c => c.getHSL({}).l;
  assert.ok(Math.abs(lightness(colour) - lightness(new THREE.Color(mat.colour))) <= .061);
  assert.ok(piece.v.lengthSq() > 0 && piece.spin.lengthSq() > 0);
  const v = piece.v.y, rotation = piece.r.clone();
  debris.step(1/60, null, () => 0);
  assert.ok(piece.v.y < v && !piece.r.equals(rotation));
  assert.equal(debris.mesh.count, 4);
  for (let i = 0; i < 150 && !piece.still; i++) debris.step(1/60, null, () => 0);
  assert.ok(piece.still && piece.v.lengthSq() === 0 && piece.p.y >= 0, kind + " settles");
  debris.step(4, null, () => 0);
  assert.equal(debris.mesh.count, 0);
  debris.dispose();
}
console.log("ok  Tinted 3D shards spin, fall, settle and expire");

function response(scale) {
  const { gun, camera, tune, frame, fire, dispose } = fixture();
  if (scale !== undefined) tune({ kickScale: scale, flashScale: scale });
  fire();
  const result = { kick: gun.recoil.pitch, back: gun.recoil.back, camera: camera.rotation.x,
    light: gun.info().light, hand: gun.flashLight.intensity, size: gun.flash.scale.x,
    smoke: gun.live.find(f => f.kind === "smoke")?.obj.scale.x ?? 0 };
  assert.equal(gun.info().flash, scale !== 0);
  frame();
  if (scale !== 0) assert.ok(gun.info().light > 0 && gun.info().light < result.light);
  for (let i = 0; i < 5; i++) frame();
  assert.ok(!gun.info().flash && !gun.info().light);
  dispose();
  return result;
}
const off = response(0), low = response(.5), normal = response(), high = response(1.5);
for (const key of Object.keys(off)) {
  assert.ok(off[key] === 0, key);
  assert.ok(low[key] > 0 && low[key] < normal[key] && normal[key] < high[key], key);
}
{
  const { gun, tune, frame, dispose } = fixture();
  const home = gun.holder.position.clone(), delta = new THREE.Vector3(.04, -.03, .02);
  tune({ handX: delta.x, handY: delta.y, handZ: delta.z });
  frame();
  frame();
  assert.ok(gun.holder.position.distanceTo(home.add(delta)) < 1e-6, "no frame-to-frame drift");
  assert.ok(new THREE.Vector3().setFromMatrixPosition(gun.holder.matrix).distanceTo(home) < 1e-6);
  gun.aimDown(true);
  for (let i = 0; i < 45; i++) frame();
  const sight = gun.holder.position.clone();
  tune({});
  frame();
  assert.ok(gun.holder.position.distanceTo(sight) < 1e-6, "sights remain aligned");
  dispose();
}
Math.random = random;
console.log("ok  Live kick, camera punch, flash, smoke and hand placement with centred sights");
