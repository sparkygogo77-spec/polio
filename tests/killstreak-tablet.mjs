// node tests/killstreak-tablet.mjs
// Covers: src/features/play/killstreakTablet.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDestructionPreset,
  setLaserTarget,
  tabletInput,
  zoomCamera,
  removeCamera,
  placeCameraNearPlayer,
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

test("empty feeds preserve the live feed, including a missile in flight", () => {
  const s = tapTabletButton(createKillstreakTabletState(), "camera");
  for (const feed of ["missile", "drone", "rcxd"]) {
    const blocked = tapTabletButton({ ...s, charges: { ...s.charges, [feed]: 0 } }, feed);
    assert.equal(blocked.activeFeed, "camera");
    assert.equal(blocked.tabletOpen, true);
    assert.match(blocked.lastNotice, /unavailable/);
  }
  const flying = tapTabletButton(s, "missile");
  const blocked = tapTabletButton({ ...flying, charges: { ...flying.charges, drone: 0 } }, "drone");
  assert.ok(blocked.missile.active);
  assert.equal(blocked.cancelledMissileLostCount, 0);
  const switched = tapTabletButton(blocked, "rcxd");
  assert.equal(switched.cancelledMissileLostCount, 1);
  assert.equal(switched.charges.missile, s.charges.missile - 1);
  assert.equal(closeOrCancelTablet(switched).cancelledMissileLostCount, 1);
});

test("laser target and guidance survive preset changes and boosted flight", () => {
  let s = createKillstreakTabletState();
  s.destruction = makeDestructionConfig("map_safe", { guidance: "laser_pinpoint" });
  s = setLaserTarget(s, 14, -17);
  s = applyDestructionPreset(s, "tactical");
  assert.equal(s.destruction.guidance, "laser_pinpoint");
  assert.equal(s.destruction.killRadius, 14);
  s = tapTabletButton(s, "missile");
  const point = { x: 14, y: 0, z: -17 };
  assert.deepEqual(s.missile.laserTarget, point);
  s = setLaserTarget(s, 0, 0);
  for (let i = 0; i < 40 && s.missile.active; i++) {
    s = stepKillstreakTablet(s, 0.11, { steerX: -1, boost: i > 3 });
  }
  assert.deepEqual(s.blast.impact, point);
  assert.equal(s.pose.canLookAround, true);
});

test("keyboard and pointer holds release independently", () => {
  const keys = new Set(["a", "d", "w", "arrowup"]);
  const pointers = new Map([[1, ["shift"]], [2, [" "]]]);
  assert.equal(tabletInput(keys, pointers).steerX, 0);
  keys.delete("a");
  pointers.delete(1);
  const input = tabletInput(keys, pointers);
  assert.equal(input.steerX, 1);
  assert.equal(input.steerY, -1);
  assert.equal(input.altitude, 1);
  assert.equal(input.boost, false);
  assert.equal(input.playerMoveZ, -1);
});

test("drone turns and descends, drains while disconnected and reconnects with no spare charge", () => {
  const start = tapTabletButton(createKillstreakTabletState(), "drone");
  const moved = stepKillstreakTablet(start, 0.1, { turn: 1, altitude: -1 });
  assert.ok(moved.drone.y < start.drone.y);
  assert.ok(moved.drone.yaw < start.drone.yaw);
  const idle = stepKillstreakTablet(closeOrCancelTablet(moved), 0.1, { turn: 1, altitude: -1, playerMoveX: 1 });
  assert.ok(idle.drone.battery < moved.drone.battery);
  assert.equal(idle.drone.yaw, moved.drone.yaw);
  assert.equal(idle.drone.y, moved.drone.y);
  assert.ok(idle.pose.position.x > moved.pose.position.x);
  assert.equal(idle.charges.drone, 0);
  assert.ok(tapTabletButton(idle, "drone").tabletOpen);
});

test("parked RC-XD finishes its hop without taking inputs from another feed", () => {
  let s = tapTabletButton(createKillstreakTabletState(), "rcxd");
  s = stepKillstreakTablet(s, 0.1, { altitude: 1, steerY: -1 });
  const { yaw, fuel, z } = s.rcxd;
  s = tapTabletButton(s, "drone");
  for (let i = 0; i < 15; i++) s = stepKillstreakTablet(s, 0.1, { steerX: 1, altitude: 1, boost: true });
  assert.equal(s.rcxd.y, 0.35);
  assert.ok(s.rcxd.z < z);
  assert.equal(s.rcxd.yaw, yaw);
  assert.equal(s.rcxd.fuel, fuel);
  assert.equal(s.rcxd.boosting, false);
});

test("camera zoom is per camera, removal unlocks look and placement restores access", () => {
  let s = tapTabletButton(createKillstreakTabletState(), "camera");
  for (const zoom of [2, 4, 1]) {
    s = zoomCamera(s);
    assert.equal(s.cameras[0].zoom, zoom);
    assert.equal(s.cameras[1].zoom, 1);
  }
  s = stepKillstreakTablet(s, 0.1, { steerX: 1 });
  const yaw = s.cameras[0].yaw;
  s = placeCameraNearPlayer(s);
  const cam = s.cameras[s.activeCameraIndex];
  assert.ok(Math.abs(cam.x - (s.pose.position.x - 4 * Math.sin(yaw))) < 0.051);
  for (let i = 0; i < 4; i++) s = removeCamera(s);
  assert.equal(s.tabletOpen, false);
  assert.equal(s.pose.canLookAround, true);
  assert.equal(tapTabletButton(s, "camera").tabletOpen, false);
  assert.ok(tapTabletButton(placeCameraNearPlayer(s), "camera").tabletOpen);
});
