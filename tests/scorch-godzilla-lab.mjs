// Covers: src/features/play/scorchAndGodzilla.ts
import assert from "node:assert/strict";
import {
  BurningTree, ScorchMap, createPig, cookPig, FurnaceGait, exportUnrealSimSpec,
} from "../src/features/play/scorchAndGodzilla.ts";

const spec = exportUnrealSimSpec();
const copy = JSON.parse(JSON.stringify(spec));
assert.deepEqual(copy, spec);
assert.equal(spec.schema, "sim-spec");
assert.equal(spec.version, 1);
assert.deepEqual(spec.targets, ["mc-allin", "Unreal.DataAsset"]);
assert.equal(spec.units.ticksPerSecond, 20);
assert.equal(spec.gait.model, "astra96_godzilla_furnace");
assert.deepEqual(spec.tree.stages, ["intact", "burning", "charred"]);
assert.deepEqual(spec.pig.drops.map(d => d.item), ["cooked_pork", "bacon"]);
assert.ok(Reflect.set(spec.heat, "coolingTicks", 1));
assert.deepEqual(exportUnrealSimSpec(), copy);
console.log("ok  versioned JSON, independent tuning data");

const map = new ScorchMap();
assert.deepEqual(map.sample(0, 0), { stage: "intact", emission: 0 });
map.ignite(-0.1, 0);
assert.equal(map.sample(0, 0).stage, "intact");
for (let i = 0; i < copy.heat.coolingTicks; i++) {
  const cell = map.sample(-1, 0);
  assert.equal(cell.stage, "singed_glowing");
  assert.equal(cell.emission, (1 - i / copy.heat.coolingTicks) ** 2);
  map.step();
}
assert.deepEqual(map.sample(-1, 0), { stage: "charred_ash", emission: 0 });
map.ignite(-1, 0);
assert.equal(map.sample(-1, 0).emission, 1);
console.log("ok  ground cooling, ash and reheating");

const tree = new BurningTree([
  { kind: "trunk", x: 0, y: 1, z: 0 },
  { kind: "trunk", x: 0, y: 2, z: 0 },
  { kind: "canopy", x: 1, y: 3, z: 0 },
]);
tree.step(map);
assert.ok(tree.blocks.every(b => b.stage === "intact"));
map.ignite(0, 0);
let removed = 0;
for (let i = 0; i < 100; i++) {
  const angle = tree.fallDegrees;
  const debris = tree.step(map);
  map.step();
  if (i === 0) assert.deepEqual(tree.blocks.map(b => b.stage), ["burning", "intact", "intact"]);
  if (i === 8) assert.deepEqual(tree.blocks.map(b => b.stage), ["burning", "burning", "intact"]);
  if (i === 16) assert.equal(tree.blocks[2]?.stage, "burning");
  if (i === 48) assert.equal(tree.blocks[0]?.stage, "charred");
  assert.ok(tree.fallDegrees >= angle);
  if (tree.fallDegrees > 0) assert.ok(tree.integrity <= spec.tree.collapseIntegrity);
  removed += debris.length;
}
assert.equal(removed, 3);
assert.equal(tree.blocks.length, 0);
assert.equal(tree.fallDegrees, 90);
console.log("ok  upward fire, charring and single collapse");

for (const loot of spec.pig.drops) {
  const actor = createPig("pig", 2, 3);
  const ground = new ScorchMap();
  assert.deepEqual(cookPig(actor, ground), []);
  assert.equal(actor.stage, "alive");
  const fire = loot.item === "bacon";
  if (!fire) ground.ignite(2, 3);
  const drops = [];
  for (let i = 0; i < 100; i++) {
    drops.push(...cookPig(actor, ground, fire, loot.item));
    if (!i) assert.equal(actor.stage, "singed");
    ground.step();
  }
  assert.equal(actor.stage, "crisp");
  assert.deepEqual(drops, [{ ...loot, shape: "block", x: 2, z: 3, source: "pig" }]);
}
console.log("ok  heat and fire cook pigs once each");

const gait = new FurnaceGait();
const ground = new ScorchMap();
const strikes = [];
const n = spec.gait.stepTicks;
for (let i = 1; i <= 3 * n; i++) {
  const before = gait.pose();
  ground.step();
  const hit = gait.step(ground);
  const pose = gait.pose();
  const support = Math.floor((i - 1) / n) % 2 ? "left" : "right";
  assert.deepEqual(pose[support], before[support]);
  assert.ok(pose.x > before.x);
  if (i === 1 || i === n) assert.ok(pose.x - before.x < spec.gait.stepLength / n);
  if (i % n === n / 2) {
    assert.ok(pose.z * pose.tailYaw < 0);
    assert.equal(Math.abs(pose.tailYaw), spec.gait.tailYaw);
    assert.ok(pose.left.y + pose.right.y > 0);
    assert.ok(pose.x - before.x > spec.gait.stepLength / n);
  }
  if (i % n) assert.equal(hit, undefined);
  else {
    assert.ok(hit && hit.cameraImpulse > 0 && hit.groundImpulse > 0);
    assert.deepEqual(pose[hit.foot], { x: hit.x, y: 0, z: hit.z });
    assert.deepEqual(ground.sample(hit.x, hit.z), { stage: "singed_glowing", emission: 1 });
    strikes.push(hit.foot);
  }
}
assert.deepEqual(strikes, ["left", "right", "left"]);
for (let i = 0; i < n / 2; i++) gait.step(ground);
const walking = gait.pose();
for (let i = 0; i < 2 * n; i++) assert.equal(gait.step(ground, true), undefined);
const brace = gait.pose();
assert.equal(brace.stance, "crouch_brace");
assert.equal(brace.x, walking.x);
assert.ok(brace.y < walking.y && brace.pitch > 0);
assert.equal(brace.left.y + brace.right.y, 0);
for (let i = 0; i < spec.gait.braceTicks; i++) gait.step(ground);
assert.equal(gait.pose().stance, "walk");
assert.ok(gait.pose().x > walking.x);
console.log("ok  locked feet, weighted stride, impacts, tail and charge brace");
