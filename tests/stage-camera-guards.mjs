/**
 * LIVE-44: the orbit camera (models/stage/camera.ts) stays at real numbers when the canvas is hidden (0 × 0) or the
 * lens, picture shape or model size makes no sense, and its shared scratch vectors never reach a caller.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/stage-camera-guards.mjs
 *
 * Covers: src/features/models/stage/camera.ts
 */
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

/* The camera reads one number from the whole viewer (how high the sun stands): a stand-in for it saves loading the app. */
registerHooks({ resolve: (spec, ctx, next) => (spec === "../viewer" && ctx.parentURL?.endsWith("/stage/camera.ts")
  ? { url: "data:text/javascript,export class ModelStage { static SUN_ABOVE = 15; }", format: "module", shortCircuit: true } : next(spec, ctx)) });
const cam = await import("../src/features/models/stage/camera.ts");

function stage({ width = 800, height = 400, fov = 40, aspect = 2 } = {}) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 1000);
  camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
  mesh.name = "box"; mesh.updateMatrixWorld(true);
  const rect = { left: 10, top: 20, width, height };
  const st = {
    camera, rect, mesh, ray: new THREE.Raycaster(), radius: 2, center: new THREE.Vector3(), dirty: false, turntable: false,
    controls: { target: new THREE.Vector3(), minDistance: 0.01, maxDistance: 1000, update() {} },
    renderer: { domElement: { get clientHeight() { return rect.height; }, getBoundingClientRect: () => rect } },
    meshes: () => [mesh], paintOf: () => null, onChange() {}, leaveFollow() {},
  };
  for (const name of ["place", "fitDistance", "cameraInfo", "frameAll", "aim", "frame", "pan", "rayAt", "pick", "toScreen", "setView", "lookAtSun"]) st[name] = cam[name];
  return st;
}
const finite = (v, why) => assert.ok(v.toArray().every(Number.isFinite), `${why}: ${v.toArray()}`);
const near = (a, b, why = "") => assert.ok(Math.abs(a - b) < 1e-9, `${why} ${a} is not ${b}`);
const HIDDEN = [[0, 0], [0, 400], [800, 0], [NaN, NaN]];

test("a hidden canvas: nothing is picked, and the ray is the last good one", () => {
  for (const [w, h] of HIDDEN) {
    const st = stage(), good = st.rayAt(300, 150);
    st.rect.width = w; st.rect.height = h;
    for (const [x, y] of [[10, 20], [300, 150]]) {
      assert.equal(st.pick(x, y), null, `${w} x ${h}`);
      const ray = st.rayAt(x, y);
      finite(ray.origin, `${w} x ${h}`); finite(ray.direction, `${w} x ${h}`);
      assert.ok(ray.equals(good));
      assert.notEqual(ray, st.ray.ray, "the caller's own copy");
    }
    st.rect.width = 800; st.rect.height = 400;
    assert.equal(st.pick(410, 220)?.name, "box", "picks again once shown");
  }
});

test("a hidden canvas from the start still gives a real ray", () => {
  const ray = stage({ width: 0, height: 0 }).rayAt(5, 5);
  finite(ray.origin, "origin"); near(ray.direction.length(), 1);
});

test("the distance to fit a model is what it was for a real view", () => {
  for (const [fov, aspect, radius] of [[40, 2, 3], [40, 0.5, 3], [75, 1, 0.01], [1, 1, 5], [40, 1, 0]]) {
    const f = (fov * Math.PI) / 180, side = 2 * Math.atan(Math.tan(f / 2) * aspect);
    near(stage({ fov, aspect }).fitDistance(radius), (radius * 1.15) / Math.sin(Math.min(f, side) / 2), `${fov} ${aspect} ${radius}`);
  }
});

test("a lens, shape or size that makes no sense still gives a real distance, and the camera keeps its place", () => {
  const odd = [0, -5, NaN, Infinity, -Infinity];
  for (const fov of [40, 180, 360, ...odd]) for (const aspect of [2, 1e-12, ...odd]) for (const radius of [2, ...odd]) {
    const st = stage(), why = `fov ${fov}, aspect ${aspect}, radius ${radius}`;
    Object.assign(st.camera, { fov, aspect }); st.radius = radius;
    const d = st.fitDistance(radius);
    assert.ok(Number.isFinite(d) && d >= 0, `${why}: ${d}`);
    if (radius === 2) assert.ok(d > 0, why);
    for (const go of [() => st.frameAll(true), () => st.aim(30, 60), () => st.lookAtSun()]) { go(); finite(st.camera.position, why); }
  }
  const st = stage(); st.camera.fov = 0; st.camera.aspect = 0;
  st.frame(st.mesh); finite(st.camera.position, "frame");
});

test("pan moves the camera and what it looks at by the same drag, and back again", () => {
  const st = stage();
  st.pan(40, -20);
  const per = (2 * 10 * Math.tan((20 * Math.PI) / 180)) / 400;
  near(st.controls.target.x, -40 * per); near(st.controls.target.y, -20 * per); near(st.controls.target.z, 0);
  near(st.camera.position.x, -40 * per); near(st.camera.position.y, -20 * per); near(st.camera.position.z, 10);
  st.pan(-40, 20);
  near(st.camera.position.length(), 10); near(st.controls.target.length(), 0);
});

test("results are the caller's own: a later call does not change an earlier one", () => {
  const st = stage(), a = st.rayAt(100, 100), kept = a.clone(), hit = st.pick(410, 220), at = hit.point.clone();
  near(at.z, 1);
  const p = new THREE.Vector3(1, 0.5, 0), s = st.toScreen(p), was = { ...s };
  assert.deepEqual(p.toArray(), [1, 0.5, 0], "the point asked about is left alone");
  assert.equal(s.front, true);
  const back = st.rayAt(s.x, s.y);
  assert.ok(back.distanceToPoint(p) < 1e-6, "screen point and ray agree");
  st.rayAt(700, 300); st.pick(420, 230); st.toScreen(new THREE.Vector3()); st.pan(5, 5);
  assert.ok(a.equals(kept)); assert.ok(hit.point.equals(at)); assert.deepEqual(s, was);
});
