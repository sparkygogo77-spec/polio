// 🧺 LEFTOVERS: fish in a school and grass tufts can be picked (the ray meets the instance, not the block behind).
// node --import ./tests/lib/ts-alias.mjs tests/leftovers-instances.mjs
import assert from "node:assert/strict";
import * as THREE from "three";
import { instanceRungs } from "../src/features/models/select/instances.ts";

let ok = 0;
const t = (name, fn) => { fn(); ok++; console.log("ok", name); };

const scene = new THREE.Scene();
const fish = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.3, 0.62), new THREE.MeshBasicMaterial(), 6);
fish.name = "sim_fish";
const m = new THREE.Matrix4();
[[0, 0, 0], [0.5, 0, 0], [1, 0, 0], [20, 0, 0], [20.5, 0, 0], [21, 0, 0]].forEach((p, i) => { m.makeTranslation(...p); fish.setMatrixAt(i, m); });
fish.computeBoundingSphere();
scene.add(fish);
scene.updateMatrixWorld(true);
const schools = [0, 0, 0, 1, 1, 1];

t("the ray meets a fish (instanceId)", () => {
  const rc = new THREE.Raycaster(new THREE.Vector3(0.5, 5, 0), new THREE.Vector3(0, -1, 0));
  const h = rc.intersectObjects([fish], false).find((x) => x.instanceId != null);
  assert.equal(h?.instanceId, 1);
});
t("fish ladder: this fish < its school < every fish", () => {
  const r = instanceRungs(fish, 1, (j) => schools[j]);
  assert.deepEqual(r.map((x) => x.what), ["this fish", "its school (3)", "every fish here (6)"]);
  assert.ok(r[1].box.max.x < 2 && r[2].box.max.x > 20);
});
t("plants: the patch is the tufts within 4 blocks", () => {
  const g = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), 4);
  g.name = "gen_plants";
  [[0, 0, 0], [2, 0, 0], [3, 0, 1], [30, 0, 0]].forEach((p, i) => { m.makeTranslation(...p); g.setMatrixAt(i, m); });
  g.updateMatrixWorld(true);
  const r = instanceRungs(g, 0);
  assert.deepEqual(r.map((x) => x.what), ["this plant", "the patch of plants (3)", "the plants round here (4)"]);
});
t("an unnamed instanced mesh gives nothing", () => {
  const g = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
  assert.equal(instanceRungs(g, 0).length, 0);
});
console.log(`${ok}/4 passed`);
