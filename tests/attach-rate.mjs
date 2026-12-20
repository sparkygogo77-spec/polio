// node --import ./tests/lib/ts-resolve.mjs tests/attach-rate.mjs
// Covers: src/features/models/anvil/gunParts.ts, src/features/models/anvil/AnvilUi.tsx, src/features/models/anvil/ForgeUi.tsx
import assert from "node:assert/strict";
import * as THREE from "three";
import { fragmentPartName, listAttachments, voxelBoxes } from "../src/features/models/anvil/gunParts.ts";
import { EMPTY, readRates, setPart } from "../src/features/rounds/rateRules.ts";

const cases = [
  ["g_muzzle", "Muzzle / Comp", "sight"],
  ["g_handguard", "Handguard", "barrel"],
  ["g_drum_mag", "Magazine / Drum", "mag"],
  ["g_slide", "Bolt / Slide", "receiver"],
  ["g_optic", "Iron Sights / Optic", "sight"],
  ["g_foregrip", "Foregrip", "grip"],
  ["g_trigger", "Trigger", "grip"],
  ["g_lower_receiver", "Lower Frame", "receiver"],
  ["g_receiver", "Upper Receiver", "receiver"],
  ["g_barrel", "Barrel", "barrel"],
  ["g_grip", "Grip", "grip"],
  ["g_stock", "Stock", "stock"],
  ["G_COIL", "Rail / Coils", "barrel"],
];
const gun = new THREE.Group();
assert.equal(fragmentPartName("a_guard"), "Guard Laser");
assert.equal(fragmentPartName("a_side2"), "Side Laser");
const box = new THREE.BoxGeometry();
for (const [raw, name] of cases) {
  assert.equal(fragmentPartName(raw), name, raw);
  const mesh = new THREE.Mesh(box);
  mesh.name = raw;
  gun.add(mesh);
}
const group = new THREE.Group();
group.name = "g_muzzle_comp";
group.add(new THREE.InstancedMesh(box.toNonIndexed(), new THREE.MeshBasicMaterial(), 4));
gun.add(group);
const hidden = group.clone();
hidden.visible = false;
gun.add(hidden);
const parts = listAttachments(gun);
assert.deepEqual(parts, cases.map(([, name, bucket]) => ({
  name, bucket, meshes: name === "Muzzle / Comp" ? 2 : 1, boxes: name === "Muzzle / Comp" ? 5 : 1,
})));
assert.equal(parts.reduce((sum, p) => sum + p.boxes, 0), voxelBoxes(gun));
const rated = readRates(setPart(setPart(EMPTY, "Foregrip", 4), "Grip", 10));
assert.deepEqual(rated.parts, { Foregrip: 4, Grip: 10 });
assert.deepEqual(setPart(rated, "Foregrip", 4).parts, { Grip: 10 });
console.log("ok  13 attachment names and buckets, visible mesh and box totals, independent ratings and clearing");
