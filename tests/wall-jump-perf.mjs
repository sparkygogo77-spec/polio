/**
 * LIVE-26: a bad frame time never leaves a wall-jump flip stuck or feeds NaN to the camera and gun; the gun turns
 * exactly about its grip (hip) or the eye (ADS) without making new vectors; walls are found just as before.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/wall-jump-perf.mjs
 *
 * Covers: src/features/play/wallJump.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { WALL_JUMP_DEFAULTS, WallJumpMotion, detectWall, poseWallJumpGun, sampleGunFlip } from "../src/features/play/wallJump.ts";

const BAD = [NaN, -1, Infinity, -Infinity, undefined];
const event = (id = 1) => ({ id, at: 0, side: "left", spinSign: 1, chain: 1, normal: [1, 0] });
const allFinite = (frame, why) => {
  for (const [k, v] of Object.entries(frame)) if (typeof v === "number") assert.ok(Number.isFinite(v), `${why}: ${k} = ${v}`);
};
/** Ordinary 60 fps frames until the flip ends; fails if it never does. */
const framesToEnd = (m, ev, fov, cfg, why) => {
  for (let i = 1; i <= 120; i++) {
    const f = m.step(1 / 60, ev, fov, cfg);
    allFinite(f, why);
    if (!f.active) return i;
  }
  assert.fail(`${why}: flip never ended`);
};

test("a bad dt counts as no time: the frame repeats, and the flip ends when it should", () => {
  const cleanFrames = framesToEnd(new WallJumpMotion(), event(), 70, WALL_JUMP_DEFAULTS, "clean");
  for (const bad of BAD) {
    const m = new WallJumpMotion(), ev = event();
    const first = m.step(bad, ev); // on the very frame the jump fires
    allFinite(first, `dt ${bad} at launch`);
    assert.equal(first.active, true);
    assert.equal(first.gunProgress, 0);
    const before = m.step(1 / 60, ev);
    assert.ok(before.gunProgress > 0);
    assert.deepEqual(m.step(bad, ev), before, `dt ${bad} mid-flip`);
    assert.equal(framesToEnd(m, ev, 70, WALL_JUMP_DEFAULTS, `dt ${bad}`), cleanFrames - 1);
    assert.equal(m.step(1 / 60, event(2)).active, true, "the next jump still flips");
  }
});

test("bad FOV and durations fall back to the usual ones", () => {
  const want = new WallJumpMotion().step(0.1, event());
  for (const bad of [NaN, -1, 0, Infinity]) {
    assert.deepEqual(new WallJumpMotion().step(0.1, event(), bad), want, `fov ${bad}`);
    const cfg = { ...WALL_JUMP_DEFAULTS, flipDuration: bad, cameraDuration: bad };
    assert.deepEqual(new WallJumpMotion().step(0.1, event(), 70, cfg), want, `durations ${bad}`);
    framesToEnd(new WallJumpMotion(), event(), bad, cfg, `all ${bad}`);
  }
});

test("the gun turns exactly about the grip at the hip and the eye in ADS, with no clones", () => {
  const grip = new THREE.Vector3(0.05, -0.12, 0.2), eye = new THREE.Vector3(-0.01, 0.09, 0.31);
  const realClone = THREE.Vector3.prototype.clone;
  let clones = 0, posed = 0, counting = false; // `new Object3D()` clones its own up vector, so count only the pose
  THREE.Vector3.prototype.clone = function () { if (counting) clones++; return realClone.call(this); };
  try {
    for (const gunStyle of ["invert", "barrel360", "whip"]) for (const side of ["left", "right", "front"]) for (const spin of [1, -1])
      for (const aim of [0, 0.5, 1]) for (const avail of [0.4, 1]) for (let u = 0.05; u < 1; u += 0.1) {
        const wj = { active: true, ...sampleGunFlip(u, spin, side, 90, { ...WALL_JUMP_DEFAULTS, gunStyle }) };
        const holder = new THREE.Object3D();
        holder.position.set(0.2, -0.25, -0.6);
        holder.rotation.set(0.1, -0.2, 0.05);
        holder.scale.setScalar(0.8);
        holder.updateMatrix();
        const turned = holder.quaternion.clone();
        const pivot = new THREE.Vector3().copy(grip).lerp(eye, aim);
        const want = new THREE.Vector3().copy(pivot).applyMatrix4(holder.matrix);
        want.x += wj.orbitX * (1 - aim) * avail; // the sweep across the screen is hip-only
        want.y += wj.orbitY * (1 - aim) * avail;
        want.z += wj.orbitZ * (1 - aim) * avail;
        counting = true;
        const loose = poseWallJumpGun(holder, grip, eye, wj, aim, avail);
        counting = false;
        const gap = new THREE.Vector3().copy(pivot).applyMatrix4(holder.matrix).distanceTo(want);
        assert.ok(gap < 1e-12, `${gunStyle} ${side} aim ${aim} u ${u.toFixed(2)}: pivot moved ${gap}`);
        assert.ok(holder.quaternion.angleTo(turned) > 1e-6, "the gun really turned");
        assert.equal(loose, wj.supportLoose * (1 - aim) * avail);
        posed++;
      }
  } finally {
    THREE.Vector3.prototype.clone = realClone;
  }
  assert.ok(posed > 500);
  assert.equal(clones, 0);
  assert.deepEqual([grip.toArray(), eye.toArray()], [[0.05, -0.12, 0.2], [-0.01, 0.09, 0.31]], "the caller's points are untouched");
});

/** `detectWall` as it was before LIVE-26, word for word in behaviour. */
function oldDetectWall(solid, pos, height, yaw, playerWidth = 0.6, probeDist = 0.22) {
  const half = playerWidth / 2, reach = half + probeDist, lateral = half * 0.65;
  const yLow = pos[1] + 0.32, yHigh = pos[1] + Math.max(0.7, height - 0.32);
  const sampleYs = [yLow, (yLow + yHigh) * 0.5, yHigh];
  const hasWall = (x, z, axis) => {
    let hits = 0;
    for (const y of sampleYs) {
      const fy = Math.floor(y);
      if (axis === "x") {
        const fx = Math.floor(x);
        if (solid(fx, fy, Math.floor(z - lateral)) || solid(fx, fy, Math.floor(z + lateral))) hits++;
      } else {
        const fz = Math.floor(z);
        if (solid(Math.floor(x - lateral), fy, fz) || solid(Math.floor(x + lateral), fy, fz)) hits++;
      }
    }
    return hits >= 2;
  };
  let nx = 0, nz = 0;
  const parts = [];
  if (hasWall(pos[0] + reach, pos[2], "x")) { nx -= 1; parts.push(`+x:${Math.floor(pos[0] + reach)}`); }
  if (hasWall(pos[0] - reach, pos[2], "x")) { nx += 1; parts.push(`-x:${Math.floor(pos[0] - reach)}`); }
  if (hasWall(pos[0], pos[2] + reach, "z")) { nz -= 1; parts.push(`+z:${Math.floor(pos[2] + reach)}`); }
  if (hasWall(pos[0], pos[2] - reach, "z")) { nz += 1; parts.push(`-z:${Math.floor(pos[2] - reach)}`); }
  const len = Math.hypot(nx, nz);
  if (len < 1e-4) return null;
  nx /= len;
  nz /= len;
  const sideDot = nx * Math.cos(yaw) + nz * -Math.sin(yaw);
  const side = sideDot > 0.35 ? "left" : sideDot < -0.35 ? "right" : "front";
  const spinSign = side === "left" ? 1 : side === "right" ? -1 : sideDot >= 0 ? 1 : -1;
  return { normal: [nx, nz], side, spinSign, wallKey: parts.join("|") };
}

test("detectWall finds the same contacts and wallKeys as before, over random blocks", () => {
  let seed = 26;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const parts = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const sides = new Set();
  for (let i = 0; i < 20000; i++) {
    const salt = Math.floor(rnd() * 1e6), fill = 0.15 + rnd() * 0.5;
    // whole columns mostly, with some single blocks, so walls, curbs and gaps all turn up
    const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + salt) * 43758.5453; return s - Math.floor(s); };
    const solid = (x, y, z) => hash(x, 0, z) < fill || hash(x, y + 50, z) < 0.15;
    const pos = [rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4], height = rnd() < 0.3 ? 0.9 : 1.8, yaw = rnd() * 14 - 7;
    const got = detectWall(solid, pos, height, yaw);
    assert.deepStrictEqual(got, oldDetectWall(solid, pos, height, yaw));
    parts[got ? got.wallKey.split("|").length : 0]++;
    if (got) sides.add(got.side);
  }
  for (const n of [0, 1, 2, 3]) assert.ok(parts[n] > 100, `${n}-wall cases: ${parts[n]}`);
  assert.deepEqual([...sides].sort(), ["front", "left", "right"]);
});
