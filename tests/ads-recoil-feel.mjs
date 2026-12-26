// No server. node tests/ads-recoil-feel.mjs
// Covers: src/features/play/adsViewmodelRules.ts, src/features/play/sniperAds.ts, src/features/play/gunRules.ts,
// src/features/play/recoilAndPellets.ts, src/features/play/shotPattern.ts, src/features/play/gun.ts,
// src/features/models/held/place.ts, src/features/models/held/hands.ts, src/features/play/gunSettings/GunSettingsBody.tsx
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });

const kept = new Map();
globalThis.localStorage = {
  getItem: (k) => kept.get(k) ?? null,
  setItem: (k, v) => void kept.set(k, String(v)),
  removeItem: (k) => void kept.delete(k),
};

const {
  adsEyeDistance, clampAdsRearZ, defaultAdsPersp, MIN_ADS_EYE_DIST,
  solveAdsOptics, solveAdsPerspective, SIGHT_STORAGE_KEY,
} = await import("../src/features/play/adsViewmodelRules.ts");
const { sniperSight } = await import("../src/features/play/sniperAds.ts");
const { Recoil } = await import("../src/features/play/gunRules.ts");
const { GUN_FEEL, gunClassOf, gunFeel } = await import("../src/features/play/recoilAndPellets.ts");
const { gunKick, shotMotion } = await import("../src/features/play/shotPattern.ts");
const { defaultsFor, deriveBallistics } = await import("../src/features/play/ballistics.ts");
const { adsGunOf, GunPlay, recoilWeaponOf } = await import("../src/features/play/gun.ts");
const { applyAdsPoseAngles, placeGun, poseFor, posePreviewGun, setPose, sightLine } = await import("../src/features/models/held/place.ts");
const { FpHands, scaleFirstPersonGun, scaleWorldGun } = await import("../src/features/models/held/hands.ts");
const { FIST } = await import("../src/features/skins/body.ts");
const { HeldMan } = await import("../src/features/models/held/man.ts");
const { HeldCopy } = await import("../src/features/models/held/item.ts");
const { partValues, resetPart, setValue } = await import("../src/features/models/anvil/tune.ts");
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const { GunSettingsBody } = await import("../src/features/play/gunSettings/GunSettingsBody.tsx");
const { SniperAds } = await import("../src/features/play/SniperAdsPanel.tsx");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b} (eps=${eps})`);

/* ── 1. Optical adsPersp math across weapon classes, oversized pistol guard & near-plane clamp ── */
{
  // Per-class default rear-sight perspective shrink: optic=0, pistol=0.42, rifle/SMG=0.74, iron sniper=0.82
  assert.equal(defaultAdsPersp("DSR-50", true), 0);
  assert.equal(defaultAdsPersp("opus56low_gun_ballista_p3.glb", true), 0);
  assert.equal(defaultAdsPersp("gun_b23r_astra_med_v2.glb", false), 0.42);
  assert.equal(defaultAdsPersp("M1911", false), 0.42);
  assert.equal(defaultAdsPersp("Desert Eagle", false), 0.42);
  assert.equal(defaultAdsPersp("gun_stg44_anim_v1.glb", false), 0.74);
  assert.equal(defaultAdsPersp("opus56low_gun_galil_p3.glb", false), 0.74);
  assert.equal(defaultAdsPersp("MP5A3", false), 0.74);
  assert.equal(defaultAdsPersp("gun_ballista_2200_hx_v1.glb", false), 0.82);
  assert.equal(defaultAdsPersp("Kar98k", false), 0.82);

  // Oversized pistol GLBs (len > 0.5m -> fit.long === true) stay at 0.62 m arm's-length eye relief
  assert.equal(adsEyeDistance("m1911", true, "gun_b23r_astra_med_v2.glb"), 0.62);
  assert.equal(adsEyeDistance("deagle", true, "Desert Eagle"), 0.62);
  assert.equal(adsEyeDistance("raygun_pap", true, "Ray Gun"), 0.62);
  assert.equal(adsEyeDistance("m16", true, "STG-44"), 0.205);
  assert.equal(adsEyeDistance("awm", true, "Ballista"), 0.24);

  // Hipfire (aimBlend = 0) never distorts FOV or shifts distance
  for (const [gun, name, long] of [["m1911", "B23R", false], ["m16", "Galil", true], ["awm", "Ballista", true]]) {
    const hip = solveAdsOptics({ baseFov: 70, gun, long, name, hasOptic: false, aimBlend: 0 });
    assert.equal(hip.fov, 70);
    assert.equal(hip.extraDist, 0);
    const full = solveAdsOptics({ baseFov: 61.6, gun, long, name, hasOptic: false, aimBlend: 1 });
    assert.ok(full.fov < 61.6 && full.fov > 20, `${name} telephoto fov ${full.fov}`);
    assert.ok(full.extraDist > 0, `${name} extraDist ${full.extraDist}`);
    assert.ok(full.finalDist >= MIN_ADS_EYE_DIST);
  }

  // Iron-sight sniper shrinks rear-vs-front foreshortening strictly more than pistol, less distortion
  const ratioOf = (gun, name, long) => {
    const o = solveAdsOptics({ baseFov: 61.6, gun, long, name, hasOptic: false, aimBlend: 1 });
    return (o.finalDist + 0.3) / o.finalDist;
  };
  const rawLongRatio = (0.205 + 0.3) / 0.205;
  assert.ok(ratioOf("m16", "Galil", true) < rawLongRatio * 0.82, "rifle adsPersp trims rear bulk >= 18%");
  assert.ok(ratioOf("awm", "Ballista", true) < (0.24 + 0.3) / 0.24 * 0.8, "iron sniper adsPersp trims rear bulk >= 20%");

  // Near-plane clamp prevents negative adsDist + sniper pull/lean from clipping behind camera
  const extreme = solveAdsOptics({
    baseFov: 61.6, gun: "m16", long: true, name: "Galil",
    adsDist: -0.25, adsPersp: 0, aimBlend: 1, camPull: 0.05,
  });
  assert.equal(extreme.clamped, true);
  assert.equal(extreme.finalDist, MIN_ADS_EYE_DIST);
  assert.ok(clampAdsRearZ(0.045, 1) < -0.18, "behind-camera rear sight gets pushed forward of near plane");
  assert.equal(clampAdsRearZ(-0.25, 1), 0, "safe rear sight untouched");
  assert.equal(clampAdsRearZ(0.045, 0), 0, "hipfire never clamped");

  // Non-finite inputs never produce NaN/Infinity
  for (const bad of [NaN, Infinity, -Infinity]) {
    const out = solveAdsOptics({ baseFov: bad, gun: "m16", long: true, adsDist: bad, adsPersp: bad, aimBlend: bad, camPull: bad });
    for (const v of [out.eyeDist, out.safeEye, out.persp, out.fov, out.extraDist, out.finalDist]) {
      assert.ok(Number.isFinite(v), `non-finite optics value ${v}`);
    }
    assert.ok(Number.isFinite(clampAdsRearZ(bad, 1)));
    assert.ok(Number.isFinite(solveAdsPerspective(bad, bad, bad, bad).fov));
  }
}
console.log("PASS 1. optical adsPersp across weapon classes, oversized pistol guard & near-plane clamp");

/* ── 2. Iron-sight Ballista stays 'iron', optic lens centering ignores mounts/turrets, dot XYZ applied ── */
{
  assert.equal(sniperSight("gun_ballista_2200_hx_v1.glb", "", false, false), "iron");
  assert.equal(sniperSight("opus56low_gun_ballista_p3.glb", "", false, true), "sniper_scope");
  assert.equal(sniperSight("gun_ballista_2200_hx_v1.glb", "scope", false, false), "sniper_scope");
  assert.equal(sniperSight("M82", "", false), "sniper_scope");

  // Optic mesh with a tall under-rail clamp + elevation turret vs centered glass lens tube
  const root = new THREE.Group();
  const scope = new THREE.Group(); scope.name = "g_scope"; root.add(scope);
  const addPart = (name, x, y, z, w, h, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
    m.name = name; m.position.set(x, y, z); scope.add(m);
  };
  addPart("scope_mount_clamp", 0, 0.04, 0, 0.08, 0.05, 0.04);
  addPart("scope_turret_knob", 0, 0.145, 0.025, 0.02, 0.03, 0.02);
  addPart("scope_lens_front", 0.06, 0.1, 0, 0.01, 0.03, 0.03);
  addPart("scope_lens_rear", -0.06, 0.1, 0, 0.01, 0.03, 0.03);
  const fit = { long: true, scale: 1, grip: [0, 0, 0], off: [0.2, 0, 0], sight: [0, 0.08, 0], muzzle: [0.5, 0.05, 0], port: [0, 0.05, 0.01] };
  const sl = sightLine(root, fit);
  assert.equal(sl.hasOptic, true);
  near(sl.point.y, 0.1, 1e-6);
  near(sl.point.z, 0, 1e-6);
}
console.log("PASS 2. iron Ballista stays 'iron' and optic lens centering ignores mounts/turrets");

/* ── 3. Multi-axis Recoil impulse, damping, weapon-class scaling, NaN safety & convergence ── */
{
  const classes = ["pistol", "smg", "rifle", "shotgun", "sniper", "special"];
  const peaks = {};
  for (const cls of classes) {
    const r = new Recoil();
    r.feel = GUN_FEEL[cls];
    let backPeakT = 0, pitchPeakT = 0, backPeak = 0, pitchPeak = 0, maxRoll = 0, maxYaw = 0, maxSide = 0;
    // Skewed rand exercises horizontal kick variance, roll twist & lateral shove
    let idx = 0;
    const seq = [0.85, 0.9, 0.15, 0.2, 0.78, 0.82];
    r.kick(0, () => seq[idx++ % seq.length], 1);
    for (let i = 1; i <= 240; i++) {
      const t = i / 120;
      r.step(1 / 120);
      for (const v of [r.pitch, r.yaw, r.back, r.up, r.roll, r.side, r.climb, r.drift]) {
        assert.ok(Number.isFinite(v), `${cls} produced non-finite recoil ${v}`);
      }
      if (r.back > backPeak) { backPeak = r.back; backPeakT = t; }
      if (r.pitch > pitchPeak) { pitchPeak = r.pitch; pitchPeakT = t; }
      maxRoll = Math.max(maxRoll, Math.abs(r.roll));
      maxYaw = Math.max(maxYaw, Math.abs(r.yaw));
      maxSide = Math.max(maxSide, Math.abs(r.side));
    }
    assert.ok(backPeak > 0.04 && pitchPeak > 2, `${cls} peaks: back=${backPeak}, pitch=${pitchPeak}`);
    assert.ok(backPeakT < pitchPeakT, `${cls} -X kickback (${backPeakT}s) peaks ahead of pitch climb (${pitchPeakT}s)`);
    assert.ok(maxRoll > 0.5 && maxYaw > 0.3 && maxSide > 0.0005, `${cls} multi-axis roll=${maxRoll} yaw=${maxYaw} side=${maxSide}`);
    // Full recovery settle within 2.5 s
    for (let i = 0; i < 180; i++) r.step(1 / 60);
    assert.equal(r.moving(), false, `${cls} recoil must converge cleanly`);
    assert.equal(r.climb, 0);
    assert.equal(r.drift, 0);
    peaks[cls] = { backPeakT, pitchPeakT, backPeak, pitchPeak };
  }
  // Heavier weapons settle slower than snappy pistols/SMGs
  assert.ok(peaks.sniper.pitchPeakT > peaks.pistol.pitchPeakT, "sniper recoil rolls slower than pistol");
  assert.ok(peaks.shotgun.pitchPeakT > peaks.smg.pitchPeakT, "shotgun recoil rolls slower than SMG");

  // Rapid-fire burst stress + adversarial NaN/Infinity/negative inputs: zero NaN/Infinity and bounded recovery
  const stress = new Recoil();
  stress.feel = { ...GUN_FEEL.rifle, hold: NaN, recover: -5, climbMax: 0 };
  for (let i = 0; i < 100; i++) {
    stress.kick(i % 2 ? NaN : 0.2, () => (i % 3 === 0 ? NaN : 0.99), i % 5 === 0 ? Infinity : 2.5, { rise: 3, back: 2, roll: 4 });
    stress.jolt(i % 4 === 0 ? NaN : 50, i % 4 === 0 ? Infinity : 2);
    stress.step(i % 7 === 0 ? NaN : 1 / 60);
    for (const v of [stress.pitch, stress.yaw, stress.back, stress.up, stress.roll, stress.side, stress.climb, stress.drift]) {
      assert.ok(Number.isFinite(v), `stress step ${i} non-finite ${v}`);
    }
  }
  for (let i = 0; i < 400; i++) stress.step(1 / 60);
  assert.equal(stress.moving(), false, "stress recoil still converges cleanly");
  stress.reset();
  assert.equal(stress.pitch, 0); assert.equal(stress.side, 0); assert.equal(stress.climb, 0);

  // Modern BO2/LanternLive weapons map to their true recoil & ballistics classes (never 9mm 1911 fallback)
  assert.equal(gunClassOf("gun_ballista_2200_hx_v1.glb"), "sniper");
  assert.equal(gunClassOf("opus56low_gun_galil_p3.glb"), "rifle");
  assert.equal(gunClassOf("gun_stg44_anim_v1.glb"), "rifle");
  assert.equal(gunClassOf("gun_mp7.glb"), "smg");
  assert.equal(gunKick("gun_ballista_2200_hx_v1.glb").family, "sniper");
  assert.equal(gunKick("helium_high_gun_dsr50_v2.glb").family, "sniper");
  assert.equal(gunKick("opus56low_gun_galil_p3.glb").family, "ak");
  assert.equal(gunKick("gun_stg44_anim_v1.glb").family, "ak");
  assert.equal(gunKick("gun_mp7.glb").family, "mp5");
  assert.equal(gunKick("trench").family, "shotgun");
  assert.equal(defaultsFor("gun_ballista_2200_hx_v1.glb").bulletMm, 12.7);
  assert.equal(deriveBallistics("gun_ballista_2200_hx_v1.glb", defaultsFor("gun_ballista_2200_hx_v1.glb")).canBurst, true);
  assert.ok(shotMotion("gun_ballista_2200_hx_v1.glb", 0).shape.back > shotMotion("1911", 0).shape.back);
  assert.equal(gunFeel("gun_ballista_2200_hx_v1.glb").kind, "sniper");
  // .50 snipers never fall to the 1911 or the Deagle's /\.50/; an M249 is no M24 and no pistol
  for (const n of ["neon_gun_barrett_m82_v1.glb", "Barrett .50", "M82", "M107", "gun_awp.glb", "gun_xpr50.glb", "gun_svu.glb", "Locus", "gun_m24.glb"]) {
    assert.equal(adsGunOf(n), "awm", `${n} ADS family`);
    assert.equal(recoilWeaponOf(n), "awm", `${n} recoil`);
    assert.equal(gunKick(n).family, "sniper", `${n} kick`);
  }
  assert.equal(adsGunOf("gun_m249_saw.glb"), "m16");
  assert.equal(recoilWeaponOf("gun_m249_saw.glb"), "rifle");
  assert.equal(gunKick("gun_m249_saw.glb").family, "m16");
  const scav = "gun_nx_scavenger_bo1_v1.glb";
  assert.deepEqual([adsGunOf(scav), recoilWeaponOf(scav), gunClassOf(scav), gunKick(scav).family, defaultAdsPersp(scav)], ["awm","awm","sniper","sniper",.82]);
  const lmg = "M240B";
  assert.deepEqual([adsGunOf(lmg), recoilWeaponOf(lmg), gunClassOf(lmg), gunKick(lmg).family, defaultAdsPersp(lmg), sniperSight(lmg,"",false)], ["m16","rifle","rifle","m16",.74,null]);
  const pistol = GunPlay.prototype.gunName.call({take:"A",url:"/file?path=snipers%2Flocus%2Fgun_1911.glb"});
  assert.deepEqual([adsGunOf(pistol), gunKick(pistol).family], ["m1911","1911"]);
  assert.equal(adsGunOf("Desert Eagle .50"), "deagle");
  for (const [name, ads, recoil, family, kind] of [
    ["Remington M870 Express", "olympia", "trench", "shotgun", "shotgun"],
    ["gun_benelli_m4_anim_v1.glb", "olympia", "trench", "shotgun", "shotgun"],
    ["gun_m4a1_iron_anim_v1.glb", "m16", "rifle", "m16", "rifle"],
    ["gun_nx_fal_osw_bo2_v1.glb", "m16", "rifle", "m16", "rifle"],
    ["astra96_gun_mag96_dustfall_1.glb", "deagle", "deagle", "magnum", "pistol"],
  ]) {
    assert.deepEqual([adsGunOf(name), recoilWeaponOf(name), gunKick(name).family, gunClassOf(name)],
      [ads, recoil, family, kind], name);
  }
  assert.equal(sniperSight("Remington M870 Express", "", false), null);
  assert.equal(defaultAdsPersp("Remington M870 Express"), 0.74);
  assert.equal(defaultAdsPersp("astra96_gun_mag96_dustfall_1.glb"), 0.42);
  assert.equal(gunKick("neon_gun_benelli_m4_v1.glb").count, 9);
  assert.equal(gunClassOf("Sample 1911"), "pistol");
  for (const [name, expected] of [
    ["gun_nx_m60_bo1_v1.glb", "rifle"],
    ["gun_nx_rpk_bo1_v1.glb", "rifle"],
    ["gun_nx_hk21_bo1_v1.glb", "rifle"],
    ["gun_nx_g3a3_bo1_v1.glb", "rifle"],
    ["gun_nx_m27_bo2_v1.glb", "rifle"],
    ["gun_nx_fnfal_bo1_v1.glb", "rifle"],
    ["gun_nx_psg1_bo1_v1.glb", "sniper"],
    ["gun_nx_wa2000_bo1_v1.glb", "sniper"],
    ["gun_nx_aa12_tactical_v1.glb", "shotgun"],
    ["gun_nx_m1216_bo2_v1.glb", "shotgun"],
    ["gun_nx_remington_nma_bo2_v1.glb", "pistol"],
    ["gun_nx_ak74u_bo1_v1.glb", "smg"],
  ]) {
    assert.equal(gunClassOf(name), expected, `gunClassOf(${name})`);
    if (expected === "sniper") {
      assert.deepEqual([adsGunOf(name), recoilWeaponOf(name), gunKick(name).family, defaultAdsPersp(name), sniperSight(name,"",false)],
        ["awm","awm","sniper",.82,"sniper_scope"], name);
    } else if (expected === "shotgun") {
      assert.deepEqual([adsGunOf(name), recoilWeaponOf(name), gunKick(name).count], ["olympia","trench",9], name);
    } else if (expected === "rifle") {
      assert.deepEqual([adsGunOf(name), recoilWeaponOf(name), gunKick(name).family], ["m16","rifle","m16"], name);
    }
  }
}
console.log("PASS 3. multi-axis recoil impulse/damping/recovery, NaN safety & weapon-class routing");

/* ── 4. Live GunPlay integration: near-plane clamp, reload zoom relaxation, iron Ballista, PoseControls 7 axes & 1P/3P isolation ── */
{
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  const { gunInHand } = await import("../src/features/play/inHand.ts");
  const gun = new GunPlay(), other = new GunPlay(), preview = new GunPlay();
  const hands = new FpHands();
  const man = new HeldMan();
  delete globalThis.document;
  delete globalThis.ImageData;

  const ctx = {
    dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.01, 100),
    creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10,
    moving: false, sway: [0, 0], bob: { x: 0, y: 0 },
  };
  const stepFrames = (n) => { for (let i = 0; i < n; i++) { ctx.camera.rotation.set(0, 0, 0); gun.frame(ctx); } };

  const makeGunScene = (length, withScope = false) => {
    const scene = new THREE.Group();
    const box = (name, x, y, l, h, w = 0.02) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), new THREE.MeshStandardMaterial());
      m.position.set(x, y, 0); m.name = name; scene.add(m);
    };
    box("slide", 0, 0, length, 0.04);
    box("sight_rear", -length * 0.25, 0.03, 0.02, 0.014);
    box("sight_front", length * 0.4, 0.03, 0.01, 0.01);
    if (withScope) box("g_scope", -0.02, 0.08, 0.18, 0.035, 0.035);
    const clips = [
      new THREE.AnimationClip("idle", 1, []),
      new THREE.AnimationClip("fire", 0.2, []),
      new THREE.AnimationClip("reload", 1.2, []),
    ];
    return { scene, clips };
  };

  // 4a. Iron-sight Ballista stays in "iron" profile (NOT sniper_scope), and negative adsDist clamps safely >= MIN_ADS_EYE_DIST
  const ballistaUrl = "/models/gun_ballista_2200_hx_v1.glb";
  gun.cache.set(ballistaUrl, Promise.resolve(makeGunScene(1.15, false)));
  gun.show(true);
  gun.setTake("Ballista", ballistaUrl);
  await Promise.resolve();
  assert.equal(gun.hasOptic, false);
  assert.equal(gun.ads.detected, "iron", "iron Ballista must use 'iron' profile, not sniper_scope");

  setValue(ballistaUrl, "gun", "adsDist", -0.25);
  setValue(ballistaUrl, "gun", "adsPersp", 0);
  gun.aimDown(true);
  stepFrames(90);
  const rearWorld = gun.holder.localToWorld(gun.eyeAt.clone());
  assert.ok(rearWorld.z <= -MIN_ADS_EYE_DIST + 1e-4, `rear sight must clamp in front of near plane, got z=${rearWorld.z}`);

  gun.recoil.yaw = 2;
  stepFrames(1);
  const kicked = gun.holder.localToWorld(gun.eyeAt.clone());
  near(kicked.z - gun.handCam.position.z, -MIN_ADS_EYE_DIST, 1e-9);
  gun.recoil.reset();

  // 4a2. Non-finite saved ADS numbers read as unset, never NaN on the gun
  const poseNow = () => [...gun.holder.position.toArray(), ...gun.holder.scale.toArray(), gun.handCam.fov];
  for (const bad of [NaN, Infinity, -Infinity]) {
    for (const id of ["adsSize", "adsDist", "adsPersp", "adsX", "adsY"]) setValue(ballistaUrl, "gun", id, bad);
    stepFrames(1);
    assert.ok(poseNow().every(Number.isFinite), `${bad} ADS tune gave ${poseNow()}`);
  }
  resetPart(ballistaUrl, "gun");
  setValue(ballistaUrl, "gun", "adsDist", -0.25);
  setValue(ballistaUrl, "gun", "adsPersp", 0);
  stepFrames(2);

  // 4b. Reload while holding ADS relaxes both world zoom() and handCam.fov back toward hipfire
  const aimedFov = gun.handCam.fov;
  const aimedZoom = gun.zoom();
  gun.state.mag = 1;
  assert.equal(gun.reload(), true);
  stepFrames(40);
  assert.ok(gun.zoom() > aimedZoom, `reload should relax zoom (${gun.zoom()} > ${aimedZoom})`);
  assert.ok(gun.handCam.fov >= aimedFov, `reload should relax handCam.fov (${gun.handCam.fov} >= ${aimedFov})`);
  gun.state.cancel();
  stepFrames(60);

  // 4c. PoseControls ADS pitch/yaw/roll visibly rotate BOTH Play (GunPlay) AND HeldView (posePreviewGun)
  resetPart(ballistaUrl, "gun");
  setPose("ads");
  stepFrames(40);
  const baseQuatPlay = gun.holder.quaternion.clone();
  const baseEyePlay = gun.holder.localToWorld(gun.eyeAt.clone());
  setPose("ads", { out: 0, down: 0, reach: 0, pitch: 12, yaw: -8, roll: 15, size: 0 });
  stepFrames(2);
  assert.ok(gun.holder.quaternion.angleTo(baseQuatPlay) > 0.15, "PoseControls ADS pitch/yaw/roll rotate Play gun");
  // Pivot stays pinned at eyeAt when rotating
  assert.ok(gun.holder.localToWorld(gun.eyeAt.clone()).distanceTo(baseEyePlay) < 0.005, "ADS angle rotation pivots around eyeAt");

  // Same 7 axes work in HeldView's posePreviewGun (were completely dead at e=1 before!)
  const pvGroup = new THREE.Group(), pvHolder = new THREE.Group();
  const pvAsset = makeGunScene(0.8, false);
  pvGroup.add(pvHolder); pvHolder.add(pvAsset.scene);
  setPose("ads");
  placeGun(pvHolder, gun.fit, 1);
  posePreviewGun(pvGroup, pvHolder, pvAsset.scene, gun.fit, 0, 1);
  const pvBaseScale = pvHolder.scale.clone();
  const pvBaseQuat = pvGroup.quaternion.clone();
  const pvBasePos = pvGroup.position.clone();
  setPose("ads", { out: 6, down: -4, reach: 8, pitch: 10, yaw: -6, roll: 12, size: -25 });
  pvGroup.position.set(0, 0, 0); pvGroup.rotation.set(0, 0, 0);
  placeGun(pvHolder, gun.fit, 1);
  posePreviewGun(pvGroup, pvHolder, pvAsset.scene, gun.fit, 0, 1);
  assert.ok(pvHolder.scale.x < pvBaseScale.x * 0.8, "HeldView PoseControls ADS size works at full ADS");
  assert.ok(pvGroup.quaternion.angleTo(pvBaseQuat) > 0.1, "HeldView PoseControls ADS pitch/yaw/roll work at full ADS");
  assert.ok(pvGroup.position.distanceTo(pvBasePos) > 0.03, "HeldView PoseControls ADS out/down/reach work at full ADS");
  setPose("ads");

  // 4c2. The preview's fists stay on the grip and forend when ADS size resizes the gun after hands.pose()
  {
    const asset = makeGunScene(0.8, false), fit = gun.fit;
    hands.hold(new HeldCopy({ url: ballistaUrl, scene: asset.scene, clips: asset.clips, kind: "gun", gun: fit }));
    // the fist itself: SkinArm.reach() stands the arm's origin a fist's length back along the arm
    const fist = (arm) => arm.group.position.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(arm.group.quaternion), -FIST * arm.group.scale.y);
    const gaps = () => {
      const at = (p) => hands.item.follow.now(p, false).applyMatrix4(hands.holder.matrix);
      return [fist(hands.right).distanceTo(at(fit.grip)), fist(hands.left).distanceTo(at(fit.off).add(new THREE.Vector3(0, -0.05, 0)))];
    };
    for (const size of [-25, 0, 40]) {
      setPose("ads", { out: 0, down: 0, reach: 0, pitch: 0, yaw: 0, roll: 0, size });
      hands.pose({ dt: 0, aim: 1 });
      posePreviewGun(hands.group, hands.holder, hands.item.root, fit, 0, 1);
      if (size) assert.ok(gaps()[1] > 0.05, `size ${size} really pulls the forend off the unsynced fist (${gaps()})`);
      hands.syncArms();
      assert.ok(gaps().every((d) => d < 1e-6), `size ${size} leaves the fists off the gun by ${gaps()}`);
    }
    setPose("ads");
    hands.hold(null);
  }

  // 4c3. A legacy AWM with its scope baked into the body (nothing to measure) keeps the scope profile
  const bakedUrl = "/models/arsenal_awm_1_1.glb", baked = makeGunScene(1.15, false);
  for (const m of [...baked.scene.children]) if (/sight/.test(m.name)) m.removeFromParent();
  baked.scene.children[0].name = "root_mesh";
  assert.equal(sightLine(baked.scene, gun.fit).measured, false);
  gun.cache.set(bakedUrl, Promise.resolve(baked));
  gun.setTake("AWM", bakedUrl);
  await Promise.resolve();
  assert.equal(gun.hasOptic, false);
  assert.equal(gun.ads.detected, "sniper_scope", "baked AWM keeps its scope");
  assert.equal(gun.usesBakedScope, true);
  gun.setTake("Ballista", ballistaUrl);
  await Promise.resolve();
  assert.equal(gun.usesBakedScope, false);
  assert.equal(gun.ads.detected, "iron", "back to a measured iron Ballista");

  // 4d. Gun swap resets residual recoil cleanly & oversized B23R stays at 0.62 m
  gun.pull(true, ctx); gun.pull(false, ctx);
  stepFrames(2);
  assert.ok(gun.recoil.moving(), "shot initiates recoil");
  const bigB23rUrl = "/models/gun_b23r_astra_med_v2.glb";
  gun.cache.set(bigB23rUrl, Promise.resolve(makeGunScene(0.531, false)));
  gun.setTake("B23R", bigB23rUrl);
  await Promise.resolve();
  assert.equal(gun.recoil.moving(), false, "swapping guns resets residual recoil");
  assert.equal(gun.fit.long, true, "oversized B23R measures fit.long === true");
  gun.aimDown(true);
  stepFrames(90);
  const b23rRear = gun.holder.localToWorld(gun.eyeAt.clone());
  assert.ok(-b23rRear.z > 0.7, `oversized B23R keeps arm's-length depth (-z=${(-b23rRear.z).toFixed(3)}) instead of 0.205m`);

  for (const bad of [null, NaN, Infinity, 0, -1]) {
    gun.aimDown(false);
    for (const key of ["aim", "zoom", "reload"]) setValue(bigB23rUrl, "gun", key, bad);
    stepFrames(60);
    assert.ok(gun.aim < 0.01 && poseNow().every(Number.isFinite), "bad speed cannot lock ADS");
    gun.aimDown(true);
    stepFrames(60);
    assert.ok(gun.aim > 0.99 && gun.zoom() > 0 && gun.zoom() < 1, "bad zoom falls back to working ADS");
    assert.equal(gun.worn.tune.reload, 1);
  }
  resetPart(bigB23rUrl, "gun");

  // 4e. Independent 1P vs 3P scale isolation + corrupt value sanitization
  const scaleAsset = makeGunScene(0.25, false);
  const model = { url: bigB23rUrl, scene: scaleAsset.scene, clips: scaleAsset.clips, kind: "gun", gun: gun.fit };
  hands.hold(new HeldCopy(model));
  man.hold(new HeldCopy(model));
  const checkIsolation = (fpS, fpW, tpS, tpW) => {
    setValue(bigB23rUrl, "gun", "fpScale", fpS);
    setValue(bigB23rUrl, "gun", "fpWidth", fpW);
    setValue(bigB23rUrl, "gun", "tpScale", tpS);
    setValue(bigB23rUrl, "gun", "tpWidth", tpW);
    const v = partValues(bigB23rUrl, "gun");
    hands.pose({ dt: 0, aim: 0, fpScale: v.fpScale, fpWidth: v.fpWidth });
    man.pose({ dt: 0, speed: 0, aim: 0, tpScale: v.tpScale, tpWidth: v.tpWidth });
    const base = new THREE.Group(); placeGun(base, gun.fit, 0);
    return {
      fp: hands.holder.scale.clone().divide(base.scale),
      tp: man.item.root.scale.clone(),
    };
  };
  const only1p = checkIsolation(1.4, 0.8, 1, 1);
  near(only1p.fp.x, 1.4); near(only1p.fp.y, 1.4 * 0.8); near(only1p.tp.x, 1); near(only1p.tp.y, 1);
  const only3p = checkIsolation(1, 1, 0.65, 1.3);
  near(only3p.fp.x, 1); near(only3p.fp.y, 1); near(only3p.tp.x, 0.65); near(only3p.tp.y, 0.65 * 1.3);
  const both = checkIsolation(1.75, 1.2, 0.5, 0.75);
  near(both.fp.x, 1.75); near(both.fp.y, 1.75 * 1.2); near(both.tp.x, 0.5); near(both.tp.y, 0.5 * 0.75);

  // Non-finite / out-of-range scales are cleanly clamped instead of producing NaN or zero-scale
  const badHolder = new THREE.Group();
  placeGun(badHolder, gun.fit, 0);
  const refScale = badHolder.scale.clone();
  scaleFirstPersonGun(badHolder, gun.fit, 0, new THREE.Vector3(...gun.fit.sight), NaN, Infinity);
  near(badHolder.scale.x, refScale.x);
  scaleFirstPersonGun(badHolder, gun.fit, 0, new THREE.Vector3(...gun.fit.sight), -5, 99);
  near(badHolder.scale.x, refScale.x * 0.4);
  near(badHolder.scale.y, refScale.y * 0.4 * 1.6);
  scaleWorldGun(man, 0, 0, NaN);
  near(man.item.root.scale.x, 0.4);
  near(man.item.root.scale.y, 0.4);
  // a NaN size is no resize: his support hand is placed exactly as at size 1
  const leftAt = (tpScale) => { man.pose({ dt: 1, speed: 0, aim: 1, tpScale, tpWidth: 1 }); return man.body.left.root.quaternion.clone(); };
  for (let i = 0; i < 20; i++) leftAt(1);
  const leftPlain = leftAt(1);
  assert.ok(leftAt(NaN).angleTo(leftPlain) < 0.02, "NaN tpScale leaves the 3P support arm in place");

  // applyAdsPoseAngles finite safety
  const angHolder = new THREE.Group();
  placeGun(angHolder, gun.fit, 1);
  applyAdsPoseAngles(angHolder, new THREE.Vector3(...gun.fit.sight), 1, { pitch: NaN, yaw: Infinity, roll: -Infinity });
  assert.ok(angHolder.quaternion.toArray().every(Number.isFinite));

  // 4f. Unified GunSettingsBody exposes 1P scale, 3P scale, independent 1P/3P reset, and adsPersp behind one panel
  const fakeKit = {
    itemNow: () => ({ url: bigB23rUrl, name: "B23R", root: { traverse() {} } }),
    lookOver: null,
    gun: {
      ads: new SniperAds(),
      gunName: () => "B23R",
      gunId: () => bigB23rUrl,
      hasOptic: false,
      info: () => ({ clips: ["g_idle", "g_fire", "g_reload"], locked: false }),
      state: { w: { damage: 40, rpm_max: 630 }, len: { g_fire: 0.1 } },
    },
  };
  const html = renderToStaticMarkup(React.createElement(GunSettingsBody, {
    url: bigB23rUrl, name: "B23R", kit: fakeKit, group: "size", setGroup() {}, query: "", setQuery() {},
  }));
  for (const attr of [
    'data-gun-setting="fpScale"', 'data-gun-setting="fpWidth"', 'data-gun-reset-1p=""',
    'data-gun-setting="tpScale"', 'data-gun-setting="tpWidth"', 'data-gun-reset-3p=""',
    'data-gun-setting="adsPersp"',
  ]) {
    assert.ok(html.includes(attr), `GunSettingsBody missing ${attr}`);
  }

  resetPart(bigB23rUrl, "gun");
  localStorage.removeItem(SIGHT_STORAGE_KEY);
  const bakedPanel = renderToStaticMarkup(React.createElement(GunSettingsBody, {
    url: bakedUrl, name: "AWM", group: "aim", setGroup() {}, query: "", setQuery() {},
    kit: { ...fakeKit, gun: { ...fakeKit.gun, gunName: () => "AWM", gunId: () => bakedUrl, usesBakedScope: true } },
  }));
  assert.match(bakedPanel, /<button(?=[^>]*data-gun-aim-look="made")(?=[^>]*aria-pressed="true")/,
    "a baked scope shows the same zero rear shrink as Play");

  // Closing a preview restores Play. Two instances holding the same URL remain independent.
  preview.cache.set(ballistaUrl, Promise.resolve(makeGunScene(1)));
  preview.setTake("Ballista", ballistaUrl);
  await Promise.resolve();
  assert.equal(gunInHand(), ballistaUrl);
  preview.dispose();
  assert.equal(gunInHand(), bigB23rUrl);
  const late = makeGunScene(0.6);
  let finish;
  other.cache.set(bigB23rUrl, new Promise(resolve => { finish = resolve; }));
  other.setTake("B23R", bigB23rUrl);
  const mesh = gun.model.children[0], texture = new THREE.Texture();
  mesh.material.map = texture;
  const env = gun.environment = new THREE.WebGLRenderTarget(2, 2);
  const resources = [env, texture, mesh.geometry, mesh.material, late.scene.children[0].geometry];
  const freed = resources.map(() => 0);
  resources.forEach((r, i) => r.addEventListener("dispose", () => freed[i]++));
  gun.dispose();
  assert.equal(gunInHand(), bigB23rUrl);
  other.dispose();
  assert.equal(gunInHand(), null);
  finish(late);
  await Promise.resolve();
  assert.equal(other.model, null);
  assert.deepEqual(freed, resources.map(() => 1), "release owned GPU resources even after late loads");
  hands.dispose();
  man.dispose();
}
console.log("PASS 4. live Play ADS clamp/reload/Ballista, 7-axis PoseControls parity, recoil reset & 1P/3P scale isolation");
console.log("\nAll ads-recoil-feel checks passed!");
