// node --import ./tests/lib/ts-resolve.mjs tests/ragdoll-dismember.mjs
// Covers: src/features/creatures/villagerFall.ts, src/features/play/woundRules.ts, src/features/play/wounds.ts, src/features/models/stage/anvil.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { Ragdoll, corpseHits } from "../src/features/creatures/villagerFall.ts";
import { allowsHeadBurst, allowsLimbSever, limbJointOf, roundOf } from "../src/features/play/woundRules.ts";
import { Wounds } from "../src/features/play/wounds.ts";
import { AttachmentFloat } from "../src/features/models/stage/anvil.ts";

function makeVillager() {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.3), new THREE.MeshBasicMaterial());
  body.name = "chest"; body.position.set(0, 1.0, 0); root.add(body);

  const head = new THREE.Group(); head.name = "head"; head.position.set(0, 1.4, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.42), new THREE.MeshBasicMaterial());
  headMesh.name = "head_mesh"; headMesh.position.set(0, 0.22, 0); head.add(headMesh); root.add(head);

  const armL = new THREE.Group(); armL.name = "arm_left"; armL.position.set(0.35, 1.32, 0);
  const upperL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), new THREE.MeshBasicMaterial());
  upperL.name = "upper_arm_left"; upperL.position.set(0, -0.17, 0); armL.add(upperL);
  const elbowL = new THREE.Group(); elbowL.name = "elbow_left"; elbowL.position.set(0, -0.34, 0);
  const foreL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.16), new THREE.MeshBasicMaterial());
  foreL.name = "forearm_left"; foreL.position.set(0, -0.16, 0); elbowL.add(foreL); armL.add(elbowL); root.add(armL);

  const armR = new THREE.Group(); armR.name = "arm_right"; armR.position.set(-0.35, 1.32, 0);
  const upperR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), new THREE.MeshBasicMaterial());
  upperR.name = "upper_arm_right"; upperR.position.set(0, -0.31, 0); armR.add(upperR); root.add(armR);

  const legL = new THREE.Group(); legL.name = "left leg"; legL.position.set(0.13, 0.62, 0);
  const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.2), new THREE.MeshBasicMaterial());
  thighL.name = "thigh_left"; thighL.position.set(0, -0.16, 0); legL.add(thighL);
  const kneeL = new THREE.Group(); kneeL.name = "knee_left"; kneeL.position.set(0, -0.32, 0);
  const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), new THREE.MeshBasicMaterial());
  shinL.name = "shin_left"; shinL.position.set(0, -0.15, 0); kneeL.add(shinL); legL.add(kneeL); root.add(legL);

  root.updateMatrixWorld(true);
  return { root, body, head, headMesh, armL, upperL, elbowL, foreL, armR, upperR, legL, thighL, kneeL, shinL };
}

// 1. Limp gravity ragdoll produces distinct poses by fall direction & responds to post-death corpse hits
{
  const a = makeVillager(), b = makeVillager();
  const rBack = new Ragdoll(a.root, [0, 1], "body", 1.2);
  const rSide = new Ragdoll(b.root, [1, 0], "body", 1.2);
  for (let i = 0; i < 60; i++) { rBack.pose(0.05, 0, 0); rSide.pose(0.05, 0, 0); }
  const qDiff = a.armL.quaternion.angleTo(b.armL.quaternion) + a.legL.quaternion.angleTo(b.legL.quaternion);
  assert.ok(qDiff > 0.15, `Back vs side fall should settle into distinct gravity-draped limb poses (diff=${qDiff.toFixed(3)})`);
  const boxA = new THREE.Box3().setFromObject(a.root);
  assert.ok(boxA.min.y >= -0.05 && boxA.min.y <= 0.2, `Settled ragdoll rests near ground (min.y=${boxA.min.y.toFixed(3)})`);
  const kick = corpseHits.get(a.root);
  assert.equal(typeof kick, "function", "Settled corpse registers post-death impulse handler");
  const beforeY = a.armL.quaternion.clone();
  kick(new THREE.Vector3(0, 0, -1), 3.0, a.foreL);
  rBack.pose(0.05, 0, 0);
  assert.ok(a.armL.quaternion.angleTo(beforeY) > 0.005, "Post-death shot nudges limp ragdoll joints");
}
console.log("ok  Villager ragdoll joints go limp under gravity, vary by fall direction, and react to post-death shots");

// 2. Joint-accurate limb dismemberment (forearm at elbow vs whole arm at shoulder vs knee) + deep chest craters without severing
{
  assert.equal(limbJointOf(["forearm_left", "elbow_left", "arm_left"]), "elbow");
  assert.equal(limbJointOf(["upper_arm_right", "arm_right"]), "shoulder");
  assert.equal(limbJointOf(["shin_left", "knee_left", "left leg"]), "knee");
  assert.equal(limbJointOf(["thigh_left", "left leg"]), "hip");
  assert.equal(limbJointOf(["chest"]), null);
  assert.equal(allowsLimbSever(roundOf("awm")), true);
  assert.equal(allowsHeadBurst(roundOf("1911")), false);

  const v = makeVillager();
  const w = new Wounds();
  const dir = new THREE.Vector3(0, 0, -1);

  // Hit left forearm -> severs ONLY elbow_left, leaves upper arm attached with stump!
  const foreHit = new THREE.Raycaster(new THREE.Vector3(0.35, 0.82, 3), dir).intersectObject(v.foreL)[0];
  assert.ok(foreHit, "ray hits left forearm");
  w.strike({ id: "v1", root: v.root, name: "villager" }, foreHit, dir, roundOf("awm"));
  assert.equal(v.elbowL.visible, false, "Forearm/elbow detached cleanly");
  assert.equal(v.armL.visible, true, "Upper arm stays attached when only forearm is blown off");
  assert.ok(v.armL.children.some(c => c.name === "wound_stump"), "Bloody bone stump pinned to upper arm at elbow");
  assert.ok(w.group.children.some(c => c.name === "severed_limb"), "Flying severed limb spawned in wound group");

  // Hit right upper arm -> severs whole right arm at shoulder!
  const armHit = new THREE.Raycaster(new THREE.Vector3(-0.35, 1.0, 3), dir).intersectObject(v.upperR)[0];
  assert.ok(armHit, "ray hits right upper arm");
  w.strike({ id: "v1", root: v.root, name: "villager" }, armHit, dir, roundOf("awm"));
  assert.equal(v.armR.visible, false, "Whole right arm detached at shoulder");

  // Hit chest -> carves deep 3D crater + chunks, does NOT detach chest or remaining leg!
  const chestHit = new THREE.Raycaster(new THREE.Vector3(0, 1.0, 3), dir).intersectObject(v.body)[0];
  assert.ok(chestHit, "ray hits chest");
  w.strike({ id: "v1", root: v.root, name: "villager" }, chestHit, dir, roundOf("awm"));
  assert.equal(v.body.visible, true, "Chest stays attached and takes a deep crater instead of detaching");
  assert.equal(v.legL.visible, true, "Chest shot never detaches limbs");
  assert.ok(v.body.children.length >= 1, "Chest shot leaves deep 3D recessed crater on chest");
  w.dispose();
}
console.log("ok  Joint-accurate limb severing (elbow vs shoulder) + deep chest craters without limb detachment");

// 3. Smooth interpolated Float Attachments + part spin
{
  const gun = new THREE.Group();
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), new THREE.MeshBasicMaterial());
  mag.name = "g_mag"; mag.position.set(0, 0, 0); gun.add(mag);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial());
  sight.name = "g_sight"; sight.position.set(0, 0.2, 0); gun.add(sight);
  const af = new AttachmentFloat(gun, 1.0);
  af.open = true; af.spin = true;
  af.step(0.2);
  const midY = mag.position.y;
  af.step(0.6);
  const openY = mag.position.y;
  assert.ok(midY < 0 && openY < midY, "Float Attachments smoothly interpolates outward rather than snapping");
  assert.ok(Math.abs(mag.quaternion.y) > 0.01, "Floated parts smoothly rotate/spin in place");
  af.open = false;
  for (let i = 0; i < 20; i++) af.step(0.1);
  assert.ok(Math.abs(mag.position.y) < 1e-4, "Closing Float Attachments smoothly returns parts to base position");
}
console.log("ok  Smooth Float Attachments interpolation and in-place part spin");
