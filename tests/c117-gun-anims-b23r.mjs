// node --import ./tests/lib/ts-resolve.mjs tests/c117-gun-anims-b23r.mjs
// Covers: C117 Gunplay recoil feel, B23R burst/reload/hand-name fixes, procedural hand action poses, and special weapon muzzle venting
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GUN_1911, GunState, Recoil, reloadMarks, springGain } from "../src/features/play/gunRules.ts";
import { aimBreath } from "../src/features/play/adsViewmodelRules.ts";
import { BodyLag, GUN_ACTIONS, pressCheck, rackReach, reloadBeat, reloadHold, sprintPose, sprintingAt, stepSprint } from "../src/features/play/handMoves.ts";
import { brassPlan, gunFeel } from "../src/features/play/recoilAndPellets.ts";
import { muzzleVentAt } from "../src/features/play/specialWeaponsFx.ts";

// 1. GunState: empty chamber with full mag still racks on reload + cancel preserves ammo state
{
  const g = new GunState({ ...GUN_1911, magazine: 15, reserve: 45 });
  assert.equal(g.pull(), "shot");
  assert.equal(g.loaded, 15);
  g.cancel();
  assert.equal(g.busy(), false);
  g.chambered = false;
  g.mag = 15;
  assert.equal(g.reload(), true);
  assert.equal(g.act, "reload_empty");
  g.cancel();
  assert.equal(g.act, null);
  assert.equal(g.mag, 15);
}

// 2. Class-based underdamped Recoil feel, climb/drift, jolt & recovery
{
  const pistol = gunFeel("B23R", null);
  const sniper = gunFeel("Ballista", null);
  assert.equal(pistol.kind, "pistol");
  assert.equal(sniper.kind, "sniper");
  assert.ok(springGain(pistol.weight, pistol.damping) > 0);
  const r = new Recoil();
  r.feel = pistol;
  for (let i = 0; i < 3; i++) { r.kick(0, () => 0.5, 1); r.step(0.05); }
  assert.ok(r.climb > 0.2, "3-round burst builds climb");
  r.jolt(12, 0.02);
  for (let i = 0; i < 180; i++) r.step(1 / 60);
  assert.equal(r.moving(), false, "class recoil settles cleanly");
  assert.equal(r.climb, 0);
}

// 3. ADS breath scales with aim & movement
{
  const hip = aimBreath(1.2, 0, { deg: 0.4, hz: 0.35 }, false);
  const adsStill = aimBreath(1.2, 1, { deg: 0.4, hz: 0.35 }, false);
  const adsMove = aimBreath(1.2, 1, { deg: 0.4, hz: 0.35 }, true);
  assert.equal(hip.pitch, 0);
  assert.ok(Math.abs(adsStill.pitch) > 0);
  assert.ok(Math.abs(adsMove.pitch) > Math.abs(adsStill.pitch) * 1.5);
}

// 4. Procedural hand poses: sprint, BodyLag, rackReach, reloadBeat, reloadHold, pressCheck
{
  assert.equal(sprintingAt(false, 5.4, 5.5), true);
  assert.equal(sprintingAt(true, 4.8, 4.85), true);
  assert.equal(sprintingAt(true, 4.2, 4.3), false);
  const s1 = stepSprint(0, true, 0.11);
  assert.ok(s1 > 0.4 && s1 < 0.6);
  const longP = sprintPose(1, 0.7, true);
  const pistolP = sprintPose(1, 0.7, false);
  assert.ok(longP.yaw > pistolP.yaw);

  const lag = new BodyLag();
  const move = lag.step(0.05, 4, -2, 3, { follow: 10, drag: 1, lean: 1 });
  assert.ok(Math.abs(move.x) > 0 && Math.abs(move.roll) > 0);
  lag.reset();
  assert.equal(lag.still, true);

  const marks = { mag_release: 0.2, mag_out: 0.3, mag_in: 1.0, slide_release: 1.35, slide_home: 1.55 };
  assert.equal(rackReach(0.5, marks), 0);
  assert.ok(rackReach(1.42, marks) > 0.5);
  assert.ok(reloadBeat(1.0, 2.0, marks) >= 0.69 && reloadBeat(1.55, 2.0, marks) >= 0.83);
  assert.ok(reloadHold(1.0, 2.0) > 0.9 && reloadHold(0, 2.0) === 0);
  const pc = pressCheck(0.42);
  assert.ok(pc.hand > 0.5 && pc.pull > 0.5);
  assert.equal(GUN_ACTIONS.length, 9);
}

// 5. Clip reloadMarks extraction + gun.ts B23R & hand-binding wiring checks
{
  const reloadClip = new THREE.AnimationClip("reload", 2.0, [
    new THREE.VectorKeyframeTrack("mag.position", [0, 0.25, 0.7, 1.1, 2.0], [0, 0, 0, 0, -0.02, 0, 0, -0.18, 0, 0, 0, 0, 0, 0, 0]),
    new THREE.VectorKeyframeTrack("slide.position", [0, 1.3, 1.48, 1.65, 2.0], [0, 0, 0, 0, 0, 0, -0.04, 0, 0, 0, 0, 0, 0, 0, 0]),
  ]);
  const marks = reloadMarks(reloadClip);
  assert.ok(marks && marks.mag_out > 0 && marks.mag_in > marks.mag_out && marks.slide_home > marks.mag_in);

  const gunSrc = readFileSync(new URL("../src/features/play/gun.ts", import.meta.url), "utf8");
  for (const sym of ["export function handClips(", "export function withHandNames<", "private atRest<", "export const locksOpen", "aimBreath(", "sprintPose(", "pressCheck("]) {
    assert.ok(gunSrc.includes(sym), `gun.ts wires ${sym}`);
  }
  for (const mod of ["gunRules.ts", "handMoves.ts", "recoilAndPellets.ts", "adsViewmodelRules.ts", "specialWeaponsFx.ts"]) {
    const src = readFileSync(new URL(`../src/features/play/${mod}`, import.meta.url), "utf8");
    assert.ok(!src.includes('document.createElement("canvas")'), `${mod} stays headless-safe`);
  }
}

// 6. Brass ejection timing & Ray Gun plasma muzzle venting
{
  assert.equal(brassPlan("Olympia", "shotgun", null).when, "reload");
  assert.equal(brassPlan("Python", "pistol", null).when, "reload");
  assert.equal(brassPlan("Ray Gun", "special", null).when, "never");
  const b23 = brassPlan("B23R", "pistol", 0.03);
  assert.equal(b23.when, "shot");
  assert.ok(muzzleVentAt(0.05, false)?.length === 2);
  assert.equal(muzzleVentAt(0.25, false), null);
}

console.log("ok  C117 gunplay recoil feel, B23R burst/reload/hand-name fixes, procedural hand animations & plasma venting");
