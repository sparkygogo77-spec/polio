/**
 * Targeted headless verification for Neon Quake (antigravity-neon-4) Builder Play, Creatures & Held Guns fixes:
 *  1. Dug craters & placed blocks update groundAt and drop/route zombies cleanly (no walking in mid-air)
 *  2. Long-stocked snipers (AWM / DSR-50) keep their buttstock clear of Steve's right upper arm in 3P
 *  3. Fast steep flight dives that hit the floor in one frame still trigger the 7x7 slam crater & shockwave
 *  4. Sleeping/eating mobs never dodge (Guest.unaware + foeStage phase)
 *  5. Deep-sea odd-length whale falls & shipwrecks actually place blocks (no float Uint16Array indices)
 *  6. Smashed burning house blocks in godwalk/scorch never resurrect as ghost blocks
 *  7. Exact-integer blast centres in shred.ts propagate symmetrically
 *  8. Wounds null boundingBox guard + blastLimbs socket placement + specialWeaponsFx invisible mesh skip
 *
 *   node tests/neon5-builder-play-fixes.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import "./lib/ts-resolve.mjs";
import * as THREE from "three";

const noop = () => {};
const listeners = { addEventListener: noop, removeEventListener: noop };
globalThis.window ??= { ...listeners, setTimeout: () => 0, location: { search: "" } };
globalThis.requestAnimationFrame ??= noop;
globalThis.document ??= { ...listeners, visibilityState: "visible", createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: () => noop }) }) };
globalThis.ImageData ??= class { constructor(data, w, h) { this.data = data; this.width = w; this.height = h; } };
const disk = new Map();
if (!globalThis.localStorage) {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: (k) => disk.delete(k) },
  });
}

const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { ZombieMode } = await import("../src/features/models/stage/zombies.ts");
const { withTier } = await import("../src/features/zombies/rules.ts");
const { Player } = await import("../src/features/world/player.ts");
const { bindModPhysics } = await import("../src/features/play/modPhysics.ts");
const { HeldMan } = await import("../src/features/models/held/man.ts");
const { gunFit } = await import("../src/features/models/held/fit.ts");
const { HeldCopy } = await import("../src/features/models/held/item.ts");
const { Guest } = await import("../src/features/creatures/guest.ts");
const { foeStage } = await import("../src/features/models/stage/life.ts");
const { generateDeepSea } = await import("../src/features/creatures/deepsea.ts");
const { Grid } = await import("../src/features/creatures/biomegen.ts");
const { Scorch } = await import("../src/features/creatures/godwalk/scorch.ts");
const { propagate, Damage } = await import("../src/features/play/shred.ts");
const { Wounds } = await import("../src/features/play/wounds.ts");
const { SpecialWeaponsFx } = await import("../src/features/play/specialWeaponsFx.ts");
const { groundAt, oneWorld } = await import("../src/features/models/stage/places.ts");

function flatWorld(baseY = 4) {
  return {
    heightAt: () => baseY,
    waterAt: () => null,
    solid: (_x, y) => y < baseY,
    blockAt: () => "dirt",
    fillAt: (_x, y) => (y < baseY ? "solid" : "air"),
  };
}

test("1. BlockEdits.heightAt & stage.groundAt reflect dug craters and placed blocks; zombies fall into dug craters", (t) => {
  const base = flatWorld(4);
  const edits = new BlockEdits();
  assert.equal(edits.heightAt(base, 0.5, 0.5, 4), 4);

  // Dig a 2-deep crater at (0, 3, 0)
  const dug = edits.dropCrater(base, [0, 3, 0], { radius: 2, depth: 2, rim: false, layers: false, debris: 0 });
  assert.ok(dug > 0);
  assert.equal(edits.heightAt(base, 0.5, 0.5, 4), 2, "crater centre drops 2 blocks");
  assert.equal(edits.heightAt(base, 20.5, 20.5, 4), 4, "untouched column stays at base height");

  // Stage groundAt delegates through edits
  const fakeStage = {
    world: { base: new THREE.Vector3(), bounds: { max: [0, 10, 0] }, grounds: new Map(), env: new THREE.Group() },
    gen: { groundAt: () => 4 },
    playKit: () => ({ edits }),
    oneWorld: () => base,
  };
  assert.equal(groundAt.call(fakeStage, 0.5, 0.5), 2);

  // Placing a block raises heightAt
  const placed = edits.place(
    { at: [5, 3, 5], face: [0, 1, 0], dist: 2, kind: "dirt" },
    { id: "stone", label: "Stone", kind: "block", colour: "#888" },
    { x: 0, feet: 4, z: 0 },
  );
  assert.equal(placed, true);
  assert.equal(edits.heightAt(base, 5.5, 5.5, 4), 5, "placed block raises ground by 1");

  // Zombie standing on a crater falls to the crater floor instead of hovering in mid-air
  const zStage = {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    renderer: { domElement: listeners },
    controls: { target: new THREE.Vector3(0, 4, 20) },
    groundAt: (x, z) => edits.heightAt(base, x, z, 4),
    playKit: () => ({ edits }),
    shakeAmp: 0,
  };
  const mode = new ZombieMode(zStage);
  mode.d.phase = "pause"; mode.d.pauseLeft = 1e9;
  t.after(() => mode.dispose());
  mode.d.spawned++; mode.d.alive++;
  mode.spawn(withTier("walk", () => 0.5, mode.N), 500);
  const z = mode.zs.at(-1);
  // Start standing at old ground height (4) right over the dug crater (height 2)
  z.p.set(0.5, 4, 0.5); z.rise = 0; z.stun = 5;
  for (let i = 0; i < 20; i++) mode.tick(0.05);
  assert.equal(z.p.y, 2, "zombie standing over dug crater fell onto crater floor");
  assert.equal(z.air, false);

  // Walking across a stepped 2-block-deep crater drops into the crater (never floats across at y=4)
  edits.resetTerrain();
  mode.tick(.05);
  assert.equal(z.p.y, 4, "restoring the crater lifts the stunned zombie out of the ground");
  assert.equal(edits.heightAt(base, 0.5, 0.5, 4), 4, "resetTerrain restores groundAt");
  edits.dropCrater(base, [0, 3, 5], { radius: 4, depth: 2, rim: false, layers: false, debris: 0 });
  const z2 = mode.zs.at(-1);
  z2.p.set(0.5, 4, 0.5); z2.stun = 0; z2.air = false; z2.speed = 4;
  let minY = 4;
  for (let i = 0; i < 60; i++) { mode.tick(0.05); minY = Math.min(minY, z2.p.y); }
  assert.ok(minY < 3.5, `walking zombie dropped into crater bowl instead of floating across (minY=${minY})`);
});

test("2. Long-stocked snipers (AWM & DSR-50) keep buttstock in front of Steve's right arm in 3P", () => {
  const cases = [
    { name: "awm_540", min: [-0.35, -0.193, -0.07], max: [1.093, 0.177, 0.07], grip: [0.009, -0.057, 0] },
    { name: "dsr50", min: [-0.342, -0.182, -0.062], max: [0.884, 0.173, 0.078], grip: [0.053, 0.001, 0.008] },
  ];
  for (const spec of cases) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(spec.max[0] - spec.min[0], spec.max[1] - spec.min[1], spec.max[2] - spec.min[2]),
      new THREE.MeshBasicMaterial(),
    );
    body.name = "g_body";
    body.position.set((spec.min[0] + spec.max[0]) / 2, (spec.min[1] + spec.max[1]) / 2, (spec.min[2] + spec.max[2]) / 2);
    root.add(body);
    const all = new THREE.Box3(new THREE.Vector3(...spec.min), new THREE.Vector3(...spec.max));
    const fit = { ...gunFit({ min: spec.min, max: spec.max }, {}), grip: spec.grip };
    const heldModel = { url: `guns/${spec.name}.glb`, kind: "gun", scene: root, clips: [], all, gun: fit, wrist: 0 };
    const man = new HeldMan();
    man.hold(new HeldCopy(heldModel));
    for (const aim of [0, 1]) {
      for (let i = 0; i < 30; i++) man.pose({ dt: 1 / 30, speed: 0, aim, pitch: 0 });
      man.root.updateMatrixWorld(true);
      assert.ok(man.miss.right < 0.02, `${spec.name} aim=${aim}: right fist stays on grip (${man.miss.right})`);
      // Check rear butt point transformed into upper-body space against Steve's right arm back face (z = -0.125)
      const invUpper = man.body.upper.matrixWorld.clone().invert();
      const buttWorld = new THREE.Vector3(spec.min[0], spec.grip[1], spec.grip[2]).applyMatrix4(man.item.root.matrixWorld);
      const buttUpper = buttWorld.applyMatrix4(invUpper);
      assert.ok(buttUpper.z > 0.05, `${spec.name} aim=${aim}: buttstock z=${buttUpper.z.toFixed(3)} stays in front of shoulder instead of poking out the back of the right arm`);
    }
    man.dispose();
  }
});

test("3. Fast steep flight dive colliding in one frame still triggers the slam crater and throws mobs", () => {
  const gone = new Set();
  const mob = { root: new THREE.Group(), base: new THREE.Vector3(3, 1, 0), pace: 1, status: { dead: false } };
  const world = { heightAt: () => 1, waterAt: () => null, solid: (x, y, z) => y < 1 && !gone.has([x, y, z].map(Math.floor).join()) };
  const edits = { drops: [], index() {}, world: (w) => w, solid: (w, x, y, z) => w.solid(x + 0.5, y + 0.5, z + 0.5), stats: {}, dropCrater: (_, at) => { gone.add(at.join()); return 1; } };
  const kit = { edits, gun: { debris: { pieces: [] }, live: [] }, doom: { shots: [] } };
  const st = { guests: [mob], loose: [], scene: new THREE.Scene(), groundAt: () => 1, root: null, mainIsScenery: () => false, playKit: () => kit, oneWorld: () => world, loop: { running: true } };
  const p = new Player();
  p.setMode("fly");
  p.speed = 45; // Wheel-boosted flight: 90 b/s with Ctrl+Shift -> crosses 6-block slam height in 1 frame
  p.place(0.5, 11, 0.5, 0, -1.2);
  const bound = bindModPhysics(st, p);
  p.held.add("ShiftLeft").add("ControlLeft");
  let kind = "";
  for (let i = 0; i < 40; i++) {
    p.step(0.08, world); // ~12.5 fps slow frame where flyBody reaches ground in 1 step
    kind ||= p.body.landing?.kind ?? "";
  }
  assert.equal(kind, "slam", "fast steep flight dive into floor triggered slam instead of being swallowed");
  assert.equal(p.mode, "walk");
  for (let i = 0; i < 60; i++) p.step(0.05, world);
  assert.equal(gone.size, 48, "7x7 crater dug");
  assert.ok(mob.base.x > 4, "shockwave threw nearby mob");
  bound.dispose();

  world.waterAt = () => 5;
  gone.clear();
  const swimmer = new Player();
  swimmer.setMode("fly");
  swimmer.speed = 45;
  swimmer.place(.5, 11, .5, 0, -1.2);
  const wet = bindModPhysics(st, swimmer);
  swimmer.held.add("ShiftLeft").add("ControlLeft");
  for (let i = 0; i < 40; i++) swimmer.step(.08, world);
  assert.equal(swimmer.mode, "fly", "passing through water cancels a slam");
  assert.equal(gone.size, 0);
  wet.dispose();
});

test("4. Sleeping and eating mobs are unaware and never dodge", () => {
  const makeGuest = (name) => {
    const root = new THREE.Group();
    const part = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    part.name = "x_body"; part.position.y = 0.5; root.add(part);
    const g = new Guest(name, name, `creatures/${name}.glb`, root, [], true, 0, 5);
    g.place(0, 0, () => 0);
    return g;
  };
  const sleeper = makeGuest("bear");
  sleeper.scene = "sleep"; sleeper.why = "sleeping";
  assert.equal(sleeper.unaware, true);
  sleeper.dodge({ x: 2, z: 0 });
  assert.equal(sleeper.base.length(), 0, "sleeping mob does not sidestep");

  const stage = { guests: [sleeper], guest: (id) => (id === sleeper.id ? sleeper : null), shaped: (_id, f) => f };
  const foe = foeStage.call(stage, sleeper.id);
  assert.equal(foe.fighter().phase, "stagger", "sleeping mob stand-in fighter is not dodge-ready");

  sleeper.scene = ""; sleeper.why = "";
  assert.equal(sleeper.unaware, false);
  assert.equal(foe.fighter().phase, "circle", "awake idle mob can still dodge");
  sleeper.dodge({ x: 2, z: 0 });
  assert.ok(sleeper.base.length() >= 0.4, "awake idle mob steps aside on dodge");
});

test("5. Deep-sea odd-length whale falls & shipwrecks actually write blocks to Grid", () => {
  const g = new Grid(20, 20, 10, 0);
  g.set(5.5, 2.5, 5.5, "bone_block");
  assert.equal(g.get(5, 2, 5), "minecraft:bone_block", "Grid.set coerces float coordinates safely");

  // Take A at size 96 -> whale len = Math.min(24, Math.floor(96 * 0.2)) = 19 (odd!)
  const deepA = generateDeepSea("neon5-odd-whale", "a", 96);
  const boneId = deepA.palette.indexOf("minecraft:bone_block");
  assert.ok(boneId > 0, "whale fall added bone_block to palette");
  let boneCount = 0;
  for (let i = 0; i < deepA.cells.length; i++) if (deepA.cells[i] === boneId) boneCount++;
  assert.ok(boneCount > 30, `odd-length whale fall actually spawned blocks (got ${boneCount})`);

  // Take D wrecks have random length 16..23 (half odd): every wreck should place spruce planks
  const deepD = generateDeepSea("neon5-odd-wreck", "d", 128);
  const plankId = deepD.palette.indexOf("minecraft:spruce_planks");
  assert.ok(plankId > 0, "shipwrecks added spruce_planks to palette");
  let plankCount = 0;
  for (let i = 0; i < deepD.cells.length; i++) if (deepD.cells[i] === plankId) plankCount++;
  assert.ok(plankCount > 100, `shipwrecks placed hull planks (got ${plankCount})`);
});

test("6. Smashed burning house blocks in godwalk/scorch never resurrect as ghost blocks", () => {
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 4);
  im.name = "blocks_wood";
  const m0 = new THREE.Matrix4().makeTranslation(0.5, 2.5, 0.5);
  im.setMatrixAt(0, m0);
  im.setColorAt(0, new THREE.Color("#a07040"));
  const chunk = new THREE.Group();
  chunk.name = "place_chunk_0_0";
  chunk.add(im);
  const group = new THREE.Group();
  group.add(chunk);
  const cells = new Uint16Array(4 * 4 * 4);
  cells[(2 * 4 + 0) * 4 + 0] = 1; // i=0, j=2, k=0 -> planks above ground (floor=1)
  const place = {
    w: 4, d: 4, h: 4, ox: 0, oz: 0, cells,
    yOf: (j) => j,
    kind: (i, j, k) => (cells[(j * 4 + k) * 4 + i] ? "solid" : "air"),
    name: (i, j, k) => (cells[(j * 4 + k) * 4 + i] ? "minecraft:oak_planks" : "minecraft:air"),
    groundAt: () => 1,
    waterAt: () => null,
  };
  const scorch = new Scorch({ group, place }, () => {}, () => {});
  // Ignite the planks block, then smash it
  scorch.heat(0.5, 0.5, 3, 2);
  assert.equal(scorch.burning.length, 1);
  const debris = { added: 0, add() { this.added++; } };
  const smashed = scorch.smash(0.5, 0.5, 2, [1, 0], 10, 50000, debris);
  assert.equal(smashed, 1);
  assert.equal(debris.added, 1);
  // Step forward past full burn duration: matrix must remain zeroed and done.burnt must stay 0
  for (let i = 0; i < 60; i++) scorch.step(0.1);
  const after = new THREE.Matrix4();
  im.getMatrixAt(0, after);
  assert.equal(after.elements[0], 0, "smashed burning block stayed hidden (not resurrected)");
  assert.equal(scorch.done.burnt, 0, "smashed block was not double-counted as burnt");
});

test("7. Exact-integer blast centre in shred.ts propagates symmetrically to all tied neighbours", () => {
  const res = propagate([1, 0, 0], 12, () => true, () => "dirt", new Damage());
  const hit = new Set(res.map((c) => c.at.join(",")));
  // All 8 cells sharing the corner [1, 0, 0] have equal distance sqrt(0.75) and must all be reached
  for (const x of [0, 1]) for (const y of [-1, 0]) for (const z of [-1, 0]) {
    assert.ok(hit.has(`${x},${y},${z}`), `tied central cell (${x},${y},${z}) reached`);
  }
});

test("8. Wounds null boundingBox guard & blastLimbs socket stump & SpecialWeaponsFx skips hidden parts", () => {
  const wounds = new Wounds();
  const root = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.3), new THREE.MeshBasicMaterial());
  torso.name = "torso"; torso.position.set(0, 1.0, 0);
  const armPivot = new THREE.Group();
  armPivot.name = "right_arm"; armPivot.position.set(-0.4, 1.35, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), new THREE.MeshBasicMaterial());
  armMesh.name = "right_arm_mesh"; armMesh.position.set(0, -0.35, 0);
  armMesh.geometry.boundingBox = null; // explicitly null to verify no crash
  armPivot.add(armMesh);
  root.add(torso, armPivot);
  root.updateMatrixWorld(true);

  const count = wounds.blastLimbs(
    { id: "m1", root, name: "villager" },
    [{ part: "right_arm", velocity: [3, 2, 0], spin: [1, 1, 1] }],
  );
  assert.equal(count, 1);
  // Stump should sit near the shoulder socket y=1.35, not the limb midpoint y=1.0
  let stumpY = null;
  root.traverse((o) => { if (o.name === "wound_stump") stumpY = o.getWorldPosition(new THREE.Vector3()).y; });
  assert.ok(stumpY !== null && stumpY > 1.25, `stump placed at shoulder socket (y=${stumpY}), not limb midpoint`);
  wounds.dispose();

  // SpecialWeaponsFx.boxOf must ignore invisible parts
  const fx = new SpecialWeaponsFx();
  const mobRoot = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  body.name = "body";
  const hiddenTower = new THREE.Mesh(new THREE.BoxGeometry(1, 20, 1), new THREE.MeshBasicMaterial());
  hiddenTower.name = "head"; hiddenTower.position.y = 10; hiddenTower.visible = false;
  mobRoot.add(body, hiddenTower);
  const bb = fx["boxOf"](mobRoot);
  assert.ok(bb.max.y < 1, `boxOf ignored invisible mesh (max.y=${bb.max.y})`);
  fx.dispose();
});

test("Loaded scene uses raw ray height under edits", () => {
  const edits = new BlockEdits();
  const st = { world: { grounds: new Map([["0,0", 4]]), bounds: { max: [0, 4, 0] }, env: new THREE.Group() },
    playKit: () => ({ edits }), groundAt, oneWorld };
  const base = st.oneWorld();
  edits.breakAt(base, [0, 3, 0], "block", true);
  assert.equal(st.groundAt(.5, .5), 3);
  assert.equal(base.heightAt(.5, .5), 4);
  edits.dispose();
});

test("Repeated model frames keep paths cached and removed high blocks leave no ghost floor", () => {
  const edits = new BlockEdits(), base = flatWorld();
  edits.setModels([[0, 80, 0], [1, 5, 0]]);
  const version = edits.editVersion;
  edits.setModels([[1, 5, 0], [0, 80, 0]]);
  assert.equal(edits.editVersion, version);
  assert.equal(edits.heightAt(base, .5, .5), 81);
  edits.setModels([[1, 5, 0]]);
  assert.equal(edits.heightAt(base, .5, .5), 4);
  edits.place({ at: [0,79,0], face: [0,1,0], dist: 1, kind: "stone" },
    { id: "stone", kind: "block", label: "Stone" }, { x: 5, z: 5, feet: 80 });
  assert.equal(edits.heightAt(base, .5, .5), 81);
  edits.breakAt(base, [0,80,0], "block", true);
  assert.equal(edits.heightAt(base, .5, .5), 4);
  edits.dispose();
});

test("Corner blast gives all eight source blocks equal energy", () => {
  const hit = propagate([1,0,0], 12, () => true, () => "dirt", new Damage()).filter(c => c.d < 1);
  assert.equal(hit.length, 8);
  assert.equal(new Set(hit.map(c => c.energy)).size, 1);
  assert.deepEqual(propagate(null, 12), []);
});

test("Bad grid offsets never alias cell zero or create palette entries", () => {
  const g = new Grid(2,2,2,0);
  for (const bad of [null, NaN, Infinity, undefined]) {
    g.set(bad, 0, 0, "stone");
    assert.equal(g.get(0, bad, 0), "minecraft:air");
    assert.equal(g.get(0, 0, 0), "minecraft:air");
    assert.equal(g.pal.length, 1);
  }
});

test("Constant scale track stays stable through pause and resume", async () => {
  const { applyModelBuild } = await import("../src/features/creatures/CreatureStage.ts");
  const obj = new THREE.Group(), node = new THREE.Group();
  node.name = "arm"; obj.add(node);
  const mixer = new THREE.AnimationMixer(obj);
  mixer.clipAction(new THREE.AnimationClip("hold", 1, [
    new THREE.VectorKeyframeTrack("arm.scale", [0,1], [2,2,2,2,2,2])
  ])).play();
  const model = { obj, mixer, base: obj.scale.clone(), minY: 0, floorY: 0, build: { arm: 1.5 },
    parts: [{ node, kind: "arm", base: node.scale.clone() }], animated: new Set(["arm"]) };
  for (const dt of [.1, .1, undefined, 0, .1]) {
    applyModelBuild(model, dt);
    assert.equal(node.scale.y, 3);
  }
});

test("Villager target keeps the round and impact point", async () => {
  const { worldTargets } = await import("../src/features/models/stage/targets.ts");
  const { Standins } = await import("../src/features/creatures/standins.ts");
  let seen;
  const m = { root: new THREE.Group(), kind: "villager", down: null, hp: 20, x: 0, z: 0,
    villager: { hit: (...args) => { seen = args; } } };
  const [target] = worldTargets({ gen: { mobs: { list: [m], hurt: Standins.prototype.hurt } } });
  const point = new THREE.Vector3(1,2,3);
  target.hurt([1,0], 1, { damage: 2, caliber: "raygun", point });
  assert.equal(seen[0], "raygun");
  assert.equal(seen[3], point);
});

test("Water douses guests and stand-ins on the first burn tick", async () => {
  const { stepLife, villagerFire, villagerBurnNow } = await import("../src/features/models/stage/life.ts");
  const { Standins } = await import("../src/features/creatures/standins.ts");
  const mobs = new Standins([{ kind: "villager", x: 0, z: 0 }], () => 0, () => false, () => true, () => 1);
  const m = mobs.list[0];
  mobs.villagerFire(m, "torso");
  mobs.step(.05, m, [], m);
  assert.equal(m.villager.burn.zones.torso.burning, false);
  const guest = { id: "g", name: "villager", url: "villager.glb", status: { dead: false }, base: new THREE.Vector3(), root: new THREE.Group() };
  const stage = { guests: [guest], guest: () => guest, gen: { waterAt: () => 1 }, groundAt: () => 0 };
  assert.equal(villagerFire.call(stage, "g", "torso"), true);
  stepLife.call(stage, .05);
  assert.deepEqual(villagerBurnNow.call(stage, "g").burning, []);
  stage.guests.length = 0;
  stepLife.call(stage, .05);
  m.villager.dispose();
});
