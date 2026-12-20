// node --import ./tests/lib/ts-resolve.mjs tests/sight-breath.mjs
// Covers: src/features/models/held/place.ts, src/features/models/held/view.ts, src/features/models/held/aimRules.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { idleBreathPose } from "../src/features/models/held/aimRules.ts";
import { gunFit } from "../src/features/models/held/fit.ts";
import { placeGun, posePreviewGun, sightFov } from "../src/features/models/held/place.ts";
import { HeldStage } from "../src/features/models/held/view.ts";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} differs from ${b}`);
for (const length of [0.16, 0.45, 0.95, 2.1]) {
  const fit = gunFit({ min: [-0.1, -0.13, -0.03], max: [length - 0.1, 0.12, 0.08] }, {});
  const group = new THREE.Group(), holder = new THREE.Group(), root = new THREE.Group();
  group.add(holder);
  holder.add(root);
  function piece(name, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.018));
    mesh.name = name;
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  const rear = piece("g_sight_rear", -0.08, 0.09, 0.012);
  const front = piece("g_sight_front", length - 0.12, 0.094, 0.014);
  const receiver = piece("g_receiver", length / 2 - 0.1, 0.06, 0.01);
  const stage = Object.assign(Object.create(HeldStage.prototype), {
    copies: () => [{ root }], partsOf: () => [{ part: "Sight", meshes: [front, rear, receiver] }],
    baseScales: new WeakMap(), basePos: new WeakMap(), wake() {},
  });
  for (const percent of [25, 100, 220]) {
    for (const dim of ["height", "length", "thickness"]) stage.stretch("Sight", percent, dim);
    near(front.scale.y, percent / 100);
    for (const irons of [true, false]) {
      front.visible = rear.visible = irons;
      for (const aim of [0, 0.25, 0.5, 0.75, 1]) {
        for (const time of [0, 1.4, 5.7]) {
          group.position.set(0.001, -0.002, 0);
          group.rotation.set(0.01, -0.02, 0.003);
          root.position.y = 0.002 * Math.sin(time);
          placeGun(holder, fit, aim);
          posePreviewGun(group, holder, root, fit, time, aim);
          group.updateMatrixWorld(true);
          assert.ok(new THREE.Vector3(1, 0, 0).transformDirection(root.matrixWorld).z < -0.95);
          if (aim !== 1) continue;
          for (const mesh of irons ? [front, rear] : [receiver]) {
            const point = mesh.localToWorld(new THREE.Vector3(0, mesh.geometry.boundingBox.max.y, 0));
            near(point.x, 0);
            near(point.y, 0);
            assert.ok(point.z < -0.01);
            for (const aspect of [0.5, 16 / 9, 3]) {
              const camera = new THREE.PerspectiveCamera(sightFov(aim), aspect, 0.01, 20);
              const projected = point.clone().project(camera);
              near(projected.x, 0);
              near(projected.y, 0);
            }
          }
        }
      }
    }
  }
}
console.log("ok  Edited iron sights and receiver center across scales and aspects, barrel forward");

for (const key of ["x", "y", "z", "pitch", "roll"]) {
  let hipPeak = 0, previous = idleBreathPose(0, 0)[key];
  for (let i = 1; i <= 2400; i++) {
    const t = i / 120, hip = idleBreathPose(t, 0)[key], ads = idleBreathPose(t, 1)[key];
    assert.ok(Math.abs(hip) < 0.006 && Math.abs(hip - previous) < 0.00009);
    near(ads, 0.18 * hip);
    near(idleBreathPose(t, 0.5)[key], 0.59 * hip);
    hipPeak = Math.max(hipPeak, Math.abs(hip));
    previous = hip;
  }
  assert.ok(hipPeak > 0.002);
}
console.log("ok  Continuous bounded breathing, 18% motion at full aim");
