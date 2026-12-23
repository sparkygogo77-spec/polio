// node tests/killstreak-tablet.mjs
// Covers: src/features/play/killstreakTablet.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  createKillstreakTabletState,
  tapTabletButton,
  closeOrCancelTablet,
  stepKillstreakTablet,
  triggerBlast,
  makeDestructionConfig,
  placeCameraAt,
  cycleCamera,
  pingTargetsFromDrone,
  exportKillstreakModJson,
} from "../src/features/play/killstreakTablet.ts";

test("one tablet button opens Minecraft hands pose looking down while still allowing movement", () => {
  let s = createKillstreakTabletState("map_safe");
  assert.equal(s.tabletOpen, false);
  assert.equal(s.pose.headPitchLockedDown, false);
  assert.equal(s.pose.canLookAround, true);

  s = tapTabletButton(s, "drone");
  assert.equal(s.tabletOpen, true);
  assert.equal(s.pose.holdingTablet, true);
  assert.equal(s.pose.headPitchLockedDown, true);
  assert.equal(s.pose.armsPose, "two_hand_tablet_hold");
  assert.equal(s.pose.canMove, true);
  assert.equal(s.pose.canLookAround, false);
  assert.ok(s.pose.lookPitchRad < -0.8);

  const startZ = s.pose.position.z;
  s = stepKillstreakTablet(s, 0.2, { playerMoveZ: -1 });
  assert.ok(s.pose.position.z < startZ, "player must still be able to walk while holding tablet");
  assert.equal(s.pose.headPitchLockedDown, true, "head stays locked looking down while moving");

  s = closeOrCancelTablet(s);
  assert.equal(s.tabletOpen, false);
  assert.equal(s.pose.headPitchLockedDown, false);
  assert.equal(s.pose.canLookAround, true);
  assert.equal(s.drone.deployed, true, "closing tablet leaves drone on station");
});

test("cancelling Guided Missile mid-flight LOSES the scorestreak and unlocks head look", () => {
  let s = createKillstreakTabletState("map_safe");
  const initialCharges = s.charges.missile;
  s = tapTabletButton(s, "missile");
  assert.equal(s.tabletOpen, true);
  assert.equal(s.missile.active, true);
  assert.equal(s.charges.missile, initialCharges - 1);

  s = stepKillstreakTablet(s, 0.2, { steerX: 1 });
  assert.equal(s.missile.active, true);

  s = closeOrCancelTablet(s);
  assert.equal(s.tabletOpen, false);
  assert.equal(s.missile.active, false);
  assert.equal(s.charges.missile, initialCharges - 1, "cancelled missile charge must NOT be refunded");
  assert.equal(s.cancelledMissileLostCount, 1);
  assert.equal(s.pose.headPitchLockedDown, false);
});

test("Guided Missile impact respects Map-Safe vs Real-Game destruction and kills targets", () => {
  // 1. Map-Safe preset: kills enemies in blast radius with ZERO block breaking
  let safe = createKillstreakTabletState("map_safe");
  safe = tapTabletButton(safe, "missile");
  for (let i = 0; i < 40 && safe.missile.active; i++) {
    safe = stepKillstreakTablet(safe, 0.1, { boost: true });
  }
  assert.equal(safe.missile.active, false);
  assert.equal(safe.tabletOpen, false);
  assert.ok(safe.blast, "impact must create a blast event");
  assert.equal(safe.blast.destroyedBlocks, 0, "map_safe keeps ground/buildings intact");
  assert.ok(safe.blast.killed.length >= 3, "biggest blast example kills clustered squad targets");
  assert.ok(safe.blast.debris.length >= 30);

  // 2. Real-Game Guided preset: massive crater & building destruction
  let heavy = createKillstreakTabletState("real_game_guided");
  heavy = { ...heavy, destruction: makeDestructionConfig("real_game_guided") };
  const res = triggerBlast(heavy, "missile", { x: 0, y: 0, z: 0 });
  assert.ok(res.blast.craterRadius >= 10);
  assert.ok(res.blast.destroyedBlocks > 500, "real_game_guided carves a massive crater");
  assert.ok(res.blast.killed.length >= 5, "expanded lethal radius wipes the squad");
});

test("RC-XD drives, hops, detonates remotely, and consumes charge", () => {
  let s = createKillstreakTabletState("map_safe");
  const startRc = s.charges.rcxd;
  s = tapTabletButton(s, "rcxd");
  assert.equal(s.rcxd.deployed, true);
  assert.equal(s.charges.rcxd, startRc - 1);

  const z0 = s.rcxd.z;
  s = stepKillstreakTablet(s, 0.15, { steerY: -1, boost: true, altitude: 1 });
  assert.ok(s.rcxd.z < z0, "RC-XD drives forward");
  assert.ok(s.rcxd.y > 0.35, "RC-XD hops");

  const detonated = triggerBlast(s, "rcxd", { x: 0, y: 0, z: -2 });
  assert.equal(detonated.state.rcxd.deployed, false);
  assert.equal(detonated.state.tabletOpen, false);
  assert.ok(detonated.blast.killed.length >= 2);
});

test("Placeable Cameras and Recon Drone work from the same tablet button + export Mod JSON", () => {
  let s = createKillstreakTabletState("map_safe");
  const beforeCams = s.cameras.length;
  s = placeCameraAt(s, { x: 5, y: 0, z: 4 }, "Bridge Watch");
  assert.equal(s.cameras.length, beforeCams + 1);

  s = tapTabletButton(s, "camera");
  assert.equal(s.tabletOpen, true);
  const idx0 = s.activeCameraIndex;
  s = cycleCamera(s, 1);
  assert.notEqual(s.activeCameraIndex, idx0);

  s = tapTabletButton(s, "drone");
  s = pingTargetsFromDrone(s);
  assert.ok(s.targets.some((t) => t.tagged), "drone ping tags enemies");

  const modJson = exportKillstreakModJson(s);
  assert.equal(modJson.target, "Fabric");
  assert.equal(modJson.tabletPose.cancelMissileLosesStreak, true);
  assert.equal(modJson.cameras.length, beforeCams + 1);
});
