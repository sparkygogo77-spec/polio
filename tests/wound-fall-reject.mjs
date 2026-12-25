/**
 * LIVE-03: a dead creature whose fall cannot start (`Ragdoll.start` rejects) takes the plain fall instead, comes to
 * rest, and leaves no unhandled error.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/wound-fall-reject.mjs
 *
 * Red on base: the error went unhandled, the body never fell, and `step` asked for another frame for ever.
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Wounds } from "../src/features/play/wounds.ts";
import { Ragdoll, injuries } from "../src/features/creatures/ragdoll.ts";
import { roundOf } from "../src/features/play/woundRules.ts";

const unhandled = [];
process.on("unhandledRejection", (e) => unhandled.push(e));
/** Lets every promise settle and Node report the ones nobody caught. */
const flush = () => new Promise((r) => setTimeout(r, 5));
const floor = () => 0, DT = 1 / 60;

/** A zombie on the ground, shot in the chest, then dead; its fall is asked for and refused. */
function shot(t) {
  let starts = 0;
  t.mock.method(Ragdoll, "start", () => { starts++; return Promise.reject(new Error("no engine")); });
  const scene = new T.Scene(), root = new T.Group(), body = new T.Mesh(new T.BoxGeometry(0.6, 1.8, 0.4), new T.MeshBasicMaterial());
  body.name = "body"; body.position.y = 0.9; root.name = "zombie"; root.add(body); scene.add(root); scene.updateMatrixWorld(true);
  const dir = new T.Vector3(0, 0, -1), hit = new T.Raycaster(new T.Vector3(0, 1, 3), dir).intersectObject(body)[0];
  const life = { alive: true }, wounds = new Wounds();
  wounds.strike({ id: "z", root, name: "zombie", alive: () => life.alive }, hit, dir, roundOf("1911"));
  assert.ok(injuries.has(root), "the shot is remembered");
  life.alive = false; unhandled.length = 0;
  assert.equal(wounds.step(DT, floor), true);
  assert.equal(starts, 1, "the fall was asked for");
  return { scene, root, life, wounds, starts: () => starts };
}

test("a refused fall becomes the plain fall and comes to rest", async (t) => {
  const { root, wounds, starts } = shot(t);
  await flush();
  assert.equal(wounds.step(DT, floor), true, "it is falling");
  assert.equal(wounds.step(DT, floor), true);
  let n = 2; while (n < 60 * 30 && wounds.step(DT, floor)) n++;
  assert.ok(n < 60 * 30, "step() returns false once it lies still");
  assert.equal(wounds.step(DT, floor), false);
  const box = new T.Box3().setFromObject(root);
  assert.ok(box.max.y - box.min.y < 1 && Math.abs(box.min.y) < 0.05, `lies on the ground (${box.min.y.toFixed(2)} to ${box.max.y.toFixed(2)})`);
  assert.equal(starts(), 1); assert.equal(injuries.has(root), false);
  assert.deepEqual(unhandled, []);
  wounds.dispose();
});
test("brought back to life, it stands where it stood", async (t) => {
  const { root, life, wounds } = shot(t);
  await flush();
  for (let i = 0; i < 60; i++) wounds.step(DT, floor);
  assert.ok(root.quaternion.angleTo(new T.Quaternion()) > 0.1, "it had tipped over");
  life.alive = true; wounds.step(DT, floor);
  assert.ok(root.quaternion.angleTo(new T.Quaternion()) < 1e-6 && root.position.length() < 1e-6);
  assert.deepEqual(unhandled, []);
  wounds.dispose();
});
test("taken out of the scene or closed before the refusal: nothing is left behind", async (t) => {
  const a = shot(t); a.root.removeFromParent();
  await flush();
  assert.equal(a.wounds.step(0, floor), false);
  let n = 0; while (n < 60 * 30 && a.wounds.step(DT, floor)) n++;
  assert.ok(n < 60 * 30); assert.equal(injuries.has(a.root), false);
  t.mock.restoreAll();
  const b = shot(t); b.wounds.dispose();
  await flush();
  assert.ok(b.root.position.length() < 1e-6 && b.root.quaternion.angleTo(new T.Quaternion()) < 1e-6);
  assert.deepEqual(unhandled, []);
  a.wounds.dispose();
});
