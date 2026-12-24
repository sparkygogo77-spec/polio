/**
 * LIVE-52: the tile picture's guards (src/features/models/poseTile.ts): the camera stays finite on flat, empty and
 * broken boxes, the pose search always lets its mixer go, the body box counts only the body, a failed tile can be retried.
 * Run: node --import ./tests/lib/ts-resolve.mjs tests/pose-tile-guards.mjs
 *
 * Covers: src/features/models/poseTile.ts
 */
import assert from "node:assert/strict";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { bodyBox, frameCamera, poseTile, signaturePose } from "../src/features/models/poseTile.ts";

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log(`ok - ${name}`); };
const mesh = (name, w, h, d, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
  m.name = name; m.position.set(x, y, z);
  return m;
};
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} is not ${b}`);
const frame = (box, still = false, root = new THREE.Group()) => {
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 1e4);
  const off = frameCamera(root, box, cam, still);
  cam.updateMatrixWorld();
  return { cam, off };
};
const reachOf = (box, cam) => {
  let r = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = v(x, y, z).project(cam);
    r = Math.max(r, Math.abs(p.x), Math.abs(p.y));
  }
  return r;
};

/* 📷 frameCamera */
const zeroScaled = new THREE.Group();
zeroScaled.add(mesh("body", 1, 1, 1)); zeroScaled.scale.set(0, 0, 0);
const BAD = {
  "a point": new THREE.Box3(v(2, 3, 4), v(2, 3, 4)),
  "an empty box": new THREE.Box3(),
  "a model scaled to 0": bodyBox(zeroScaled),
  "flat in x": new THREE.Box3(v(0, -1, -1), v(0, 1, 1)),
  "flat in y": new THREE.Box3(v(-1, 0, -1), v(1, 0, 1)),
  "flat in z": new THREE.Box3(v(-1, -1, 0), v(1, 1, 0)),
  "a line": new THREE.Box3(v(0, -1, 0), v(0, 1, 0)),
  "a speck": new THREE.Box3(v(-1e-9, -1e-9, -1e-9), v(1e-9, 1e-9, 1e-9)),
  "a NaN box": new THREE.Box3(v(NaN, NaN, NaN), v(NaN, NaN, NaN)),
  "an endless box": new THREE.Box3(v(-Infinity, -Infinity, -Infinity), v(Infinity, Infinity, Infinity)),
};
for (const [name, box] of Object.entries(BAD)) for (const still of [false, true])
  await test(`frameCamera: ${name}${still ? " (still)" : ""} gives a finite camera`, () => {
    const { cam, off } = frame(box, still);
    const all = [...off.toArray(), ...cam.position.toArray(), ...cam.quaternion.toArray(), ...cam.projectionMatrix.elements, ...cam.matrixWorld.elements];
    assert.ok(all.every(Number.isFinite), `not finite: ${all}`);
    assert.ok(cam.near > 0 && cam.far > cam.near, `near ${cam.near}, far ${cam.far}`);
    assert.ok(off.length() > 0, "the camera stands on the box middle");
  });
for (const [name, box] of Object.entries({
  "a 1 x 2 x 3 body": new THREE.Box3(v(0, 0, 0), v(1, 2, 3)),
  "a big long body": new THREE.Box3(v(-40, 0, -3), v(40, 9, 3)),
  "a flat card": BAD["flat in z"],
})) await test(`frameCamera: ${name} still fills the square`, () => {
  const r = reachOf(box, frame(box).cam);
  assert.ok(r > 0.85 && r < 0.95, `corners reach ${r}, wanted about 0.9`);
});

/* 🎬 signaturePose */
const rig = () => {
  const root = new THREE.Group(), body = mesh("body", 1, 1, 1);
  root.add(body);
  const clip = new THREE.AnimationClip("idle", 1.6, [new THREE.VectorKeyframeTrack("body.scale", [0, 0.75, 1.6], [1, 1, 1, 1, 5, 1, 1, 1, 1])]);
  return { root, body, clip };
};
const spied = (fn) => {
  const P = THREE.AnimationMixer.prototype, { stopAllAction, uncacheRoot } = P, calls = [];
  P.stopAllAction = function () { calls.push("stop"); return stopAllAction.call(this); };
  P.uncacheRoot = function (r) {
    const out = uncacheRoot.call(this, r);
    calls.push({ root: r, actions: this._actions.length, bindings: this._bindings.length });
    return out;
  };
  try { fn(); } finally { Object.assign(P, { stopAllAction, uncacheRoot }); }
  return calls;
};
const released = (calls, root) => {
  assert.equal(calls.length, 2); assert.equal(calls[0], "stop");
  assert.equal(calls[1].root, root); assert.equal(calls[1].actions, 0); assert.equal(calls[1].bindings, 0);
};
await test("signaturePose: finds the tallest moment, restores the model and lets the mixer go", () => {
  const { root, body, clip } = rig();
  released(spied(() => {
    const pose = signaturePose("/x/thing.glb", root, [clip]);
    assert.equal(pose.clip, clip); near(pose.time, 0.75, "tallest sampled moment");
  }), root);
  assert.deepEqual(body.scale.toArray(), [1, 1, 1]);
});
await test("signaturePose: a throw while sampling still lets the mixer go", () => {
  const { root, body, clip } = rig();
  let looks = 0;
  root.traverseVisible = function (cb) { if (++looks === 9) throw new Error("bad part"); THREE.Object3D.prototype.traverseVisible.call(this, cb); };
  released(spied(() => assert.throws(() => signaturePose("/x/thing.glb", root, [clip]), /bad part/)), root);
  assert.deepEqual(body.scale.toArray(), [1, 1, 1]);
});

/* 📦 bodyBox */
await test("bodyBox: visible body parts only; hidden parts and props left out", () => {
  const root = new THREE.Group();
  const hidden = mesh("tail", 1, 1, 1, 50); hidden.visible = false;
  const hiddenGroup = new THREE.Group(); hiddenGroup.visible = false; hiddenGroup.add(mesh("wing", 1, 1, 1, 0, 60));
  const prop = new THREE.Group(); prop.name = "boat"; prop.add(mesh("hull", 1, 1, 1, 0, 0, 70));
  root.add(hidden, mesh("body", 2, 2, 2), mesh("the_prey", 1, 1, 1, -80), hiddenGroup, mesh("head", 1, 1, 1, 3, 1), prop);
  root.position.y = 10;
  const b = bodyBox(root);
  assert.deepEqual([b.min.toArray(), b.max.toArray()], [[-1, 9, -1], [3.5, 11.5, 1]]);
});
await test("bodyBox: hidden parts and props hung under a visible part are left out, its visible parts are not", () => {
  const body = mesh("body", 2, 2, 2), hidden = mesh("armour", 100, 100, 100, 30), prop = mesh("the_prey", 101, 101, 101, -30);
  hidden.visible = false;
  hidden.add(mesh("plate", 90, 90, 90));
  body.add(hidden, prop);
  const root = new THREE.Group(); root.add(body);
  let b = bodyBox(root);
  assert.deepEqual([b.min.toArray(), b.max.toArray()], [[-1, -1, -1], [1, 1, 1]]);
  body.add(mesh("horn", 1, 1, 1, 0, 2));
  body.scale.setScalar(2);
  b = bodyBox(root);
  assert.deepEqual([b.min.toArray(), b.max.toArray()], [[-2, -2, -2], [2, 5, 2]]);
});
await test("bodyBox: every copy of an instanced part and the bones of a boned one count", () => {
  const herd = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial(), 2);
  herd.setMatrixAt(0, new THREE.Matrix4()); herd.setMatrixAt(1, new THREE.Matrix4().makeTranslation(10, 0, 0));
  const root = new THREE.Group(); root.add(herd);
  let b = bodyBox(root);
  assert.deepEqual([b.min.toArray(), b.max.toArray()], [[-1, -1, -1], [11, 1, 1]]);

  const geo = new THREE.BoxGeometry(2, 2, 2), n = geo.getAttribute("position").count;
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4));
  const boned = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()), bone = new THREE.Bone();
  boned.add(bone); boned.bind(new THREE.Skeleton([bone]));
  bone.position.y = 5;
  const beast = new THREE.Group(); beast.add(boned);
  b = bodyBox(beast);
  assert.deepEqual([b.min.toArray(), b.max.toArray()], [[-1, 4, -1], [1, 6, 1]]);
});
await test("bodyBox: only hidden parts and props is empty, and each call returns its own box", () => {
  const root = new THREE.Group(); root.add(mesh("rope", 1, 1, 1));
  assert.ok(bodyBox(root).isEmpty());
  root.add(mesh("body", 1, 1, 1));
  const a = bodyBox(root), was = a.clone();
  root.position.x = 5;
  assert.notEqual(bodyBox(root), a); assert.ok(a.equals(was));
});

/* 🖼 poseTile */
await test("poseTile: one draw while waiting; a null or refused draw is tried again next time", async () => {
  const load = GLTFLoader.prototype.loadAsync, hadDoc = "document" in globalThis;
  let loads = 0, refuse = false;
  if (!hadDoc) globalThis.document = {};
  GLTFLoader.prototype.loadAsync = async () => { loads++; if (refuse) throw new Error("dropped"); return { scene: new THREE.Group(), animations: [] }; };
  try {
    const first = poseTile("/x/a.glb");
    assert.equal(poseTile("/x/a.glb"), first);
    assert.equal(await first, null); assert.equal(loads, 1);
    refuse = true;
    assert.equal(await poseTile("/x/a.glb"), null); assert.equal(loads, 2);
    assert.equal(await poseTile("/x/a.glb"), null); assert.equal(loads, 3);
  } finally {
    GLTFLoader.prototype.loadAsync = load;
    if (!hadDoc) delete globalThis.document;
  }
});

console.log(`\n${passed} passed`);
