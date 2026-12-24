/**
 * LIVE-45: portals and the reflecting shield (play/portalReflect.ts) survive bad frame times and still shots, keep at
 * most 16 spark bursts, hand out vectors of their own, and let go of the gun for good when they close.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/portal-reflect-guards.mjs
 *
 * Covers: src/features/play/portalReflect.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { PortalPair, bindPortalReflect, usePortalReflect } from "../src/features/play/portalReflect.ts";

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const FT = 1 / 60, BAD = [NaN, Infinity, -Infinity, -1, 0];
const finite = (p, why) => assert.ok(p.toArray().every(Number.isFinite), `${why}: ${p.toArray()}`);
const near = (a, b, why = "") => assert.ok(Math.abs(a - b) < 1e-9, `${why} ${a} is not ${b}`);
/** Blue at the origin facing +z, orange 20 blocks along x facing +x. */
const BLUE = { pos: v(0, 0.9, 0), normal: v(0, 0, 1) }, ORANGE = { pos: v(20, 0.9, 0), normal: v(1, 0, 0) };

/** A stage with one guest, one gun and a player out of the way; portals are placed through `place()`, as a press does. */
function world({ shield = false, portals = true } = {}) {
  usePortalReflect.setState({ shieldReflectEnabled: shield });
  let aim = BLUE;
  const pellets = [], gun = {
    pellet(eye, dir) { pellets.push([eye.clone(), dir.clone()]); }, cast: () => null, tracer() {},
  };
  const original = gun.pellet, shots = [];
  const guest = { root: new THREE.Group(), base: v(0, 0, 3), status: { dead: false } };
  guest.root.position.copy(guest.base);
  const player = { x: 0, y: 51.6, z: 50, yaw: 0, vy: 0, mode: "walk", body: { pos: [0, 50, 50], vel: [0, 0, 0] }, dir: () => [0, 0, -1] };
  const stage = {
    scene: new THREE.Scene(), paused: false, guests: [guest], root: null, world: null, status: {}, gen: null, isDirty: false,
    loop: { running: true }, wakeLoop() {}, groundAt: () => null, oneWorld: () => null,
    playKit: () => ({ gun, doom: { shots }, edits: { target: (_w, eye) => { eye.copy(aim.pos); return { face: aim.normal.toArray(), dist: 0 }; } } }),
  };
  const bound = bindPortalReflect(stage, player);
  if (portals) { bound.place(); aim = ORANGE; bound.place(); }
  const points = () => { const list = []; stage.scene.traverse((o) => o.isPoints && list.push(o)); return list; };
  return { stage, player, guest, gun, original, pellets, shots, bound, points, frame: (dt = FT) => player.onPhysicsFrame(dt) };
}

test("cross gives vectors of its own each time, and leaves what it was given alone", () => {
  const pair = new PortalPair(); pair.place("blue", BLUE); pair.place("orange", ORANGE);
  const start = v(0.1, 1, 1), delta = v(0, 0, -2);
  const a = pair.cross(start, delta), pos = a.pos.clone(), velocity = a.velocity.clone();
  finite(a.pos, "pos"); near(a.distance, 1); near(a.pos.x, 20.6); near(a.velocity.x, 2); near(a.velocity.length(), 2);
  const b = pair.cross(v(22, 0.9, 0.2), v(-5, 0, 0));
  assert.ok(a.pos.equals(pos) && a.velocity.equals(velocity), "the first answer still stands");
  assert.notEqual(a.pos, b.pos); assert.notEqual(a.velocity, b.velocity);
  b.pos.set(9, 9, 9); b.velocity.set(9, 9, 9);
  assert.deepEqual([...pair.surfaces.blue.pos, ...pair.surfaces.blue.normal], [0, 0.9, 0, 0, 0, 1]);
  assert.deepEqual([...start, ...delta], [0.1, 1, 1, 0, 0, -2]);
  assert.equal(pair.cross(v(2, 1, 1), delta), undefined, "beside the ring");
});

test("cross never answers with NaN", () => {
  const pair = new PortalPair(); pair.place("blue", BLUE); pair.place("orange", ORANGE);
  for (const bad of [NaN, Infinity, -Infinity]) for (const at of [0, 1, 2]) {
    const start = v(0, 1, 1), delta = v(0, 0, -2);
    assert.equal(pair.cross(start, delta.clone().setComponent(at, bad)), undefined, `delta ${bad} at ${at}`);
    const hit = pair.cross(start.setComponent(at, bad), delta);
    if (hit) { finite(hit.pos, "pos"); assert.ok(Number.isFinite(hit.distance)); }
  }
  assert.equal(pair.cross(v(0, 1, 1), v(0, 0, 0)), undefined, "standing still");
});

test("bad frame times move nobody, and the portals still work after them", () => {
  const w = world(), { guest } = w;
  w.frame();
  for (const dt of BAD) { w.frame(dt); assert.deepEqual(guest.base.toArray(), [0, 0, 3], `dt ${dt}`); }
  guest.base.z = 1; guest.root.position.z = 1; w.frame();
  guest.base.z = -0.5; guest.root.position.z = -0.5; w.frame();
  assert.ok(guest.base.x > 20, `through: ${guest.base.toArray()}`);
  const at = guest.base.x;
  for (const dt of BAD) w.frame(dt);
  assert.equal(guest.base.x, at, "a bad time in mid flight");
  w.frame();
  near(guest.base.x - at, 1.5, "it leaves as fast as it went in"); finite(guest.root.position, "root");
  /* The wait after a jump runs out: the clock was not poisoned, and it no longer flies on. */
  for (let i = 0; i < 60; i++) w.frame();
  const rest = guest.base.clone();
  w.frame(); w.frame();
  assert.ok(guest.base.equals(rest), "it stops flying once the wait is over");
  w.bound.dispose();
});

test("the player goes through too, once per wait", () => {
  const w = world(), b = w.player.body;
  Object.assign(b, { pos: [0, 0, 0.5], vel: [0, 0, -6] });
  for (const dt of BAD) w.frame(dt);
  assert.deepEqual(b.pos, [0, 0, 0.5]);
  w.frame();
  near(b.pos[0], 20.9); near(b.vel[0], 6); near(b.vel[2], 0);
  w.bound.dispose();
});

test("at most 16 spark bursts, the oldest let go first and freed", () => {
  const w = world({ shield: true, portals: false });
  w.player.body.pos = [0, 0, 0];
  const freed = [], add = () => ({ at: v(0, 1, -2), dir: v(0, 0, 1), speed: 200 });
  const seen = [];
  for (let i = 0; i < 40; i++) {
    w.shots.length = 0; w.shots.push(add());
    w.frame(1e-2);
    near(w.shots[0].dir.z, -1, "sent back");
    for (const p of w.points()) if (!seen.includes(p)) { seen.push(p); p.geometry.addEventListener("dispose", () => freed.push(p)); p.material.addEventListener("dispose", () => freed.push(p)); }
    assert.ok(w.points().length <= 16, `${w.points().length}`);
  }
  w.shots.length = 0;
  for (let i = 0; i < 50; i++) w.shots.push(add());
  w.frame(1e-3);
  w.shots.length = 0;
  for (let i = 0; i < 50; i++) w.shots.push(add());
  w.frame(1e-2);
  assert.equal(w.points().length, 16);
  assert.equal(freed.length, seen.length * 2, "geometry and material of each old one");
  w.shots.length = 0;
  for (let i = 0; i < 30; i++) w.frame(1e-2);
  assert.equal(w.points().length, 0, "they fade as before");
  w.bound.dispose();
});

test("a shot that hardly moves keeps its direction", () => {
  const w = world(), shot = { at: v(0, 1, 0), dir: v(0, 0, -1), speed: 1e-9 };
  w.shots.push(shot); w.frame();
  assert.deepEqual(shot.dir.toArray(), [0, 0, -1]); assert.deepEqual(shot.at.toArray(), [0, 1, 0]);
  shot.speed = 60; w.frame();
  near(shot.dir.x, 1); near(shot.dir.length(), 1); assert.ok(shot.at.x > 20);
  w.bound.dispose();
});

test("closing gives the gun back for good, even if something still calls the old frame", () => {
  const w = world({ shield: true }), held = w.player.onPhysicsFrame;
  w.frame();
  assert.notEqual(w.gun.pellet, w.original, "bound");
  w.gun.pellet(v(0, 1, 2), v(0, 0, -1), {}, "", 0, 1, v(0, 1, 2), {});
  near(w.pellets[0][0].x, 20.6); near(w.pellets[0][1].x, 1);
  const wrapper = w.gun.pellet;
  w.bound.dispose();
  assert.equal(w.gun.pellet, w.original); assert.equal(w.player.onPhysicsFrame, undefined);
  held(FT);
  assert.equal(w.gun.pellet, w.original, "not bound again");
  wrapper(v(0, 1, 2), v(0, 0, -1), {}, "", 0, 1, v(0, 1, 2), {});
  assert.deepEqual(w.pellets[1][0].toArray(), [0, 1, 2], "an old hook is a plain shot");
  w.bound.dispose();
  usePortalReflect.setState({ shieldReflectEnabled: false });
});
