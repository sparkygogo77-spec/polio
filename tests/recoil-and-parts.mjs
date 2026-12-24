// node --import ./tests/lib/ts-resolve.mjs tests/recoil-and-parts.mjs
// Covers: src/features/play/gun.ts, src/features/models/anvil/AnvilUi.tsx, src/features/agents/cpages/Conversation.tsx
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import * as THREE from "three";
import { Recoil, CLIP_SOUNDS } from "../src/features/play/gunRules.ts";
import { shotMotion } from "../src/features/play/shotPattern.ts";
import { placeGun, reloadReach } from "../src/features/models/held/place.ts";
import { gunArms } from "../src/features/models/held/hands.ts";
import { Follow } from "../src/features/models/held/item.ts";
import { HeldStage } from "../src/features/models/held/view.ts";
import { bindPartSliders } from "../src/features/models/held/partScale.ts";
import { finishes, partsForCoverage, previewFinish, voxelBoxes } from "../src/features/models/anvil/gunParts.ts";
import { postGroupChat } from "../helper/server/groupchat.ts";

const fire = (aim = 0) => {
  const r = new Recoil();
  r.kick(aim, () => 0.5);
  return r;
};
const r = fire();
r.step(1 / 60);
assert.ok(r.pitch > 2 && r.back > 0.03);
r.step(1 / 40);
assert.ok(r.pitch > 3.8 && r.pitch < 4.1 && r.back > 0.04);
assert.ok(r.pitch * r.cameraGain(0) > 0.8);
const aimed = fire(1);
aimed.step(1 / 24);
assert.ok(aimed.pitch < r.pitch * 0.6 && aimed.cameraGain(1) < r.cameraGain(0));
const fit = { long: false, scale: 1, grip: [0,0,0], off: [0.01,0,0], sight: [0,0.1,0] };
const holder = new THREE.Group();
const muzzle = () => new THREE.Vector3(0.4, 0.1, 0).applyMatrix4(holder.matrix);
placeGun(holder, fit, 0);
const rest = muzzle();
placeGun(holder, fit, 0, r);
assert.ok(muzzle().y > rest.y + 0.03 && muzzle().z > rest.z + 0.04);
let prior = r.pitch;
for (let i = 0; i < 60; i++) {
  r.step(1 / 60);
  assert.ok(r.pitch >= 0 && r.pitch < prior);
  prior = r.pitch;
}
assert.ok(!r.moving());
const samples = [30,60,144].map(hz => {
  const shot = fire();
  for (let i = 0; i < hz / 6; i++) shot.step(1 / hz);
  return shot.pitch;
});
assert.ok(Math.max(...samples) - Math.min(...samples) < 1e-8);
const family = name => {
  let pitch = 0, back = 0;
  for (let i = 0; i < 48; i++) {
    const shot = new Recoil(), m = shotMotion(name, i);
    shot.kick(0, m.rand, m.strength, m.shape);
    shot.step(1 / 24);
    pitch += shot.pitch;
    back += shot.back;
  }
  return { pitch, back };
};
assert.ok(family("smg").pitch < family("rifle").pitch && family("rifle").pitch < family("pistol").pitch);
assert.ok(family("shotgun").pitch > family("pistol").pitch && family("railgun").back > family("shotgun").back);
assert.ok(family("raygun").back < family("smg").back);
console.log("ok  Six recoil profiles, muzzle and camera punch, aimed reduction and spring recovery");

const gun = new THREE.Group(), mag = new THREE.Mesh(new THREE.BoxGeometry(0.07,0.2,0.07));
mag.name = "g_mag";
gun.add(mag);
const follow = new Follow(gun, () => "g_reload");
const arm = () => ({ group: new THREE.Group(), reach(v) { this.at = v.clone(); } });
const left = arm(), right = arm();
const marks = CLIP_SOUNDS.g_reload;
function pose(t, y) {
  mag.position.y = y;
  gunArms(right, left, new THREE.Group(), fit, follow, 0, reloadReach(t, 2, marks));
  return left.at.y;
}
const home = pose(marks.mag_release, 0);
assert.ok(Math.abs(pose(marks.mag_out, -0.2) - home + 0.2) < 1e-6);
assert.equal(pose(marks.mag_in, 0), home);
const cup = pose(1.9, 0);
assert.ok(left.group.visible && cup > -0.15 && cup < 0, "back round the pistol's grip after the reload, not hidden");
console.log("ok  Support hand follows magazine release, travel and insertion");

const dom = new JSDOM('<div data-held-room><canvas></canvas></div>');
globalThis.MutationObserver = dom.window.MutationObserver;
const canvas = dom.window.document.querySelector("canvas");
const unbind = bindPartSliders(canvas);
canvas.insertAdjacentHTML("afterend", '<div data-held-tag-scale="Barrel">' +
  ["Length","Thickness","Height"].map(name => '<input type="range" aria-label="' + name + '" min="75" max="135" value="25">').join("") + '</div>');
await Promise.resolve();
for (const input of dom.window.document.querySelectorAll("input")) {
  assert.deepEqual([input.min, input.max, input.value], ["25","220","25"]);
  input.value = "220";
  assert.equal(input.value, "220");
}
unbind();
dom.window.close();
delete globalThis.MutationObserver;
const stage = Object.create(HeldStage.prototype);
Object.assign(stage, { copies: () => [{ root: gun }], partsOf: () => [{ part: "Grip", meshes: [mag] }],
  baseScales: new WeakMap(), basePos: new WeakMap(), wake() {} });
for (const [value, expected] of [[0,0.25],[25,0.25],[220,2.2],[300,2.2],[100,1]]) {
  for (const dim of ["length","thickness","height"]) stage.stretch("Grip", value, dim);
  assert.deepEqual(mag.scale.toArray(), [expected,expected,expected]);
}
console.log("ok  All three sliders and held mesh scaling reach 25%–220% and reset");

const mat = new THREE.MeshStandardMaterial();
mag.material = mat;
const coil = new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed(), [mat,mat]);
coil.name = "g_coil";
gun.add(coil);
const group = new THREE.InstancedMesh(mag.geometry, mat, 53);
gun.add(group);
assert.equal(voxelBoxes(mag), 1);
assert.equal(voxelBoxes(gun), 55);
group.visible = false;
assert.equal(voxelBoxes(gun), 2);
for (const name of Object.keys(finishes)) {
  const reset = previewFinish(gun, name);
  if (name !== "Original") assert.notEqual(mag.material.color.getHex(), coil.material[0].color.getHex());
  reset();
  assert.equal(mag.material, mat);
  assert.equal(coil.material[0], mat);
  assert.equal(mat.color.getHex(), 0xffffff);
}
assert.deepEqual(partsForCoverage(0), []);
assert.deepEqual(partsForCoverage(15), ["receiver"]);
assert.deepEqual(partsForCoverage(50), ["receiver", "barrel", "mag"]);
assert.equal(partsForCoverage(100).length, 6);
const partialReset = previewFinish(gun, "Woodland Camo", 15);
assert.equal(mag.material, mat);
partialReset();
const magReset = previewFinish(gun, "Woodland Camo", 50);
assert.notEqual(mag.material, mat);
assert.ok(mag.material.map instanceof THREE.DataTexture);
magReset();
assert.equal(mag.material, mat);
console.log("ok  Selected box counts, per-part camo coverage jumping, and reversible pixel-art finishes");

const dir = mkdtempSync(join(tmpdir(), "recoilpart-"));
const file = join(dir, "coord-groupchat.json");
const image = { mime: "image/png", data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" };
assert.equal(postGroupChat(file, { text: "bad", pictures: [{ ...image, mime: "text/plain" }] }).ok, false);
const result = postGroupChat(file, { text: "[Model: Test] [Part: Grip] [pic 1]", pictures: [image] });
assert.equal(result.ok, true);
const path = join(dir, "open", "groupchat", "refs", result.message.id + "-1.png");
assert.equal(readFileSync(path, "base64"), image.data);
assert.ok(result.message.text.includes(result.message.refs[0].id));
assert.ok(!readFileSync(file, "utf8").includes(image.data));
unlinkSync(path);
unlinkSync(file);
for (const sub of ["open/groupchat/refs","open/groupchat","open",""]) rmdirSync(join(dir, sub));
console.log("ok  Group notes save image references and reject invalid attachments");
