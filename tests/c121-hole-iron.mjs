// Headless. Covers: src/features/play/gun.ts, src/features/play/debris.ts, src/features/play/shred.ts
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = fileURLToPath(new URL("../", import.meta.url));
const load = createJiti(import.meta.url, {
  jsx: true, fsCache: false, alias: { "@site": root + "site.config.ts", "@": root + "src" },
});
const { Vector3, Group, Color, Matrix4, Mesh, BoxGeometry } = load("three");
const { GunPlay } = load("../src/features/play/gun.ts");
const { BlockEdits } = load("../src/features/play/blocks.ts");
const { ChipVolume } = load("../src/features/play/debris.ts");
const { Damage, materialOf } = load("../src/features/play/shred.ts");
const log = materialOf("oak_log"), wood = materialOf("oak_planks");
assert.equal(wood.density, log.density / 4);
assert.equal(wood.hp, log.hp / 4);
assert.equal(materialOf("iron_ore").name, "ore");
const iron = materialOf("iron_block");
assert.equal(iron.name, "steel");
assert.equal(iron.embed, true);
assert.equal(iron.hp, Infinity);
assert.equal(iron.pass, 0);

const dir = new Vector3(1, 0, 0), entry = new Vector3(0, 8, 8);
const bore = new ChipVolume();
bore.carve(entry, dir, 1, log.hp, log);
assert.equal(bore.traceHole(entry, dir), null);
assert.equal(bore.traceHole(new Vector3(16, 8, 8), dir.clone().negate()), null);
assert.equal(bore.traceHole(new Vector3(0, 1, 1), dir).distance, 0);
const blind = new ChipVolume();
blind.carve(entry, dir, .5, .5, log);
const stop = blind.traceHole(entry, dir);
assert.ok(stop.distance > 0 && stop.distance < 16);
assert.deepEqual(stop.entry.toArray(), [stop.distance, 8, 8]);
assert.deepEqual(stop.normal.toArray(), [-1, 0, 0]);
const diagonal = new ChipVolume();
for (let i = 0; i < 16; i++) diagonal.cut[i * 273] = 1;
assert.equal(diagonal.traceHole(new Vector3(), new Vector3(1, 1, 1)), null);

// Exercise the real pellet loop and world grid traversal without a renderer or HUD.
const world = new Map([[0, "oak_log"], [3, "oak_log"]]);
const blocks = {
  target: BlockEdits.prototype.target, plants: new Set(), models: new Map(),
  solid: (w, x, y, z) => !y && !z && w.has(x),
  kindAt: (w, x) => w.get(x), colourAt: () => new Color(), index() {},
  breakAt() { assert.fail("unexpected block break"); },
};
const eye = new Vector3(-2, .5, .5), fx = new Group();
// Even a full fallback mesh at the front must not catch the recast.
const worldRoot = new Group();
for (const x of world.keys()) {
  const cube = new Mesh(new BoxGeometry());
  cube.position.set(x + .5, .5, .5);
  worldRoot.add(cube);
}
worldRoot.updateMatrixWorld();
let sparks = 0, impact;
const gun = Object.assign(Object.create(GunPlay.prototype), {
  fx, volumes: new Map(), damage: new Damage(), cuts: new Map(),
  debris: { throw() {}, reset() {} }, tex: { spark: {} }, impacts: 0, embedIndex: 0,
  burst() { sparks++; }, dust() {}, hole() {}, tracer(_, end) { impact = end; },
});
const shoot = (power = .5) => gun.pellet(eye, dir, {
  world, worldRoot, blocks, extraRoots: [], creatures: () => [],
}, "1911", 0, 1, eye, { impact: power, bulletMm: 9, velocity: 300 });
gun.resetShred();
gun.volumes.set("0,0,0", bore);
const before = bore.remaining;
shoot();
assert.equal(bore.remaining, before);
assert.equal(gun.damage.get("0,0,0"), 0);
assert.ok(gun.damage.get("3,0,0") > 0);
assert.equal(impact.x, 3);
gun.resetShred();
gun.volumes.set("0,0,0", blind);
shoot();
assert.equal(impact.x, stop.distance / 16);
assert.equal(gun.damage.get("3,0,0"), 0);

gun.resetShred();
world.set(0, "iron_block");
for (let i = 0; i < 125; i++) shoot(1e6);
assert.equal(sparks, 125);
assert.equal(impact.x, 0);
assert.equal(gun.damage.size, 0);
assert.equal(gun.volumes.size, 0);
assert.equal(fx.children.length, 1);
assert.equal(gun.embedded.count, 120);
assert.ok(gun.embedded.material.metalness > 0);
const matrix = new Matrix4();
gun.embedded.getMatrixAt(0, matrix);
gun.embedded.geometry.computeBoundingBox();
const box = gun.embedded.geometry.boundingBox.clone().applyMatrix4(matrix);
assert.ok(box.min.x < 0 && box.max.x > 0, "bullet straddles iron face");
gun.resetShred();
assert.equal(fx.children.length, 0);
console.log("PASS: open and blind holes, rear log, wood density, iron stop, sparks and embedded bullet pool");
