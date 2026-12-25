/**
 * LIVE-08, LIVE-08R: aiming in the held view (held/place.ts `posePreviewGun`) and asking for `sightLine` itself cut the rear sight's triangles once, and again only
 * when a sight part is shown, hidden, moved or reshaped. Each frame's pose is checked against a fresh gun's, which has
 * nothing kept. (`tests/sight.mjs` is about what creatures see, not guns.)
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/sight-line-cache.mjs
 *
 * Covers: src/features/models/held/place.ts
 * Red on base: the triangles were cut on every aimed frame.
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { gunFit } from "../src/features/models/held/fit.ts";
import { placeGun, posePreviewGun, sightLine } from "../src/features/models/held/place.ts";

const FIT = gunFit({ min: [-0.1, -0.13, -0.03], max: [0.35, 0.12, 0.08] }, {});
/** `cuts`: how often the rear sight's points were asked for to be cut (only `rearSection` calls `getAttribute`). */
function gun() {
  const group = new T.Group(), holder = new T.Group(), root = new T.Group(), g = { group, holder, root, cuts: 0 };
  group.add(holder); holder.add(root);
  g.piece = (name, x, y, z, w = 0.03, h = 0.02, d = 0.018) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d)); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  g.watch = (m) => { const was = m.geometry.getAttribute; m.geometry.getAttribute = function (n) { g.cuts++; return was.call(this, n); }; return m; };
  g.rear = g.watch(g.piece("g_sight_rear", -0.08, 0.09, 0.012)); g.front = g.piece("g_sight_front", 0.3, 0.094, 0.014);
  g.receiver = g.piece("g_receiver", 0.1, 0.06, 0.01); g.optic = g.piece("g_optic", 0.02, 0.14, 0.011); g.optic.visible = false; g.barrel = g.piece("g_barrel", 0.2, 0.07, 0.01);
  /** One frame as the held view makes it; the cuts it took, and where the gun ended. */
  g.frame = (time = 1.4, aim = 1) => {
    const was = g.cuts; group.position.set(0.001, -0.002, 0); group.rotation.set(0.01, -0.02, 0.003);
    placeGun(holder, FIT, aim); posePreviewGun(group, holder, root, FIT, time, aim);
    g.pose = [...group.position, ...group.quaternion]; return g.cuts - was;
  };
  return g;
}
/** The same changes on a gun never aimed before. */
const fresh = (changes, ...at) => { const g = gun(); for (const c of changes) c(g); g.frame(...at); return g.pose; };

test("200 aimed frames: cut in the first only, the same pose every time", () => {
  const g = gun(); assert.ok(g.frame() > 0); const first = g.pose;
  for (let i = 0; i < 200; i++) { assert.equal(g.frame(), 0); assert.deepEqual(g.pose, first); }
  assert.deepEqual(first, fresh([]));
});
test("breathing and coming up to the eye: not cut again, posed as a fresh gun is", () => {
  const g = gun(); g.frame();
  for (const at of [[0, 0.25], [2.2, 0.6], [5.7, 1], [9, 1]]) { assert.equal(g.frame(...at), 0); assert.deepEqual(g.pose, fresh([], ...at)); }
});
test("from the hip: never cut", () => { const g = gun(); assert.equal(g.frame(1, 0), 0); });
test("a sight part hidden, moved, stretched or reshaped: worked out again, then kept", () => {
  const g = gun(), done = []; g.frame();
  const changes = {
    "front hidden": (x) => { x.front.visible = false; }, "front back": (x) => { x.front.visible = true; },
    "rear moved": (x) => { x.rear.position.y += 0.004; }, "rear turned": (x) => { x.rear.rotation.z = 0.1; }, "rear stretched": (x) => { x.rear.scale.y = 2.2; },
    "rear another shape": (x) => { x.rear.geometry = new T.BoxGeometry(0.03, 0.03, 0.02); x.watch(x.rear); },
    "rear points edited": (x) => { const p = x.rear.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 1.5); p.needsUpdate = true; x.rear.geometry.computeBoundingBox(); },
    "whole gun moved": (x) => { x.root.position.y = 0.002; }, "a second rear blade": (x) => { x.watch(x.piece("g_sight_rear_2", -0.08, 0.11, 0.02)); },
  };
  for (const [name, change] of Object.entries(changes)) {
    change(g); done.push(change);
    assert.ok(g.frame() > 0, name); assert.deepEqual(g.pose, fresh(done), name); assert.equal(g.frame(), 0, name); assert.deepEqual(g.pose, fresh(done), name);
  }
});
test("an optic put on and off: the pose follows, and a part that is no sight changes nothing", () => {
  const g = gun(); g.frame(); const irons = g.pose, on = (x) => { x.optic.visible = true; };
  on(g); g.frame(); assert.notDeepEqual(g.pose, irons); assert.deepEqual(g.pose, fresh([on]));
  g.optic.visible = false; g.frame(); assert.deepEqual(g.pose, irons);
  g.barrel.position.x += 0.1; assert.equal(g.frame(), 0); assert.deepEqual(g.pose, irons);
});
test("two guns side by side keep their own", () => {
  const a = gun(), b = gun(); b.rear.position.y += 0.01; a.frame(); b.frame(); const pa = a.pose, pb = b.pose; assert.notDeepEqual(pa, pb);
  for (let i = 0; i < 5; i++) { assert.equal(a.frame() + b.frame(), 0); assert.deepEqual(a.pose, pa); assert.deepEqual(b.pose, pb); }
});
test("sightLine asked for directly: cut once, shared with aiming, and again only after a change", () => {
  const g = gun(), ask = (gun = g) => { const was = gun.cuts, line = sightLine(gun.root, FIT); return [gun.cuts - was, line]; };
  const [first, line] = ask(); assert.equal(first, 1);
  const [second, again] = ask(); assert.equal(second, 0); assert.deepEqual(again, line);
  assert.equal(g.frame(), 0, "aiming uses the same one"); assert.deepEqual(g.pose, fresh([]));
  line.point.set(9, 9, 9); line.axis.set(0, 1, 0); line.measured = false;
  const [third, kept] = ask(); assert.equal(third, 0); assert.deepEqual(kept, again, "a caller changing its answer changes nothing kept");
  g.rear.position.y += 0.004; const [moved, now] = ask(), other = gun(); other.rear.position.y += 0.004;
  assert.ok(moved > 0); assert.notDeepEqual(now, again); assert.deepEqual(now, ask(other)[1]); assert.equal(ask()[0], 0);
  const up = { ...FIT, sight: [FIT.sight[0], FIT.sight[1] + 0.01, FIT.sight[2]] }, was = g.cuts;
  sightLine(g.root, up); assert.ok(g.cuts > was, "another fitted sight");
});
test("a mesh or shape is known by its uuid: another uuid, all else the same, cuts again once", () => {
  for (const [name, of] of [["mesh", (g) => g.rear], ["geometry", (g) => g.rear.geometry]]) {
    const g = gun(), ask = () => { const was = g.cuts; sightLine(g.root, FIT); return g.cuts - was; }; ask();
    of(g).uuid = T.MathUtils.generateUUID(); assert.ok(ask() > 0, `${name} uuid`); assert.equal(ask(), 0, `${name} uuid kept`);
    assert.equal(g.frame(), 0); assert.deepEqual(g.pose, fresh([]));
  }
});
test("sightLine hands out its own vectors: changing them changes nothing kept", () => {
  const g = gun(); g.frame(); const was = g.pose, line = sightLine(g.root, FIT), again = sightLine(g.root, FIT);
  assert.notEqual(line.point, again.point); assert.deepEqual(line, again); line.point.set(9, 9, 9); line.axis.set(0, 1, 0);
  assert.equal(g.frame(), 0); assert.deepEqual(g.pose, was); assert.deepEqual(sightLine(g.root, FIT), again);
});
