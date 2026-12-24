/**
 * LIVE-32: the clip spider's body (creatures/clips.ts ClipBody) is not thrown off by a bad frame time, speed or library
 * size, and gives everything back when it closes. The real class on a small stand-in spider.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/clips-body-lifecycle.mjs
 *
 * Covers: src/features/creatures/clips.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { ClipBody } from "../src/features/creatures/clips.ts";

/* ---- a body with four two-part legs, and clips that swing the thighs ---- */
function library(scale = 1) {
  const scene = new THREE.Group(), mat = new THREE.MeshBasicMaterial();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 1), mat); body.name = "body"; body.position.y = 1; scene.add(body);
  for (const [side, x] of [["L", -1], ["R", 1]]) for (const n of [1, 2]) {
    const hip = new THREE.Group(), shin = new THREE.Group(), z = n === 1 ? -0.5 : 0.5;
    hip.name = `leg_${side}${n}_a`; hip.position.set(x * 0.5, 1, z);
    shin.name = `leg_${side}${n}_b`; shin.position.set(x, 0.5, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.1), mat); thigh.position.set(x * 0.5, 0.25, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), mat); foot.position.y = -0.75;
    shin.add(foot); hip.add(thigh, shin); scene.add(hip);
  }
  const q = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a).toArray();
  const clip = (name) => new THREE.AnimationClip(name, 1, [
    new THREE.VectorKeyframeTrack("body.position", [0, 0.5, 1], [0, 1, 0, 0, 1.2, 0, 0, 1, 0]),
    new THREE.QuaternionKeyframeTrack("leg_L1_a.quaternion", [0, 0.5, 1], [...q(0), ...q(0.3), ...q(0)]),
  ]);
  return { scene, scale, clips: new Map(["spider_idle", "spider_walk", "spider_strike"].map((n) => [n, clip(n)])) };
}
const FEET = [[-1, -1, 0], [-1, 1, 1], [1, -1, 0], [1, 1, 1]];
const spider = (o = {}) => ({ doing: "walk", state: "walk", speed: 3, size: 1, burst: false, legs: FEET.map(([side, z, k]) => ({ side, k, foot: [side * 2, 0, z], gone: false })), ...o });
/** Every number the body is drawn from. */
function sound(b) {
  b.holder.updateMatrixWorld(true);
  b.holder.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite), `${o.name || "holder"} has a broken place`));
  assert.ok(Number.isFinite(b.mixer.time) && Number.isFinite(b.action.time) && Number.isFinite(b.action.timeScale), "the clip player's clock is sound");
}

test("bad frame times do not move the clip or break it, and it plays on after", () => {
  const b = new ClipBody(library()), c = spider();
  b.update(c, 1 / 60);
  assert.ok(b.legs.on, "the stand-in's legs are found, so the foot bend is in the test");
  const at = b.mixer.time;
  for (const dt of [NaN, Infinity, -Infinity, -1, 0, undefined]) { b.update(c, dt); assert.equal(b.mixer.time, at, `dt ${dt}`); sound(b); }
  b.update(c, 0.1);
  assert.ok(Math.abs(b.mixer.time - at - 0.1) < 1e-9);
  sound(b);
});

test("the foot bend gets the cleaned frame time", () => {
  const b = new ClipBody(library()), seen = [], real = b.reachFeet.bind(b);
  b.reachFeet = (c, dt) => { seen.push(dt); real(c, dt); };
  for (const dt of [NaN, -1, 0.02]) b.update(spider(), dt);
  assert.deepEqual(seen, [0, 0, 0.02]);
});

test("a bad speed walks at the slowest pace; good speeds keep their pace and direction", () => {
  const b = new ClipBody(library()), pace = (speed) => { b.update(spider({ speed }), 0.01); sound(b); return b.action.timeScale; };
  for (const s of [NaN, Infinity, -Infinity, undefined, 0]) assert.equal(pace(s), 0.3, `speed ${s}`);
  assert.equal(pace(7.5), 1);
  assert.equal(pace(-7.5), -1);
  assert.equal(pace(1000), 3);
});

test("a bad library size does not reach the pace", () => {
  for (const bad of [0, -2, NaN, Infinity]) {
    const lib = library(), b = new ClipBody(lib);
    lib.scale = bad;
    b.update(spider({ speed: 7.5 }), 0.01);
    assert.equal(b.action.timeScale, 1, `scale ${bad}`);
    sound(b);
  }
  const b = new ClipBody(library(0.5));
  b.update(spider({ speed: 7.5 }), 0.01);
  assert.equal(b.action.timeScale, 2, "a good size still sets the pace");
});

test("dispose gives everything back, once, and leaves the shared library alone", () => {
  const lib = library(), b = new ClipBody(lib), scene = new THREE.Scene(); scene.add(b.holder);
  let freed = 0;
  lib.scene.traverse((o) => { o.geometry?.addEventListener("dispose", () => freed++); o.material?.addEventListener("dispose", () => freed++); });
  b.update(spider(), 0.1); b.update(spider({ doing: "strike" }), 0.1);
  assert.ok(b.mixer.stats.actions.total >= 2 && b.legs.kept.size > 0);
  const calls = [], { mixer, legs } = b;
  const watch = (o, k) => { const real = o[k].bind(o); o[k] = (...a) => { calls.push(k); return real(...a); }; };
  watch(legs, "undo"); watch(mixer, "stopAllAction"); watch(mixer, "uncacheRoot");
  b.dispose();
  assert.deepEqual(calls, ["undo", "stopAllAction", "uncacheRoot"]);
  assert.equal(legs.kept.size, 0);
  assert.equal(mixer.stats.actions.total, 0);
  assert.equal(mixer.stats.bindings.total, 0);
  assert.equal(b.action, null);
  assert.equal(b.now, "");
  assert.equal(b.holder.parent, null);
  assert.equal(freed, 0, "shapes and paints are shared with the other spiders");
  b.dispose();
  assert.equal(calls.length, 3, "a second dispose does nothing");
  b.update(spider(), 0.1);
  assert.equal(mixer.stats.actions.total, 0, "a late frame does not start it again");
});

test("dispose before the first frame is fine", () => {
  const b = new ClipBody(library());
  b.dispose(); b.dispose();
  assert.equal(b.action, null);
});
