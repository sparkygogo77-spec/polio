/**
 * Interactive 3D 4-Chamber Cutaway Human Heart Stage (Three.js).
 *
 * Pure geometry/animation rig (`createHeartSceneRig`) builds the entire scene
 * with zero DOM or WebGL dependency so plain Node tests can verify structure,
 * animation updates, valve angles, and clean disposal.
 *
 * Zero offscreen HTML canvas creation anywhere in this module.
 *
 * Coordinate convention (anatomical front view looking at anterior cutaway):
 *   -X = anatomical right side of heart (RA, RV, SVC/IVC)
 *   +X = anatomical left side of heart (LA, LV, apex tilts slightly +X, -Y)
 *   +Y = superior (aortic arch, pulmonary trunk, SVC)
 *   -Y = inferior (apex, IVC)
 *   +Z = anterior (facing camera)
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  HEART_CAMERA_PRESETS,
  getHeartCameraPresetById,
} from "./data/structures.ts";
import {
  getHeartPresetById,
  sampleCardiacCycle,
} from "./data/physiology.ts";
import { applyFrame, frameView, isShownInScene, sameRect, stepBack, type Rect } from "../ocmap/stageKit.ts";
import type {
  CardiacSample,
  HeartCameraPresetId,
  HeartLayerVisibility,
  HeartPresetId,
  HeartValveState,
} from "./types.ts";

export interface HeartStageCallbacks {
  onSelect: (id: string | null) => void;
  onHover?: (info: { id: string; x: number; y: number } | null) => void;
  onContextLost?: (lost: boolean) => void;
}

interface ValveRig {
  id: "tricuspid_valve" | "pulmonary_valve" | "mitral_valve" | "aortic_valve";
  group: THREE.Group;
  pivots: THREE.Group[];
  ringMaterial: THREE.MeshStandardMaterial;
  leafletMaterials: THREE.MeshStandardMaterial[];
  openSign: number; // +1 or -1 hinge swing direction
  maxSwingRad: number;
  currentOpen: number;
}

interface ParticleTrack {
  curve: THREE.CatmullRomCurve3;
  meshes: THREE.Mesh[];
  offsets: number[];
  speedBase: number;
  group: THREE.Group;
  kind: "deoxy" | "oxy" | "regurg";
}

interface PickableEntry {
  id: string;
  mesh: THREE.Object3D;
  material: THREE.MeshStandardMaterial;
  baseEmissive: number;
  baseEmissiveColor: THREE.Color;
}

export interface HeartSceneRig {
  scene: THREE.Scene;
  rootGroup: THREE.Group;
  heartBody: THREE.Group;
  cutawayGroup: THREE.Group;
  valvesGroup: THREE.Group;
  flowGroup: THREE.Group;
  conductionGroup: THREE.Group;
  pickables: PickableEntry[];
  valveRigs: Record<keyof HeartValveState, ValveRig>;
  particleTracks: ParticleTrack[];
  applySample: (
    sample: CardiacSample,
    layers: HeartLayerVisibility,
    selectedId: string | null,
    dtSec?: number,
    presetId?: HeartPresetId
  ) => void;
  dispose: () => void;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Helper to create a curved tube mesh along 3D control points.
 */
function makeTube(
  points: [number, number, number][],
  radius: number,
  tubularSegments: number,
  radialSegments: number,
  material: THREE.Material
): { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 } {
  const vectors = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vectors, false, "catmullrom", 0.5);
  const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geom, material);
  return { mesh, curve };
}

/**
 * Construct a hinged leaflet valve rig (2 leaflets for mitral, 3 for tricuspid/aortic/pulmonary).
 */
function createValveRig(
  id: ValveRig["id"],
  position: [number, number, number],
  rotation: [number, number, number],
  radius: number,
  leafletCount: 2 | 3,
  ringHex: number,
  leafletHex: number,
  openSign: number,
  maxSwingRad: number
): ValveRig {
  const group = new THREE.Group();
  group.name = `valve_${id}`;
  group.position.set(position[0], position[1], position[2]);
  group.rotation.set(rotation[0], rotation[1], rotation[2]);

  const ringMaterial = new THREE.MeshStandardMaterial({
    color: ringHex,
    roughness: 0.42,
    metalness: 0.08,
    emissive: new THREE.Color(ringHex),
    emissiveIntensity: 0.14,
  });
  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * 0.15, 10, 28),
    ringMaterial
  );
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.userData.structureId = id;
  group.add(ringMesh);

  const pivots: THREE.Group[] = [];
  const leafletMaterials: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < leafletCount; i++) {
    const angle = (i / leafletCount) * Math.PI * 2 + (leafletCount === 2 ? Math.PI * 0.15 : 0);
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(angle) * radius * 0.9, 0, Math.sin(angle) * radius * 0.9);
    // Point local +Z inward toward valve center
    pivot.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));

    const mat = new THREE.MeshStandardMaterial({
      color: leafletHex,
      roughness: 0.34,
      metalness: 0.05,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(leafletHex),
      emissiveIntensity: 0.18,
      transparent: true,
      opacity: 0.92,
    });
    leafletMaterials.push(mat);

    // Sculpted wedge-shaped valve leaflet
    const width = leafletCount === 2 ? radius * 1.18 : radius * 0.98;
    const len = radius * 0.98;
    const shape = new THREE.Shape();
    shape.moveTo(-width * 0.5, 0);
    shape.quadraticCurveTo(-width * 0.45, len * 0.65, 0, len);
    shape.quadraticCurveTo(width * 0.45, len * 0.65, width * 0.5, 0);
    shape.closePath();
    const geom = new THREE.ShapeGeometry(shape, 8);
    // Lay flat in XZ extending from pivot along +Z toward center
    geom.rotateX(Math.PI / 2);

    const leafletMesh = new THREE.Mesh(geom, mat);
    leafletMesh.userData.structureId = id;
    pivot.add(leafletMesh);

    group.add(pivot);
    pivots.push(pivot);
  }

  return {
    id,
    group,
    pivots,
    ringMaterial,
    leafletMaterials,
    openSign,
    maxSwingRad,
    currentOpen: 0,
  };
}

/**
 * Pure Three.js scene rig builder — safe in Node.js (zero DOM/WebGL calls).
 */
export function createHeartSceneRig(): HeartSceneRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060b14);

  const rootGroup = new THREE.Group();
  rootGroup.name = "heart_studio_root";
  scene.add(rootGroup);

  // Subtle diagnostic lighting
  const ambLight = new THREE.AmbientLight(0xdbeafe, 0.72);
  scene.add(ambLight);
  const keyLight = new THREE.DirectionalLight(0xfff1f2, 1.55);
  keyLight.position.set(3.5, 5.2, 6.0);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.75);
  fillLight.position.set(-5.0, 2.2, 2.5);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xfb7185, 0.65);
  rimLight.position.set(0.5, 3.8, -5.5);
  scene.add(rimLight);

  // Faint circular base reference plinth
  const plinth = new THREE.Mesh(
    new THREE.RingGeometry(2.0, 2.04, 64),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    })
  );
  plinth.rotation.x = -Math.PI / 2;
  plinth.position.y = -2.15;
  rootGroup.add(plinth);

  const heartBody = new THREE.Group();
  heartBody.name = "heart_body";
  rootGroup.add(heartBody);

  const pickables: PickableEntry[] = [];
  const registerPickable = (
    id: string,
    mesh: THREE.Object3D,
    material: THREE.MeshStandardMaterial
  ) => {
    mesh.userData.structureId = id;
    pickables.push({
      id,
      mesh,
      material,
      baseEmissive: material.emissiveIntensity,
      baseEmissiveColor: material.emissive.clone(),
    });
  };

  // ── 1. POSTERIOR MYOCARDIUM SHELL (thick left wall, thinner right wall) ────
  const cutawayGroup = new THREE.Group();
  cutawayGroup.name = "cutaway_wall";
  heartBody.add(cutawayGroup);

  const myocardiumMat = new THREE.MeshStandardMaterial({
    color: 0x8f1d32,
    roughness: 0.52,
    metalness: 0.08,
    emissive: new THREE.Color(0x3b0712),
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  });

  // Posterior outer epicardial shell carved open toward +Z
  const outerShellGeom = new THREE.SphereGeometry(1.52, 40, 32, Math.PI * 0.92, Math.PI * 1.16);
  const outerShell = new THREE.Mesh(outerShellGeom, myocardiumMat);
  outerShell.scale.set(1.06, 1.18, 0.78);
  outerShell.position.set(0.05, -0.05, -0.08);
  outerShell.rotation.z = -0.14;
  outerShell.userData.structureId = "left_ventricle";
  cutawayGroup.add(outerShell);

  // Sculpted apex cone tilted toward anatomical left (+X, -Y)
  const apexMat = myocardiumMat.clone();
  const apexGeom = new THREE.ConeGeometry(1.05, 1.38, 28, 1, true, Math.PI * 0.9, Math.PI * 1.2);
  const apexShell = new THREE.Mesh(apexGeom, apexMat);
  apexShell.rotation.x = Math.PI;
  apexShell.rotation.z = 0.24;
  apexShell.scale.set(1.12, 1.0, 0.72);
  apexShell.position.set(0.24, -1.16, -0.1);
  apexShell.userData.structureId = "left_ventricle";
  cutawayGroup.add(apexShell);

  // Translucent anterior cutaway window showing outline of intact heart
  const frontGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbe123c,
    roughness: 0.28,
    metalness: 0.05,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const frontShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 32, 24, -Math.PI * 0.08, Math.PI * 1.16),
    frontGlassMat
  );
  frontShell.scale.set(1.06, 1.18, 0.74);
  frontShell.position.set(0.05, -0.05, 0.02);
  frontShell.rotation.z = -0.14;
  cutawayGroup.add(frontShell);

  // ── 2. FOUR INTERIOR CHAMBERS (RA, RV, LA, LV) ─────────────────────────────
  const raMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.44,
    metalness: 0.08,
    emissive: new THREE.Color(0x1d4ed8),
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.82,
  });
  const raMesh = new THREE.Mesh(new THREE.SphereGeometry(0.64, 24, 20), raMat);
  raMesh.name = "chamber_right_atrium";
  raMesh.scale.set(1.0, 1.04, 0.76);
  raMesh.position.set(-0.9, 0.78, 0.02);
  heartBody.add(raMesh);
  registerPickable("right_atrium", raMesh, raMat);

  const rvMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.46,
    metalness: 0.08,
    emissive: new THREE.Color(0x1e40af),
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.85,
  });
  const rvMesh = new THREE.Mesh(new THREE.SphereGeometry(0.68, 24, 20), rvMat);
  rvMesh.name = "chamber_right_ventricle";
  rvMesh.scale.set(0.95, 1.32, 0.72);
  rvMesh.position.set(-0.56, -0.58, 0.14);
  rvMesh.rotation.z = 0.18;
  heartBody.add(rvMesh);
  registerPickable("right_ventricle", rvMesh, rvMat);

  const laMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.42,
    metalness: 0.08,
    emissive: new THREE.Color(0xbe123c),
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.82,
  });
  const laMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 20), laMat);
  laMesh.name = "chamber_left_atrium";
  laMesh.scale.set(1.06, 0.96, 0.74);
  laMesh.position.set(0.84, 0.8, -0.14);
  heartBody.add(laMesh);
  registerPickable("left_atrium", laMesh, laMat);

  const lvMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.42,
    metalness: 0.1,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.9,
  });
  const lvMesh = new THREE.Mesh(new THREE.SphereGeometry(0.72, 26, 22), lvMat);
  lvMesh.name = "chamber_left_ventricle";
  lvMesh.scale.set(0.92, 1.44, 0.78);
  lvMesh.position.set(0.62, -0.66, 0.05);
  lvMesh.rotation.z = 0.24;
  heartBody.add(lvMesh);
  registerPickable("left_ventricle", lvMesh, lvMat);

  // Thick LV outer muscular cuff (visually contrasts LV wall thickness vs RV)
  const lvWallMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.56,
    metalness: 0.06,
    emissive: new THREE.Color(0x450a0a),
    emissiveIntensity: 0.28,
  });
  const lvCuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.16, 12, 28, Math.PI * 1.1),
    lvWallMat
  );
  lvCuff.position.set(0.64, -0.65, 0.22);
  lvCuff.rotation.z = -Math.PI * 0.48;
  lvCuff.scale.set(0.88, 1.32, 0.65);
  cutawayGroup.add(lvCuff);
  registerPickable("left_ventricle", lvCuff, lvWallMat);

  // ── 3. INTERVENTRICULAR SEPTUM ─────────────────────────────────────────────
  const septumMat = new THREE.MeshStandardMaterial({
    color: 0x9f1239,
    roughness: 0.48,
    metalness: 0.06,
    emissive: new THREE.Color(0x4c0519),
    emissiveIntensity: 0.26,
  });
  const septumMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.145, 1.45, 10, 16),
    septumMat
  );
  septumMesh.name = "interventricular_septum";
  septumMesh.position.set(0.02, -0.58, 0.22);
  septumMesh.rotation.z = 0.18;
  septumMesh.scale.set(1.0, 1.0, 2.2);
  heartBody.add(septumMesh);
  registerPickable("interventricular_septum", septumMesh, septumMat);

  // ── 4. GREAT VESSELS ───────────────────────────────────────────────────────
  const aortaMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.36,
    metalness: 0.1,
    emissive: new THREE.Color(0x991b1b),
    emissiveIntensity: 0.24,
  });
  const aortaTube = makeTube(
    [
      [0.2, 0.5, 0.08],
      [0.14, 1.38, 0.05],
      [0.02, 2.08, -0.08],
      [0.52, 2.15, -0.35],
      [0.62, 1.15, -0.82],
      [0.42, -0.65, -0.92],
    ],
    0.27,
    40,
    18,
    aortaMat
  );
  aortaTube.mesh.name = "vessel_aorta";
  heartBody.add(aortaTube.mesh);
  registerPickable("aorta", aortaTube.mesh, aortaMat);

  // 3 superior aortic arch branches (brachiocephalic, L common carotid, L subclavian)
  const archBranchSpecs: [number, number, number][] = [
    [-0.12, 2.08, -0.08],
    [0.14, 2.14, -0.18],
    [0.36, 2.1, -0.28],
  ];
  for (let i = 0; i < archBranchSpecs.length; i++) {
    const [bx, by, bz] = archBranchSpecs[i]!;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.65, 14), aortaMat);
    br.position.set(bx, by + 0.28, bz);
    br.rotation.z = (i - 1) * -0.12;
    heartBody.add(br);
    registerPickable("aorta", br, aortaMat);
  }

  // Pulmonary trunk + bifurcation
  const pulmArtMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.38,
    metalness: 0.1,
    emissive: new THREE.Color(0x1e3a8a),
    emissiveIntensity: 0.24,
  });
  const pulmTrunk = makeTube(
    [
      [-0.36, 0.42, 0.44],
      [-0.34, 1.18, 0.46],
      [-0.15, 1.56, 0.18],
    ],
    0.24,
    24,
    16,
    pulmArtMat
  );
  pulmTrunk.mesh.name = "vessel_pulmonary_trunk";
  heartBody.add(pulmTrunk.mesh);
  registerPickable("pulmonary_trunk", pulmTrunk.mesh, pulmArtMat);

  const lpa = makeTube(
    [
      [-0.15, 1.56, 0.18],
      [0.65, 1.58, -0.06],
      [1.42, 1.5, -0.22],
    ],
    0.16,
    16,
    14,
    pulmArtMat
  );
  heartBody.add(lpa.mesh);
  registerPickable("pulmonary_trunk", lpa.mesh, pulmArtMat);

  const rpa = makeTube(
    [
      [-0.15, 1.56, 0.18],
      [-0.9, 1.52, -0.08],
      [-1.48, 1.46, -0.24],
    ],
    0.16,
    16,
    14,
    pulmArtMat
  );
  heartBody.add(rpa.mesh);
  registerPickable("pulmonary_trunk", rpa.mesh, pulmArtMat);

  // SVC & IVC
  const vcMat = new THREE.MeshStandardMaterial({
    color: 0x1e40af,
    roughness: 0.42,
    metalness: 0.08,
    emissive: new THREE.Color(0x172554),
    emissiveIntensity: 0.26,
  });
  const svcMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.25, 18), vcMat);
  svcMesh.name = "vessel_svc";
  svcMesh.position.set(-1.02, 1.72, -0.04);
  heartBody.add(svcMesh);
  registerPickable("svc", svcMesh, vcMat);

  const ivcMat = vcMat.clone();
  const ivcMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1.15, 18), ivcMat);
  ivcMesh.name = "vessel_ivc";
  ivcMesh.position.set(-1.04, -0.78, -0.38);
  ivcMesh.rotation.z = -0.1;
  heartBody.add(ivcMesh);
  registerPickable("ivc", ivcMesh, ivcMat);

  // 4 Pulmonary Veins entering LA
  const pvMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.4,
    metalness: 0.08,
    emissive: new THREE.Color(0x9f1239),
    emissiveIntensity: 0.22,
  });
  const pvSpecs: [[number, number, number], [number, number, number]][] = [
    [[0.88, 0.96, -0.45], [1.72, 1.05, -0.58]],
    [[0.88, 0.68, -0.48], [1.68, 0.64, -0.62]],
    [[0.55, 0.94, -0.56], [-0.25, 1.0, -0.72]],
    [[0.55, 0.66, -0.58], [-0.2, 0.64, -0.74]],
  ];
  for (const [a, b] of pvSpecs) {
    const pv = makeTube([a, b], 0.115, 10, 12, pvMat);
    heartBody.add(pv.mesh);
    registerPickable("pulmonary_veins", pv.mesh, pvMat);
  }

  // ── 5. CORONARY ARTERIES ───────────────────────────────────────────────────
  const ladMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.34,
    metalness: 0.12,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.28,
  });
  const lad = makeTube(
    [
      [0.34, 0.72, 0.42],
      [0.24, 0.28, 0.7],
      [0.14, -0.25, 0.84],
      [0.22, -0.82, 0.78],
      [0.38, -1.28, 0.56],
    ],
    0.048,
    24,
    10,
    ladMat
  );
  lad.mesh.name = "coronary_lad";
  heartBody.add(lad.mesh);
  registerPickable("lad_coronary", lad.mesh, ladMat);

  const rcaMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.34,
    metalness: 0.12,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.24,
  });
  const rca = makeTube(
    [
      [-0.08, 0.66, 0.48],
      [-0.55, 0.42, 0.68],
      [-0.96, 0.18, 0.62],
      [-1.08, -0.28, 0.38],
      [-0.86, -0.68, 0.08],
    ],
    0.045,
    24,
    10,
    rcaMat
  );
  rca.mesh.name = "coronary_rca";
  heartBody.add(rca.mesh);
  registerPickable("rca_coronary", rca.mesh, rcaMat);

  // ── 6. FOUR ANIMATED HINGED VALVES ─────────────────────────────────────────
  const valvesGroup = new THREE.Group();
  valvesGroup.name = "heart_valves";
  heartBody.add(valvesGroup);

  const tricuspidRig = createValveRig(
    "tricuspid_valve",
    [-0.72, 0.16, 0.2],
    [0.16, 0.1, 0.08],
    0.34,
    3,
    0x60a5fa,
    0xbfdbfe,
    1,
    1.15
  );
  const mitralRig = createValveRig(
    "mitral_valve",
    [0.68, 0.18, 0.05],
    [0.15, -0.1, -0.06],
    0.32,
    2,
    0xf43f5e,
    0xfecdd3,
    1,
    1.18
  );
  const pulmonaryRig = createValveRig(
    "pulmonary_valve",
    [-0.36, 0.56, 0.45],
    [0.18, 0.0, 0.0],
    0.23,
    3,
    0x38bdf8,
    0xe0f2fe,
    -1,
    1.12
  );
  const aorticRig = createValveRig(
    "aortic_valve",
    [0.19, 0.55, 0.14],
    [0.12, 0.0, 0.0],
    0.24,
    3,
    0xfb923c,
    0xffedd5,
    -1,
    1.15
  );

  const valveRigs: Record<keyof HeartValveState, ValveRig> = {
    tricuspid: tricuspidRig,
    mitral: mitralRig,
    pulmonary: pulmonaryRig,
    aortic: aorticRig,
  };

  for (const rig of Object.values(valveRigs)) {
    valvesGroup.add(rig.group);
    registerPickable(rig.id, rig.group, rig.ringMaterial);
  }

  // ── 7. CONDUCTION SYSTEM (SA -> AV -> His -> Purkinje) ─────────────────────
  const conductionGroup = new THREE.Group();
  conductionGroup.name = "conduction_system";
  heartBody.add(conductionGroup);

  const saMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: new THREE.Color(0xfacc15),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const saNode = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), saMat);
  saNode.name = "conduction_sa_node";
  saNode.position.set(-1.02, 1.08, 0.42);
  conductionGroup.add(saNode);
  registerPickable("sa_node", saNode, saMat);

  const avMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: new THREE.Color(0xfde047),
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  const avNode = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 14), avMat);
  avNode.name = "conduction_av_node";
  avNode.position.set(-0.34, 0.34, 0.48);
  conductionGroup.add(avNode);
  registerPickable("av_node", avNode, avMat);

  const tractMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: new THREE.Color(0xfacc15),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const internodalPaths = [
    [
      [-1.02, 1.08, 0.42],
      [-0.78, 0.85, 0.56],
      [-0.34, 0.34, 0.48],
    ],
    [
      [-1.02, 1.08, 0.42],
      [-0.32, 0.92, 0.48],
      [0.42, 0.86, 0.32],
    ],
  ] as [number, number, number][][];
  for (const pts of internodalPaths) {
    const t = makeTube(pts, 0.026, 16, 8, tractMat);
    conductionGroup.add(t.mesh);
  }

  const hisMat = new THREE.MeshStandardMaterial({
    color: 0xbef264,
    emissive: new THREE.Color(0xa3e635),
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const hisTube = makeTube(
    [
      [-0.34, 0.34, 0.48],
      [-0.08, 0.14, 0.5],
      [0.04, -0.35, 0.52],
      [0.2, -0.92, 0.5],
    ],
    0.036,
    18,
    8,
    hisMat
  );
  hisTube.mesh.name = "conduction_his";
  conductionGroup.add(hisTube.mesh);
  registerPickable("bundle_of_his", hisTube.mesh, hisMat);

  const purkinjeMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 0.5,
    roughness: 0.28,
  });
  const purkinjeCurves: [number, number, number][][] = [
    [
      [0.2, -0.92, 0.5],
      [0.64, -1.16, 0.46],
      [1.06, -0.78, 0.4],
      [1.14, -0.25, 0.32],
    ],
    [
      [0.14, -0.82, 0.52],
      [-0.28, -1.04, 0.48],
      [-0.78, -0.74, 0.42],
      [-0.92, -0.22, 0.38],
    ],
  ];
  for (const pts of purkinjeCurves) {
    const pt = makeTube(pts, 0.025, 20, 8, purkinjeMat);
    conductionGroup.add(pt.mesh);
    registerPickable("purkinje_fibers", pt.mesh, purkinjeMat);
  }

  // Animated electrical pulse beads traveling SA -> AV -> His -> Purkinje
  const pulseCurves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.02, 1.08, 0.44),
      new THREE.Vector3(-0.78, 0.85, 0.58),
      new THREE.Vector3(-0.34, 0.34, 0.5),
      new THREE.Vector3(-0.08, 0.14, 0.52),
      new THREE.Vector3(0.18, -0.88, 0.52),
      new THREE.Vector3(0.68, -1.14, 0.48),
      new THREE.Vector3(1.12, -0.32, 0.35),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.02, 1.08, 0.44),
      new THREE.Vector3(-0.78, 0.85, 0.58),
      new THREE.Vector3(-0.34, 0.34, 0.5),
      new THREE.Vector3(-0.06, 0.08, 0.52),
      new THREE.Vector3(0.12, -0.84, 0.52),
      new THREE.Vector3(-0.32, -1.04, 0.5),
      new THREE.Vector3(-0.88, -0.28, 0.4),
    ]),
  ];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const sparks = pulseCurves.map(() => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), sparkMat);
    conductionGroup.add(s);
    return s;
  });

  // ── 8. BLOOD-FLOW STREAMLINE PARTICLES ─────────────────────────────────────
  const flowGroup = new THREE.Group();
  flowGroup.name = "blood_flow_particles";
  heartBody.add(flowGroup);

  const particleTracks: ParticleTrack[] = [];
  const deoxyMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  const oxyMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const regurgMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });

  const makeTrack = (
    pts: [number, number, number][],
    count: number,
    mat: THREE.MeshBasicMaterial,
    radius: number,
    speedBase: number,
    kind: ParticleTrack["kind"]
  ) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const grp = new THREE.Group();
    const meshes: THREE.Mesh[] = [];
    const offsets: number[] = [];
    const geom = new THREE.SphereGeometry(radius, 8, 8);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geom, mat);
      grp.add(m);
      meshes.push(m);
      offsets.push(i / count);
    }
    flowGroup.add(grp);
    particleTracks.push({ curve, meshes, offsets, speedBase, group: grp, kind });
  };

  // Deoxygenated right-heart loop (cobalt)
  makeTrack(
    [
      [-1.02, 2.25, -0.02],
      [-0.95, 1.0, 0.25],
      [-0.72, 0.22, 0.34],
      [-0.58, -0.68, 0.36],
      [-0.4, -0.18, 0.48],
      [-0.35, 0.72, 0.52],
      [-0.18, 1.56, 0.2],
      [-1.4, 1.48, -0.2],
    ],
    18,
    deoxyMat,
    0.056,
    0.42,
    "deoxy"
  );

  makeTrack(
    [
      [-1.04, -1.25, -0.34],
      [-0.95, 0.65, 0.18],
      [-0.7, 0.16, 0.3],
      [-0.52, -0.58, 0.38],
      [-0.36, 0.6, 0.52],
      [-0.12, 1.56, 0.2],
      [1.32, 1.5, -0.2],
    ],
    14,
    deoxyMat,
    0.052,
    0.38,
    "deoxy"
  );

  // Oxygenated left-heart loop (crimson)
  makeTrack(
    [
      [1.65, 0.95, -0.45],
      [0.86, 0.82, 0.12],
      [0.68, 0.2, 0.28],
      [0.62, -0.78, 0.32],
      [0.32, -0.1, 0.3],
      [0.2, 0.72, 0.26],
      [0.08, 2.04, -0.04],
      [0.54, 2.0, -0.36],
      [0.58, 0.65, -0.82],
    ],
    20,
    oxyMat,
    0.058,
    0.45,
    "oxy"
  );

  // Mitral regurgitation retrograde jet (shown only during MR systolic leak!)
  makeTrack(
    [
      [0.62, -0.55, 0.3],
      [0.68, 0.16, 0.28],
      [0.84, 0.78, 0.12],
      [0.98, 1.0, -0.05],
    ],
    8,
    regurgMat,
    0.052,
    0.95,
    "regurg"
  );

  let flowClock = 0;

  const applySample = (
    sample: CardiacSample,
    layers: HeartLayerVisibility,
    selectedId: string | null,
    dtSec = 0.016,
    presetId: HeartPresetId = "normal_sinus"
  ) => {
    const dt = clamp(dtSec, 0, 0.1);
    const preset = getHeartPresetById(presetId);

    // Layer visibility toggles
    cutawayGroup.visible = layers.cutawayWall;
    valvesGroup.visible = layers.valves;
    flowGroup.visible = layers.bloodFlow;
    conductionGroup.visible = layers.conduction;

    // Myocardium wall contraction synced to LV volume tension (0=relaxed EDV, 1=contracted ESV)
    const vScale = 1 - sample.myocardiumTension * 0.13;
    const aScale = 1 - sample.atrialTension * 0.11;
    lvMesh.scale.set(0.92 * vScale, 1.44 * (1 - sample.myocardiumTension * 0.09), 0.78 * vScale);
    rvMesh.scale.set(0.95 * (1 - sample.myocardiumTension * 0.1), 1.32 * (1 - sample.myocardiumTension * 0.08), 0.72 * vScale);
    raMesh.scale.set(1.0 * aScale, 1.04 * aScale, 0.76 * aScale);
    laMesh.scale.set(1.06 * aScale, 0.96 * aScale, 0.74 * aScale);
    heartBody.scale.set(
      1 - sample.myocardiumTension * 0.032,
      1 - sample.myocardiumTension * 0.028,
      1 - sample.myocardiumTension * 0.022
    );

    // Animate 4 hinged valve leaflets
    const valveKeys: (keyof HeartValveState)[] = [
      "tricuspid",
      "mitral",
      "pulmonary",
      "aortic",
    ];
    for (const key of valveKeys) {
      const rig = valveRigs[key];
      const targetOpen = clamp(sample.valves[key], 0, 1);
      rig.currentOpen = targetOpen;
      for (const pivot of rig.pivots) {
        pivot.rotation.x = rig.openSign * targetOpen * rig.maxSwingRad;
      }
      // Subtle glow flash around S1/S2 closures
      const isAV = key === "tricuspid" || key === "mitral";
      const glow = isAV ? sample.s1Intensity : sample.s2Intensity;
      rig.ringMaterial.emissiveIntensity = 0.16 + glow * 0.85;
    }

    // Electrical conduction wave glow (SA -> AV -> His -> Purkinje)
    const cp = clamp(sample.conductionProgress, 0, 1);
    const saGlow = preset.isAFib
      ? 0.3 + 0.55 * Math.abs(Math.sin(sample.phase * Math.PI * 36))
      : cp > 0 && cp < 0.25
        ? 1.4
        : 0.45;
    const avGlow = cp >= 0.24 && cp < 0.58 ? 1.5 : 0.38;
    const hisGlow = cp >= 0.52 && cp < 0.85 ? 1.45 : 0.34;
    const purkGlow = cp >= 0.72 && cp <= 1.0 ? 1.6 : 0.32;
    saMat.emissiveIntensity = saGlow;
    avMat.emissiveIntensity = avGlow;
    hisMat.emissiveIntensity = hisGlow;
    purkinjeMat.emissiveIntensity = purkGlow;

    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i]!;
      const curve = pulseCurves[i]!;
      const active = cp > 0.01 && cp < 0.99;
      spark.visible = active && !preset.isAFib;
      if (spark.visible) {
        const pt = curve.getPointAt(clamp(cp, 0, 0.999));
        spark.position.copy(pt);
        const pulseScale = 0.85 + 0.45 * Math.sin(cp * Math.PI);
        spark.scale.setScalar(pulseScale);
      }
    }

    // Advance blood-flow streamline particles
    flowClock = (flowClock + dt * sample.flowSpeedFactor) % 1000;
    const showRegurg = preset.mitralSystolicLeak > 0 && sample.phase >= 0.14 && sample.phase < 0.47;
    for (const track of particleTracks) {
      if (track.kind === "regurg") {
        track.group.visible = layers.bloodFlow && showRegurg;
      } else {
        track.group.visible = layers.bloodFlow;
      }
      if (!track.group.visible) continue;
      for (let i = 0; i < track.meshes.length; i++) {
        const m = track.meshes[i]!;
        const t = (track.offsets[i]! + flowClock * track.speedBase) % 1;
        const pos = track.curve.getPointAt(clamp(t, 0, 0.999));
        m.position.copy(pos);
      }
    }

    // Selection highlight
    for (const entry of pickables) {
      const isSelected = selectedId !== null && entry.id === selectedId;
      if (isSelected) {
        entry.material.emissive.setHex(0x38bdf8);
        entry.material.emissiveIntensity = Math.max(entry.baseEmissive, 0.85);
      } else if (
        entry.id !== "sa_node" &&
        entry.id !== "av_node" &&
        entry.id !== "bundle_of_his" &&
        entry.id !== "purkinje_fibers" &&
        !entry.id.endsWith("_valve")
      ) {
        entry.material.emissive.copy(entry.baseEmissiveColor);
        entry.material.emissiveIntensity = entry.baseEmissive;
      }
    }
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materials.add(m));
        } else {
          materials.add(obj.material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    scene,
    rootGroup,
    heartBody,
    cutawayGroup,
    valvesGroup,
    flowGroup,
    conductionGroup,
    pickables,
    valveRigs,
    particleTracks,
    applySample,
    dispose,
  };
}

/** The camera presets fit a free space of this shape; a narrower one stands further back. */
const FRAMED_ASPECT = 0.9;
/** A little air round the presets that fill their view to the edge. */
const PRESET_AIR = 1.07;

/**
 * Browser WebGL stage controller managing renderer, OrbitControls, raycasting, and resize.
 */
export class HeartStage {
  private readonly container: HTMLElement;
  private readonly callbacks: HeartStageCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly rig: HeartSceneRig;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly resizeObserver: ResizeObserver;
  private flight: {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    elapsed: number;
    duration: number;
  } | null = null;
  /** The preset the camera is at or flying to; null once it goes to a single structure instead. */
  private presetId: HeartCameraPresetId | null = HEART_CAMERA_PRESETS[0]!.id;
  /** The part of the canvas no panel covers. */
  private freeRect: Rect | null = null;
  private downPos: { x: number; y: number } | null = null;
  private disposed = false;
  private contextLost = false;
  private lastRenderW = 0;
  private lastRenderH = 0;
  private lastRenderDpr = 0;

  constructor(container: HTMLElement, callbacks: HeartStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.rig = createHeartSceneRig();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 60);
    const initial = this.presetView(HEART_CAMERA_PRESETS[0]!.id);
    this.camera.position.copy(initial.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.lastRenderW = width;
    this.lastRenderH = height;
    this.lastRenderDpr = dpr;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.display = "block";
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 48.0;
    this.controls.target.copy(initial.target);
    this.controls.update();
    this.controls.addEventListener("start", this.handleControlStart);

    this.renderer.domElement.addEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.handlePointerUp);
    this.renderer.domElement.addEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.addEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.addEventListener("webglcontextlost", this.handleContextLost);
    this.renderer.domElement.addEventListener("webglcontextrestored", this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    // Paint initial frame immediately
    const initialSample = sampleCardiacCycle(0.08, "normal_sinus");
    this.rig.applySample(
      initialSample,
      { cutawayWall: true, bloodFlow: true, conduction: true, valves: true },
      null,
      0.016,
      "normal_sinus"
    );
    this.renderer.render(this.rig.scene, this.camera);
  }

  private resize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (width === this.lastRenderW && height === this.lastRenderH && dpr === this.lastRenderDpr) return;
    this.lastRenderW = width;
    this.lastRenderH = height;
    this.lastRenderDpr = dpr;
    this.frame();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.draw(); // setSize wipes the canvas: draw now, or a drag shows a blank frame at every step
  }

  /** Tell the view which part of it the panels leave free. Null means all of it. */
  public setFreeRect(rect: Rect | null) {
    if (this.disposed || sameRect(rect, this.freeRect)) return;
    this.freeRect = rect && { ...rect };
    this.frame();
    this.draw();
  }

  /** Fit the camera to the free space. A preset the user has not moved also stands as far back as the new shape needs. */
  private frame() {
    const before = this.presetId && this.presetView(this.presetId);
    const untouched =
      before &&
      (this.flight ||
        (this.camera.position.distanceTo(before.position) < 1e-3 &&
          this.controls.target.distanceTo(before.target) < 1e-3));
    applyFrame(this.camera, frameView({ w: this.lastRenderW, h: this.lastRenderH }, this.freeRect));
    if (!this.presetId || !untouched) return;
    const { position, target } = this.presetView(this.presetId);
    if (this.flight) {
      this.flight.toPos.copy(position);
      return;
    }
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.controls.update();
  }

  /** Where a preset puts the camera, for the present shape of the free space. */
  private presetView(id: HeartCameraPresetId) {
    const preset = getHeartCameraPresetById(id);
    const target = new THREE.Vector3(...preset.target);
    const back = PRESET_AIR * stepBack(FRAMED_ASPECT, this.camera.aspect);
    const position = new THREE.Vector3(...preset.position).sub(target).multiplyScalar(back).add(target);
    return { position, target };
  }

  private draw() {
    if (!this.contextLost) this.renderer.render(this.rig.scene, this.camera);
  }

  private findStructureId(obj: THREE.Object3D | null): string | null {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      const id = curr.userData?.structureId;
      if (typeof id === "string" && id.length > 0) return id;
      curr = curr.parent;
    }
    return null;
  }

  private pickAtEvent(e: PointerEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.rig.heartBody.children, true);
    for (const hit of hits) {
      if (!isShownInScene(hit.object)) continue;
      const sid = this.findStructureId(hit.object);
      if (sid) return sid;
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.downPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.downPos) return;
    const dx = e.clientX - this.downPos.x;
    const dy = e.clientY - this.downPos.y;
    this.downPos = null;
    if (dx * dx + dy * dy > 36) return; // drag orbit, not click
    const sid = this.pickAtEvent(e);
    this.callbacks.onSelect(sid);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.callbacks.onHover) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const sid = this.pickAtEvent(e);
    if (!sid) {
      this.callbacks.onHover(null);
      return;
    }
    this.callbacks.onHover({
      id: sid,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  private handlePointerLeave = () => {
    this.downPos = null;
    this.callbacks.onHover?.(null);
  };

  /** The user took hold of the view: a camera flight must not pull against them. */
  private handleControlStart = () => {
    this.flight = null;
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.callbacks.onContextLost?.(false);
    if (!this.disposed) this.draw();
  };

  public setCameraPreset(id: HeartCameraPresetId) {
    this.presetId = id;
    const { position, target } = this.presetView(id);
    this.flight = {
      fromPos: this.camera.position.clone(),
      toPos: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      elapsed: 0,
      duration: 0.55,
    };
  }

  public focusPosition(pos: [number, number, number]) {
    const target = new THREE.Vector3(...pos);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const destPos = target.clone().addScaledVector(dir, 4.4);
    this.presetId = null;
    this.flight = {
      fromPos: this.camera.position.clone(),
      toPos: destPos,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      elapsed: 0,
      duration: 0.55,
    };
  }

  public resetView() {
    this.setCameraPreset("anterior_cutaway");
  }

  public renderFrame(
    sample: CardiacSample,
    layers: HeartLayerVisibility,
    selectedId: string | null,
    dtSec: number,
    presetId: HeartPresetId
  ) {
    if (this.disposed) return;

    if (this.flight) {
      this.flight.elapsed += Math.min(dtSec, 0.08);
      const t = clamp(this.flight.elapsed / this.flight.duration, 0, 1);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.flight.fromPos, this.flight.toPos, eased);
      this.controls.target.lerpVectors(this.flight.fromTarget, this.flight.toTarget, eased);
      if (t >= 1) this.flight = null;
    }

    this.controls.update();
    this.rig.applySample(sample, layers, selectedId, dtSec, presetId);
    this.draw();
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener("pointerdown", this.handlePointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.handlePointerUp);
    this.renderer.domElement.removeEventListener("pointermove", this.handlePointerMove);
    this.renderer.domElement.removeEventListener("pointerleave", this.handlePointerLeave);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.handleContextLost);
    this.renderer.domElement.removeEventListener("webglcontextrestored", this.handleContextRestored);
    this.controls.removeEventListener("start", this.handleControlStart);
    this.controls.dispose();
    this.rig.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
