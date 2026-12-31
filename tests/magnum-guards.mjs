// No server. node --import ./tests/lib/ts-resolve.mjs tests/magnum-guards.mjs
// Covers: src/features/models/held/magnum.ts
import assert from "node:assert/strict";
import * as THREE from "three";
import { applyAssembly, savedAssembly, stock, storeAssembly } from "../src/features/models/held/magnum.ts";

/* ── savedAssembly: only a plain record of known parts comes back ── */
const store = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
});
const good = { parts: { Barrel: "relay_2" }, finish: 3 };
for (const id of ["regent_1", "regent_1_v3"]) {
  assert.equal(savedAssembly(id), stock, "nothing saved is stock");
  storeAssembly(id, good);
  assert.deepEqual(savedAssembly(id), good);
  storeAssembly(id, { parts: {}, finish: 0 });
  assert.deepEqual(savedAssembly(id), { parts: {}, finish: 0 });
  for (const parts of [null, [], ["regent_1"], "regent_1", 3, undefined, { Barrel: "nope" }]) {
    storeAssembly(id, { parts, finish: 1 });
    assert.equal(savedAssembly(id), stock, `parts ${JSON.stringify(parts)} is refused`);
  }
  for (const finish of [-1, 5, 1.5, null, "1"]) {
    storeAssembly(id, { parts: {}, finish });
    assert.equal(savedAssembly(id), stock, `finish ${finish} is refused`);
  }
}

/* ── applyAssembly: one map kept across finishes, as a caller may ── */
const raw = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
raw.userData.from = "glb";
const names = ["g_barrel", "g_frame", "g_grip", "g_sight_front"];
const pieces = new Map(names.map((name) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), raw);
  mesh.name = name;
  mesh.userData = { slot: name, end: 10 };
  return [name, mesh];
}));
const copy = () => {
  const root = new THREE.Group();
  for (const name of names) { const m = new THREE.Mesh(); m.name = name; root.add(m); }
  return root;
};
const source = { pieces, end: 10 }, coats = new Map(), one = copy(), two = copy();
const wear = (finish) => {
  for (const root of [one, two]) applyAssembly(root, source, finish, coats);
  const worn = one.getObjectByName("g_barrel").material;
  for (const root of [one, two]) {
    for (const name of ["g_barrel", "g_frame"]) assert.equal(root.getObjectByName(name).material, worn, "both copies share one coat");
    for (const name of ["g_grip", "g_sight_front"]) assert.equal(root.getObjectByName(name).material, raw, `${name} keeps its own surface`);
  }
  return worn;
};
const look = { 1: [0x7195be, 0.38], 2: [0x737477, 0.68], 3: [0xf7ba7a, 0.38], 4: [0xffffff, 0.23] };
const seen = new Set();
let last;
for (const finish of [1, 3, 2, 4, 1]) {
  let freed = 0;
  last?.addEventListener("dispose", () => freed++);
  const coat = wear(finish), [hex, roughness] = look[finish];
  const color = new THREE.Color().setHex(hex).multiplyScalar(finish === 4 ? 1.65 : 1);
  assert.ok(!seen.has(coat) && coat !== raw, `finish ${finish} gets its own coat`);
  assert.deepEqual([coat.color.toArray(), coat.roughness], [color.toArray(), roughness], `finish ${finish} looks like itself`);
  assert.equal(wear(finish), coat, `finish ${finish} is reused`);
  assert.equal(freed, last ? 1 : 0, "the coat it replaced is freed once");
  assert.deepEqual([...coats.values()], [coat], "the map holds only the coat in use, so its owner frees it");
  seen.add(coat);
  last = coat;
}
assert.equal(wear(0), raw, "Steel is the bare surface");
assert.equal(wear(1), last, "and back to the same finish reuses its coat");
assert.deepEqual([raw.color.getHex(), raw.roughness, raw.userData], [0xffffff, 0.9, { from: "glb" }], "the model's own material is untouched");

console.log("ok  magnum guards: saved parts must be a plain record, each finish wears its own coat");
