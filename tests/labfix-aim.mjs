#!/usr/bin/env node
/**
 * 🔦 LABFIX (J, 16 Dec 2026: "the target and physics of this simulation and everything is moving extremely weird it is not
 * close at all"): the reticle, the gun's sight and where the shot lands are one point on the screen, in any pose; the kick
 * and the sway come back to rest; the arms are the slim first-person size. No browser.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/labfix-aim.mjs
 */
import * as THREE from "three";
import { hitWall, lookDir, reticlePx, screenOf, viewPx } from "../src/features/models/held/aimRules.ts";
import { FP_ARM, placeGun } from "../src/features/models/held/place.ts";
import { gunFit } from "../src/features/models/held/fit.ts";
import { Recoil } from "../src/features/play/gunRules.ts";
import { HandMotion } from "../src/features/play/hand.ts";

let fail = 0;
const ok = (c, m, why = "") => { console.log(`${c ? "ok  " : "FAIL"} ${m}${c || !why ? "" : ` (${why})`}`); if (!c) fail++; };
const px = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---- the shot lands on the reticle: the eye's line out of the middle, hit on the target's wall, back on the screen ---- */
const W = 1280, H = 720;
const poses = [[0, 0], [0.4, 0.1], [-0.9, -0.3], [1.05, 0.45], [-0.2, 0.25]];
for (const [yaw, pitch] of poses) for (const fov of [70, 70 * 0.78]) {
  const eye = [0.03, 1.62, 0], dir = lookDir(yaw, pitch);
  /* a wall ahead of the look, wherever it points */
  const wall = dir[2] > 0.05 ? hitWall(eye, dir, 10) : [eye[0] + dir[0] * 8, eye[1] + dir[1] * 8, eye[2] + dir[2] * 8];
  const s = screenOf(wall, eye, dir, fov, W, H);
  ok(!!s && px(s, reticlePx(W, H)) < 1, `the shot at yaw ${yaw}, pitch ${pitch}, fov ${fov.toFixed(1)} lands on the reticle`, JSON.stringify(s));
}

/* ---- aimed, the gun's sight is on the reticle at every width and zoom ---- */
const FIT_1911 = { long: false, scale: 2.6, grip: [0.0236, 0.052, 0], off: [0.0356, 0.04, 0], sight: [0.01, 0.133, 0], muzzle: [0.199, 0.114, 0], port: [0.083, 0.12, 0.012] };
const b = (x0, y0, z0, x1, y1, z1) => ({ min: [x0, y0, z0], max: [x1, y1, z1] });
const RIFLE = gunFit(b(-0.42, -0.12, -0.03, 0.46, 0.1, 0.03), { trigger: b(-0.05, -0.04, -0.005, -0.02, -0.01, 0.005), mag: b(0.0, -0.18, -0.02, 0.06, -0.02, 0.02), barrel: b(0.2, 0.0, -0.01, 0.46, 0.03, 0.01) });
ok(RIFLE.long, "the test rifle is a long gun");
for (const [name, fit] of [["1911", FIT_1911], ["rifle", RIFLE]]) {
  for (const [w, h, fov] of [[1280, 720, 70], [700, 700, 78], [420, 760, 96], [1280, 720, 61.6]]) {
    const holder = new THREE.Group();
    placeGun(holder, fit, 1);
    const sight = new THREE.Vector3(...fit.sight).applyMatrix4(holder.matrix).toArray();
    const s = viewPx(sight, fov, w, h);
    ok(!!s && px(s, reticlePx(w, h)) < 1, `${name} aimed: the sight is on the reticle at ${w}x${h}, ${fov}°`, JSON.stringify(s));
    /* the barrel line runs straight up the middle to the muzzle: the muzzle is under the sight, not off to a side */
    const m = viewPx(new THREE.Vector3(...fit.muzzle).applyMatrix4(holder.matrix).toArray(), fov, w, h);
    ok(!!m && Math.abs(m[0] - w / 2) < 1.5, `${name} aimed: the muzzle is on the middle line`, JSON.stringify(m));
  }
  /* a dot sight: the dot itself, not the iron sight, comes to the middle */
  const holder = new THREE.Group(), dot = new THREE.Vector3(fit.sight[0] + 0.02, fit.sight[1] + 0.025, 0);
  placeGun(holder, fit, 1, undefined, dot);
  const s = viewPx(dot.clone().applyMatrix4(holder.matrix).toArray(), 70, W, H);
  ok(!!s && px(s, reticlePx(W, H)) < 1, `${name} with a dot sight: the dot is on the reticle`, JSON.stringify(s));
}

/* ---- the kick: a damped spring, back on the reticle and still ---- */
{
  const r = new Recoil(), fit = FIT_1911, holder = new THREE.Group();
  for (let i = 0; i < 3; i++) r.kick(1, () => 0.8);
  let peak = 0, prev = Infinity, rings = 0;
  for (let t = 0; t < 1.5; t += 1 / 60) {
    r.step(1 / 60); placeGun(holder, fit, 1, r);
    const s = viewPx(new THREE.Vector3(...fit.sight).applyMatrix4(holder.matrix).toArray(), 70, W, H), d = px(s, reticlePx(W, H));
    peak = Math.max(peak, d); if (d > prev + 0.5 && t > 0.1) rings++; prev = d;
  }
  ok(peak > 0.1 && peak < 40, "aimed, a shot moves the sight a little and no more", peak.toFixed(1));
  ok(prev < 1 && !r.moving(), "and it settles back on the reticle within 1.5 s", `${prev.toFixed(2)} px`);
  ok(rings <= 2, "it settles, it does not ring on and on", String(rings));
  ok(Math.abs(r.yaw) < 1e-3 && Math.abs(r.up) < 1e-3, "the sideways kick and the lift settle too", `${r.yaw} ${r.up}`);
}

/* ---- the sway: the gun lags a turn, then comes back to rest; standing still, nothing moves ---- */
{
  const m = new HandMotion(); let p = m.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true);
  for (let i = 0; i < 30; i++) p = m.step(1 / 60, { yaw: 0, pitch: 0 }, { dx: 0, dz: 0 }, true);
  ok(Math.abs(p.sway[0]) + Math.abs(p.sway[1]) < 1e-9, "standing still, the gun does not sway", JSON.stringify(p.sway));
  p = m.step(1 / 60, { yaw: 0.5, pitch: -0.2 }, { dx: 0, dz: 0 }, true);
  ok(Math.abs(p.sway[1]) > 0.01, "a turn leaves the gun a little behind", JSON.stringify(p.sway));
  for (let i = 0; i < 90; i++) p = m.step(1 / 60, { yaw: 0.5, pitch: -0.2 }, { dx: 0, dz: 0 }, true);
  ok(Math.abs(p.sway[0]) + Math.abs(p.sway[1]) < 1e-4, "and it catches up and rests", JSON.stringify(p.sway));
}

/* ---- the arms: slim beside the gun ---- */
ok(FP_ARM > 0.5 && FP_ARM < 0.85, "the first-person arms are drawn smaller than the skin arm", String(FP_ARM));

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
