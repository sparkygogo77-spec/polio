// Covers: src/features/models/stage/outline.ts, src/features/creatures/oneBody.ts, src/features/models/stage/flycam.ts, src/features/models/stage/targets.ts, src/features/models/stage/look.ts, src/features/models/stage/kit.ts, src/features/models/stage/fights.ts, src/features/sandbox/anatomyLayers.ts, src/features/sandbox/AnatomyLayersStrip.tsx, src/features/models/PlayBar.tsx, src/features/models/wounds/AnatomyPanel.tsx, src/features/models/float/hooks/sandbox.ts
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as THREE from "three";
import {
  ANATOMY_REGIONS,
  ANATOMY_TIERS,
  applyAnatomyPreset,
  applyAnatomyState,
  clampPeelDepth,
  classifyAnatomyNodes,
  classifyAnatomyRegion,
  classifyNodeTierName,
  createAnatomyController,
  createAnatomyPeelState,
  getAnatomyController,
  hasLayeredAnatomy,
  hitAnatomyRegion,
  isAnatomyMeshVisible,
  isTierStrippedAtDepth,
  peelRegion,
  regionDisplayLabel,
  resetAnatomyState,
  resolveAnatomyRegion,
  restoreAnatomyNodes,
  setRegionPeelDepth,
  setTierVisibility,
  snapshotAnatomyController,
  toggleTierVisibility,
} from "../src/features/sandbox/anatomyLayers.ts";

const GLB_PATHS = {
  villager:
    "C:/Users/Josh/Documents/LanternLive/gemini-overnight-v1/suits-anat/gemini_nx_layered_villager_anatomy_v1.glb",
  cow:
    "C:/Users/Josh/Documents/LanternLive/gemini-overnight-v1/anatomy-b/gemini_nx_layered_cow_anatomy_v1.glb",
  zombie:
    "C:/Users/Josh/Documents/LanternLive/gemini-overnight-v1/anatomy-b/gemini_nx_layered_zombie_anatomy_v1.glb",
};

/** Parses the real binary GLB JSON chunk into a faithful Three.js hierarchy with real bounding-box meshes and shared materials. */
function loadRealGlbSceneGraph(filePath) {
  assert.ok(existsSync(filePath), `Expected real layered anatomy GLB at ${filePath}`);
  const buf = readFileSync(filePath);
  const magic = buf.readUInt32LE(0);
  assert.equal(magic, 0x46546c67, `Valid glTF binary header for ${filePath}`);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));

  const materials = (gltf.materials ?? []).map((m, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    mat.name = m.name ?? `mat_${i}`;
    return mat;
  });
  const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xcccccc });

  const nodes = gltf.nodes ?? [];
  const objs = nodes.map((n) => {
    let obj;
    if (n.mesh !== undefined) {
      const gltfMesh = gltf.meshes[n.mesh];
      const prim = gltfMesh?.primitives?.[0];
      const posAcc = prim?.attributes?.POSITION !== undefined ? gltf.accessors[prim.attributes.POSITION] : null;
      let sx = 0.25, sy = 0.25, sz = 0.25;
      let cx = 0, cy = 0, cz = 0;
      if (posAcc?.min && posAcc?.max) {
        sx = Math.max(0.02, posAcc.max[0] - posAcc.min[0]);
        sy = Math.max(0.02, posAcc.max[1] - posAcc.min[1]);
        sz = Math.max(0.02, posAcc.max[2] - posAcc.min[2]);
        cx = (posAcc.min[0] + posAcc.max[0]) / 2;
        cy = (posAcc.min[1] + posAcc.max[1]) / 2;
        cz = (posAcc.min[2] + posAcc.max[2]) / 2;
      }
      const geom = new THREE.BoxGeometry(sx, sy, sz);
      geom.translate(cx, cy, cz);
      const mat = prim?.material !== undefined ? (materials[prim.material] ?? fallbackMat) : fallbackMat;
      obj = new THREE.Mesh(geom, mat);
    } else {
      obj = new THREE.Group();
    }
    obj.name = n.name ?? "";
    if (n.translation) obj.position.set(n.translation[0], n.translation[1], n.translation[2]);
    if (n.rotation) obj.quaternion.set(n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]);
    if (n.scale) obj.scale.set(n.scale[0], n.scale[1], n.scale[2]);
    if (n.extras) obj.userData = { ...n.extras };
    return obj;
  });

  const hasParent = new Set();
  nodes.forEach((n, idx) => {
    for (const c of n.children ?? []) {
      objs[idx].add(objs[c]);
      hasParent.add(c);
    }
  });
  const roots = objs.filter((_, i) => !hasParent.has(i));
  const sceneRoot = roots.length === 1 ? roots[0] : new THREE.Group();
  if (roots.length !== 1) {
    sceneRoot.name = "scene_root";
    for (const r of roots) sceneRoot.add(r);
  }
  sceneRoot.updateMatrixWorld(true);
  return { root: sceneRoot, gltf, materials };
}

function buildSynthetic4TierHumanoid() {
  const root = new THREE.Group();
  root.name = "root";
  const sharedMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const makeMesh = (name, size = [0.3, 0.3, 0.3], pos = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), sharedMat);
    m.name = name;
    m.position.set(...pos);
    return m;
  };
  const parts = [
    ["head", [0, 1.5, 0], ["outer_head_skin", "muscle_head_face", "organ_brain", "skeleton_skull"]],
    ["torso", [0, 1.0, 0], ["outer_chest_armor", "muscle_pectoral", "organ_heart", "organ_lungs", "skeleton_ribcage"]],
    ["left_arm", [0.4, 1.1, 0], ["outer_sleeve_l", "muscle_bicep_l", "bone_humerus_l"]],
    ["right_arm", [-0.4, 1.1, 0], ["outer_sleeve_r", "muscle_bicep_r", "bone_humerus_r"]],
    ["left_leg", [0.15, 0.4, 0], ["outer_trouser_l", "muscle_quad_l", "bone_femur_l"]],
    ["right_leg", [-0.15, 0.4, 0], ["outer_trouser_r", "muscle_quad_r", "bone_femur_r"]],
  ];
  for (const [boneName, pos, meshNames] of parts) {
    const bone = new THREE.Bone();
    bone.name = boneName;
    bone.position.set(...pos);
    for (const mn of meshNames) {
      bone.add(makeMesh(mn));
    }
    root.add(bone);
  }
  root.updateMatrixWorld(true);
  return { root, sharedMat };
}

test("1. Real Villager GLB classifies all 47 nodes (16 outer, 4 organs, 15 skeleton, 12 protected bones)", () => {
  const { root } = loadRealGlbSceneGraph(GLB_PATHS.villager);
  const c = classifyAnatomyNodes(root);

  assert.equal(c.isLayered, true);
  assert.equal(c.isQuadruped, false);
  assert.equal(c.nodes.length, 47);
  assert.equal(c.meshes.length, 35);
  assert.equal(c.boneContainers.length, 12);
  assert.deepEqual(c.tierCounts, { outer: 16, muscle: 0, organs: 4, skeleton: 15 });

  // Spot-check critical Villager inner_* disambiguation
  const byName = new Map(c.meshes.map((m) => [m.name, m]));
  assert.equal(byName.get("outer_head_skin_l")?.tier, "outer");
  assert.equal(byName.get("outer_head_skin_l")?.region, "head");
  assert.equal(byName.get("outer_coat_chest_l")?.tier, "outer");
  assert.equal(byName.get("outer_coat_chest_l")?.region, "torso");
  assert.equal(byName.get("outer_coat_skirt_l")?.tier, "outer");
  assert.equal(byName.get("outer_coat_skirt_l")?.region, "left_leg");
  assert.equal(byName.get("outer_sleeve_upper_r")?.region, "right_arm");
  assert.equal(byName.get("inner_brain")?.tier, "organs");
  assert.equal(byName.get("inner_brain")?.region, "head");
  assert.equal(byName.get("inner_heart")?.tier, "organs");
  assert.equal(byName.get("inner_lungs")?.tier, "organs");
  assert.equal(byName.get("inner_viscera")?.tier, "organs");
  assert.equal(byName.get("inner_skull")?.tier, "skeleton");
  assert.equal(byName.get("inner_skull")?.region, "head");
  assert.equal(byName.get("inner_skull_cap_l")?.tier, "skeleton");
  assert.equal(byName.get("inner_skull_cap_l")?.region, "head");
  assert.equal(byName.get("inner_ribcage")?.tier, "skeleton");
  assert.equal(byName.get("inner_ribcage")?.region, "torso");
  assert.equal(byName.get("inner_pelvis_bone")?.tier, "skeleton");
  assert.equal(byName.get("inner_pelvis_bone")?.region, "torso");
  assert.equal(byName.get("inner_humerus_l")?.tier, "skeleton");
  assert.equal(byName.get("inner_humerus_l")?.region, "left_arm");
  assert.equal(byName.get("inner_femur_r")?.tier, "skeleton");
  assert.equal(byName.get("inner_femur_r")?.region, "right_leg");
  assert.equal(c.presentRegions.length, 6);
});

test("2. Real Cow GLB classifies quadruped hide/organs/enclosed limb bones across all 6 regions", () => {
  const { root } = loadRealGlbSceneGraph(GLB_PATHS.cow);
  const c = classifyAnatomyNodes(root);

  assert.equal(c.isLayered, true);
  assert.equal(c.isQuadruped, true);
  assert.equal(c.nodes.length, 41);
  assert.equal(c.meshes.length, 38);
  assert.equal(c.boneContainers.length, 3);
  assert.deepEqual(c.tierCounts, { outer: 21, muscle: 0, organs: 3, skeleton: 14 });
  assert.equal(c.presentRegions.length, 6);

  const byName = new Map(c.meshes.map((m) => [m.name, m]));
  assert.equal(byName.get("hide_left")?.tier, "outer");
  assert.equal(byName.get("hide_left")?.region, "torso");
  for (const side of ["l", "r"]) assert.equal(byName.get("hide_dorsal_" + side)?.region, "torso");
  assert.equal(byName.get("hide_jaw_l")?.tier, "outer");
  assert.equal(byName.get("hide_jaw_l")?.region, "head");
  assert.equal(byName.get("organ_heart")?.tier, "organs");
  assert.equal(byName.get("organ_lungs")?.tier, "organs");
  assert.equal(byName.get("organ_viscera")?.tier, "organs");
  assert.equal(byName.get("skull")?.tier, "skeleton");
  assert.equal(byName.get("jaw")?.tier, "skeleton");
  assert.equal(byName.get("leg_fl")?.tier, "skeleton");
  assert.equal(byName.get("leg_fl")?.region, "left_arm");
  assert.equal(byName.get("hide_leg_fl")?.tier, "outer");
  assert.equal(byName.get("hide_leg_fl")?.region, "left_arm");
  assert.equal(byName.get("shin_fr")?.tier, "skeleton");
  assert.equal(byName.get("shin_fr")?.region, "right_arm");
  assert.equal(byName.get("leg_bl")?.region, "left_leg");
  assert.equal(byName.get("hide_shin_br")?.region, "right_leg");
  assert.equal(regionDisplayLabel("left_arm", c.isQuadruped), "F-Left");
  assert.equal(regionDisplayLabel("right_leg", c.isQuadruped), "B-Right");
});

test("3. Real Zombie GLB classifies shell_*/organ_*/enclosed pelvis & limbs and preserves animated pivot hierarchy", () => {
  const { root, materials } = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const c = classifyAnatomyNodes(root);

  assert.equal(c.isLayered, true);
  assert.equal(c.isQuadruped, false);
  assert.equal(c.nodes.length, 37);
  assert.equal(c.meshes.length, 34);
  assert.equal(c.boneContainers.length, 3);
  assert.deepEqual(c.tierCounts, { outer: 18, muscle: 0, organs: 2, skeleton: 14 });

  const byName = new Map(c.meshes.map((m) => [m.name, m]));
  assert.equal(byName.get("pelvis")?.tier, "skeleton");
  assert.equal(byName.get("shell_pelvis")?.tier, "outer");
  assert.equal(byName.get("shell_torso")?.tier, "outer");
  assert.equal(byName.get("organ_heart")?.tier, "organs");
  assert.equal(byName.get("organ_lungs_viscera")?.tier, "organs");
  assert.equal(byName.get("arm_l")?.tier, "skeleton");
  assert.equal(byName.get("shell_arm_l")?.tier, "outer");
  assert.equal(byName.get("hand_r")?.tier, "skeleton");
  assert.equal(byName.get("shell_hand_r")?.tier, "outer");

  // CRITICAL: Toggling Skeleton OFF must hide `pelvis` mesh WITHOUT hiding its children (`torso`, `shell_pelvis`, `organ_heart`, `leg_l`)
  // and WITHOUT mutating the shared atlas material!
  const ctrl = createAnatomyController(root);
  ctrl.setTier("skeleton", false);
  const pelvis = root.getObjectByName("pelvis");
  const shellPelvis = root.getObjectByName("shell_pelvis");
  const organHeart = root.getObjectByName("organ_heart");
  const shellTorso = root.getObjectByName("shell_torso");
  const skull = root.getObjectByName("skull");
  const shellHead = root.getObjectByName("shell_head");

  assert.equal(pelvis.visible, true, "pivot mesh `pelvis` keeps .visible=true so entire child hierarchy survives");
  assert.equal(isAnatomyMeshVisible(pelvis), false, "pivot mesh `pelvis` surface is masked off");
  assert.equal(isAnatomyMeshVisible(skull), false, "leaf bone `skull` is hidden");
  assert.equal(isAnatomyMeshVisible(shellPelvis), true, "child `shell_pelvis` stays visible under masked `pelvis`");
  assert.equal(isAnatomyMeshVisible(organHeart), true, "child `organ_heart` stays visible under masked `pelvis`");
  assert.equal(isAnatomyMeshVisible(shellTorso), true, "child `shell_torso` stays visible");
  assert.equal(isAnatomyMeshVisible(shellHead), true, "child `shell_head` stays visible under masked `neck`");
  assert.equal(materials[0].visible, true, "shared GLB atlas material must NEVER be mutated");

  // AnimationMixer bone transform test while skeleton tier is hidden
  const mixer = new THREE.AnimationMixer(root);
  const track = new THREE.QuaternionKeyframeTrack(
    "pelvis.quaternion",
    [0, 1],
    [0, 0, 0, 1, 0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)],
  );
  const clip = new THREE.AnimationClip("turn_test", 1, [track]);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const beforePos = shellHead.getWorldPosition(new THREE.Vector3());
  mixer.update(0.75);
  root.updateMatrixWorld(true);
  const afterPos = shellHead.getWorldPosition(new THREE.Vector3());
  assert.ok(afterPos.distanceTo(beforePos) > 0.01 || Math.abs(pelvis.quaternion.y) > 0.4, "AnimationMixer still drives masked pivot bones");

  // Reset restores exact original material on pelvis
  ctrl.reset();
  assert.equal(pelvis.material, materials[0]);
  assert.equal(isAnatomyMeshVisible(pelvis), true);
  assert.equal(isAnatomyMeshVisible(skull), true);
});

test("4. Progressive 4-tier regional wound peel (0 -> 1 -> 2 -> 3) strips outer -> muscle -> organs while keeping skeleton and other regions intact", () => {
  const { root, sharedMat } = buildSynthetic4TierHumanoid();
  const ctrl = createAnatomyController(root);
  const c = ctrl.getClassification();
  assert.deepEqual(c.tierCounts, { outer: 6, muscle: 6, organs: 3, skeleton: 6 });

  const get = (name) => root.getObjectByName(name);

  // Depth 0: intact
  assert.equal(isAnatomyMeshVisible(get("outer_chest_armor")), true);
  assert.equal(isAnatomyMeshVisible(get("muscle_pectoral")), true);
  assert.equal(isAnatomyMeshVisible(get("organ_heart")), true);
  assert.equal(isAnatomyMeshVisible(get("skeleton_ribcage")), true);

  // Hit 1 on torso (25 dmg): depth 1 strips outer ONLY
  ctrl.hit("torso", 25, "outer_chest_armor");
  assert.equal(ctrl.getState().regions.torso.depth, 1);
  assert.equal(isAnatomyMeshVisible(get("outer_chest_armor")), false);
  assert.equal(isAnatomyMeshVisible(get("muscle_pectoral")), true);
  assert.equal(isAnatomyMeshVisible(get("organ_heart")), true);
  assert.equal(isAnatomyMeshVisible(get("skeleton_ribcage")), true);
  // Head & limbs untouched
  assert.equal(isAnatomyMeshVisible(get("outer_head_skin")), true);
  assert.equal(isAnatomyMeshVisible(get("outer_sleeve_l")), true);

  // Hit 2 on torso (25 dmg): depth 2 strips outer + muscle, exposes organs + skeleton
  ctrl.hit("torso", 25, "muscle_pectoral");
  assert.equal(ctrl.getState().regions.torso.depth, 2);
  assert.equal(isAnatomyMeshVisible(get("outer_chest_armor")), false);
  assert.equal(isAnatomyMeshVisible(get("muscle_pectoral")), false);
  assert.equal(isAnatomyMeshVisible(get("organ_heart")), true);
  assert.equal(isAnatomyMeshVisible(get("organ_lungs")), true);
  assert.equal(isAnatomyMeshVisible(get("skeleton_ribcage")), true);

  // Hit 3 on torso (25 dmg): depth 3 strips organs too, leaves skeleton intact!
  ctrl.hit("torso", 25, "organ_heart");
  assert.equal(ctrl.getState().regions.torso.depth, 3);
  assert.equal(isAnatomyMeshVisible(get("organ_heart")), false);
  assert.equal(isAnatomyMeshVisible(get("organ_lungs")), false);
  assert.equal(isAnatomyMeshVisible(get("skeleton_ribcage")), true);

  // Overkill hit stays clamped at 3 and NEVER hides skeleton or bones
  ctrl.hit("torso", 200);
  assert.equal(ctrl.getState().regions.torso.depth, 3);
  assert.equal(ctrl.getState().regions.torso.hits, 4);
  assert.equal(ctrl.getState().regions.torso.damage, 275);
  assert.equal(isAnatomyMeshVisible(get("skeleton_ribcage")), true);
  assert.equal(root.visible, true);
  for (const bone of c.boneContainers) {
    assert.equal(bone.node.visible, true, `bone ${bone.name} stays visible`);
  }

  // Heavy sniper shot (70 dmg) on head jumps straight 0 -> 2 (outer + muscle stripped, brain + skull exposed)
  ctrl.hit("head", 70);
  assert.equal(ctrl.getState().regions.head.depth, 2);
  assert.equal(isAnatomyMeshVisible(get("outer_head_skin")), false);
  assert.equal(isAnatomyMeshVisible(get("muscle_head_face")), false);
  assert.equal(isAnatomyMeshVisible(get("organ_brain")), true);
  assert.equal(isAnatomyMeshVisible(get("skeleton_skull")), true);
  assert.equal(sharedMat.visible, true);
});

test("5. Live THREE.Raycaster click-to-peel passes through stripped outer layers onto inner organs & skeleton", () => {
  const { root } = loadRealGlbSceneGraph(GLB_PATHS.villager);
  const ctrl = createAnatomyController(root);
  root.updateMatrixWorld(true);

  const heart = root.getObjectByName("inner_heart");
  const heartPos = heart.getWorldPosition(new THREE.Vector3());
  const ray = new THREE.Raycaster(
    new THREE.Vector3(heartPos.x, heartPos.y, heartPos.z + 3),
    new THREE.Vector3(0, 0, -1),
  );

  // First shot hits outer coat on torso
  const firstHits = ray.intersectObject(root, true);
  assert.ok(firstHits.length > 0, "ray intersects villager torso");
  assert.match(firstHits[0].object.name, /^outer_coat_chest/);
  const hit1 = ctrl.hitObject(firstHits[0].object, 25);
  assert.equal(hit1?.region, "torso");
  assert.equal(hit1?.depth, 1);

  // Second shot along exact same ray now passes straight through stripped outer coat and hits inner anatomy!
  const secondHits = ray.intersectObject(root, true);
  assert.ok(secondHits.length > 0, "ray passes through stripped coat to inner anatomy");
  assert.ok(
    !/^outer_/.test(secondHits[0].object.name),
    `stripped outer coat should not block raycast, got ${secondHits[0].object.name}`,
  );
  assert.ok(/^inner_/.test(secondHits[0].object.name));

  // Heavy follow-up hit strips torso to depth 3 (bare skeleton), inner_heart hidden, inner_ribcage/spine visible
  ctrl.hitObject(secondHits[0].object, 80);
  assert.equal(ctrl.getState().regions.torso.depth, 3);
  assert.equal(isAnatomyMeshVisible(heart), false);
  assert.equal(isAnatomyMeshVisible(root.getObjectByName("inner_ribcage")), true);
  assert.equal(isAnatomyMeshVisible(root.getObjectByName("inner_spine")), true);
});

test("6. X-Ray presets, individual toggles, shared controller registry, notifications, and clean restore", () => {
  const { root } = loadRealGlbSceneGraph(GLB_PATHS.cow);
  const ctrlA = getAnatomyController(root);
  const ctrlB = getAnatomyController(root);
  assert.equal(ctrlA, ctrlB, "getAnatomyController returns one shared controller per root");

  let calls = 0;
  const unsub = ctrlA.subscribe(() => {
    calls++;
  });

  ctrlA.applyPreset("peel_outer");
  assert.equal(calls, 1);
  assert.equal(ctrlA.getSummary().visibleByTier.outer, 0);
  assert.equal(ctrlA.getSummary().visibleByTier.organs, 3);
  assert.equal(ctrlA.getSummary().visibleByTier.skeleton, 14);

  ctrlA.applyPreset("skeleton_only");
  assert.equal(ctrlA.getSummary().visibleByTier.outer, 0);
  assert.equal(ctrlA.getSummary().visibleByTier.organs, 0);
  assert.equal(ctrlA.getSummary().visibleByTier.skeleton, 14);

  // Toggle skeleton off too -> all meshes hidden, root & 3 bone containers still visible!
  ctrlA.toggleTier("skeleton");
  assert.equal(ctrlA.getSummary().visibleMeshes, 0);
  assert.equal(root.visible, true);
  for (const b of ctrlA.getClassification().boneContainers) {
    assert.equal(b.node.visible, true);
  }

  // Full autopsy peels every region to depth 2
  ctrlA.applyPreset("full_autopsy");
  for (const r of ANATOMY_REGIONS) {
    assert.equal(ctrlA.getState().regions[r].depth, 2);
  }
  const snap = snapshotAnatomyController(ctrlA);
  assert.equal(snap.isLayered, true);
  assert.equal(snap.isQuadruped, true);
  assert.equal(snap.summary.visibleByTier.outer, 0);
  assert.equal(snap.summary.visibleByTier.organs, 3);

  unsub();
  ctrlA.reset();
  assert.equal(calls, 4, "unsubscribed listener is no longer invoked");
  assert.equal(ctrlA.getSummary().visibleMeshes, 38);
  restoreAnatomyNodes(root);
});

test("7. Pure state functions, edge cases, non-layered fallback, and malformed nodes stay 100% crash-free", () => {
  // Pure clamping & tier stripping
  assert.equal(clampPeelDepth(-5), 0);
  assert.equal(clampPeelDepth(NaN), 0);
  assert.equal(clampPeelDepth(Infinity), 3);
  assert.equal(clampPeelDepth(1.6), 2);
  assert.equal(isTierStrippedAtDepth("outer", 0), false);
  assert.equal(isTierStrippedAtDepth("outer", 1), true);
  assert.equal(isTierStrippedAtDepth("muscle", 1), false);
  assert.equal(isTierStrippedAtDepth("muscle", 2), true);
  assert.equal(isTierStrippedAtDepth("organs", 2), false);
  assert.equal(isTierStrippedAtDepth("organs", 3), true);
  assert.equal(isTierStrippedAtDepth("skeleton", 3), false);

  let s = createAnatomyPeelState();
  s = toggleTierVisibility(s, "outer");
  assert.equal(s.visibleTiers.outer, false);
  s = setTierVisibility(s, "outer", true);
  assert.equal(s.visibleTiers.outer, true);
  s = peelRegion(s, "left_arm", NaN);
  assert.equal(s.regions.left_arm.depth, 0);
  s = hitAnatomyRegion(s, "left_arm", -50);
  assert.equal(s.regions.left_arm.depth, 0);
  s = setRegionPeelDepth(s, "right_leg", 99);
  assert.equal(s.regions.right_leg.depth, 3);
  s = applyAnatomyPreset(s, "organs_xray");
  assert.deepEqual(s.visibleTiers, { outer: false, muscle: false, organs: true, skeleton: true });
  s = resetAnatomyState();
  assert.deepEqual(s.visibleTiers, { outer: true, muscle: true, organs: true, skeleton: true });

  // Zone string resolution
  assert.equal(resolveAnatomyRegion("head"), "head");
  assert.equal(resolveAnatomyRegion("body"), "torso");
  assert.equal(resolveAnatomyRegion("chest"), "torso");
  assert.equal(resolveAnatomyRegion("right_arm"), "right_arm");
  assert.equal(resolveAnatomyRegion("limb"), "left_leg");
  assert.equal(resolveAnatomyRegion(null), "torso");

  // Null / empty / malformed scene graphs
  assert.equal(hasLayeredAnatomy(null), false);
  assert.equal(getAnatomyController(null).getClassification().isLayered, false);
  assert.equal(hasLayeredAnatomy(undefined), false);
  assert.equal(classifyAnatomyNodes(null).isLayered, false);

  const malformed = new THREE.Group();
  malformed.name = /** @type {any} */ (undefined);
  const weirdMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  weirdMesh.name = "///___123";
  const blenderMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  blenderMesh.name = "LeftForeArm_Skin.002";
  const partIdMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  partIdMesh.name = "";
  partIdMesh.userData = { part_id: "inner_skull" };
  malformed.add(weirdMesh, blenderMesh, partIdMesh);

  const mc = classifyAnatomyNodes(malformed);
  assert.equal(mc.isLayered, true);
  assert.equal(classifyNodeTierName("LeftForeArm_Skin.002").tier, "outer");
  assert.equal(classifyAnatomyRegion("LeftForeArm_Skin.002"), "left_arm");
  assert.equal(mc.meshes.find((m) => m.node === partIdMesh)?.tier, "skeleton");
  assert.equal(mc.meshes.find((m) => m.node === weirdMesh)?.tier, "outer");
  assert.equal(mc.meshes.find((m) => m.node === weirdMesh)?.fallback, true);

  // Standard non-layered model with a pre-hidden prop stays untouched!
  const standard = new THREE.Group();
  standard.name = "gun_ak47";
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  body.name = "receiver";
  const flash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial());
  flash.name = "muzzle_flash";
  flash.visible = false;
  standard.add(body, flash);
  assert.equal(hasLayeredAnatomy(standard), false);
  const stdCtrl = createAnatomyController(standard);
  assert.equal(flash.visible, false, "creating controller does not unhide pre-hidden props");
  applyAnatomyState(stdCtrl.getClassification(), stdCtrl.getState());
  assert.equal(flash.visible, false, "intact state preserves originally hidden props");
});

test("8. Unified Builder integration hooks are wired cleanly in untouched Builder modules", () => {
  const readSrc = (rel) => readFileSync(new URL("../src/" + rel, import.meta.url), "utf8");
  const engineSrc = readSrc("features/sandbox/anatomyLayers.ts");
  assert.ok(!/document\.createElement|window\./.test(engineSrc), "anatomyLayers.ts stays 100% browser-free for headless Node tests");

  const playBar = readSrc("features/models/PlayBar.tsx");
  assert.match(playBar, /AnatomyLayersStrip/);

  const anatomyPanel = readSrc("features/models/wounds/AnatomyPanel.tsx");
  assert.match(anatomyPanel, /AnatomyLayersLiveSection/);

  const sandboxHooks = readSrc("features/models/float/hooks/sandbox.ts");
  assert.match(sandboxHooks, /anatomyInfo:/);
  assert.match(sandboxHooks, /anatomyLayers:/);
  assert.match(sandboxHooks, /anatomyPeel:/);
  assert.match(sandboxHooks, /anatomyHit:/);
  assert.match(sandboxHooks, /anatomyReset:/);

  for (const tier of ANATOMY_TIERS) {
    assert.ok(["outer", "muscle", "organs", "skeleton"].includes(tier));
  }
});

test("9. AnatomyLayersStrip & AnatomyLayersLiveSection UI render cleanly for layered models and stay null for standard models", async () => {
  const anatomyModule = await import("../src/features/sandbox/anatomyLayers.ts");
  const src = readFileSync(new URL("../src/features/sandbox/AnatomyLayersStrip.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(src, {
    fileName: "AnatomyLayersStrip.tsx",
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });

  const require = createRequire(import.meta.url);
  const components = new Map();
  let slots = [];
  let cursor = 0;
  let pendingEffects = [];
  const ReactMock = {
    Fragment: "fragment",
    useSyncExternalStore: (_, read) => read(),
    useRef(initial) { return ReactMock.useMemo(() => ({ current: initial }), []); },
    useState(initial) {
      const own = slots;
      const i = cursor++;
      if (!(i in own)) own[i] = typeof initial === "function" ? initial() : initial;
      return [own[i], (next) => { own[i] = typeof next === "function" ? next(own[i]) : next; }];
    },
    useMemo(fn, deps) {
      const own = slots;
      const i = cursor++;
      const prev = own[i];
      if (!prev || !deps || deps.some((d, k) => !Object.is(d, prev.deps[k]))) {
        own[i] = { val: fn(), deps: deps ? [...deps] : null };
      }
      return own[i].val;
    },
    useEffect(fn, deps) {
      const own = slots;
      const i = cursor++;
      const prev = own[i];
      if (!prev || !deps || deps.some((d, k) => !Object.is(d, prev.deps[k]))) {
        own[i] = { deps: deps ? [...deps] : null };
        pendingEffects.push(fn);
      }
    },
  };
  const iconStub = new Proxy({}, { get: (_t, key) => (key === "__esModule" ? true : String(key)) });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (name) => {
    if (name === "react") return ReactMock;
    if (name === "lucide-react") return iconStub;
    if (name === "@/core/lib/atRest") return { frameLoop: (fn) => { fn(); return () => {}; } };
    if (name === "./anatomyLayers") return anatomyModule;
    return require(name);
  });

  function renderTree(el) {
    if (!el) return [];
    if (Array.isArray(el)) return el.flatMap(renderTree);
    if (typeof el !== "object" || !("type" in el)) return [];
    if (typeof el.type !== "function") return [el, ...renderTree(el.props?.children)];
    const outer = [slots, cursor];
    if (!components.has(el.type)) components.set(el.type, []);
    slots = components.get(el.type);
    cursor = 0;
    const out = renderTree(el.type(el.props));
    [slots, cursor] = outer;
    return out;
  }
  function flush(el) {
    pendingEffects = [];
    let nodes = renderTree(el);
    while (pendingEffects.length) {
      const run = pendingEffects.splice(0);
      for (const eff of run) eff();
      nodes = renderTree(el);
    }
    return nodes;
  }

  // A) Standard non-layered gun model -> AnatomyLayersStrip renders null
  const gun = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.2), new THREE.MeshBasicMaterial());
  barrel.name = "barrel";
  gun.add(barrel);
  let activeStage = { root: gun, dirty: false, rest() {} };
  const stripEl = () => ({ type: exports.AnatomyLayersStrip, props: { stage: () => activeStage, slim: true } });
  assert.equal(flush(stripEl()).length, 0, "AnatomyLayersStrip stays hidden for non-layered gun model");

  // B) Switch stage to real Villager layered GLB -> renders Layers toggle, opens popover, peels Head & hides Outer!
  const { root: villager } = loadRealGlbSceneGraph(GLB_PATHS.villager);
  activeStage = { root: villager, dirty: false, rest() {} };
  let tree = flush(stripEl());
  const toggleBtn = tree.find((n) => n.props && "data-anatomy-layers-toggle" in n.props);
  assert.ok(toggleBtn, "Layers pill appears for layered Villager model");
  toggleBtn.props.onClick();
  tree = flush(stripEl());
  assert.ok(tree.some((n) => n.props && "data-anatomy-popover" in n.props), "Popover opens on Layers toggle click");
  assert.ok(tree.some(n => n.props?.["data-anatomy-preset"] === "full_autopsy"));
  assert.equal(tree.find(n => n.props?.["data-anatomy-tier"] === "muscle").props.disabled, true);
  tree.find(n => n.props?.["data-anatomy-click-peel"] === "off").props.onClick();
  assert.ok(flush(stripEl()).some(n => n.props?.["data-anatomy-click-peel"] === "on"));
  activeStage.root = villager.clone(true);
  assert.ok(flush(stripEl()).some(n => n.props?.["data-anatomy-click-peel"] === "off"));
  activeStage.root = villager;
  tree = flush(stripEl());
  const headBtn = tree.find((n) => n.props?.["data-anatomy-region"] === "head");
  assert.ok(headBtn);
  headBtn.props.onClick();
  assert.equal(getAnatomyController(villager).getState().regions.head.depth, 1);
  assert.equal(isAnatomyMeshVisible(villager.getObjectByName("outer_head_skin_l")), false);
  assert.equal(isAnatomyMeshVisible(villager.getObjectByName("inner_brain")), true);
  assert.equal(activeStage.dirty, true, "Peeling wakes the Builder ModelStage");

  // C) AnatomyLayersLiveSection renders idle hint without layered model and live controls with real Zombie GLB
  const idleTree = flush({ type: exports.AnatomyLayersLiveSection, props: { root: gun } });
  assert.ok(idleTree.some((n) => n.props && "data-anatomy-live-idle" in n.props));
  const { root: zombie } = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const liveTree = flush({ type: exports.AnatomyLayersLiveSection, props: { root: zombie } });
  assert.ok(liveTree.some((n) => n.props && "data-anatomy-live-section" in n.props));
});

const overnight = "C:/Users/Josh/Documents/LanternLive/gemini-overnight-v1/";
test("Four-tier assets honor explicit prefixes, guns, bosses and suits stay intact", () => {
  for (const [name, tier] of [["muscle_jaw_l","muscle"], ["muscle_ribcage","muscle"],
    ["organ_skull_brain","organs"], ["skeleton_heart_guard","skeleton"], ["g_carry_rib","outer"]]) {
    assert.equal(classifyNodeTierName(name).tier, tier);
  }
  for (const [name, counts, quad] of [["pig",[17,14,3,15],true], ["creeper",[12,12,4,9],true], ["golem",[16,16,2,13],false]]) {
    const { root } = loadRealGlbSceneGraph(overnight + `anatomy-c/gemini_nx_layered_${name}_anatomy_v1.glb`);
    const c = classifyAnatomyNodes(root);
    assert.ok(c.isLayered);
    assert.equal(c.isQuadruped, quad, name);
    if (name === "creeper") {
      assert.equal(classifyAnatomyRegion("outer_leg_front_l"), "left_arm");
      assert.equal(classifyAnatomyRegion("outer_leg_rear_l"), "left_leg");
    }
    assert.deepEqual(Object.values(c.tierCounts), counts);
    assert.ok(c.meshes.every(m => !m.fallback));
    assert.equal(c.presentRegions.length, 6);
  }
  for (const path of ["guns-k/gun_nx_m8a1_bo2_v1", "guns-d/gun_nx_olympia_bo1_v1",
    "mobs-scary/gemini_nx_mob_cave_howler_v2", "suits-anat/gemini_nx_ironman_mk3_v1"]) {
    const { root } = loadRealGlbSceneGraph(overnight + path + ".glb");
    assert.equal(hasLayeredAnatomy(root), false, path);
    const ctrl = getAnatomyController(root);
    ctrl.applyPreset("skeleton_only");
    assert.equal(ctrl.getSummary().hiddenMeshes, 0);
  }
  const suit = new THREE.Group();
  const body = new THREE.Mesh();
  body.name = "body";
  body.add(Object.assign(new THREE.Mesh(), {name: "hood"}));
  suit.add(body);
  assert.equal(classifyAnatomyNodes(suit).byTier.skeleton.length, 0);
});

test("OneBody keeps masked pivots and leaves out of ray hits, restores custom layers and paint", async () => {
  const {drawAsOne, shownAs} = await import("../src/features/creatures/oneBody.ts");
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const scene = new THREE.Scene();
  scene.add(root);
  const camera = new THREE.PerspectiveCamera();
  camera.position.z = 3;
  const draw = () => drawAsOne(scene, [root], camera, 900, () => {});
  const pelvis = root.getObjectByName("pelvis");
  pelvis.layers.enable(4);
  const ray = new THREE.Raycaster(pelvis.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,0,3)), new THREE.Vector3(0,0,-1));
  const mat = pelvis.material;
  draw();
  const parts = shownAs(scene)[0].parts;
  assert.ok(parts > 8);
  assert.ok(ray.intersectObject(pelvis, false).length);
  const ctrl = getAnatomyController(root);
  ctrl.setTier("skeleton", false);
  const clone = root.clone(true);
  const copy = getAnatomyController(clone);
  assert.equal(copy.getSummary().hiddenMeshes, 0);
  assert.equal(clone.getObjectByName("pelvis").material, mat);
  assert.ok(clone.getObjectByName("skull").visible);
  for (let i = 0; i < 26; i++) draw();
  await new Promise(resolve => setTimeout(resolve, 850));
  draw(); draw();
  assert.equal(shownAs(scene)[0].parts, parts, "peeling drops parts from the body without rebuilding it");
  // A body made while the layer is off leaves the masked parts out.
  drawAsOne(scene, [], camera, 900, () => {});
  draw();
  assert.ok(shownAs(scene)[0].parts < parts);
  assert.equal(ray.intersectObject(pelvis, false).length, 0);
  assert.equal(pelvis.material.visible, false);
  assert.ok(ray.intersectObject(root).every(h => isAnatomyMeshVisible(h.object)));
  drawAsOne(scene, [], camera, 900, () => {});
  ctrl.reset();
  assert.equal(pelvis.layers.mask, 17);
  assert.ok(ray.intersectObject(pelvis, false).length);
  ctrl.setTier("skeleton", false);
  clone.getObjectByName("pelvis").geometry.dispose();
  await Promise.resolve();
  assert.equal(pelvis.material.visible, false, "disposing a shared clone does not unmask the surviving actor");
  scene.remove(root);
  pelvis.geometry.dispose();
  assert.equal(pelvis.material, mat, "freeScene sees original material after geometry disposal");
  await Promise.resolve();
  assert.equal(pelvis.material, mat);
});

test("Restore preserves untouched FX, hidden parents, and controller disposal isolates clones", () => {
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.cow);
  const fx = new THREE.Mesh();
  fx.name = "muzzle_flash";
  fx.visible = false;
  fx.layers.set(5);
  root.add(fx);
  root.visible = false;
  restoreAnatomyNodes(root);
  assert.equal(fx.visible, false);
  assert.equal(fx.layers.mask, 32);
  const ctrl = getAnatomyController(root);
  ctrl.hit("head");
  ctrl.peel("head", -1);
  assert.equal(ctrl.getState().lastHit, null);
  ctrl.hit("head");
  assert.equal(root.visible, false);
  const other = getAnatomyController(root.clone(true));
  assert.equal(other.getState().regions.head.depth, 0);
  assert.equal(ctrl.hitObject(other.root), null);
  assert.equal(ctrl.hitObject(null), null);
  assert.equal(ctrl.hitObject(fx, NaN), null);
  const state = ctrl.getState();
  for (const bad of [null, NaN, Infinity, -Infinity]) {
    assert.equal(ctrl.hit("head", bad), state);
    assert.equal(ctrl.setRegionDepth("head", bad), state);
    assert.equal(ctrl.peel(bad), state);
  }
  assert.equal(ctrl.setTiers(null), state);
  assert.equal(ctrl.applyPreset("bad"), state);
  ctrl.hit("head", Number.MAX_VALUE);
  ctrl.hit("head", Number.MAX_VALUE);
  assert.ok(Number.isFinite(ctrl.getState().regions.head.damage));
  ctrl.dispose();
  const fresh = getAnatomyController(root);
  assert.notEqual(ctrl, fresh);
  ctrl.hit("head");
  assert.equal(fresh.getState().regions.head.depth, 0);
  assert.equal(fx.visible, false);
  assert.equal(fx.layers.mask, 32);
});

test("A peeled leaf can gain and lose a visible child without hiding it or retaining its mask", () => {
  const root = new THREE.Group();
  const skin = Object.assign(new THREE.Mesh(), {name:"outer_head"});
  const bone = Object.assign(new THREE.Mesh(), {name:"inner_skull"});
  root.add(skin, bone);
  const ctrl = getAnatomyController(root);
  const original = skin.material;
  ctrl.setTier("outer", false);
  assert.equal(skin.visible, false);
  skin.add(bone);
  ctrl.getSummary();
  assert.equal(skin.visible, true);
  assert.equal(skin.material.visible, false);
  assert.equal(bone.visible, true);
  root.add(bone);
  ctrl.getSummary();
  assert.equal(skin.visible, false);
  assert.equal(skin.material, original);
  ctrl.dispose();
  assert.equal(skin.visible, true);
});

test("Repeated stage probes avoid rescanning and see replaced models", () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh();
  let reads = 0;
  Object.defineProperty(mesh, "name", {get() { reads++; return "outer_head"; }});
  root.add(mesh);
  assert.equal(hasLayeredAnatomy(root), false);
  const before = reads;
  assert.equal(hasLayeredAnatomy(root), false);
  assert.equal(reads, before);
  root.add(Object.assign(new THREE.Mesh(), {name:"inner_skull"}));
  assert.ok(hasLayeredAnatomy(root));
});

// Load the same TSX adapters with a small event surface, without starting WebGL.
async function stageAdapters() {
  const anatomy = await import("../src/features/sandbox/anatomyLayers.ts");
  const require = createRequire(import.meta.url);
  const doc = Object.assign(new EventTarget(), {querySelector: () => null});
  const src = readFileSync("src/features/sandbox/AnatomyLayersStrip.tsx", "utf8");
  const {outputText} = ts.transpileModule(src + "\nexport {selectedRoot, useClickToPeel};", {
    fileName: "AnatomyLayersStrip.tsx",
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX},
  });
  let cleanup;
  const api = {};
  new Function("exports", "require", "document", outputText)(api, name => {
    if (name === "./anatomyLayers") return anatomy;
    if (name === "@/core/lib/atRest" || name === "lucide-react") return {};
    if (name === "react") return {useEffect(fn) { cleanup = fn(); }};
    if (name === "three") return THREE;
    return require(name);
  }, doc);
  return {...api, doc, stop: () => cleanup()};
}

/** One exported function (or several) of a stage module, compiled alone with the real anatomy engine. */
async function stageModule(file, stubs = {}) {
  const anatomy = await import("../src/features/sandbox/anatomyLayers.ts");
  const {outputText} = ts.transpileModule(readFileSync("src/features/models/stage/" + file, "utf8"),
    {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}});
  const api = {};
  new Function("exports", "require", outputText)(api, name =>
    name === "three" ? THREE : name.endsWith("/anatomyLayers") ? anatomy : stubs[name] ?? {});
  return api;
}

test("Live Play hits reach the creature once, peel only that creature, at the part struck", async () => {
  const {peelTargets} = await stageModule("targets.ts");
  assert.match(readFileSync("src/features/models/stage/flycam.ts", "utf8"), /return peelTargets\(this, out\);/);
  const {selectedRoot} = await stageAdapters();
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.villager);
  const {root: guest} = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const {root: gun} = loadRealGlbSceneGraph(overnight + "guns-k/gun_nx_m8a1_bo2_v1.glb");
  const stage = {root, guests: [{id: "g", root: guest}], followId: "g", dirty: false, rest() {}};
  assert.equal(selectedRoot(stage), guest);
  assert.equal(selectedRoot({...stage, root:new THREE.Group(), followId:"main"}), guest);
  let calls = 0;
  const [live, plain] = peelTargets(stage, [{id:"g", root:guest, hurt(){ calls++; }}, {id:"p", root:gun, hurt(){ calls++; }}]);
  plain.hurt([0,1], 1, {damage:25, zone:"head"});
  live.hurt([0,1]);
  assert.equal(stage.dirty, false, "a plain model or a push without a round peels nothing");
  live.hurt([0,1], 1, {damage:25, zone:"head"});
  live.hurt([0,1], 1, {damage:Infinity, zone:"head"});
  live.hurt([0,1], 1, {damage:25, zone:"body", point:new THREE.Vector3(NaN,0,0)});
  assert.equal(calls, 5);
  const ctrl = getAnatomyController(guest);
  assert.equal(ctrl.getState().regions.head.hits, 1);
  assert.equal(ctrl.getState().regions.torso.hits, 0);
  assert.equal(getAnatomyController(root).getState().regions.head.hits, 0);
  assert.ok(stage.dirty);
  const point = new THREE.Box3().setFromObject(guest.getObjectByName("shell_arm_r")).getCenter(new THREE.Vector3());
  live.hurt([0,1], 1, {damage:25, zone:"limb", point});
  assert.equal(ctrl.getState().regions.right_arm.hits, 1);
});

test("A hit's red flash never brings a peeled part back or stays on it", async () => {
  const {flashPart, unflashPart} = await import("../src/features/creatures/oneBody.ts");
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const pelvis = root.getObjectByName("pelvis"), mat = pelvis.material, red = new THREE.MeshStandardMaterial();
  const ctrl = getAnatomyController(root);
  flashPart(pelvis, red);
  ctrl.setTier("skeleton", false);
  unflashPart(pelvis);
  assert.equal(pelvis.material.visible, false, "flash ending keeps it peeled");
  flashPart(pelvis, red);
  assert.equal(pelvis.material.visible, false, "a later hit does not flash it into view");
  unflashPart(pelvis);
  ctrl.reset();
  assert.equal(pelvis.material, mat, "its own paint, not the flash");
});

test("Solid look and scene teardown see through the mask", async () => {
  const solid = new THREE.MeshBasicMaterial();
  const look = await stageModule("look.ts", {"./common": {SOLID: solid}});
  const {freeScene} = await stageModule("kit.ts", {"./common": {SOLID: solid}});
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const pelvis = root.getObjectByName("pelvis");
  pelvis.material = pelvis.material.clone();
  const own = pelvis.material, meshes = [];
  root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const stage = {originals:new Map(), meshes:() => meshes, onChange(){}};
  const ctrl = getAnatomyController(root);
  ctrl.setTier("skeleton", false);
  assert.deepEqual(look.ownMaterials.call(stage, pelvis), [own], "the palette lists the real material");
  look.setLook.call(stage, "solid");
  assert.equal(pelvis.material.visible, false);
  ctrl.reset();
  assert.equal(pelvis.material, solid, "revealed in the look now on");
  ctrl.setTier("skeleton", false);
  look.setLook.call(stage, "material");
  look.restoreLooks.call(stage);
  assert.equal(pelvis.material.visible, false);
  let freed = 0;
  own.addEventListener("dispose", () => freed++);
  freeScene(root);
  assert.equal(freed, 1, "the masked part's own material is let go of");
  assert.equal(pelvis.material, own);
});

test("Click peel excludes play, markup, RoundDesk, drags, cancelled and unrelated pointers", async () => {
  const {useClickToPeel, doc, stop} = await stageAdapters();
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.villager);
  const ctrl = getAnatomyController(root);
  let desk = false;
  const canvas = Object.assign(new EventTarget(), {
    closest: () => ({querySelector: () => desk}),
    getBoundingClientRect: () => ({left:0, top:0, width:100, height:100}),
  });
  const camera = new THREE.PerspectiveCamera();
  camera.position.copy(root.getObjectByName("inner_heart").getWorldPosition(new THREE.Vector3()));
  camera.position.z += 3;
  camera.updateMatrixWorld();
  const stage = {root:new THREE.Group(), guests:[{id:"guest",root}], renderer:{domElement:canvas}, camera, rest(){}};
  useClickToPeel(() => stage, ctrl, true);
  const send = (type, pointerId=1, clientX=50) => canvas.dispatchEvent(Object.assign(new Event(type), {pointerId, clientX, clientY:50, button:0}));
  const click = () => { send("pointerdown"); send("pointerup"); };
  stage.flyer = {on:true}; click(); stage.flyer.on = false;
  doc.pointerLockElement = canvas; click(); doc.pointerLockElement = null;
  doc.querySelector = () => true; click(); doc.querySelector = () => null;
  desk = true; click(); desk = false;
  send("pointerdown"); send("pointermove",1,60); send("pointerup");
  send("pointerdown"); send("pointerup",2);
  send("pointerdown"); send("pointercancel"); send("pointerup");
  assert.equal(ctrl.getState().lastHit, null);
  click();
  assert.equal(ctrl.getState().regions.torso.hits, 1);
  stop(); click();
  assert.equal(ctrl.getState().regions.torso.hits, 1);
});

test("Static and animated bars retain keyed inspector and viewport dismissal", () => {
  const bar = readFileSync("src/features/models/PlayBar.tsx", "utf8");
  assert.equal(bar.match(/<AnatomyLayersStrip key="anatomy"/g)?.length, 2);
  assert.match(bar, /if \(!line\) return \(\s*<div ref=\{boxRef\}[^>]*\.\.\.style/);
  const strip = readFileSync("src/features/sandbox/AnatomyLayersStrip.tsx", "utf8");
  assert.match(strip, /window.innerWidth - width/);
  assert.match(strip, /e.key === "Escape"/);
  assert.match(strip, /removeEventListener\("pointerdown", outside/);
});

test("Sandbox commands reject malformed inputs and ambiguous guest names", async () => {
  const anatomy = await import("../src/features/sandbox/anatomyLayers.ts");
  const {outputText} = ts.transpileModule(readFileSync("src/features/models/float/hooks/sandbox.ts","utf8"),
    {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}});
  const api = {};
  new Function("exports","require",outputText)(api, name => name.endsWith("/anatomyLayers") ? anatomy : {});
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.cow);
  const guests = ["a","b"].map(id => ({id, name:"cow", root:root.clone(true)}));
  const stage = {root, guests, rest(){}};
  const hooks = api.sandboxHooks({live:new Map([["s",{stage}]])});
  assert.equal(hooks.anatomyHit("s","head",25,"cow"), null);
  assert.equal(hooks.anatomyHit("s",null), null);
  assert.equal(hooks.anatomyHit("s","head",Infinity), null);
  assert.equal(hooks.anatomyLayers("s",null), null);
  assert.equal(hooks.anatomyPeel("s","torso",NaN), null);
  assert.equal(hooks.anatomyHit("s","head",25,"b").regions.head.hits,1);
  assert.equal(hooks.anatomyInfo("s","a").regions.head.hits,0);
  assert.equal(hooks.anatomyInfo("s").regions.head.hits,0);
});
test("Status outlines never count as tissue or redraw a peeled surface", async () => {
  const outline = await stageModule("outline.ts", {
    "@/features/creatures/oneBody": await import("../src/features/creatures/oneBody.ts"),
    "@/features/creatures/status": {MOODS:[{mood:"calm", tint:"#00ff00"}]},
  });
  const {root} = loadRealGlbSceneGraph(GLB_PATHS.zombie);
  const status = {mood:"calm", dead:false};
  const stage = {guests:[{root,status}]};
  outline.stepOutlines(stage);
  const ctrl = getAnatomyController(root);
  assert.equal(ctrl.getClassification().meshes.length, 34);
  const rim = name => root.getObjectByName(name).children.find(c => c.userData.outlineShell);
  ctrl.setTier("skeleton", false);
  assert.equal(rim("pelvis").visible, false);
  assert.equal(rim("shell_pelvis").visible, true);
  status.dead = true; outline.stepOutlines(stage);
  status.dead = false; outline.stepOutlines(stage);
  assert.equal(rim("pelvis").visible, false);
  ctrl.reset();
  assert.equal(rim("pelvis").visible, true);
  ctrl.hit("head");
  status.dead = true; outline.stepOutlines(stage);
  ctrl.reset();
  assert.equal(rim("shell_head").visible, false);
});

test("A reused holder forgets the old actor and its wounds, including nested replacements", () => {
  const holder = new THREE.Group(), container = new THREE.Group();
  holder.add(container);
  const ctrl = getAnatomyController(holder);
  const {root} = buildSynthetic4TierHumanoid();
  container.add(root);
  assert.equal(hasLayeredAnatomy(holder), true);
  ctrl.hit("head");
  assert.equal(root.getObjectByName("outer_head_skin").visible, false);
  const replacement = buildSynthetic4TierHumanoid().root;
  container.remove(root);
  container.add(replacement);
  ctrl.hit("torso");
  assert.equal(root.getObjectByName("outer_head_skin").visible, true);
  assert.equal(ctrl.getState().regions.head.hits, 0);
  assert.equal(replacement.getObjectByName("outer_chest_armor").visible, false);
  assert.equal(ctrl.hitObject(root.getObjectByName("organ_heart")), null);
});

test("Live hits use current transforms, ignore hidden groups and stop after death", async () => {
  const {peelTargets} = await stageModule("targets.ts");
  const {root} = buildSynthetic4TierHumanoid();
  root.position.x = 12;
  root.getObjectByName("left_arm").visible = false;
  root.getObjectByName("left_arm").position.x = -0.4;
  let calls = 0;
  const [target] = peelTargets({rest(){}}, [{root, alive:()=>!calls, hurt(){calls++}}]);
  target.hurt([1,0], 1, {zone:"limb", damage:12, point:new THREE.Vector3(11.6,1.1,0)});
  target.hurt([1,0], 1, {zone:"head", damage:12});
  const state = getAnatomyController(root).getState();
  assert.equal(state.regions.right_arm.hits, 1);
  assert.equal(state.regions.head.hits, 0);
  assert.equal(calls, 1);
});

test("Sandbox target hook rejects sparse directions, empty zones and dead targets", async () => {
  const {root} = buildSynthetic4TierHumanoid();
  let calls = 0, alive = true;
  const t = {id:"guest", root, alive:()=>alive, hurt(){calls++}};
  const {sandboxHooks} = await stageModule("../float/hooks/sandbox.ts", {"../../stage/targets":{worldTargets:()=>[t]}});
  const {hitTarget} = sandboxHooks({live:new Map([["s",{stage:{rest(){}}}]])});
  assert.equal(hitTarget("s","guest",25,"body",new Array(2)),false);
  assert.equal(hitTarget("s","guest",25," "),false);
  alive = false;
  assert.equal(hitTarget("s","guest",25),false);
  assert.equal(calls,0);
});
test("Human rig peels facial muscles and organs separately from the jawbone", () => {
  const {root} = loadRealGlbSceneGraph(overnight + "anatomy-human/gemini_nx_layered_human_anatomy_v1.glb");
  const ctrl = getAnatomyController(root);
  assert.deepEqual(ctrl.getClassification().tierCounts, {outer:18, muscle:24, organs:52, skeleton:18});
  const shown = name => isAnatomyMeshVisible(root.getObjectByName(name));
  ctrl.hit("head");
  assert.equal(shown("outer_skin_jaw_l"), false);
  assert.equal(shown("muscle_jaw_l"), true);
  ctrl.hit("head");
  assert.equal(shown("muscle_jaw_l"), false);
  assert.equal(shown("organ_brain"), true);
  ctrl.hit("head");
  assert.equal(shown("organ_brain"), false);
  assert.equal(shown("skeleton_jaw"), true);
  assert.equal(shown("outer_skin_arm_l"), true);
});
