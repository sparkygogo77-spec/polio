// node --import ./tests/lib/ts-resolve.mjs tests/ballistics-firemode.mjs
// Covers: src/features/play/ballistics.ts, src/features/play/blocks.ts, src/features/world/player.ts, src/features/play/gunRules.ts
import assert from "node:assert/strict";
import { cyclicRate, defaultsFor, deriveBallistics, FireControl } from "../src/features/play/ballistics.ts";
import { GunState, GUN_1911 } from "../src/features/play/gunRules.ts";
import { BlockEdits, craterGeometry } from "../src/features/play/blocks.ts";
import { Player } from "../src/features/world/player.ts";

// 1. FireControl Semi vs Burst vs Auto + RPM cap enforcement
{
  const g = new GunState({ ...GUN_1911, magazine: 30, rpm_max: 900 });
  const fc = new FireControl();
  const semi = { ...defaultsFor("1911"), mode: "Semi", rpm: 300 };
  assert.equal(fc.tick(g, semi, true), "shot");
  g.step(0.5);
  assert.equal(fc.tick(g, semi, false), undefined, "Semi never continues while held");
  fc.release();

  const burst = { ...defaultsFor("mp5"), mode: "Burst", burstCount: 3, gapMs: 100, rpm: 600 };
  assert.equal(cyclicRate(burst, 900), 600);
  g.refill();
  const shots = [];
  if (fc.tick(g, burst, true) === "shot") shots.push(0);
  fc.release();
  for (let i = 1; i <= 40; i++) {
    g.step(0.025);
    if (fc.tick(g, burst, false) === "shot") shots.push(i * 25);
  }
  assert.equal(shots.length, 3, "Burst fires exact burstCount shots after a single click");
  assert.ok(shots[1] - shots[0] >= 100, "Burst respects gapMs between shots");

  const auto = { ...defaultsFor("thompson"), mode: "Auto", rpm: 300 };
  g.refill();
  fc.cancel();
  let autoShots = 0;
  if (fc.tick(g, auto, true) === "shot") autoShots++;
  for (let i = 0; i < 40; i++) {
    g.step(0.05); // 2.0s total -> at 300 RPM (5 rps) max 11 shots including t=0
    if (fc.tick(g, auto, false) === "shot") autoShots++;
  }
  assert.ok(autoShots >= 9 && autoShots <= 12, `Auto respects 300 RPM cap (got ${autoShots})`);
  fc.release();
  g.step(0.5);
  assert.equal(fc.tick(g, auto, false), undefined, "Releasing stops Auto");
}
console.log("ok  FireControl handles Semi, Burst (shots + gap), and Auto capped by RPM graph");

// 2. Ballistics derivation: bullet size x gun power -> velocity, impact, damage, block radius, head-burst gating
{
  const pistol = deriveBallistics("1911", { ...defaultsFor("1911"), bulletMm: 9, power: 1 });
  const boostedPistol = deriveBallistics("1911", { ...defaultsFor("1911"), bulletMm: 18, power: 5 });
  const sniper = deriveBallistics("awm", { ...defaultsFor("awm"), bulletMm: 14.5, power: 4.5 });
  const shotgun = deriveBallistics("olympia", defaultsFor("olympia"), 40, 8);
  assert.equal(pistol.canBurst, false, "Default pistol cannot burst heads");
  assert.equal(boostedPistol.canBurst, false, "Pistols never burst heads");
  assert.equal(pistol.radius, 0, "Small 9mm pistol chips instead of carving blocks");
  assert.equal(sniper.canBurst, true, "Heavy sniper is eligible for head bursts & tusk breaks");
  assert.equal(shotgun.canBurst, true, "Buckshot shotgun is eligible for head bursts");
  assert.ok(sniper.radius >= 1, "Heavy sniper carves terrain blocks");
  assert.ok(sniper.damage > pistol.damage && sniper.impact > pistol.impact);
}
console.log("ok  Bullet size x gun power derives velocity, impact, damage, destruction radius, and head-burst gating");

// 3. In-sandbox block destruction (BlockEdits.carve) & 3D crater geometry
{
  const edits = new BlockEdits();
  const solid = new Set(["0,0,0", "1,0,0", "0,1,0", "-1,0,0", "0,0,1"]);
  const base = {
    solid: (x, y, z) => solid.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`),
    blockAt: () => "stone",
    heightAt: () => 2,
  };
  const removed = edits.carve(base, [0, 0, 0], 1);
  assert.ok(removed.length >= 1, "carve removes hit blocks from the world");
  assert.equal(edits.solid(base, 0, 0, 0), false, "carved block is no longer solid");
  // Flowers (gen_flowers) must NEVER collide as solid blocks in the sandbox!
  const THREE = await import("three");
  const chunk = new THREE.Group();
  chunk.name = "gen_chunk_0_0";
  const flowerMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 1);
  flowerMesh.name = "gen_flowers";
  flowerMesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(5.5, 1.5, 5.5));
  chunk.add(flowerMesh);
  edits.index(chunk, new THREE.Vector3(5, 1, 5));
  assert.equal(edits.solid(base, 5, 1, 5), false, "gen_flowers must NEVER block player movement as solid");
  const crater = craterGeometry();
  assert.ok(crater.getAttribute("position").count > 12, "3D crater geometry has recessed stepped faces");
  crater.dispose();
  edits.dispose();
}
console.log("ok  In-sandbox terrain carving removes blocks and builds 3D crater geometry");

// 4. Super Speed defaults OFF in sandbox
{
  const player = new Player();
  assert.equal(player.superSpeed, false, "Super Speed defaults OFF on sandbox Player");
  assert.equal(player.input().superSpeed, false, "Player.input() propagates superSpeed=false by default");
  player.superSpeed = true;
  assert.equal(player.input().superSpeed, true, "Player.input() enables superSpeed only when opted in");
}
console.log("ok  Super Speed defaults OFF and opts in cleanly per Play session");
