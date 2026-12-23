// Headless. Covers: src/features/play/blocks.ts, src/features/play/gun.ts, src/features/play/blockDensity.ts, src/features/play/defenseBuild.ts
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const root = fileURLToPath(new URL("../", import.meta.url));
const load = createJiti(import.meta.url, {
  jsx: true, fsCache: false, alias: { "@site": root + "site.config.ts", "@": root + "src" },
});
const { Group, Vector3 } = load("three");
const { BlockEdits } = load("../src/features/play/blocks.ts");
const { createDefenseBuild } = load("../src/features/play/defenseBuild.ts");
const { BLOCK_DENSITY, resolveRay } = load("../src/features/play/blockDensity.ts");
const { GunPlay } = load("../src/features/play/gun.ts");
const { Damage } = load("../src/features/play/shred.ts");
const world = { solid: () => false, blockAt: () => "air" };
const edits = new BlockEdits();
const place = (id, x) => edits.place({ at: [x, -1, 0], face: [0, 1, 0], kind: "stone" },
  { kind: "block", id }, { x: -5, feet: 0, z: 0 });
const remove = x => edits.breakAt(world, [x, 0, 0], "block", true);
assert.equal(edits.defenseBudget, undefined);
for (let x = 40; x < 80; x++) assert.ok(place("planks", x));
assert.ok(place("glass", 80));
const budget = createDefenseBuild("nuketown");
edits.setDefenseBudget(budget);
assert.equal(place("planks", -5), false);
assert.equal(place("glass", 0), false);
let x = 0;
for (const { block, limit } of budget.inventory()) {
  for (let i = 0; i < limit; i++) {
    assert.ok(place(block, x));
    assert.equal(place(block, x++), false);
  }
  assert.equal(place(block, x), false);
}
assert.equal(x, budget.cap);
assert.equal(x, 16);
remove(40); // Free placement.
remove(81); // Terrain.
assert.equal(place("planks", 40), false);
remove(0);
remove(0);
assert.equal(budget.snapshot().remaining.planks, 1);
assert.ok(place("planks", 0));
assert.equal(place("planks", 40), false);
const fresh = createDefenseBuild("hijacked");
edits.setDefenseBudget(fresh);
assert.ok(place("iron_block", 20));
remove(15);
assert.equal(place("iron_block", 21), false, "old stock cannot refill new supply");
remove(20);
assert.ok(place("iron_block", 21));
edits.setDefenseBudget(undefined);
assert.ok(place("iron_block", 22));
edits.dispose();

// Fire through actual placed cells into a steel backstop. Only graphics are stubbed.
const eye = new Vector3(-1, .5, .5), dir = new Vector3(1, 0, 0);
function fire(layers, impact, collapse = false) {
  const blocks = new BlockEdits();
  for (const [i, id] of [...layers, "steel"].entries()) {
    if (id === "air") continue;
    assert.ok(blocks.place({ at: [i, -1, 0], face: [0, 1, 0], kind: "stone" },
      { kind: "block", id }, { x: -5, feet: 0, z: 0 }));
  }
  let embedded;
  const gun = Object.assign(Object.create(GunPlay.prototype), {
    fx: new Group(), volumes: new Map(), damage: new Damage(), cuts: new Map(), impacts: 0,
    debris: { throw() {}, reset() {} }, tex: { spark: {} }, burst() {}, dust() {}, hole() {},
    tracer() {}, throwBlock() {}, embedBullet(p) { embedded = p.x; },
  });
  gun.resetShred();
  if (collapse) gun.volumes.set("0,0,0", { traceHole: entry => ({ entry, normal: dir, distance: 0 }),
    carve() {}, collapsed: true });
  gun.pellet(eye, dir, { world, blocks, worldRoot: new Group(), extraRoots: [], creatures: () => [] },
    "1911", 0, 1, eye, { impact, bulletMm: 9, velocity: 300 });
  const expected = resolveRay(layers, impact);
  assert.equal(embedded, expected.embedBullet ? expected.stoppedAt : expected.stopsBullet ? undefined : layers.length);
  if (collapse) assert.equal(gun.shred.broke, 1);
  const rear = gun.shred.energy.at(-1);
  if (!expected.stopsBullet) assert.equal(rear, Math.round(expected.remainingPower * 100) / 100, layers.join(","));
  blocks.dispose();
  return rear;
}
assert.equal(BLOCK_DENSITY.planks * 4, BLOCK_DENSITY.log);
let previous = Infinity;
for (const id of ["leaves", "glass", "wool", "drywall", "planks", "dirt", "sand", "plaster", "brick", "log", "stone", "ore"]) {
  const rear = fire([id], 5);
  assert.ok(rear < previous, id);
  previous = rear;
}
fire(["planks"], 1, true);
fire(["planks", "planks"], 1);
fire(["planks", "air", "planks"], 1);
fire(["oak_planks", "sand", "air", "brick"], 3);
for (const id of ["iron", "iron_block", "steel", "reinforced_steel"]) fire([id], 1e6);
console.log("PASS: free build, stock caps, refunds, pellet tiers, collapse, multiple layers and metal stops");
