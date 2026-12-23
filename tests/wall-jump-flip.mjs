/**
 * Headless verification suite for C120 Wall-Jumping Physics & Immersive Gun/Camera Flips.
 * Run: node tests/wall-jump-flip.mjs
 */
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  WALL_JUMP_DEFAULTS,
  WallJumpMotion,
  canWallJump,
  createWallJumpState,
  detectWall,
  fovOrbitScale,
  poseWallJumpGun,
  sampleCameraFlip,
  sampleGunFlip,
  useWallJump,
  wallJumpVelocity,
} from "../src/features/play/wallJump.ts";
import { newPlayer, step, worldOf } from "../src/features/playtest/physics.ts";
import { Player } from "../src/features/world/player.ts";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}

console.log("C120 Wall-Jump & Immersive Gun/Camera Flip Tests");

// Corridor world: ground at y<0, left wall at x=-2 (blocks -3..-2), right wall at x=2 (blocks 2..3), front wall at z=-8
const corridor = worldOf([
  { min: [-3, 0, -10], max: [-2, 14, 10] }, // left wall (normal +X when facing -Z)
  { min: [2, 0, -10], max: [3, 14, 10] },   // right wall (normal -X when facing -Z)
  { min: [-3, 0, -9], max: [3, 14, -8] },   // front wall (normal +Z)
]);

test("1. Wall detection identifies left, right, front walls and ignores open air", () => {
  // Facing -Z (yaw=0): +X is right, -X is left.
  const leftHit = detectWall(corridor.solid, [-1.58, 1.0, 0], 1.8, 0);
  assert.ok(leftHit, "should detect left wall");
  assert.equal(leftHit.side, "left");
  assert.equal(leftHit.spinSign, 1);
  assert.ok(leftHit.normal[0] > 0.9, "left wall outward normal points +X");

  const rightHit = detectWall(corridor.solid, [1.58, 1.0, 0], 1.8, 0);
  assert.ok(rightHit, "should detect right wall");
  assert.equal(rightHit.side, "right");
  assert.equal(rightHit.spinSign, -1);
  assert.ok(rightHit.normal[0] < -0.9, "right wall outward normal points -X");

  const frontHit = detectWall(corridor.solid, [0, 1.0, -7.58], 1.8, 0);
  assert.ok(frontHit, "should detect front wall");
  assert.equal(frontHit.side, "front");
  assert.ok(frontHit.normal[1] > 0.9, "front wall outward normal points +Z");

  const openAir = detectWall(corridor.solid, [0, 2.0, 0], 1.8, 0);
  assert.equal(openAir, null, "open center should not detect a wall");
});

test("2. Wall-jump produces higher vertical launch and forward momentum boost", () => {
  const contact = detectWall(corridor.solid, [-1.58, 1.2, 0], 1.8, 0);
  assert.ok(contact);
  const v = wallJumpVelocity([0, -2, -4], contact, [0, 0, -1], [0, 0, -1], WALL_JUMP_DEFAULTS);
  assert.ok(v[1] >= WALL_JUMP_DEFAULTS.upBoost, `vy (${v[1]}) should be >= upBoost (${WALL_JUMP_DEFAULTS.upBoost}) > normal jump 8.4`);
  assert.ok(v[0] > 5, "should kick cleanly away from left wall (+X)");
  assert.ok(v[2] < -6, "should boost forward momentum along look direction (-Z)");
});

test("3. Physics simulation: airborne wall-jump boosts higher than normal jump and chains to opposing wall (Double Wall-Jump)", () => {
  useWallJump.getState().reset();
  useWallJump.getState().update({ enabled: true, maxChains: 2 });

  // Measure normal jump peak height in open air
  const normalP = newPlayer([0, 0, 0], 0, 0);
  step(corridor, normalP, { yaw: 0, pitch: 0 }, 0.1);
  let normalPeak = 0;
  for (let i = 0; i < 60; i++) {
    step(corridor, normalP, { yaw: 0, pitch: 0, jump: i < 2 }, 1 / 60);
    if (normalP.pos[1] > normalPeak) normalPeak = normalP.pos[1];
  }

  // Wall-jump from left wall, then chain off right wall
  const p = newPlayer([-1.58, 0.8, 0], 0, 0);
  p.vel = [0, 1, -4];
  p.dm = [0, 1 / 20, -4 / 20];
  // Step once airborne without jump so wallReady arms
  step(corridor, p, { yaw: 0, pitch: 0, forward: true, jump: false }, 0.06);
  assert.equal(p.wallReady, true, "player airborne beside left wall should be wallReady");

  // Trigger wall-jump #1
  step(corridor, p, { yaw: 0, pitch: 0, forward: true, jump: true }, 0.06);
  assert.equal(p.wallJump.chainsUsed, 1, "first wall-jump should record chain 1");
  assert.ok(p.wallJump.lastEvent, "should emit wall-jump event");
  assert.equal(p.wallJump.lastEvent.side, "left");
  assert.equal(p.wallAir, true, "wallAir momentum carry should be active");
  assert.ok(p.vel[0] > 4, "should launch away from left wall toward right wall");

  // Anti-same-wall cheese check: cannot immediately chain off exact same left wall
  const sameWallOk = canWallJump(
    { ...p.wallJump, cooldownTicks: 0 },
    detectWall(corridor.solid, [-1.58, 2.0, 0], 1.8, 0),
    { enabled: true, maxChains: 2 },
  );
  assert.equal(sameWallOk, false, "should NOT allow infinite chaining on the exact same wall");

  // Fly across corridor to right wall and execute Double Wall-Jump (#2)
  let wallPeak = p.pos[1];
  let chained = false;
  for (let i = 0; i < 90; i++) {
    const nearRight = p.wallReady && p.wallJump.contact?.side === "right";
    step(corridor, p, { yaw: 0, pitch: 0, forward: true, jump: nearRight }, 1 / 60);
    if (p.pos[1] > wallPeak) wallPeak = p.pos[1];
    if (p.wallJump.chainsUsed === 2) {
      chained = true;
      break;
    }
  }
  assert.equal(chained, true, "should cleanly execute double wall-jump on opposite wall");
  assert.equal(p.wallJump.lastEvent?.side, "right");
  assert.ok(wallPeak > normalPeak * 2, `wall-jump peak (${wallPeak.toFixed(2)}) should soar far above normal jump (${normalPeak.toFixed(2)})`);
});

test("4. Double-Space flight safety & Survival No-Fly: Space near wall wall-jumps; Survival No-Fly disables double-Space Fly completely", () => {
  useWallJump.getState().reset();
  const world = {
    heightAt: () => 0,
    waterAt: () => null,
    solid: (x, y, z) => corridor.solid(Math.floor(x), Math.floor(y), Math.floor(z)),
  };

  // Case A: airborne beside wall, Space twice within 180ms => stays in WALK and wall-jumps (never accidental Fly!)
  const p = new Player();
  p.setMode("walk");
  p.place(-1.58, 1.62, 0, 0, 0);
  p.step(0.06, world);
  assert.equal(p.onGround, true);
  p.press("Space", 1000);
  p.step(0.06, world);
  p.release("Space");
  p.step(0.08, world);
  assert.equal(p.onGround, false, "should be airborne after ground jump");
  assert.equal(p.body.wallReady, true, "should be wallReady next to wall");
  p.press("Space", 1180);
  p.step(0.06, world);
  assert.equal(p.mode, "walk", "pressing Space near wall within 300ms MUST wall-jump, NOT toggle creative Fly!");
  assert.equal(p.body.wallJump.chainsUsed, 1, "wall-jump should have fired");

  // Case B: open air away from walls, double-Space within 180ms => still toggles Fly cleanly when survivalNoFly=false!
  const pOpen = new Player();
  pOpen.setMode("walk");
  pOpen.place(0, 1.62, 0, 0, 0);
  pOpen.step(0.06, world);
  pOpen.press("Space", 2000);
  pOpen.step(0.05, world);
  pOpen.release("Space");
  pOpen.press("Space", 2150);
  assert.equal(pOpen.mode, "fly", "double-Space in open air must still toggle Fly mode when survivalNoFly=false");

  // Case C: Survival Mode (survivalNoFly=true) NEVER toggles Fly on double-Space in open air, and flyers cannot wall-jump!
  useWallJump.getState().update({ survivalNoFly: true });
  const pSurv = new Player();
  pSurv.setMode("walk");
  pSurv.place(0, 1.62, 0, 0, 0);
  pSurv.step(0.06, world);
  pSurv.press("Space", 3000);
  pSurv.step(0.05, world);
  pSurv.release("Space");
  pSurv.press("Space", 3150);
  assert.equal(pSurv.mode, "walk", "Survival Mode must block double-Space Fly toggle");
  useWallJump.getState().reset();
});

test("5. Gun flip leaves bottom of screen, rotates upside-down smoothly, scales with FOV, and returns upright", () => {
  const lowFov = sampleGunFlip(0.45, 1, "left", 58, { gunStyle: "invert", adsFlipEnabled: true });
  const stdFov = sampleGunFlip(0.45, 1, "left", 70, { gunStyle: "invert", adsFlipEnabled: true });
  const highFov = sampleGunFlip(0.45, 1, "left", 105, { gunStyle: "invert", adsFlipEnabled: true });

  assert.ok(fovOrbitScale(105) > fovOrbitScale(70) && fovOrbitScale(70) > fovOrbitScale(58), "FOV orbit scale should grow monotonically with FOV");
  assert.ok(stdFov.orbitY > 0.1, "gun should lift off the bottom of the screen during flip");
  assert.ok(highFov.orbitY > stdFov.orbitY && stdFov.orbitY > lowFov.orbitY, "orbital height should scale with FOV");
  assert.ok(stdFov.gunRollDeg >= 170 && stdFov.gunRollDeg <= 195, `gun should smoothly invert upside-down near peak (got ${stdFov.gunRollDeg.toFixed(1)}°)`);
  assert.ok(stdFov.adsRollDeg >= 165, `ADS roll should also smoothly invert around sight axis (got ${stdFov.adsRollDeg.toFixed(1)}°)`);

  const done = sampleGunFlip(1.0, 1, "left", 90, { gunStyle: "invert", adsFlipEnabled: true });
  assert.equal(done.gunRollDeg, 0, "gun must settle cleanly upright at u=1");
  assert.equal(done.orbitY, 0, "gun orbit must return to rest at u=1");
});

test("6. poseWallJumpGun keeps ADS dead-centered on sights while inverting, while Hipfire orbits across FOV", () => {
  const motion = new WallJumpMotion();
  const ev = { id: 1, at: 0, side: "left", spinSign: 1, chain: 1, normal: [1, 0] };
  const frame = motion.step(0.16, ev, 85, WALL_JUMP_DEFAULTS);
  assert.equal(frame.active, true);

  const grip = new THREE.Vector3(0.02, 0.05, 0);
  const eyeAt = new THREE.Vector3(0.01, 0.13, 0);

  // ADS test: sight point in view space must remain locked at exact screen center!
  const adsHolder = new THREE.Group();
  adsHolder.position.set(-eyeAt.x, -eyeAt.y, -0.5);
  adsHolder.updateMatrix();
  const sightBefore = eyeAt.clone().applyMatrix4(adsHolder.matrix);
  poseWallJumpGun(adsHolder, grip.clone(), eyeAt.clone(), frame, 1.0, 1.0);
  const sightAfter = eyeAt.clone().applyMatrix4(adsHolder.matrix);
  assert.ok(sightBefore.distanceTo(sightAfter) < 1e-4, `ADS sight center must NOT drift during flip (drift=${sightBefore.distanceTo(sightAfter)})`);
  const adsEuler = new THREE.Euler().setFromQuaternion(adsHolder.quaternion, "ZXY");
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(adsEuler.z)) > 120, "ADS gun should visibly rotate upside-down around the centered sight axis");

  // Hipfire test: gun should sweep upward & around the FOV!
  const hipHolder = new THREE.Group();
  hipHolder.position.set(0.25, -0.25, -0.6);
  hipHolder.updateMatrix();
  const yBefore = hipHolder.position.y;
  poseWallJumpGun(hipHolder, grip.clone(), eyeAt.clone(), frame, 0.0, 1.0);
  assert.ok(hipHolder.position.y > yBefore + 0.08, "Hipfire gun should lift off the bottom of the screen into the orbital arc");
});

test("7. All 3 Camera Flip modes (Quick Whip, Full 360° Flip, Level Cam) match jump roll direction and restore exact upright control", () => {
  // applyFeel applies camera.rotateZ(-roll), so spinSign=+1 produces negative camRollDeg => positive +Z camera rotation (matching gun flip).
  const whipMid = sampleCameraFlip(0.35, 1, "left", { cameraMode: "quick_whip", cameraWhipDeg: 42 });
  const whipRev = sampleCameraFlip(0.35, 1, "left", { cameraMode: "quick_whip", cameraWhipDeg: 42, reverseRoll: true });
  const whipEnd = sampleCameraFlip(1.0, 1, "left", { cameraMode: "quick_whip", cameraWhipDeg: 42 });
  assert.ok(Math.abs(whipMid.rollDeg - -42) < 1, "quick_whip counteracts applyFeel negative sign to match jump roll direction");
  assert.ok(Math.abs(whipRev.rollDeg - 42) < 1, "reverseRoll flips camera roll sign cleanly");
  assert.ok(whipMid.fovDeg > 8, "quick_whip gives momentum FOV kick");
  assert.equal(whipEnd.rollDeg, 0, "quick_whip restores exact 0° upright horizon");

  // Full 360° Flip: passes -180° inverted mid-jump, ends cleanly at 0°
  const flipMid = sampleCameraFlip(0.5, 1, "left", { cameraMode: "full_flip", cameraWhipDeg: 42 });
  const flipEnd = sampleCameraFlip(1.0, 1, "left", { cameraMode: "full_flip", cameraWhipDeg: 42 });
  assert.ok(Math.abs(flipMid.rollDeg - -180) < 5, `full_flip passes smoothly through 180° inverted at midpoint (got ${flipMid.rollDeg.toFixed(1)}°)`);
  assert.equal(flipEnd.rollDeg, 0, "full_flip returns cleanly to upright control");

  // Gun Only (Level Cam): minimal roll (<= 6°)
  const levelMid = sampleCameraFlip(0.35, 1, "left", { cameraMode: "gun_only", cameraWhipDeg: 42 });
  assert.ok(Math.abs(levelMid.rollDeg) <= 6.5, "gun_only keeps camera level");
});

test("8. Wall-slide friction caps falling speed beside jumpable wall for crisp parkour feel", () => {
  useWallJump.getState().reset();
  const p = newPlayer([-1.58, 6.0, 0], 0, 0);
  p.vel = [0, -14, 0];
  p.dm = [0, -14 / 20, 0];
  step(corridor, p, { yaw: 0, pitch: 0, jump: false }, 0.12);
  assert.ok(p.vel[1] > -6.5, `falling next to wall should be gently dampened (got vy=${p.vel[1].toFixed(2)})`);
});

console.log(`\nALL ${passed} WALL-JUMP & FLIP TESTS PASSED!`);
