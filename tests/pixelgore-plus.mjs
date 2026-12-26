// Covers: src/features/play/pixelGore.ts, src/features/play/woundRules.ts, src/features/play/wounds.ts, src/features/play/physicsSettings.ts, src/features/play/ModPhysicsPanel.tsx
/**
 * 🩸 PIXELGORE+ Automated Proof Suite (headless Node, zero server/DOM required for core sims).
 *   node tests/pixelgore-plus.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import "./lib/node-ts.mjs";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import * as THREE from "three";

const disk = new Map();
const storage = {
  getItem: (k) => disk.get(k) ?? null,
  setItem: (k, v) => { disk.set(k, String(v)); },
  removeItem: (k) => { disk.delete(k); },
};
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });

const {
  CorpseSim,
  TORSO_EMPTY,
  TORSO_FULL,
  TORSO_N,
  TorsoGrid,
  WEAPON_SHAPES,
  WEAPON_SHAPE_PROFILES,
  blastTorso,
  carveTorso,
  cleaveTorso,
  clotWithPaper,
  createBleedState,
  dragSpeedMultiplierForMass,
  massForMob,
  skeletonizeTorso,
  stepBleedOut,
  stepDecay,
  stepFireAndWater,
  stepScavenge,
  torsoBit,
  torsoBoneMask,
  torsoCountGone,
  torsoExposedMatter,
  torsoGone,
  torsoIndex,
  torsoIntactShare,
  torsoMatterAt,
  torsoMatterCounts,
  torsoSpineMask,
  weaponShapeOf,
} = await import("../src/features/play/pixelGore.ts");
const {
  PHYSICS_KEYS,
  PIXELGORE_DEFAULTS,
  PIXELGORE_FIELDS,
  PIXELGORE_KEYS,
  PIXELGORE_STORAGE_KEY,
  getPixelGoreSettings,
  readPixelGore,
  resetPixelGoreSettings,
  updatePixelGoreSettings,
  validPixelGore,
} = await import("../src/features/play/physicsSettings.ts");
const { allowsLimbSever, roundOf, roundShape } = await import("../src/features/play/woundRules.ts");
const { Wounds } = await import("../src/features/play/wounds.ts");

/* ─────────────────────────── 1. TorsoGrid 64-bit Voxel Grid ─────────────────────────── */

test("TorsoGrid: 64-bit indexing, anatomy mapping (biped & quadruped), and skeletonize", () => {
  assert.equal(TORSO_N, 4);
  assert.equal(torsoCountGone(TORSO_FULL), 0);
  assert.equal(torsoCountGone(TORSO_EMPTY), 64);
  assert.equal(torsoIntactShare(TORSO_FULL), 1);
  assert.equal(torsoIntactShare(TORSO_EMPTY), 0);
  assert.equal(torsoIndex(0, 0, 0), 0);
  assert.equal(torsoIndex(3, 3, 3), 63);
  assert.equal(torsoGone(torsoBit(1, 2, 1), 1, 2, 1), true);
  assert.equal(torsoGone(torsoBit(1, 2, 1), 0, 0, 0), false);
  assert.equal(torsoGone(TORSO_FULL, -1, 0, 0), true, "out-of-bounds reads as gone");

  // All 5 anatomical matter types exist in both biped (four=false) and quadruped (four=true)
  for (const four of [false, true]) {
    const counts = { bone: 0, heart: 0, lung: 0, gut: 0, meat: 0 };
    for (let z = 0; z < 4; z++) {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          counts[torsoMatterAt(x, y, z, four)]++;
        }
      }
    }
    assert.equal(counts.bone + counts.heart + counts.lung + counts.gut + counts.meat, 64);
    assert.ok(counts.bone === 28, `expected 28 bone voxels (four=${four}), got ${counts.bone}`);
    assert.ok(counts.heart >= 1, `heart present (four=${four})`);
    assert.ok(counts.lung >= 4, `lungs present (four=${four})`);
    assert.ok(counts.gut >= 4, `guts present (four=${four})`);
    assert.ok(counts.meat >= 16, `meat present (four=${four})`);
  }

  // Exact anatomical landmarks for biped
  assert.equal(torsoMatterAt(1, 2, 1, false), "heart", "heart sits left-center behind sternum");
  assert.equal(torsoMatterAt(2, 2, 1, false), "lung", "right chest interior is lung");
  assert.equal(torsoMatterAt(1, 1, 1, false), "gut", "lower belly interior is gut");
  assert.equal(torsoMatterAt(1, 2, 3, false), "bone", "center-back is spine bone");
  assert.equal(torsoMatterAt(0, 2, 1, false), "bone", "outer upper chest wall is rib bone");
  assert.equal(torsoMatterAt(0, 1, 0, false), "meat", "lower front belly flank is meat");

  // Spine & bone masks
  assert.equal(torsoCountGone(torsoSpineMask(false)), 8);
  assert.equal(torsoCountGone(torsoSpineMask(true)), 8);
  assert.equal(torsoCountGone(torsoBoneMask(false)), 28);

  // skeletonizeTorso strips soft flesh/organs and preserves ribcage, spine, and pelvis
  const skel = skeletonizeTorso(TORSO_FULL, false);
  assert.equal(torsoCountGone(skel), 36, "36 soft voxels stripped");
  assert.equal(skel & torsoBoneMask(false), 0n, "all 28 bone voxels remain intact");
  assert.equal(skel & torsoSpineMask(false), 0n, "spine remains intact");
  // Prior bone damage stays destroyed when skeletonized
  const crackedRib = torsoBit(0, 2, 1);
  const skelDamaged = skeletonizeTorso(crackedRib, false);
  assert.equal((skelDamaged & crackedRib) !== 0n, true, "broken rib stays broken after skeletonize");
  assert.equal(torsoCountGone(skelDamaged), 37);
});

test("TorsoGrid: carveTorso preserves spine below 2.2 power and shatters spine at >= 2.2", () => {
  const light = carveTorso(TORSO_FULL, [0.35, 0.62, 0.0], [0, 0, 1], 1.2, false);
  assert.ok(torsoCountGone(light) >= 3, "light bullet carves chest tunnel");
  assert.equal(light & torsoSpineMask(false), 0n, "light bullet preserves spine");
  const lightMatter = torsoMatterCounts(light, TORSO_FULL, false);
  assert.ok(lightMatter.heart >= 1 || lightMatter.lung >= 1, "chest bullet carves internal chest organs");
  const exposed = torsoExposedMatter(light, false);
  assert.ok(exposed.length >= 2, "carved cavity exposes surrounding anatomical layers");

  const heavy = carveTorso(TORSO_FULL, [0.5, 0.62, 0.0], [0, 0, 1], 2.5, false);
  assert.ok(torsoCountGone(heavy) > torsoCountGone(light), "heavy round carves wider conical tunnel");
  assert.notEqual(heavy & torsoSpineMask(false), 0n, "heavy round >= 2.2 power breaks through spine");
});

test("TorsoGrid: cleaveTorso (sword/axe) and blastTorso (explosion crater) respect spine flag", () => {
  const slashNoSpine = cleaveTorso(TORSO_FULL, [0.5, 0.5, 0.2], [0, 1, 0], 0.14, 0.85, false, false);
  assert.ok(torsoCountGone(slashNoSpine) >= 4, "horizontal sword slash carves a planar strip");
  assert.equal(slashNoSpine & torsoSpineMask(false), 0n, "breaksSpine=false protects spine");

  const axeBreaksSpine = cleaveTorso(TORSO_FULL, [0.5, 0.5, 0.5], [1, 0, 0], 0.16, 0.95, true, false);
  assert.ok(torsoCountGone(axeBreaksSpine) >= 8, "vertical axe cleave carves deep split");
  assert.notEqual(axeBreaksSpine & torsoSpineMask(false), 0n, "breaksSpine=true splits the spine");

  const blastSafe = blastTorso(TORSO_FULL, [0.5, 0.5, 0.3], 0.65, false, false);
  assert.ok(torsoCountGone(blastSafe) >= 10, "blast carves ragged radial crater");
  assert.equal(blastSafe & torsoSpineMask(false), 0n, "blast with breaksSpine=false preserves spine");

  const blastLethal = blastTorso(TORSO_FULL, [0.5, 0.5, 0.5], 0.85, true, false);
  assert.ok(torsoCountGone(blastLethal) > torsoCountGone(blastSafe));
  assert.notEqual(blastLethal & torsoSpineMask(false), 0n, "heavy blast breaks spine");

  // Namespace parity check
  assert.equal(TorsoGrid.carve, carveTorso);
  assert.equal(TorsoGrid.cleave, cleaveTorso);
  assert.equal(TorsoGrid.blast, blastTorso);
  assert.equal(TorsoGrid.skeletonize, skeletonizeTorso);
});

/* ─────────────────────────── 2. Weapon Shapes & 3D Wounds Integration ─────────────────────────── */

test("Weapon shapes: profiles, roundOf inference, sever thresholds, and 3D Wounds geometry", () => {
  assert.deepEqual([...WEAPON_SHAPES], ["bullet", "slash", "cleave", "crush", "blast"]);
  assert.equal(weaponShapeOf("1911"), "bullet");
  assert.equal(weaponShapeOf("katana"), "slash");
  assert.equal(weaponShapeOf("battle_axe"), "cleave");
  assert.equal(weaponShapeOf("warhammer"), "crush");
  assert.equal(weaponShapeOf("frag_grenade"), "blast");

  assert.equal(roundShape(roundOf("1911")), "bullet");
  assert.equal(roundShape(roundOf("sword")), "slash");
  assert.equal(roundShape(roundOf("axe")), "cleave");
  assert.equal(roundShape(roundOf("warhammer")), "crush");
  assert.equal(roundShape(roundOf("grenade")), "blast");

  // Sever threshold behavior: axe cleaves readily, blunt hammer crushes without cleanly severing at normal force
  assert.equal(allowsLimbSever(roundOf("axe")), true);
  assert.equal(allowsLimbSever(roundOf("warhammer")), false);
  assert.equal(allowsLimbSever({ force: 6.0, hole: 0.16, shape: "crush" }), true);
  assert.equal(allowsLimbSever(roundOf("grenade")), true);

  // Verify distinct profile proportions
  assert.ok(WEAPON_SHAPE_PROFILES.slash.aspectRatio > 3, "slash is wide and narrow");
  assert.ok(WEAPON_SHAPE_PROFILES.cleave.aspectRatio < 0.4, "cleave is tall and narrow");
  assert.ok(WEAPON_SHAPE_PROFILES.cleave.depthScale > 1.4, "cleave cuts deep");
  assert.ok(WEAPON_SHAPE_PROFILES.crush.depthScale < 0.8, "crush is a broad shallow dent");
  assert.ok(WEAPON_SHAPE_PROFILES.blast.widthScale >= 2 && WEAPON_SHAPE_PROFILES.blast.depthScale >= 1.5);

  // Build real 3D wounds in Wounds for all 5 shapes (headless Node: DataTexture + NearestFilter, zero canvas!)
  const measured = {};
  for (const shape of WEAPON_SHAPES) {
    const root = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.35), new THREE.MeshBasicMaterial({ color: "#b98b6b" }));
    chest.name = "chest";
    chest.position.set(0, 1.0, 0);
    root.add(chest);
    root.updateMatrixWorld(true);

    const dir = new THREE.Vector3(0, 0, -1);
    const hit = new THREE.Raycaster(new THREE.Vector3(0, 1.0, 3), dir).intersectObject(chest)[0];
    assert.ok(hit, `ray hits chest for ${shape}`);

    const w = new Wounds();
    const res = w.strike({ id: `mob_${shape}`, root, name: "villager" }, hit, dir, {
      force: 1.8,
      hole: 0.12,
      shape,
    });
    assert.equal(res.zone, "body");
    assert.equal(res.stopped, false);

    const hole = chest.children.find((o) => o.name === "wound_hole");
    assert.ok(hole, `wound_hole created for ${shape}`);
    assert.equal(hole.userData.weaponShape, shape);
    assert.equal(hole.children.length, 2, `decal + 3D pit created for ${shape}`);

    const decal = hole.children[0];
    const pit = hole.children[1];
    assert.ok(decal.material.map.isDataTexture, `DataTexture used for ${shape} (Node safe)`);
    assert.equal(decal.material.map.magFilter, THREE.NearestFilter);
    assert.equal(decal.material.map.minFilter, THREE.NearestFilter);

    pit.geometry.computeBoundingBox();
    const pitScale = pit.scale;
    measured[shape] = { sx: pitScale.x, sy: pitScale.y, sz: pitScale.z, verts: pit.geometry.attributes.position.count };

    // TorsoGrid was carved automatically during body strike!
    assert.ok(w.info().torsoCarved > 0, `torso carved for ${shape}`);
    assert.notEqual(w.torsoMaskOf(`mob_${shape}`), TORSO_FULL);

    w.dispose();
    assert.equal(w.info().torsoCarved, 0, "dispose clears torso state");
  }

  assert.ok(measured.slash.sx > measured.slash.sy * 2, "slash mesh is elongated horizontally");
  assert.ok(measured.cleave.sy > measured.cleave.sx * 2, "cleave mesh is tall vertically");
  assert.ok(measured.blast.verts > measured.bullet.verts || measured.blast.verts >= 10 * 24, "blast crater includes layered rib/spine/organ geometry");
  assert.ok(measured.crush.sz < measured.cleave.sz, "crush is shallower than axe cleave");

  // Live settings wiring: changing panel weaponShape / torsoVoxelCarving drives Wounds.strike when round.shape is omitted
  updatePixelGoreSettings({ weaponShape: "cleave", torsoVoxelCarving: false });
  try {
    const root = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.35), new THREE.MeshBasicMaterial({ color: "#b98b6b" }));
    chest.name = "chest";
    chest.position.set(0, 1.0, 0);
    root.add(chest);
    root.updateMatrixWorld(true);
    const dir = new THREE.Vector3(0, 0, -1);
    const hit = new THREE.Raycaster(new THREE.Vector3(0, 1.0, 3), dir).intersectObject(chest)[0];
    const w = new Wounds();
    w.strike({ id: "live_cfg", root, name: "villager" }, hit, dir, roundOf("1911"));
    const hole = chest.children.find((o) => o.name === "wound_hole");
    assert.equal(hole.userData.weaponShape, "cleave", "panel weaponShape drives default gun hit");
    assert.equal(w.info().torsoCarved, 0, "torsoVoxelCarving=false skips 4x4x4 torso carving");
    w.dispose();
  } finally {
    resetPixelGoreSettings();
  }
});

test("Wounds: setCorpseStage tints decay & charring, skeletonizes torso, and restores on dispose", () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#c09070" });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), mat);
  body.name = "body";
  root.add(body);

  const w = new Wounds();
  const origHex = mat.color.getHexString();

  const rot = w.setCorpseStage(root, "rotting", 0, "c1");
  assert.equal(rot.stage, "rotting");
  assert.notEqual(mat.color.getHexString(), origHex, "rotting shifts mesh colour");
  assert.equal(body.visible, true);

  const charred = w.setCorpseStage(root, "rotting", 3, "c1");
  assert.equal(charred.charred, 3);
  const darkLum = mat.color.r + mat.color.g + mat.color.b;
  assert.ok(darkLum < 0.7, `charred=3 darkens corpse strongly (lum=${darkLum.toFixed(2)})`);

  const skel = w.setCorpseStage(root, "skeletal", 0, "c1");
  assert.equal(skel.torsoMask, skeletonizeTorso(TORSO_FULL, false), "skeletal stage skeletonizes torso mask");
  assert.equal(w.info().torsoCarved, 36);

  w.setCorpseStage(root, "dust", 3, "c1");
  assert.equal(body.visible, false, "dust stage hides dissolved corpse");
  assert.equal(w.torsoMaskOf("c1"), TORSO_EMPTY);

  w.dispose();
  assert.equal(mat.color.getHexString(), origHex, "dispose restores original colour");
  assert.equal(body.visible, true, "dispose restores original visibility");
});

/* ─────────────────────────── 3. CorpseSim Lifecycle Systems ─────────────────────────── */

test("CorpseSim: weight-based dragging, exact mass speed penalties, blood trail, and fling", () => {
  assert.equal(massForMob("villager"), 80);
  assert.equal(massForMob("cow"), 450);
  assert.equal(massForMob("iron_golem"), 1400);

  assert.equal(dragSpeedMultiplierForMass(80), 0.85, "80 kg humanoid -> -15%");
  assert.equal(dragSpeedMultiplierForMass(450), 0.65, "450 kg cow -> -35%");
  assert.equal(dragSpeedMultiplierForMass(1400), 0.45, "1400 kg iron golem -> -55%");

  const sim = new CorpseSim();
  const villager = sim.spawn({ id: "v1", kind: "villager", pos: [0, 0, 0] });
  const golem = sim.spawn({ id: "g1", kind: "iron_golem", pos: [0, 0, 0] });

  assert.equal(sim.startDrag("v1", "player1").speedMultiplier, 0.85);
  assert.equal(sim.startDrag("g1", "player2").speedMultiplier, 0.45);

  const dragV = sim.stepDrag("v1", [4, 0, 0], 0.5);
  const dragG = sim.stepDrag("g1", [4, 0, 0], 0.5);
  assert.ok(dragV.moved > dragG.moved, "humanoid drags faster than heavy iron golem");
  assert.ok(dragV.trailAdded > 0 && sim.bloodTrail.length > 0, "bleeding villager leaves blood drag trail");
  const trailCountAfterV = sim.bloodTrail.length;

  // Non-bleeding iron golem adds zero blood trail points
  sim.stepDrag("g1", [8, 0, 0], 0.5);
  assert.equal(sim.bloodTrail.length, trailCountAfterV, "non-bleeding iron golem leaves no blood trail");

  // Flinging releases drag and scales speed inversely with weight
  const velV = sim.flingCorpse("v1", [1, 0.2, 0], 3);
  const velG = sim.flingCorpse("g1", [1, 0.2, 0], 3);
  assert.equal(villager.draggedBy, null);
  assert.equal(golem.draggedBy, null);
  assert.ok(Math.hypot(...velV) > Math.hypot(...velG) * 2, "light corpse flings much farther than iron golem");

  // Step physics moves flung corpse through air and settles on ground
  const startX = villager.pos[0];
  for (let i = 0; i < 60; i++) sim.step(1 / 30, { enableDecay: false, enableFireWater: false });
  assert.ok(villager.pos[0] > startX + 1, "flung corpse travels forward");
  assert.equal(villager.pos[1], 0, "flung corpse lands cleanly on ground");

  assert.equal(sim.releaseDrag("v1"), false);
});

test("CorpseSim: 4-stage corpse decay (fresh -> rotting -> skeletal -> dust) and freeze at 0 min", () => {
  const sim = new CorpseSim();
  const frozen = sim.spawn({ id: "frozen", kind: "villager", pos: [0, 0, 0] });
  stepDecay(frozen, 9999, 0);
  assert.equal(frozen.stage, "fresh", "decayMinutes === 0 freezes decay");
  assert.equal(frozen.removed, false);

  const c = sim.spawn({ id: "decay1", kind: "villager", pos: [2, 0, 0] });
  // decayMinutes = 1 -> 60s total: fresh <18s, rotting 18..40.8s, skeletal 40.8..60s, dust >=60s
  assert.equal(stepDecay(c, 5, 1), "fresh");
  assert.equal(c.flyIntensity, 0);

  assert.equal(stepDecay(c, 20, 1), "rotting"); // age = 25s
  assert.ok(c.flyIntensity > 0.3, "rotting corpse emits fly intensity");
  assert.ok(c.rotTint > 0.2, "rotting corpse builds rot tint");

  assert.equal(stepDecay(c, 22, 1), "skeletal"); // age = 47s
  assert.equal(c.torsoMask, skeletonizeTorso(TORSO_FULL, false), "skeletal stage skeletonizes torso grid");
  assert.equal(c.bleeding, false, "skeletal corpse no longer bleeds");

  assert.equal(stepDecay(c, 20, 1), "dust"); // age = 67s
  assert.equal(c.torsoMask, TORSO_EMPTY);
  assert.equal(c.removed, true);
  assert.equal(c.flyIntensity, 0);
});

test("CorpseSim: fire charring (0 -> 3 -> ash), water extinguishing, and buoyancy (float vs sink)", () => {
  const sim = new CorpseSim();
  const burning = sim.spawn({ id: "burn", kind: "villager", pos: [0, 0, 0] });
  assert.equal(sim.ignite("burn"), true);

  stepFireAndWater(burning, 2.5, {});
  assert.equal(burning.charred, 1);
  stepFireAndWater(burning, 3.0, {});
  assert.equal(burning.charred, 2);
  stepFireAndWater(burning, 4.0, {});
  assert.equal(burning.charred, 3);
  assert.equal(burning.bleeding, false, "charred=3 cauterizes bleeding");

  // Water extinguishes fire before turning to ash
  const saved = sim.spawn({ id: "wet_burn", kind: "villager", pos: [0, 1.0, 0] });
  sim.ignite("wet_burn");
  stepFireAndWater(saved, 2.5, {});
  assert.equal(saved.onFire, true);
  stepFireAndWater(saved, 0.5, { waterSurfaceY: 2.0, groundY: 0 });
  assert.equal(saved.onFire, false, "water extinguishes fire");
  assert.equal(saved.inWater, true);

  // Continuing fire turns corpse to ash/dust
  stepFireAndWater(burning, 6.0, {});
  assert.equal(burning.stage, "dust");
  assert.equal(burning.removed, true);

  // Buoyancy: light fleshy/rotting corpses float & drift; heavy metal iron golem and skeletal corpses sink
  const floater = sim.spawn({ id: "float1", kind: "villager", pos: [0, 1.0, 0] });
  const golem = sim.spawn({ id: "sink_golem", kind: "iron_golem", pos: [0, 1.5, 0] });
  const skel = sim.spawn({ id: "sink_skel", kind: "villager", pos: [0, 1.5, 0] });
  skel.stage = "skeletal";

  for (let i = 0; i < 20; i++) {
    stepFireAndWater(floater, 0.1, { waterSurfaceY: 2.0, waterCurrent: [1.5, 0, 0.5], groundY: 0 });
    stepFireAndWater(golem, 0.1, { waterSurfaceY: 2.0, waterCurrent: [1.5, 0, 0.5], groundY: 0 });
    stepFireAndWater(skel, 0.1, { waterSurfaceY: 2.0, waterCurrent: [1.5, 0, 0.5], groundY: 0 });
  }
  assert.equal(floater.floating, true);
  assert.ok(floater.buoyancy > 0);
  assert.ok(floater.pos[1] > 1.7, `floater rose near water surface (y=${floater.pos[1].toFixed(2)})`);
  assert.ok(floater.pos[0] > 2.0 && floater.pos[2] > 0.5, "floater drifted with water current");

  assert.equal(golem.floating, false);
  assert.ok(golem.buoyancy < 0);
  assert.equal(golem.pos[1], 0, "iron golem sank to riverbed");

  assert.equal(skel.floating, false);
  assert.ok(skel.pos[1] < 1.0, "skeletal corpse sinks");
});

test("CorpseSim: scavenging AI (approach, bite, heal, accelerate decay) and gut-to-loot", () => {
  const sim = new CorpseSim();
  const fresh = sim.spawn({
    id: "prey",
    kind: "cow",
    pos: [5, 0, 0],
    loot: [
      { id: "beef", label: "Raw Beef", count: 3, requiresTool: "blade" },
      { id: "leather", label: "Leather", count: 2, requiresTool: "blade" },
    ],
  });
  const wolf = { id: "w1", kind: "wolf", pos: [0, 0, 0], hp: 6, maxHp: 12, speed: 4 };
  const villagerBystander = { id: "v_non", kind: "villager", pos: [4.5, 0, 0], hp: 10, maxHp: 20 };

  // Approach phase
  const ev1 = stepScavenge([wolf, villagerBystander], [fresh], 0.5);
  assert.equal(ev1.length, 1, "only scavenger kind reacts");
  assert.equal(ev1[0].action, "approach");
  assert.ok(wolf.pos[0] > 1.5, "wolf moves toward corpse");

  // Move within bite range and bite
  wolf.pos = [4.2, 0, 0];
  const ageBefore = fresh.ageSeconds;
  const maskBefore = fresh.torsoMask;
  const ev2 = stepScavenge([wolf], [fresh], 1.0);
  assert.equal(ev2[0].action, "bite");
  assert.equal(wolf.biting, true);
  assert.ok(wolf.hp > 6 && ev2[0].healed > 0, "scavenger heals when biting corpse");
  assert.ok(fresh.ageSeconds > ageBefore + 5, "scavenging accelerates corpse decay");
  assert.notEqual(fresh.torsoMask, maskBefore, "scavenger nibbles soft torso voxels");

  // Gut-to-loot holds items until opened with blade or shovel
  const byHand = sim.gutCorpse("prey", "hand");
  assert.equal(byHand.ok, false);
  assert.equal(byHand.items.length, 0);
  assert.equal(fresh.loot.length, 2, "items remain inside corpse until gutted");

  const byBlade = sim.gutCorpse("prey", "blade");
  assert.equal(byBlade.ok, true);
  assert.equal(byBlade.items.length, 2);
  assert.equal(fresh.gutted, true);
  assert.equal(fresh.loot.length, 0);

  // Double-gutting rejected
  const second = sim.gutCorpse("prey", "shovel");
  assert.equal(second.ok, false);
  assert.equal(second.reason, "already_gutted");

  // Shovel also works on a fresh corpse
  const burial = sim.spawn({ id: "buried", kind: "villager", loot: [{ id: "emerald", label: "Emerald", count: 1 }] });
  const byShovel = sim.gutCorpse("buried", "shovel");
  assert.equal(byShovel.ok, true);
  assert.equal(byShovel.items[0].id, "emerald");
});

test("Arterial bleed-out & emergency paper clotting (75% rate drop + arterial halt)", () => {
  const untreated = createBleedState(10, true, 2.0);
  const tick1 = stepBleedOut(untreated, 1.0);
  assert.equal(tick1.drained, 3.0, "arterial bleed drains at 1.5x rate");
  assert.equal(untreated.dead, false);
  stepBleedOut(untreated, 3.0);
  assert.equal(untreated.dead, true, "untreated arterial bleed-out is fatal");
  assert.equal(untreated.hp, 0);

  const treated = createBleedState(20, true, 2.0);
  const clot = clotWithPaper(treated);
  assert.equal(clot.ok, true);
  assert.equal(clot.prevRate, 2.0);
  assert.equal(clot.nextRate, 0.5, "paper clotting reduces bleed rate by 75%");
  assert.equal(clot.arterialHalted, true);
  assert.equal(treated.arterial, false);
  assert.equal(treated.clotted, true);

  const afterClot = stepBleedOut(treated, 1.0);
  assert.equal(afterClot.drained, 0.5, "non-arterial clotted drain is 1/6th of arterial drain");
});

/* ─────────────────────────── 4. PixelGore+ Settings & Panel Verification ─────────────────────────── */

test("PixelGore+ settings store validates cleanly without touching PHYSICS_KEYS", () => {
  assert.deepEqual(PHYSICS_KEYS, [
    "gravityScale",
    "knockbackScale",
    "rayGunSplashScale",
    "dismemberForceThreshold",
    "pistolShakeCapDeg",
    "zombieCrawlSpeedCap",
  ]);
  assert.equal(PIXELGORE_KEYS.length, 9);

  resetPixelGoreSettings();
  assert.deepEqual(getPixelGoreSettings(), PIXELGORE_DEFAULTS);

  // Clamping & bad-input safety
  assert.equal(validPixelGore({ decayMinutes: -10 }).decayMinutes, 0);
  assert.equal(validPixelGore({ decayMinutes: 999 }).decayMinutes, 30);
  assert.equal(validPixelGore({ decayMinutes: NaN }).decayMinutes, PIXELGORE_DEFAULTS.decayMinutes);
  assert.equal(validPixelGore({ weaponShape: "laser_sword" }).weaponShape, "bullet");
  assert.equal(validPixelGore({ weaponShape: "cleave", gutToLoot: true }).weaponShape, "cleave");
  assert.equal(validPixelGore({ weaponShape: "cleave", gutToLoot: true }).gutToLoot, true);
  assert.equal(validPixelGore({ torsoVoxelCarving: "yes" }).torsoVoxelCarving, true);

  // Persistence + reset
  updatePixelGoreSettings({ weaponShape: "blast", decayMinutes: 0, gutToLoot: true });
  assert.equal(readPixelGore().weaponShape, "blast");
  assert.equal(readPixelGore().decayMinutes, 0);
  assert.equal(readPixelGore().gutToLoot, true);
  assert.ok(disk.has(PIXELGORE_STORAGE_KEY));

  resetPixelGoreSettings();
  assert.deepEqual(getPixelGoreSettings(), PIXELGORE_DEFAULTS);
  assert.equal(disk.has(PIXELGORE_STORAGE_KEY), false);

  // Storage failure resilience
  disk.set(PIXELGORE_STORAGE_KEY, "{broken");
  assert.deepEqual(readPixelGore(), PIXELGORE_DEFAULTS);
  disk.clear();
});

test("ModPhysicsPanel PixelGoreControls renders weapon shape selector, 7 toggles, decay slider, and reset", () => {
  const require = createRequire(import.meta.url);
  const ts = require("typescript");
  const src = readFileSync(new URL("../src/features/play/ModPhysicsPanel.tsx", import.meta.url), "utf8");
  const js = ts.transpileModule(src, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;

  const mocks = {
    react: { useState: (v) => [v, () => {}], useEffect() {}, useLayoutEffect() {}, useRef: () => ({ current: null }) },
    "lucide-react": { GripVertical: "i", Orbit: "i", X: "i" },
    "@/core/ui": { Button: "button", Kbd: "kbd", Segmented: "segmented", Slider: "slider", Switch: "switch" },
    "@/core/context-menu/ctx": { ctxProps: () => ({}) },
    "@/features/models/float/clear": { rateCornerFor: () => null, RATE_CARDS: "[data-rate-corner] > *" },
    "./modPhysics": { bindModPhysics: () => ({}), slideFov: () => 0, slideRanges: {}, slideSpeedRanges: {}, useModPhysics: () => ({}) },
    "./wallJump": { WALL_JUMP_RANGES: {}, useWallJump: () => ({}) },
    "./portalReflect": { bindPortalReflect: () => ({}), usePortalReflect: () => false },
    "./treePhysics": { bindTreePhysics: () => ({}) },
    "./powerSlam": { usePowerSlam: () => "dissolve" },
    "./SandboxLabs": { RingLab: "ringlab", CraterSimulator: "cratersim" },
    "./pixelGore": { WEAPON_SHAPES, WEAPON_SHAPE_PROFILES },
    "./physicsSettings": {
      PIXELGORE_FIELDS,
      resetPixelGoreSettings,
      updatePixelGoreSettings,
      usePixelGoreSettings: () => getPixelGoreSettings(),
    },
  };
  const exportsObj = {};
  new Function("exports", "require", js)(exportsObj, (name) => mocks[name] ?? require(name));

  const flatten = (el) =>
    Array.isArray(el)
      ? el.flatMap(flatten)
      : !el?.props
        ? []
        : typeof el.type === "function"
          ? flatten(el.type(el.props))
          : [el, ...flatten(el.props.children)];

  resetPixelGoreSettings();
  const draw = () => flatten(exportsObj.PixelGoreControls({}));
  const seg = draw().find((n) => n.type === "segmented" && n.props["aria-label"] === "Weapon Wound Shape");
  assert.ok(seg, "Weapon Wound Shape selector rendered");
  assert.equal(seg.props.options.length, 5);
  seg.props.onChange("cleave");
  assert.equal(getPixelGoreSettings().weaponShape, "cleave");

  for (const label of ["Torso Voxel Carving", "Corpse Dragging", "Corpse Decay", "Scavenging", "Gut-to-Loot", "Bleed-Out", "Fire & Water"]) {
    const sw = draw().find((n) => n.type === "switch" && n.props["aria-label"] === label);
    assert.ok(sw, `Switch rendered for ${label}`);
  }
  const gutSw = draw().find((n) => n.type === "switch" && n.props["aria-label"] === "Gut-to-Loot");
  gutSw.props.onCheckedChange(true);
  assert.equal(getPixelGoreSettings().gutToLoot, true);

  const slider = draw().find((n) => n.type === "slider" && n.props["aria-label"] === "Decay speed");
  assert.ok(slider, "Decay speed slider rendered");
  slider.props.onValueChange([0]);
  assert.equal(getPixelGoreSettings().decayMinutes, 0);

  const resetBtn = draw().find((n) => n.type === "button" && n.props.children === "Reset");
  assert.ok(resetBtn, "Reset button rendered");
  resetBtn.props.onClick();
  assert.deepEqual(getPixelGoreSettings(), PIXELGORE_DEFAULTS);
});
