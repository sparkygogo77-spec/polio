/**
 * Interactive 3D Adult Human Anatomy Stage (Three.js).
 *
 * Supports 330+ anatomical structures across all 11 standard adult human systems,
 * diagnostic Radiographic X-Ray shading, 3-axis CT/MRI cross-section slicing,
 * outside-in layer peel-back dissection (0..5), synchronized cardiac/respiratory/
 * vascular/lymphatic/neural physiology, and 2-hop downstream injury cascade mode.
 *
 * Coordinate system:
 *   Y = vertical height in meters (0.00 = soles, 1.75 = crown)
 *   X = anatomical right (-X) / left (+X)
 *   Z = posterior (-Z) / anterior (+Z)
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  ADULT_BODY_SEGMENTS,
  ALL_ANATOMY_STRUCTURES,
  CAMERA_PRESETS,
  getConnectedStructures,
  getStructureBounds,
} from "./catalog.ts";
import type {
  AnatomyOrganShape,
  AnatomyPhysiologyState,
  AnatomySliceState,
  AnatomyStructure,
  AnatomySystem,
  AnatomyViewMode,
  BodySegmentSpec,
  BodyShellMode,
  CameraPresetId,
} from "./types.ts";
import {
  SliceIndicatorRig,
  SYSTEM_XRAY_PROFILES,
  VIEW_MODE_THEMES,
  createRadiographStructureMaterial,
  createXrayBodyShellMaterial,
  type XraySystemProfile,
} from "./xrayMaterials.ts";

export interface AnatomyStageCallbacks {
  onSelect: (id: string | null) => void;
  onHover: (
    info: {
      id: string;
      name: string;
      system: AnatomySystem;
      x: number;
      y: number;
    } | null
  ) => void;
  onContextLost?: (lost: boolean) => void;
}

type HighlightTier =
  | "normal"
  | "selected"
  | "connected"
  | "hovered"
  | "dimmed"
  | "injury_root"
  | "injury_hop1"
  | "injury_hop2";

interface PathwayVisual {
  structure: AnatomyStructure;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3 | null;
  curveLength: number;
  baseColor: THREE.Color;
  xrayCoreBase: THREE.Color;
  xrayRimBase: THREE.Color;
  profile: XraySystemProfile;
  mainMeshes: THREE.Mesh[];
  mainMaterial: THREE.MeshStandardMaterial;
  xrayMaterial: THREE.ShaderMaterial;
  haloMesh: THREE.Mesh | null;
  haloMaterial: THREE.MeshBasicMaterial | null;
  hitObjects: THREE.Object3D[];
  hitMaterial: THREE.MeshBasicMaterial | null;
  isOrgan: boolean;
  isBoneLandmark: boolean;
  isBreathingLung: boolean;
  isBreathingDiaphragm: boolean;
  isBreathingRib: boolean;
  organKind: AnatomyOrganShape["kind"] | null;
  effectiveLayerDepth: number;
  basePosition: THREE.Vector3;
  baseScale: THREE.Vector3;
  peelAlpha: number;
  isPeeledOut: boolean;
  currentTier: HighlightTier;
  currentOpacity: number;
  targetOpacity: number;
  currentEmissive: number;
  targetEmissive: number;
  currentHaloOpacity: number;
  targetHaloOpacity: number;
}

interface PulseSlot {
  visual: PathwayVisual;
  t: number;
  speed: number;
  dir: number;
  scale: number;
  color: THREE.Color;
  isFocus: boolean;
  phase: number;
}

interface CameraFlight {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
}

const MAX_PULSE_INSTANCES = 960;
const CLICK_DRAG_THRESHOLD_PX = 6;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

const INJURY_ROOT_COLOR = new THREE.Color(0xff2d1f);
const INJURY_ROOT_FLASH = new THREE.Color(0xff7833);
const INJURY_HOP1_COLOR = new THREE.Color(0xff7b24);
const INJURY_HOP2_COLOR = new THREE.Color(0xfbbf24);
const WHITE_COLOR = new THREE.Color(0xffffff);
const CT_BONE_COLOR = new THREE.Color(0xf4f8fc);
const PEEL_BONE_COLOR = new THREE.Color(0xede6d6);
const TEMP_COLOR = new THREE.Color();

const SYSTEM_PULSE_COLORS: Record<AnatomySystem, number> = {
  integumentary: 0xfde68a,
  muscular: 0xfca5a5,
  skeletal: 0xe0f2fe,
  arterial: 0xff9eb2,
  venous: 0x7dd3fc,
  pulmonary: 0xe879f9,
  organ: 0xffffff,
  lymphatic: 0xa3e635,
  cns: 0xfef08a,
  peripheral: 0xfde047,
  autonomic: 0x5eead4,
};

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function smoothstep01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Physiological lub-dub cardiac systolic wave in [0, 1] for a given phase in [0, 1).
 * Main ventricular systole peak near 0.14, secondary dicrotic notch bump near 0.34.
 */
function systolicWave(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  const s1 = Math.exp(-Math.pow((p - 0.14) / 0.055, 2));
  const s2 = 0.42 * Math.exp(-Math.pow((p - 0.34) / 0.048, 2));
  return clamp(s1 + s2, 0, 1);
}

/**
 * Physiological respiratory wave in [0, 1] for a given phase in [0, 1).
 * Inspiration occupies ~42% of the cycle; passive elastic recoil expiration occupies ~58%.
 */
function respiratoryWave(phase: number): number {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.42) {
    return 0.5 - 0.5 * Math.cos((p / 0.42) * Math.PI);
  }
  return 0.5 + 0.5 * Math.cos(((p - 0.42) / 0.58) * Math.PI);
}

/**
 * Resolve effective peel-back layer depth (0..5) with clean system defaults
 * when a structure omits `layerDepth`.
 */
function resolveLayerDepth(structure: AnatomyStructure): number {
  if (typeof structure.layerDepth === "number") {
    return structure.layerDepth;
  }
  const kind = structure.organShape?.kind;
  switch (structure.system) {
    case "integumentary":
      return 0;
    case "muscular":
      return structure.subsystem.toLowerCase().includes("deep") ? 2 : 1;
    case "skeletal":
      return 2;
    case "organ":
      if (kind === "ribcage" || kind === "spine") return 2;
      if (kind === "brain") return 5;
      return 3;
    case "pulmonary":
    case "arterial":
    case "venous":
    case "lymphatic":
      return 3;
    case "peripheral":
    case "autonomic":
      return 4;
    case "cns":
      return 5;
    default:
      return 3;
  }
}

/**
 * Merge multiple BufferGeometries (positions + normals) into one single draw-call geometry,
 * disposing all temporary source geometries immediately so zero GPU buffers leak.
 */
function mergeBufferGeometries(
  inputs: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  if (inputs.length === 0) {
    return new THREE.BufferGeometry();
  }
  if (inputs.length === 1 && inputs[0]) {
    const single = inputs[0];
    if (!single.attributes.normal) single.computeVertexNormals();
    return single;
  }

  const normalized: THREE.BufferGeometry[] = [];
  let totalVertices = 0;

  for (const raw of inputs) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (g !== raw) raw.dispose();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    if (!pos || !norm || pos.count === 0) {
      g.dispose();
      continue;
    }
    totalVertices += pos.count;
    normalized.push(g);
  }

  if (totalVertices === 0) {
    return new THREE.BufferGeometry();
  }

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  let offset = 0;

  for (const g of normalized) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    if (pos && norm) {
      for (let i = 0; i < pos.count; i++) {
        const idx = (offset + i) * 3;
        positions[idx] = pos.getX(i);
        positions[idx + 1] = pos.getY(i);
        positions[idx + 2] = pos.getZ(i);
        normals[idx] = norm.getX(i);
        normals[idx + 1] = norm.getY(i);
        normals[idx + 2] = norm.getZ(i);
      }
      offset += pos.count;
    }
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

function buildLatheProfile(
  samples: readonly (readonly [number, number])[],
  radialSegments = 24
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (const pair of samples) {
    pts.push(new THREE.Vector2(Math.max(0.001, pair[0]), pair[1]));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function orientGroupBetween(
  obj: THREE.Object3D,
  from: readonly [number, number, number],
  to: readonly [number, number, number]
): number {
  const a = new THREE.Vector3(from[0], from[1], from[2]);
  const b = new THREE.Vector3(to[0], to[1], to[2]);
  const delta = new THREE.Vector3().subVectors(b, a);
  const length = Math.max(0.001, delta.length());
  obj.position.copy(a).add(b).multiplyScalar(0.5);
  const dir = delta.clone().divideScalar(length);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir);
  obj.quaternion.copy(quat);
  return length;
}

interface ProfiledSweepOptions {
  tubularSegments: number;
  radialSegments: number;
  radiusFn: (u: number) => number;
  aspectU?: number;
  aspectV?: number;
  fluteAmp?: number;
  fluteFreq?: number;
  ringAmp?: number;
  ringFreq?: number;
  capScale?: number;
}

/**
 * Parallel-transport (Bishop-frame) variable-radius swept tube with smooth hemispherical
 * end caps and optional elliptical cross-section, myofibril striations, or haustral/tracheal rings.
 * Avoids Frenet frame twist kinks on anatomical S-curves.
 */
function buildProfiledSweepGeometry(
  curve: THREE.CatmullRomCurve3,
  opts: ProfiledSweepOptions
): THREE.BufferGeometry {
  const segs = Math.max(4, opts.tubularSegments);
  const radSegs = Math.max(6, opts.radialSegments);
  const aspectU = opts.aspectU ?? 1;
  const aspectV = opts.aspectV ?? 1;
  const fluteAmp = opts.fluteAmp ?? 0;
  const fluteFreq = opts.fluteFreq ?? 8;
  const ringAmp = opts.ringAmp ?? 0;
  const ringFreq = opts.ringFreq ?? 10;
  const capScale = opts.capScale ?? 0.65;

  const centers: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    centers.push(curve.getPointAt(u));
    const tan = curve.getTangentAt(u);
    if (tan.lengthSq() < 1e-10) {
      tan.set(0, 1, 0);
    } else {
      tan.normalize();
    }
    tangents.push(tan);
  }

  /* Initial perpendicular frame vector. */
  const t0 = tangents[0] ?? new THREE.Vector3(0, 1, 0);
  const ref = Math.abs(t0.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3().crossVectors(t0, ref).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const axis = new THREE.Vector3();
  const qRot = new THREE.Quaternion();
  for (let i = 1; i <= segs; i++) {
    const prevT = tangents[i - 1] ?? t0;
    const currT = tangents[i] ?? t0;
    const prevN = normals[i - 1] ?? n0;
    const currN = prevN.clone();
    axis.crossVectors(prevT, currT);
    const axisLen = axis.length();
    if (axisLen > 1e-5) {
      axis.divideScalar(axisLen);
      const dot = clamp(prevT.dot(currT), -1, 1);
      qRot.setFromAxisAngle(axis, Math.acos(dot));
      currN.applyQuaternion(qRot);
    }
    /* Re-orthogonalize. */
    currN.addScaledVector(currT, -currN.dot(currT)).normalize();
    const currB = new THREE.Vector3().crossVectors(currT, currN).normalize();
    normals.push(currN);
    binormals.push(currB);
  }

  /* Build ring rows: 2 extra cap rings at start & end for smooth rounded poles. */
  const ringPositions: THREE.Vector3[][] = [];
  const pushRing = (
    center: THREE.Vector3,
    nVec: THREE.Vector3,
    bVec: THREE.Vector3,
    r: number,
    u: number
  ): void => {
    const ring: THREE.Vector3[] = [];
    const ringWave = ringAmp > 0 ? 1 + ringAmp * Math.sin(u * ringFreq * Math.PI * 2) : 1;
    for (let j = 0; j < radSegs; j++) {
      const ang = (j / radSegs) * Math.PI * 2;
      const flute = fluteAmp > 0 ? 1 + fluteAmp * Math.cos(ang * fluteFreq) : 1;
      const cu = Math.cos(ang) * r * aspectU * flute * ringWave;
      const cv = Math.sin(ang) * r * aspectV * flute * ringWave;
      const p = center
        .clone()
        .addScaledVector(nVec, cu)
        .addScaledVector(bVec, cv);
      ring.push(p);
    }
    ringPositions.push(ring);
  };

  const cStart = centers[0] ?? new THREE.Vector3();
  const cEnd = centers[segs] ?? new THREE.Vector3();
  const tStart = tangents[0] ?? UP_AXIS;
  const tEnd = tangents[segs] ?? UP_AXIS;
  const nStart = normals[0] ?? new THREE.Vector3(1, 0, 0);
  const bStart = binormals[0] ?? new THREE.Vector3(0, 0, 1);
  const nEnd = normals[segs] ?? nStart;
  const bEnd = binormals[segs] ?? bStart;

  const rStart = Math.max(0.001, opts.radiusFn(0));
  const rEnd = Math.max(0.001, opts.radiusFn(1));

  /* Start dome cap. */
  pushRing(
    cStart.clone().addScaledVector(tStart, -rStart * capScale),
    nStart,
    bStart,
    rStart * 0.08,
    0
  );
  pushRing(
    cStart.clone().addScaledVector(tStart, -rStart * capScale * 0.55),
    nStart,
    bStart,
    rStart * 0.72,
    0
  );

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const c = centers[i] ?? cStart;
    const n = normals[i] ?? nStart;
    const b = binormals[i] ?? bStart;
    pushRing(c, n, b, Math.max(0.001, opts.radiusFn(u)), u);
  }

  /* End dome cap. */
  pushRing(
    cEnd.clone().addScaledVector(tEnd, rEnd * capScale * 0.55),
    nEnd,
    bEnd,
    rEnd * 0.72,
    1
  );
  pushRing(
    cEnd.clone().addScaledVector(tEnd, rEnd * capScale),
    nEnd,
    bEnd,
    rEnd * 0.08,
    1
  );

  const rowCount = ringPositions.length;
  const verts = new Float32Array(rowCount * radSegs * 3);
  for (let r = 0; r < rowCount; r++) {
    const row = ringPositions[r];
    if (!row) continue;
    for (let j = 0; j < radSegs; j++) {
      const p = row[j];
      if (!p) continue;
      const idx = (r * radSegs + j) * 3;
      verts[idx] = p.x;
      verts[idx + 1] = p.y;
      verts[idx + 2] = p.z;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rowCount - 1; r++) {
    for (let j = 0; j < radSegs; j++) {
      const nextJ = (j + 1) % radSegs;
      const a = r * radSegs + j;
      const b = r * radSegs + nextJ;
      const c = (r + 1) * radSegs + nextJ;
      const d = (r + 1) * radSegs + j;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function transformGeo(
  geo: THREE.BufferGeometry,
  pos?: readonly [number, number, number],
  rot?: readonly [number, number, number],
  scl?: readonly [number, number, number]
): THREE.BufferGeometry {
  const mat = new THREE.Matrix4();
  const p = pos ? new THREE.Vector3(pos[0], pos[1], pos[2]) : new THREE.Vector3();
  const q = new THREE.Quaternion();
  if (rot) {
    q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]));
  }
  const s = scl
    ? new THREE.Vector3(scl[0], scl[1], scl[2])
    : new THREE.Vector3(1, 1, 1);
  mat.compose(p, q, s);
  geo.applyMatrix4(mat);
  return geo;
}

function createBodySegmentMesh(
  seg: BodySegmentSpec,
  material: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = `shell_${seg.id}`;
  const sx = seg.scaleX ?? 1;
  const sz = seg.scaleZ ?? 1;

  const length = orientGroupBetween(group, seg.from, seg.to);
  const descending = seg.from[1] > seg.to[1];
  const rTop = Math.max(0.008, descending ? seg.radiusBottom : seg.radiusTop);
  const rBot = Math.max(0.008, descending ? seg.radiusTop : seg.radiusBottom);

  let mainGeo: THREE.BufferGeometry;

  if (seg.part === "head") {
    const profile: [number, number][] = [
      [0.002, -0.5],
      [rBot * 0.42, -0.46],
      [rBot * 0.72, -0.34],
      [rBot * 0.86, -0.18],
      [rBot * 0.94, 0.0],
      [rTop * 1.0, 0.16],
      [rTop * 0.96, 0.3],
      [rTop * 0.78, 0.42],
      [rTop * 0.42, 0.485],
      [0.002, 0.5],
    ];
    mainGeo = buildLatheProfile(profile, 28);
    mainGeo.scale(sx, length * 1.02, sz);
  } else if (seg.part === "neck") {
    const profile: [number, number][] = [
      [rBot * 1.06, -0.5],
      [rBot * 0.96, -0.25],
      [(rBot + rTop) * 0.46, 0.05],
      [rTop * 0.96, 0.32],
      [rTop * 1.02, 0.5],
    ];
    mainGeo = buildLatheProfile(profile, 22);
    mainGeo.scale(sx, length * 1.08, sz);
  } else if (seg.part === "torso") {
    const profile: [number, number][] = [
      [rBot * 0.82, -0.52],
      [rBot * 0.94, -0.38],
      [rBot * 0.88, -0.18],
      [rBot * 0.95, 0.02],
      [rTop * 0.92, 0.22],
      [rTop * 1.03, 0.38],
      [rTop * 0.92, 0.47],
      [rTop * 0.55, 0.51],
      [0.002, 0.52],
    ];
    mainGeo = buildLatheProfile(profile, 32);
    mainGeo.scale(sx, length, sz);
  } else if (seg.part === "pelvis") {
    const profile: [number, number][] = [
      [0.002, -0.52],
      [rBot * 0.62, -0.44],
      [rBot * 0.96, -0.22],
      [rBot * 1.04, 0.0],
      [rTop * 1.01, 0.28],
      [rTop * 0.86, 0.48],
      [0.002, 0.52],
    ];
    mainGeo = buildLatheProfile(profile, 28);
    mainGeo.scale(sx, length * 1.04, sz);
  } else if (seg.part === "hand_l" || seg.part === "hand_r") {
    const geo = new THREE.SphereGeometry(1, 18, 16);
    geo.scale(rTop * 0.92 * sx, length * 0.56, rBot * 0.42 * sz);
    mainGeo = geo;
  } else if (seg.part === "foot_l" || seg.part === "foot_r") {
    const geo = new THREE.CapsuleGeometry(
      rTop * 0.68,
      Math.max(0.02, length * 0.56),
      10,
      18
    );
    geo.scale(sx * 0.82, 1, sz * 0.65);
    mainGeo = geo;
  } else {
    const isCalfOrThigh =
      seg.part.startsWith("thigh") || seg.part.startsWith("shin");
    const midSwell = isCalfOrThigh ? 1.08 : 1.05;
    const midRadius = (rBot + rTop) * 0.5 * midSwell;
    const profile: [number, number][] = descending
      ? [
          [0.002, -0.52],
          [rBot * 0.86, -0.47],
          [rBot * 1.02, -0.34],
          [midRadius, -0.14],
          [rTop * 1.01, 0.14],
          [rTop * 0.98, 0.34],
          [rTop * 0.78, 0.48],
          [0.002, 0.52],
        ]
      : [
          [0.002, -0.52],
          [rBot * 0.78, -0.48],
          [rBot * 0.98, -0.34],
          [rBot * 1.01, -0.14],
          [midRadius, 0.14],
          [rTop * 1.02, 0.34],
          [rTop * 0.86, 0.47],
          [0.002, 0.52],
        ];
    mainGeo = buildLatheProfile(profile, 20);
    mainGeo.scale(sx, length * 1.05, sz);
  }

  const mesh = new THREE.Mesh(mainGeo, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  group.add(mesh);
  return group;
}

interface FloorReferenceHandles {
  group: THREE.Group;
  diskMat: THREE.MeshStandardMaterial;
  accentRingMat: THREE.MeshBasicMaterial;
  crossMat: THREE.LineBasicMaterial;
}

function buildFloorReference(): FloorReferenceHandles {
  const floorGroup = new THREE.Group();
  floorGroup.name = "studio_floor_reference";

  const diskGeo = new THREE.CircleGeometry(1.85, 64);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.88,
    metalness: 0.18,
    transparent: true,
    opacity: 0.78,
  });
  const disk = new THREE.Mesh(diskGeo, diskMat);
  disk.position.y = 0.0005;
  floorGroup.add(disk);

  const ringRadii = [0.22, 0.42, 0.68, 1.05, 1.5];
  let accentRingMat: THREE.MeshBasicMaterial | null = null;
  for (let i = 0; i < ringRadii.length; i++) {
    const r = ringRadii[i] ?? 0.5;
    const thickness = i === 1 ? 0.0045 : 0.0025;
    const ringGeo = new THREE.RingGeometry(r - thickness, r + thickness, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0x38bdf8 : 0x1e3a5f,
      transparent: true,
      opacity: i === 1 ? 0.42 : 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (i === 1) accentRingMat = ringMat;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.002;
    floorGroup.add(ring);
  }

  const linePositions = new Float32Array([
    -1.5, 0.0025, 0, 1.5, 0.0025, 0,
    0, 0.0025, -1.5, 0, 0.0025, 1.5,
  ]);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
  const crossMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const cross = new THREE.LineSegments(lineGeo, crossMat);
  floorGroup.add(cross);

  return {
    group: floorGroup,
    diskMat,
    accentRingMat:
      accentRingMat ??
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 }),
    crossMat,
  };
}

/**
 * Sculpted anatomical geometry builder for all 28 `AnatomyOrganShape["kind"]` variants.
 * Merges composite parts into one clean single-draw-call BufferGeometry per structure.
 */
export function buildOrganShapeGeometry(shape: AnatomyOrganShape): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const [sx, sy, sz] = shape.scale;
  const cx = shape.center[0];
  const cz = shape.center[2];
  const side: 1 | -1 = cx < -0.005 ? -1 : 1;

  const add = (
    geo: THREE.BufferGeometry,
    pos?: readonly [number, number, number],
    rot?: readonly [number, number, number],
    scl?: readonly [number, number, number]
  ): void => {
    parts.push(transformGeo(geo, pos, rot, scl));
  };

  switch (shape.kind) {
    case "heart": {
      /* Sculpted 4-chamber heart: ventricular apex cone + twin atria + aortic root + pulmonary trunk. */
      const apexGeo = new THREE.SphereGeometry(1, 24, 20);
      const posAttr = apexGeo.attributes.position;
      if (posAttr) {
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const z = posAttr.getZ(i);
          const taper = y < 0 ? 1 + y * 0.44 : 1;
          const sulcus = 1 - 0.06 * Math.exp(-Math.pow((x - 0.12) * 5.2, 2)) * (z > 0 ? 1 : 0.3);
          posAttr.setXYZ(i, x * taper * sulcus, y * 1.18, z * taper * 0.88 * sulcus);
        }
        apexGeo.computeVertexNormals();
      }
      add(apexGeo, [0.004, -0.005, 0], [0.16, 0.12, 0.42], [sx * 0.86, sy * 0.88, sz * 0.84]);
      /* Right atrium & auricle. */
      add(new THREE.SphereGeometry(1, 16, 14), [-sx * 0.44, sy * 0.54, sz * 0.08], undefined, [sx * 0.46, sy * 0.42, sz * 0.42]);
      /* Left atrium. */
      add(new THREE.SphereGeometry(1, 16, 14), [sx * 0.34, sy * 0.54, -sz * 0.18], undefined, [sx * 0.44, sy * 0.40, sz * 0.40]);
      /* Ascending aortic root stub. */
      add(new THREE.CylinderGeometry(sx * 0.19, sx * 0.24, sy * 0.56, 12), [sx * 0.04, sy * 0.88, -0.002], [0.08, 0, -0.18]);
      /* Pulmonary trunk outflow stub. */
      add(new THREE.CylinderGeometry(sx * 0.16, sx * 0.20, sy * 0.48, 12), [sx * 0.22, sy * 0.78, sz * 0.24], [-0.18, 0, 0.28]);
      break;
    }

    case "brain": {
      for (const s of [-1, 1]) {
        const hemi = new THREE.SphereGeometry(1, 24, 20);
        const pos = hemi.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const flattenMedial = (s === -1 && x > 0) || (s === 1 && x < 0) ? 0.52 : 1.0;
            const gyri = 1 + 0.036 * Math.sin(x * 11 + z * 7) * Math.cos(y * 10 - z * 5);
            pos.setXYZ(i, x * flattenMedial * gyri, y * gyri, z * 1.18 * gyri);
          }
          hemi.computeVertexNormals();
        }
        add(hemi, [s * sx * 0.44, sy * 0.14, 0.004], [0.06, 0, 0], [sx * 0.56, sy * 0.72, sz * 0.84]);
        /* Cerebellum lobes with fine horizontal folia ridges. */
        const cereb = new THREE.SphereGeometry(1, 16, 14);
        const cPos = cereb.attributes.position;
        if (cPos) {
          for (let i = 0; i < cPos.count; i++) {
            const x = cPos.getX(i);
            const y = cPos.getY(i);
            const z = cPos.getZ(i);
            const folia = 1 + 0.04 * Math.sin(y * 26);
            cPos.setXYZ(i, x * folia, y, z * folia);
          }
          cereb.computeVertexNormals();
        }
        add(cereb, [s * sx * 0.34, -sy * 0.48, -sz * 0.46], [0.12, 0, 0], [sx * 0.38, sy * 0.32, sz * 0.36]);
      }
      /* Pons & brainstem descent. */
      add(new THREE.SphereGeometry(1, 14, 12), [0, -sy * 0.44, -sz * 0.06], undefined, [sx * 0.26, sy * 0.22, sz * 0.24]);
      add(new THREE.CylinderGeometry(sx * 0.21, sx * 0.14, sy * 0.62, 12), [0, -sy * 0.72, -sz * 0.18], [0.24, 0, 0]);
      break;
    }

    case "lung_left":
    case "lung_right": {
      const isLeft = shape.kind === "lung_left";
      const profile: [number, number][] = [
        [0.002, -0.52],
        [0.94, -0.46],
        [1.02, -0.26],
        [0.96, 0.02],
        [0.82, 0.28],
        [0.54, 0.46],
        [0.24, 0.54],
        [0.002, 0.56],
      ];
      const geo = buildLatheProfile(profile, 22);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          let y = pos.getY(i);
          let z = pos.getZ(i);
          if (isLeft && x < 0 && y < 0.05 && z > -0.3) {
            x *= 0.60;
          }
          /* Subtle oblique interlobar fissure indentation. */
          const fissureDist = Math.abs(y - (-0.12 + z * 0.28));
          const fissureIndent = 1 - 0.065 * Math.exp(-Math.pow(fissureDist / 0.06, 2));
          /* Concave diaphragmatic undersurface. */
          if (y < -0.42) {
            y += 0.08 * (1 - clamp(x * x + z * z, 0, 1));
          }
          z += 0.06 * Math.cos(y * Math.PI);
          pos.setXYZ(i, x * fissureIndent, y, z * fissureIndent);
        }
        geo.computeVertexNormals();
      }
      add(geo, [0, 0, 0], [0.05, 0, isLeft ? -0.06 : 0.06], [sx, sy * 2.0, sz]);
      break;
    }

    case "liver": {
      const geo = new THREE.SphereGeometry(1, 22, 18);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          let y = pos.getY(i);
          const z = pos.getZ(i);
          const taperY = x > 0 ? Math.max(0.32, 1 - x * 0.62) : 1 + Math.abs(x) * 0.14;
          const taperZ = x > 0 ? Math.max(0.45, 1 - x * 0.48) : 1;
          if (y < 0) y *= 0.76;
          pos.setXYZ(i, x, y * taperY, z * taperZ);
        }
        geo.computeVertexNormals();
      }
      add(geo, [0, 0, 0], [0.06, -0.1, -0.12], [sx * 1.15, sy * 0.92, sz * 0.95]);
      break;
    }

    case "stomach": {
      const jCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-sx * 0.18, sy * 0.78, -sz * 0.05),
        new THREE.Vector3(sx * 0.36, sy * 0.56, sz * 0.12),
        new THREE.Vector3(sx * 0.48, -sy * 0.08, sz * 0.16),
        new THREE.Vector3(sx * 0.16, -sy * 0.62, sz * 0.08),
        new THREE.Vector3(-sx * 0.44, -sy * 0.48, -sz * 0.08),
        new THREE.Vector3(-sx * 0.72, -sy * 0.24, -sz * 0.14),
      ]);
      const baseR = Math.max(0.014, (sx + sz) * 0.32);
      const body = buildProfiledSweepGeometry(jCurve, {
        tubularSegments: 26,
        radialSegments: 14,
        radiusFn: (u) => baseR * (0.68 + 0.58 * Math.sin(Math.pow(u, 0.78) * Math.PI) - u * 0.28),
        aspectU: 1.05,
        aspectV: 0.92,
      });
      add(body);
      break;
    }

    case "kidney_left":
    case "kidney_right": {
      const isLeft = shape.kind === "kidney_left";
      const medialDir = isLeft ? -1 : 1;
      const geo = new THREE.SphereGeometry(1, 18, 14);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const hilum = Math.exp(-(y * y) * 3.8);
          if (Math.sign(x) === medialDir) {
            x -= medialDir * hilum * 0.34;
          }
          pos.setXYZ(i, x * 0.72, y * 1.15, z * 0.58);
        }
        geo.computeVertexNormals();
      }
      add(geo, [0, 0, 0], [0.06, 0, medialDir * 0.14], [sx * 1.25, sy, sz * 1.25]);
      break;
    }

    case "spine": {
      const count = 24;
      const topY = sy;
      const botY = -sy;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const y = topY + (botY - topY) * u;
        const z =
          u < 0.28
            ? Math.sin((u / 0.28) * Math.PI) * sz * 0.36
            : u < 0.72
              ? -Math.sin(((u - 0.28) / 0.44) * Math.PI) * sz * 0.65
              : Math.sin(((u - 0.72) / 0.28) * Math.PI) * sz * 0.42;
        const sizeFactor = 0.68 + u * 0.56;
        const stepH = (topY - botY) / count;
        const discGeo = new THREE.CylinderGeometry(
          sx * 0.58 * sizeFactor,
          sx * 0.62 * sizeFactor,
          stepH * 0.72,
          10
        );
        discGeo.scale(1.12, 1, 0.92);
        add(discGeo, [0, y, z], [0.04 * Math.cos(u * Math.PI * 3), 0, 0]);
        /* Posterior spinous process. */
        const spGeo = new THREE.BoxGeometry(sx * 0.20 * sizeFactor, stepH * 0.36, sz * 0.46);
        add(spGeo, [0, y - 0.002, z - sx * 0.60 * sizeFactor], [0.24, 0, 0]);
        /* Bilateral transverse processes. */
        const tpGeo = new THREE.BoxGeometry(sx * 1.55 * sizeFactor, stepH * 0.24, sz * 0.18);
        add(tpGeo, [0, y, z - sx * 0.26 * sizeFactor]);
      }
      break;
    }

    case "ribcage": {
      const pairs = 10;
      for (let i = 0; i < pairs; i++) {
        const u = i / (pairs - 1);
        const y = sy * (0.86 - u * 1.66);
        const widthProfile = 0.68 + Math.sin(Math.pow(u, 0.72) * Math.PI * 0.95) * 0.36;
        const rx = sx * widthProfile;
        const rz = sz * (0.76 + Math.sin(u * Math.PI) * 0.24);
        const isFloating = i >= 8;
        const steps = 14;
        for (const s of [-1, 1]) {
          const ribPts: THREE.Vector3[] = [];
          const endAngle = isFloating ? Math.PI * 0.62 : Math.PI * 0.93;
          for (let k = 0; k <= steps; k++) {
            const ang = (k / steps) * endAngle;
            const px = s * Math.sin(ang) * rx;
            const pz = -Math.cos(ang) * rz;
            const py = y - (1 - Math.cos(ang)) * sy * 0.095;
            ribPts.push(new THREE.Vector3(px, py, pz));
          }
          const ribCurve = new THREE.CatmullRomCurve3(ribPts);
          const ribGeo = buildProfiledSweepGeometry(ribCurve, {
            tubularSegments: 16,
            radialSegments: 6,
            radiusFn: (t) => 0.0042 * (1.08 - 0.22 * t),
            aspectU: 0.72,
            aspectV: 1.45,
          });
          add(ribGeo);
        }
      }
      const sternumGeo = new THREE.CapsuleGeometry(0.011, sy * 1.05, 6, 10);
      sternumGeo.scale(1.28, 1, 0.42);
      add(sternumGeo, [0, sy * 0.14, sz * 0.92], [0.1, 0, 0]);
      break;
    }

    case "skull": {
      /* Sculpted neurocranium dome + supraorbital brow ridge + orbital/maxillary base contour. */
      const cranium = new THREE.SphereGeometry(1, 26, 20);
      const pos = cranium.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          let y = pos.getY(i);
          let z = pos.getZ(i);
          /* Fuller parietal vault, subtle occipital fullness, slight anterior forehead steepening. */
          if (y > 0.05) {
            x *= 1.02 - y * 0.06;
          }
          if (y < -0.15) {
            x *= 0.84;
            z *= 0.90;
          }
          /* Supraorbital brow torus ridge. */
          if (z > 0.55 && y > -0.12 && y < 0.22) {
            const brow = Math.exp(-Math.pow((y - 0.04) / 0.10, 2));
            z += 0.08 * brow * (1 - Math.abs(x) * 0.35);
          }
          /* Recessed eye-socket contours below brow. */
          if (z > 0.45 && y < -0.04 && y > -0.38 && Math.abs(x) > 0.12 && Math.abs(x) < 0.62) {
            const orbit =
              Math.exp(-Math.pow((Math.abs(x) - 0.34) / 0.18, 2)) *
              Math.exp(-Math.pow((y + 0.19) / 0.14, 2));
            z -= 0.18 * orbit;
          }
          pos.setXYZ(i, x, y, z);
        }
        cranium.computeVertexNormals();
      }
      add(cranium, [0, sy * 0.08, -sz * 0.02], undefined, [sx * 0.98, sy * 0.92, sz * 0.98]);
      /* Subtle zygomatic/maxillary bridge beneath orbits. */
      const maxilla = new THREE.CylinderGeometry(sx * 0.52, sx * 0.42, sy * 0.44, 14);
      maxilla.scale(1.05, 1, 0.72);
      add(maxilla, [0, -sy * 0.56, sz * 0.42], [0.12, 0, 0]);
      break;
    }

    case "pelvis": {
      /* Anatomically contoured iliac wing + iliac crest + acetabular ring + ischiopubic arch.
         Builds one hemipelvis when centered laterally (|cx| > 0.02), or full bilateral pelvis if midline. */
      const sides: readonly (1 | -1)[] = Math.abs(cx) > 0.02 ? [side] : [-1, 1];
      for (const s of sides) {
        const wing = new THREE.SphereGeometry(1, 18, 14);
        const pos = wing.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            let x = pos.getX(i);
            let y = pos.getY(i);
            let z = pos.getZ(i);
            /* Flare iliac wing superolaterally and cup medially. */
            const flare = y > 0 ? 1 + y * 0.35 : 0.78;
            x = x * 0.42 + s * (y * 0.28 + Math.max(0, 1 - z * z) * 0.18);
            z = z * flare;
            pos.setXYZ(i, x, y, z);
          }
          wing.computeVertexNormals();
        }
        const localOffsetX = sides.length === 2 ? s * sx * 0.85 : 0;
        add(wing, [localOffsetX, sy * 0.22, -sz * 0.04], [0.18, s * -0.28, s * 0.22], [sx * 0.92, sy * 0.86, sz * 0.95]);
        /* Thickened curved iliac crest rim along superior border. */
        const crestCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(localOffsetX - s * sx * 0.26, sy * 0.78, -sz * 0.62),
          new THREE.Vector3(localOffsetX + s * sx * 0.24, sy * 0.96, -sz * 0.08),
          new THREE.Vector3(localOffsetX + s * sx * 0.34, sy * 0.74, sz * 0.58),
        ]);
        add(
          buildProfiledSweepGeometry(crestCurve, {
            tubularSegments: 14,
            radialSegments: 8,
            radiusFn: () => Math.max(0.008, sx * 0.19),
            aspectU: 1.15,
            aspectV: 0.85,
          })
        );
        /* Acetabular hip socket cup & ischial loop below. */
        const acetab = new THREE.TorusGeometry(Math.min(sx, sy) * 0.32, Math.min(sx, sy) * 0.13, 8, 16);
        add(acetab, [localOffsetX + s * sx * 0.32, -sy * 0.54, sz * 0.08], [0, Math.PI * 0.5 - s * 0.25, 0]);
        const ischium = new THREE.TorusGeometry(Math.min(sx, sy) * 0.34, Math.min(sx, sy) * 0.10, 8, 16);
        add(ischium, [localOffsetX - s * sx * 0.18, -sy * 0.78, sz * 0.16], [0.22, s * 0.42, 0]);
      }
      break;
    }

    case "sternum": {
      /* Dagger-shaped breastbone: hexagonal manubrium + segmented body + pointed xiphoid. */
      const manub = new THREE.CylinderGeometry(sx * 1.18, sx * 0.82, sy * 0.52, 6);
      manub.scale(1.0, 1.0, sz / Math.max(0.004, sx));
      add(manub, [0, sy * 0.74, -sz * 0.25], [0.16, Math.PI / 6, 0]);

      const body = new THREE.CapsuleGeometry(sx * 0.68, sy * 0.96, 6, 10);
      body.scale(1.12, 1.0, Math.max(0.32, sz / Math.max(0.006, sx)));
      add(body, [0, -sy * 0.06, 0], [0.07, 0, 0]);

      const xiphoid = new THREE.ConeGeometry(sx * 0.44, sy * 0.38, 8);
      xiphoid.scale(1.0, 1.0, 0.45);
      add(xiphoid, [0, -sy * 0.84, sz * 0.18], [Math.PI + 0.08, 0, 0]);
      break;
    }

    case "clavicle": {
      /* Authentic horizontal S-shaped collarbone: rounded medial sternal end -> broad lateral acromial end. */
      const s = side;
      const clavCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-s * sx * 0.98, -sy * 0.16, sz * 0.62),
        new THREE.Vector3(-s * sx * 0.34, sy * 0.14, sz * 0.86),
        new THREE.Vector3(s * sx * 0.32, sy * 0.26, -sz * 0.22),
        new THREE.Vector3(s * sx * 0.98, sy * 0.22, -sz * 0.76),
      ]);
      const baseR = Math.max(0.0055, sy * 0.62);
      add(
        buildProfiledSweepGeometry(clavCurve, {
          tubularSegments: 18,
          radialSegments: 8,
          radiusFn: (u) => baseR * (u < 0.18 ? 1.25 - u : u > 0.82 ? 1.0 + (u - 0.82) * 1.4 : 0.90),
          aspectU: 1.15,
          aspectV: 0.78,
        })
      );
      break;
    }

    case "scapula": {
      /* Inverted-triangle shoulder blade + diagonal posterior scapular spine + acromion + glenoid. */
      const s = side;
      const blade = new THREE.ConeGeometry(1, 2.0, 3);
      blade.scale(sx * 0.92, sy * 0.96, sz * 0.32);
      add(blade, [-s * sx * 0.08, -sy * 0.04, 0], [Math.PI + 0.10, s * 0.18, s * -0.14]);

      /* Prominent posterior scapular spine sweeping superolaterally to acromion. */
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-s * sx * 0.68, sy * 0.28, -sz * 0.28),
        new THREE.Vector3(s * sx * 0.06, sy * 0.48, -sz * 0.56),
        new THREE.Vector3(s * sx * 0.78, sy * 0.74, -sz * 0.34),
        new THREE.Vector3(s * sx * 0.96, sy * 0.78, sz * 0.24),
      ]);
      add(
        buildProfiledSweepGeometry(spineCurve, {
          tubularSegments: 14,
          radialSegments: 8,
          radiusFn: (u) => Math.max(0.005, sz * (0.28 + u * 0.24)),
          aspectU: 0.75,
          aspectV: 1.35,
        })
      );

      /* Lateral glenoid socket & coracoid beak. */
      const glenoid = new THREE.CylinderGeometry(sx * 0.24, sx * 0.22, sz * 0.72, 12);
      add(glenoid, [s * sx * 0.78, sy * 0.36, sz * 0.16], [0, 0, s * Math.PI * 0.45]);
      break;
    }

    case "femur": {
      /* Thighbone: angled medial femoral neck + spherical hip head + greater trochanter + tapered shaft + twin knee condyles. */
      const s = side;
      const rShaft = Math.max(0.011, (sx + sz) * 0.36);
      const shaftCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * sx * 0.68, sy * 0.88, -sz * 0.16),
        new THREE.Vector3(s * sx * 0.34, sy * 0.32, sz * 0.12),
        new THREE.Vector3(-s * sx * 0.10, -sy * 0.30, sz * 0.08),
        new THREE.Vector3(-s * sx * 0.36, -sy * 0.92, -sz * 0.08),
      ]);
      add(
        buildProfiledSweepGeometry(shaftCurve, {
          tubularSegments: 20,
          radialSegments: 10,
          radiusFn: (u) => rShaft * (0.84 + 0.44 * Math.pow(Math.abs(u - 0.48) * 2, 2.2)),
          aspectU: 1.0,
          aspectV: 1.06,
        })
      );
      /* Greater trochanter lateral bulge. */
      add(new THREE.SphereGeometry(rShaft * 1.48, 12, 10), [s * sx * 0.86, sy * 0.86, -sz * 0.22], undefined, [0.95, 1.15, 0.95]);
      /* Angled medial femoral neck. */
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * sx * 0.62, sy * 0.78, -sz * 0.10),
        new THREE.Vector3(-s * sx * 0.18, sy * 0.92, sz * 0.04),
        new THREE.Vector3(-s * sx * 0.78, sy * 0.98, sz * 0.14),
      ]);
      add(
        buildProfiledSweepGeometry(neckCurve, {
          tubularSegments: 10,
          radialSegments: 8,
          radiusFn: () => rShaft * 0.92,
        })
      );
      /* Spherical femoral head seated into hip acetabulum. */
      add(new THREE.SphereGeometry(rShaft * 1.62, 16, 12), [-s * sx * 0.92, sy * 1.01, sz * 0.16]);
      /* Distal medial & lateral femoral knee condyles. */
      add(new THREE.SphereGeometry(rShaft * 1.34, 12, 10), [-s * sx * 0.82, -sy * 0.95, -sz * 0.14], undefined, [0.88, 1.05, 1.24]);
      add(new THREE.SphereGeometry(rShaft * 1.28, 12, 10), [s * sx * 0.12, -sy * 0.95, -sz * 0.14], undefined, [0.88, 1.05, 1.22]);
      break;
    }

    case "humerus": {
      /* Upper-arm bone: medial hemispherical head + greater tubercle + tapered shaft + distal epicondyles. */
      const s = side;
      const rShaft = Math.max(0.0085, (sx + sz) * 0.38);
      const shaftCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-s * sx * 0.55, sy * 0.90, -sz * 0.04),
        new THREE.Vector3(-s * sx * 0.15, sy * 0.30, 0),
        new THREE.Vector3(s * sx * 0.32, -sy * 0.32, sz * 0.04),
        new THREE.Vector3(s * sx * 0.66, -sy * 0.92, sz * 0.04),
      ]);
      add(
        buildProfiledSweepGeometry(shaftCurve, {
          tubularSegments: 18,
          radialSegments: 10,
          radiusFn: (u) => rShaft * (0.82 + 0.42 * Math.pow(Math.abs(u - 0.50) * 2, 2.1)),
        })
      );
      /* Hemispherical humeral head pointing medially into glenoid. */
      add(new THREE.SphereGeometry(rShaft * 1.68, 14, 12), [-s * sx * 1.15, sy * 0.96, -sz * 0.04]);
      /* Greater tubercle lateral knob. */
      add(new THREE.SphereGeometry(rShaft * 1.26, 10, 10), [-s * sx * 0.36, sy * 0.94, sz * 0.12]);
      /* Distal medial & lateral epicondyles + trochlea spool. */
      const condyle = new THREE.CapsuleGeometry(rShaft * 1.06, rShaft * 2.1, 6, 10);
      add(condyle, [s * sx * 0.68, -sy * 0.94, sz * 0.08], [0, 0, Math.PI * 0.5]);
      break;
    }

    case "muscle_sheet": {
      /* Broad anatomical muscle sheet (pectoralis, trapezius, latissimus, rectus abdominis)
         contoured cleanly to chest/back curvature with subtle myofibril striations. */
      const sheet = new THREE.SphereGeometry(1, 22, 18);
      const pos = sheet.attributes.position;
      const zSign = cz >= 0 ? 1 : -1;
      const isMidline = Math.abs(cx) < 0.015;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          let y = pos.getY(i);
          let z = pos.getZ(i);
          /* Gentle torso wrap curvature away from the outer surface. */
          const wrap = -zSign * (x * x * 0.26 + y * y * 0.10);
          /* Striated myofibril ridges running obliquely or vertically. */
          const fiberCoord = isMidline ? x * 14 : (y * 10 - x * side * 6);
          const striation = 1 + 0.045 * Math.cos(fiberCoord);
          /* Rectus abdominis midline linea alba + horizontal tendinous intersections. */
          let abContour = 1.0;
          if (isMidline && zSign > 0) {
            const midlineGroove = 1 - 0.22 * Math.exp(-Math.pow(x / 0.10, 2));
            const bands = 1 - 0.10 * Math.pow(Math.cos((y + 0.15) * Math.PI * 2.6), 8);
            abContour = midlineGroove * bands;
          }
          z = z * 0.65 * striation * abContour + wrap;
          pos.setXYZ(i, x, y, z);
        }
        sheet.computeVertexNormals();
      }
      add(sheet, [0, 0, 0], undefined, [sx, sy, sz * 1.35]);
      break;
    }

    case "skin_shell": {
      /* Sculpted anatomical outer cutaneous/fascial cap contoured to head/face/torso wall. */
      const shell = new THREE.SphereGeometry(1, 22, 18);
      const pos = shell.attributes.position;
      const isDome = sy > sz * 0.5 && sy < sz * 1.5 && sx < 0.10;
      const zSign = cz >= 0 ? 1 : -1;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          let z = pos.getZ(i);
          if (!isDome) {
            /* Gentle curved cutaneous shield hugging thoracic/abdominal/dorsal wall. */
            z = z * 0.55 - zSign * (x * x * 0.34 + y * y * 0.08);
          }
          pos.setXYZ(i, x, y, z);
        }
        shell.computeVertexNormals();
      }
      add(shell, [0, 0, 0], undefined, [sx, sy, sz * (isDome ? 1.0 : 1.35)]);
      break;
    }

    case "trachea": {
      /* Vertical windpipe ringed with 14 hyaline C-shaped cartilage rings + carina ridge. */
      const rTube = Math.max(0.008, (sx + sz) * 0.5);
      const height = Math.max(0.06, sy * 2.0);
      add(new THREE.CylinderGeometry(rTube * 0.92, rTube * 0.96, height, 14));
      const rings = 13;
      for (let i = 0; i < rings; i++) {
        const u = i / (rings - 1);
        const y = height * (0.44 - u * 0.88);
        const torus = new THREE.TorusGeometry(rTube * 1.04, rTube * 0.16, 6, 16, Math.PI * 1.55);
        /* Open posterior trachealis gap facing -Z. */
        add(torus, [0, y, 0], [Math.PI * 0.5, 0, -Math.PI * 0.275]);
      }
      /* Inferior carina bifurcation nubs. */
      add(new THREE.CylinderGeometry(rTube * 0.72, rTube * 0.66, rTube * 2.1, 10), [rTube * 0.85, -height * 0.52, 0], [0, 0, -0.58]);
      add(new THREE.CylinderGeometry(rTube * 0.72, rTube * 0.66, rTube * 2.1, 10), [-rTube * 0.85, -height * 0.52, 0], [0, 0, 0.58]);
      break;
    }

    case "diaphragm": {
      /* Double-domed parachute/umbrella musculotendinous partition: higher right hepatic dome, lower left cardiac dome. */
      const dome = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
      const pos = dome.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          let y = pos.getY(i);
          const z = pos.getZ(i);
          /* Two hemidiaphragm domes with central cardiac tendon saddle; right (-X) slightly taller over liver. */
          const rightDome = 0.24 * Math.exp(-Math.pow((x + 0.46) / 0.38, 2) - z * z * 1.5);
          const leftDome = 0.14 * Math.exp(-Math.pow((x - 0.46) / 0.38, 2) - z * z * 1.5);
          const centralSaddle = -0.10 * Math.exp(-(x * x) * 5.0 - z * z * 2.2);
          y = (y - 0.35) + rightDome + leftDome + centralSaddle;
          pos.setXYZ(i, x, y, z);
        }
        dome.computeVertexNormals();
      }
      add(dome, [0, 0, 0], undefined, [sx, sy * 1.45, sz]);
      break;
    }

    case "pancreas": {
      /* Elongated comma/tadpole retroperitoneal gland: wider head (-X) tapering smoothly across midline to tail (+X). */
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-sx * 0.92, -sy * 0.55, sz * 0.22),
        new THREE.Vector3(-sx * 0.48, -sy * 0.10, sz * 0.34),
        new THREE.Vector3(0.0, sy * 0.18, sz * 0.12),
        new THREE.Vector3(sx * 0.54, sy * 0.38, -sz * 0.20),
        new THREE.Vector3(sx * 1.02, sy * 0.62, -sz * 0.42),
      ]);
      const baseR = Math.max(0.011, (sy + sz) * 0.52);
      add(
        buildProfiledSweepGeometry(pCurve, {
          tubularSegments: 20,
          radialSegments: 10,
          radiusFn: (u) => baseR * (1.28 - u * 0.72),
          aspectU: 0.85,
          aspectV: 1.18,
          ringAmp: 0.08,
          ringFreq: 8,
        })
      );
      break;
    }

    case "spleen": {
      /* Smooth cupped fist-shaped ovoid organ tucked posterolaterally under left ribs. */
      const geo = new THREE.SphereGeometry(1, 18, 14);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          if (x < 0) x *= 0.68;
          const notch = z > 0.45 ? 1 - 0.10 * Math.exp(-Math.pow((y - 0.18) / 0.22, 2)) : 1;
          pos.setXYZ(i, x * notch, y, z * notch);
        }
        geo.computeVertexNormals();
      }
      add(geo, [0, 0, 0], [0.16, -0.24, -0.22], [sx, sy, sz]);
      break;
    }

    case "gallbladder": {
      /* Classic pear-shaped sac: rounded inferior fundus tapering superomedially into cystic duct. */
      const profile: [number, number][] = [
        [0.002, -0.55],
        [0.72, -0.46],
        [1.0, -0.22],
        [0.92, 0.05],
        [0.64, 0.28],
        [0.34, 0.48],
        [0.18, 0.64],
        [0.002, 0.68],
      ];
      const pear = buildLatheProfile(profile, 16);
      add(pear, [0, 0, 0], [0.22, 0, 0.34], [sx, sy * 1.75, sz]);
      break;
    }

    case "intestines": {
      /* Multi-loop coiled intestinal bundle with gentle haustral segmentation. */
      const pts: THREE.Vector3[] = [];
      const loops = 5;
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const y = sy * (0.75 - u * 1.5);
        const x = Math.sin(u * Math.PI * loops) * sx * 0.82;
        const z = Math.cos(u * Math.PI * loops * 0.5) * sz * 0.55;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const coil = new THREE.CatmullRomCurve3(pts);
      const rTube = clamp(Math.min(sx, sy) * 0.18, 0.009, 0.018);
      add(
        buildProfiledSweepGeometry(coil, {
          tubularSegments: 48,
          radialSegments: 8,
          radiusFn: () => rTube,
          ringAmp: 0.12,
          ringFreq: 20,
        })
      );
      break;
    }

    case "bladder": {
      /* Pyramidal-ovoid muscular urinary reservoir with broader dome and tapered trigone neck. */
      const profile: [number, number][] = [
        [0.002, -0.58],
        [0.32, -0.44],
        [0.76, -0.20],
        [1.0, 0.08],
        [0.92, 0.34],
        [0.60, 0.50],
        [0.002, 0.56],
      ];
      const sac = buildLatheProfile(profile, 18);
      add(sac, [0, 0, 0], [0.14, 0, 0], [sx, sy * 1.75, sz]);
      break;
    }

    case "thymus": {
      /* Bilobed butterfly/H-shaped anterior superior mediastinal gland. */
      add(new THREE.CapsuleGeometry(sx * 0.42, sy * 0.92, 6, 12), [-sx * 0.46, 0, 0], [0, 0, 0.14], [1, 1, sz / Math.max(0.006, sx * 0.5)]);
      add(new THREE.CapsuleGeometry(sx * 0.40, sy * 0.86, 6, 12), [sx * 0.46, sy * 0.04, 0], [0, 0, -0.14], [1, 1, sz / Math.max(0.006, sx * 0.5)]);
      add(new THREE.SphereGeometry(sx * 0.34, 10, 8), [0, -sy * 0.05, 0], undefined, [1.2, 0.8, 0.55]);
      break;
    }

    case "lymph_nodes": {
      /* Clustered ovoid bean-shaped lymph nodes connected by fine filaments. */
      const offsets: readonly [number, number, number][] = [
        [-0.48, 0.42, 0.08],
        [0.42, 0.30, -0.06],
        [0.0, 0.0, 0.12],
        [-0.36, -0.38, -0.08],
        [0.38, -0.44, 0.06],
      ];
      const nodeR = clamp((sx + sy + sz) * 0.16, 0.005, 0.012);
      for (const off of offsets) {
        add(
          new THREE.SphereGeometry(nodeR, 10, 8),
          [off[0] * sx, off[1] * sy, off[2] * sz],
          [0.2, 0.3, 0.15],
          [0.85, 1.32, 0.72]
        );
      }
      break;
    }
  }

  return mergeBufferGeometries(parts);
}

/**
 * Rich geometry builder for pathway-based structures (bones, striated muscles,
 * translucent cutaneous/pleural shells, lymph node chains, lobular organs, GI/airway/vascular/neural tubes).
 */
export function buildCurveStructureGeometry(
  structure: AnatomyStructure,
  curve: THREE.CatmullRomCurve3,
  curveLength: number
): { geometry: THREE.BufferGeometry; pickRadius: number; wantsHalo: boolean } {
  const id = structure.id;
  const sys = structure.system;
  const kind = structure.shapeKind;

  /* 1. Skeletal bones without organShape (ribs, vertebral segments, limb long bones, cranial/pelvic plates). */
  if (kind === "bone" || sys === "skeletal") {
    const isRib = id.startsWith("bone-rib-");
    const isVertebral =
      id.includes("spine") ||
      id.includes("vertebra") ||
      id === "bone-sacrum" ||
      id === "bone-coccyx";
    const isLongBone =
      id.includes("radius") ||
      id.includes("ulna") ||
      id.includes("tibia") ||
      id.includes("fibula");

    if (isVertebral) {
      const count = id.includes("c1") || id.includes("c2") || id === "bone-coccyx"
        ? 3
        : clamp(Math.round(curveLength / 0.026), 4, 8);
      const bodyR = clamp(structure.radiusMm * 0.00125, 0.009, 0.022);
      const stepH = Math.max(0.009, (curveLength / count) * 0.72);
      const parts: THREE.BufferGeometry[] = [];
      const quat = new THREE.Quaternion();
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0.5 : i / (count - 1);
        const pt = curve.getPointAt(u);
        const tan = curve.getTangentAt(u).normalize();
        quat.setFromUnitVectors(UP_AXIS, tan);
        const euler = new THREE.Euler().setFromQuaternion(quat);
        const taper = id === "bone-sacrum" ? 1.15 - u * 0.55 : id === "bone-coccyx" ? 1.0 - u * 0.5 : 0.92 + u * 0.16;
        const body = new THREE.CylinderGeometry(bodyR * taper, bodyR * taper * 1.04, stepH, 10);
        body.scale(1.16, 1, 0.90);
        parts.push(transformGeo(body, [pt.x, pt.y, pt.z], [euler.x, euler.y, euler.z]));
        /* Posterior spinous & transverse processes. */
        const spinous = new THREE.BoxGeometry(bodyR * 0.34 * taper, stepH * 0.52, bodyR * 0.95 * taper);
        parts.push(transformGeo(spinous, [pt.x, pt.y - 0.002, pt.z - bodyR * 0.96 * taper], [0.24, 0, 0]));
        const trans = new THREE.BoxGeometry(bodyR * 2.25 * taper, stepH * 0.34, bodyR * 0.30 * taper);
        parts.push(transformGeo(trans, [pt.x, pt.y, pt.z - bodyR * 0.42 * taper]));
      }
      return {
        geometry: mergeBufferGeometries(parts),
        pickRadius: Math.max(0.015, bodyR * 1.4),
        wantsHalo: false,
      };
    }

    if (isRib) {
      const rRib = clamp(structure.radiusMm * 0.00072, 0.0036, 0.0062);
      const geo = buildProfiledSweepGeometry(curve, {
        tubularSegments: clamp(Math.round(curveLength * 75), 14, 30),
        radialSegments: 8,
        radiusFn: (u) => rRib * (1.10 - 0.24 * u),
        aspectU: 0.66,
        aspectV: 1.52,
      });
      return { geometry: geo, pickRadius: Math.max(0.010, rRib * 2.2), wantsHalo: true };
    }

    if (isLongBone) {
      const rBone = clamp(structure.radiusMm * 0.00095, 0.0055, 0.0145);
      const geo = buildProfiledSweepGeometry(curve, {
        tubularSegments: clamp(Math.round(curveLength * 72), 16, 32),
        radialSegments: 10,
        /* Sleek diaphysis shaft flaring smoothly to articular epiphyses at both joint ends. */
        radiusFn: (u) => rBone * (0.78 + 0.62 * Math.pow(Math.abs(u - 0.5) * 2, 2.3)),
        aspectU: 1.04,
        aspectV: 0.96,
      });
      return { geometry: geo, pickRadius: Math.max(0.013, rBone * 1.6), wantsHalo: true };
    }

    /* Cranial vault plates, mandible, zygomatic arch, hyoid, ischium, pubis, patella, hand/foot bones. */
    const rPlate = clamp(structure.radiusMm * 0.00105, 0.0045, 0.016);
    const geo = buildProfiledSweepGeometry(curve, {
      tubularSegments: clamp(Math.round(curveLength * 80), 12, 28),
      radialSegments: 9,
      radiusFn: (u) => rPlate * (0.86 + 0.26 * Math.sin(u * Math.PI)),
      aspectU: 1.32,
      aspectV: 0.72,
    });
    return { geometry: geo, pickRadius: Math.max(0.013, rPlate * 1.5), wantsHalo: false };
  }

  /* 2. Striated fusiform skeletal muscles & major tendons. */
  if (kind === "muscle" || sys === "muscular") {
    const isTendon = id.includes("achilles") || id.includes("tendon");
    const rBelly = clamp(
      structure.radiusMm * (isTendon ? 0.00095 : 0.00138),
      isTendon ? 0.0055 : 0.0095,
      isTendon ? 0.012 : 0.028
    );
    const geo = buildProfiledSweepGeometry(curve, {
      tubularSegments: clamp(Math.round(curveLength * 80), 16, 36),
      radialSegments: 10,
      radiusFn: isTendon
        ? (u) => rBelly * (0.75 + 0.45 * Math.sin(u * Math.PI))
        : (u) => rBelly * (0.36 + 0.98 * Math.pow(Math.sin(u * Math.PI), 0.78)),
      aspectU: 1.24,
      aspectV: 0.78,
      fluteAmp: isTendon ? 0.025 : 0.06,
      fluteFreq: 8,
      capScale: 0.45,
    });
    return { geometry: geo, pickRadius: Math.max(0.014, rBelly * 1.2), wantsHalo: false };
  }

  /* 3. Integumentary limb/neck/pelvic outer skin sleeves & pleural membranes. */
  if (kind === "shell" || sys === "integumentary") {
    const isPleura = sys === "pulmonary";
    const rShell = isPleura
      ? clamp(structure.radiusMm * 0.0016, 0.009, 0.022)
      : clamp(structure.radiusMm * 0.00235, 0.018, 0.056);
    const geo = buildProfiledSweepGeometry(curve, {
      tubularSegments: clamp(Math.round(curveLength * 55), 14, 30),
      radialSegments: 14,
      radiusFn: (u) => rShell * (0.76 + 0.28 * Math.sin(u * Math.PI)),
      aspectU: isPleura ? 1.45 : 1.04,
      aspectV: isPleura ? 0.65 : 0.96,
    });
    return { geometry: geo, pickRadius: rShell, wantsHalo: false };
  }

  /* 4. Lymphatic capillary ducts punctuated by glowing ovoid lymph node clusters. */
  if (kind === "node_chain") {
    const rDuct = clamp(structure.radiusMm * 0.00042, 0.0020, 0.0038);
    const ductGeo = buildProfiledSweepGeometry(curve, {
      tubularSegments: clamp(Math.round(curveLength * 95), 14, 34),
      radialSegments: 7,
      radiusFn: () => rDuct,
    });
    const parts: THREE.BufferGeometry[] = [ductGeo];
    const nodeCount = clamp(Math.round(curveLength * 24) + 2, 3, 7);
    const nodeR = clamp(structure.radiusMm * 0.00105, 0.0046, 0.0085);
    const quat = new THREE.Quaternion();
    for (let i = 0; i < nodeCount; i++) {
      const u = 0.08 + (0.84 * i) / Math.max(1, nodeCount - 1);
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      quat.setFromUnitVectors(UP_AXIS, tan);
      const euler = new THREE.Euler().setFromQuaternion(quat);
      const node = new THREE.SphereGeometry(nodeR, 10, 8);
      node.scale(0.82, 1.38, 0.72);
      parts.push(transformGeo(node, [pt.x, pt.y, pt.z], [euler.x, euler.y, euler.z]));
    }
    return {
      geometry: mergeBufferGeometries(parts),
      pickRadius: Math.max(0.012, nodeR * 1.9),
      wantsHalo: true,
    };
  }

  /* 5. Soft parenchymal organs without explicit organShape (5 lung lobes, liver lobes, adrenals, parotids, marrow). */
  if (kind === "organ") {
    const rOrgan = clamp(structure.radiusMm * 0.00128, 0.010, 0.026);
    const geo = buildProfiledSweepGeometry(curve, {
      tubularSegments: clamp(Math.round(curveLength * 65), 14, 28),
      radialSegments: 12,
      radiusFn: (u) => rOrgan * (0.58 + 0.56 * Math.sin(u * Math.PI)),
      aspectU: 1.15,
      aspectV: 0.88,
    });
    return { geometry: geo, pickRadius: Math.max(0.014, rOrgan * 1.15), wantsHalo: false };
  }

  /* 6. Tubular anatomical pathways: GI bowel tracts, cartilaginous airways, arteries, veins, lymphatic ducts, nerves. */
  const isBowel =
    id.startsWith("dig-colon") ||
    id === "dig-jejunum" ||
    id === "dig-ileum" ||
    id === "dig-duodenum" ||
    id === "dig-cecum-appendix" ||
    id === "dig-rectum";
  const isAirway =
    id.startsWith("resp-bronchus") ||
    id === "resp-carina" ||
    id === "resp-larynx";

  const radius = isBowel
    ? clamp(structure.radiusMm * 0.00088, 0.006, 0.0165)
    : isAirway
      ? clamp(structure.radiusMm * 0.00072, 0.0042, 0.011)
      : clamp(structure.radiusMm * 0.00056, 0.0021, 0.0112);

  const geo = buildProfiledSweepGeometry(curve, {
    tubularSegments: clamp(Math.round(curveLength * 105), 16, 84),
    radialSegments: radius > 0.005 ? 10 : 8,
    radiusFn: (u) => radius * (isBowel ? 1.0 : 1.06 - u * 0.14),
    ringAmp: isBowel ? 0.14 : isAirway ? 0.10 : 0,
    ringFreq: isBowel ? Math.max(6, Math.round(curveLength * 28)) : 14,
  });

  return {
    geometry: geo,
    pickRadius: Math.max(0.011, radius * 2.5),
    wantsHalo: true,
  };
}

export class AnatomyStage {
  private readonly container: HTMLElement;
  private readonly callbacks: AnatomyStageCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly shellGroup = new THREE.Group();
  private readonly pathwaysGroup = new THREE.Group();
  private readonly sliceRig: SliceIndicatorRig;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimCyanLight: THREE.DirectionalLight;
  private readonly rimRoseLight: THREE.DirectionalLight;
  private readonly heartLight: THREE.PointLight;
  private readonly floorHandles: FloorReferenceHandles;

  private readonly xrayMaterial: THREE.ShaderMaterial;
  private readonly matteMaterial: THREE.MeshStandardMaterial;
  private readonly wireMaterial: THREE.MeshBasicMaterial;
  private readonly shellMeshes: THREE.Mesh[] = [];

  /* Real 3-axis CT/MRI clipping planes: keep Y <= axialY, X <= sagittalX, Z <= coronalZ. */
  private readonly axialPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.80);
  private readonly sagittalPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.45);
  private readonly coronalPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.22);
  private readonly activeClippingPlanes: THREE.Plane[];

  private readonly visuals: PathwayVisual[] = [];
  private readonly visualById = new Map<string, PathwayVisual>();
  private readonly hitTargetToVisual = new Map<THREE.Object3D, PathwayVisual>();
  private readonly hitTargets: THREE.Object3D[] = [];
  private hasIntegumentaryStructures = false;

  private readonly pulseMesh: THREE.InstancedMesh;
  private readonly pulseGeometry: THREE.SphereGeometry;
  private readonly pulseMaterial: THREE.MeshBasicMaterial;
  private readonly pulseSlots: PulseSlot[] = [];
  private readonly dummyMatrix = new THREE.Matrix4();
  private readonly dummyPos = new THREE.Vector3();
  private readonly dummyScale = new THREE.Vector3();
  private readonly dummyQuat = new THREE.Quaternion();

  private visibleSystems: Record<AnatomySystem, boolean> = {
    integumentary: true,
    muscular: true,
    skeletal: true,
    arterial: true,
    venous: true,
    pulmonary: true,
    organ: true,
    lymphatic: true,
    cns: true,
    peripheral: true,
    autonomic: true,
  };
  private viewMode: AnatomyViewMode = "xray";
  private shellMode: BodyShellMode = "xray";
  private shellOpacity = 0.22;
  private layerPeelDepth = 0.0;
  private sliceState: AnatomySliceState = {
    enabled: false,
    axialY: 1.80,
    sagittalX: 0.45,
    coronalZ: 0.22,
  };
  private physiology: AnatomyPhysiologyState = {
    bpm: 72,
    breathsPerMin: 14,
    flowSpeed: 1.0,
    showPulses: true,
    paused: false,
  };

  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private highlightConnected = true;

  private injuryTargetId: string | null = null;
  private injuryHop1Ids = new Set<string>();
  private injuryHop2Ids = new Set<string>();

  private heartPhase = 0;
  private breathPhase = 0;
  private elapsedSec = 0;
  private physioSec = 0;
  private lastFrameMs = 0;
  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private pointerDownPos: { x: number; y: number } | null = null;
  private cameraFlight: CameraFlight | null = null;

  constructor(container: HTMLElement, callbacks: AnatomyStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeClippingPlanes = [
      this.axialPlane,
      this.sagittalPlane,
      this.coronalPlane,
    ];

    const width = Math.max(1, container.clientWidth || 800);
    const height = Math.max(1, container.clientHeight || 600);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(VIEW_MODE_THEMES.xray.background);
    this.scene.fog = new THREE.Fog(VIEW_MODE_THEMES.xray.fog, 4.6, 10.5);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.04, 24);
    this.fitViewport();
    const defaultPreset = CAMERA_PRESETS[0];
    if (defaultPreset) {
      this.camera.position.set(
        defaultPreset.position[0],
        defaultPreset.position[1],
        defaultPreset.position[2]
      );
    } else {
      this.camera.position.set(0.35, 1.08, 2.55);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.localClippingEnabled = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = VIEW_MODE_THEMES.xray.exposure;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.20;
    this.controls.maxDistance = 4.6;
    this.controls.maxPolarAngle = Math.PI * 0.96;
    if (defaultPreset) {
      this.controls.target.set(
        defaultPreset.target[0],
        defaultPreset.target[1],
        defaultPreset.target[2]
      );
    } else {
      this.controls.target.set(0, 0.92, 0);
    }
    this.controls.update();
    this.controls.addEventListener("start", this.handleControlStart);

    /* Studio 3-point + dual diagnostic rim lighting. */
    this.hemiLight = new THREE.HemisphereLight(0xc2dcff, 0x161d2e, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e8, 1.55);
    this.keyLight.position.set(2.4, 3.2, 3.0);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xc2dcff, 0.56);
    this.fillLight.position.set(-2.3, 1.5, 2.2);
    this.scene.add(this.fillLight);

    this.rimCyanLight = new THREE.DirectionalLight(0x38bdf8, 1.48);
    this.rimCyanLight.position.set(-2.2, 2.3, -2.5);
    this.scene.add(this.rimCyanLight);

    this.rimRoseLight = new THREE.DirectionalLight(0xf43f5e, 0.92);
    this.rimRoseLight.position.set(2.2, 1.8, -2.4);
    this.scene.add(this.rimRoseLight);

    this.heartLight = new THREE.PointLight(0xff4d6d, 0.42, 0.72, 1.8);
    this.heartLight.position.set(0.025, 1.24, 0.04);
    this.scene.add(this.heartLight);

    /* Floor reference disc + calibration rings. */
    this.floorHandles = buildFloorReference();
    this.scene.add(this.floorHandles.group);

    /* Sculpted translucent adult 1.75m body shell (clipping-aware). */
    this.xrayMaterial = createXrayBodyShellMaterial(this.shellOpacity);
    this.matteMaterial = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.72,
      metalness: 0.06,
      transparent: true,
      opacity: this.shellOpacity,
      depthWrite: false,
    });
    this.wireMaterial = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: Math.max(0.14, this.shellOpacity * 0.9),
      depthWrite: false,
    });

    this.shellGroup.name = "adult_body_shell";
    for (const seg of ADULT_BODY_SEGMENTS) {
      const segGroup = createBodySegmentMesh(seg, this.xrayMaterial);
      segGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          this.shellMeshes.push(child);
        }
      });
      this.shellGroup.add(segGroup);
    }
    this.scene.add(this.shellGroup);

    /* Build all interactive multi-system anatomical structures. */
    this.pathwaysGroup.name = "anatomy_pathways";
    this.buildStructures();
    this.scene.add(this.pathwaysGroup);

    /* 3-Axis CT/MRI slice plane indicator rig (never clipped, never raycast). */
    this.sliceRig = new SliceIndicatorRig();
    this.scene.add(this.sliceRig.root);

    /* Instanced physiological pulse beads (vascular, pulmonary, lymphatic, neural). */
    this.pulseGeometry = new THREE.SphereGeometry(0.0054, 10, 8);
    this.pulseMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.pulseMesh = new THREE.InstancedMesh(
      this.pulseGeometry,
      this.pulseMaterial,
      MAX_PULSE_INSTANCES
    );
    this.pulseMesh.count = 0;
    this.pulseMesh.frustumCulled = false;
    this.pulseMesh.renderOrder = 6;
    this.scene.add(this.pulseMesh);

    this.applyViewMode(true);
    this.syncClippingPlanes();
    this.rebuildPulsePool();

    /* Event listeners. */
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointermove", this.handlePointerMove);
    dom.addEventListener("pointerup", this.handlePointerUp);
    dom.addEventListener("pointerleave", this.handlePointerLeave);
    dom.addEventListener("webglcontextlost", this.handleContextLost, false);
    dom.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private buildStructures(): void {
    for (const structure of ALL_ANATOMY_STRUCTURES) {
      if (structure.system === "integumentary") {
        this.hasIntegumentaryStructures = true;
      }

      const group = new THREE.Group();
      group.name = `struct_${structure.id}`;
      const baseColor = new THREE.Color(structure.color);
      const profile =
        SYSTEM_XRAY_PROFILES[structure.system] ?? SYSTEM_XRAY_PROFILES.organ;
      const organKind = structure.organShape?.kind ?? null;
      const isBoneLandmark =
        structure.system === "skeletal" ||
        organKind === "ribcage" ||
        organKind === "spine" ||
        organKind === "skull" ||
        organKind === "pelvis" ||
        organKind === "sternum" ||
        organKind === "clavicle" ||
        organKind === "scapula" ||
        organKind === "femur" ||
        organKind === "humerus";
      const isOrgan =
        structure.system === "organ" ||
        structure.shapeKind === "organ" ||
        organKind !== null;

      const isBreathingLung =
        organKind === "lung_left" ||
        organKind === "lung_right" ||
        structure.id.startsWith("resp-lobe-") ||
        structure.id.startsWith("resp-pleura-");
      const isBreathingDiaphragm = organKind === "diaphragm";
      const isBreathingRib =
        organKind === "ribcage" || structure.id.startsWith("bone-rib-");

      const mainMaterial = new THREE.MeshStandardMaterial({
        color: baseColor.clone(),
        emissive: baseColor.clone(),
        emissiveIntensity: profile.baseEmissive,
        roughness: profile.roughness,
        metalness: profile.metalness,
        transparent: true,
        opacity: profile.solidOpacity,
        depthWrite: profile.solidOpacity > 0.82,
      });

      const xrayMaterial = createRadiographStructureMaterial(baseColor, profile, {
        isBoneLandmark,
      });
      const xrayCoreBase = (
        xrayMaterial.uniforms["uColorCore"]?.value as THREE.Color | undefined
      )?.clone() ?? baseColor.clone();
      const xrayRimBase = (
        xrayMaterial.uniforms["uColorRim"]?.value as THREE.Color | undefined
      )?.clone() ?? new THREE.Color(0x93e5ff);

      const mainMeshes: THREE.Mesh[] = [];
      const hitObjects: THREE.Object3D[] = [];
      let hitMaterial: THREE.MeshBasicMaterial | null = null;
      let curve: THREE.CatmullRomCurve3 | null = null;
      let curveLength = 0;
      let haloMesh: THREE.Mesh | null = null;
      let haloMaterial: THREE.MeshBasicMaterial | null = null;
      const basePosition = new THREE.Vector3(0, 0, 0);
      const baseScale = new THREE.Vector3(1, 1, 1);

      /* Build curved centerline whenever >= 2 points exist (used for physiological pulses & halos). */
      if (structure.points.length >= 2) {
        const vecs = structure.points.map(
          (p) => new THREE.Vector3(p[0], p[1], p[2])
        );
        curve = new THREE.CatmullRomCurve3(vecs, false, "centripetal", 0.45);
        curveLength = Math.max(0.01, curve.getLength());
      }

      if (structure.organShape) {
        const organ = structure.organShape;
        group.position.set(organ.center[0], organ.center[1], organ.center[2]);
        basePosition.copy(group.position);
        if (organ.rotation) {
          group.rotation.set(
            organ.rotation[0],
            organ.rotation[1],
            organ.rotation[2]
          );
        }
        const organGeo = buildOrganShapeGeometry(organ);
        const mesh = new THREE.Mesh(organGeo, mainMaterial);
        mesh.renderOrder =
          structure.system === "integumentary"
            ? 2
            : structure.system === "muscular"
              ? 3
              : isBoneLandmark
                ? 3
                : 4;
        group.add(mesh);
        mainMeshes.push(mesh);
        hitObjects.push(mesh);
      } else if (curve) {
        const built = buildCurveStructureGeometry(structure, curve, curveLength);
        let localOffset: THREE.Vector3 | null = null;
        if (isBreathingLung) {
          built.geometry.computeBoundingBox();
          const box = built.geometry.boundingBox;
          if (box && !box.isEmpty()) {
            localOffset = new THREE.Vector3();
            box.getCenter(localOffset);
            built.geometry.translate(
              -localOffset.x,
              -localOffset.y,
              -localOffset.z
            );
            group.position.copy(localOffset);
            basePosition.copy(localOffset);
          }
        }
        const mainMesh = new THREE.Mesh(built.geometry, mainMaterial);
        mainMesh.renderOrder =
          structure.system === "integumentary"
            ? 2
            : structure.system === "muscular"
              ? 3
              : 4;
        group.add(mainMesh);
        mainMeshes.push(mainMesh);

        if (built.wantsHalo) {
          const haloRadius = clamp(
            structure.radiusMm * 0.00125,
            0.0052,
            0.022
          );
          const haloGeo = new THREE.TubeGeometry(
            curve,
            clamp(Math.round(curveLength * 72), 14, 60),
            haloRadius,
            8,
            false
          );
          if (localOffset) {
            haloGeo.translate(-localOffset.x, -localOffset.y, -localOffset.z);
          }
          haloMaterial = new THREE.MeshBasicMaterial({
            color: baseColor.clone().lerp(WHITE_COLOR, 0.35),
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          });
          haloMesh = new THREE.Mesh(haloGeo, haloMaterial);
          haloMesh.visible = false;
          haloMesh.renderOrder = 5;
          group.add(haloMesh);
        }

        /* Add a generous invisible hit-tube for thin tubular structures, ribs, and lymph chains. */
        if (
          built.wantsHalo ||
          structure.shapeKind === "node_chain" ||
          structure.radiusMm < 9
        ) {
          const hitGeo = new THREE.TubeGeometry(
            curve,
            clamp(Math.round(curveLength * 42), 10, 36),
            built.pickRadius,
            6,
            false
          );
          if (localOffset) {
            hitGeo.translate(-localOffset.x, -localOffset.y, -localOffset.z);
          }
          hitMaterial = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
            colorWrite: false,
          });
          const hitMesh = new THREE.Mesh(hitGeo, hitMaterial);
          // Raycaster tests the mesh directly, so it needs no GPU draw.
          hitMesh.visible = false;
          group.add(hitMesh);
          hitObjects.push(hitMesh);
        } else {
          hitObjects.push(mainMesh);
        }
      } else if (structure.points.length === 1 && structure.points[0]) {
        const pt = structure.points[0];
        const radius = clamp(structure.radiusMm * 0.00085, 0.008, 0.025);
        const nodeGeo = new THREE.SphereGeometry(radius, 14, 12);
        const nodeMesh = new THREE.Mesh(nodeGeo, mainMaterial);
        nodeMesh.position.set(pt[0], pt[1], pt[2]);
        nodeMesh.renderOrder = 4;
        group.add(nodeMesh);
        mainMeshes.push(nodeMesh);
        hitObjects.push(nodeMesh);
      }

      const effectiveLayerDepth = resolveLayerDepth(structure);
      const initialOpacity = profile.xrayOpacity;
      const visual: PathwayVisual = {
        structure,
        group,
        curve,
        curveLength,
        baseColor,
        xrayCoreBase,
        xrayRimBase,
        profile,
        mainMeshes,
        mainMaterial,
        xrayMaterial,
        haloMesh,
        haloMaterial,
        hitObjects,
        hitMaterial,
        isOrgan,
        isBoneLandmark,
        isBreathingLung,
        isBreathingDiaphragm,
        isBreathingRib,
        organKind,
        effectiveLayerDepth,
        basePosition,
        baseScale,
        peelAlpha: 1.0,
        isPeeledOut: false,
        currentTier: "normal",
        currentOpacity: initialOpacity,
        targetOpacity: initialOpacity,
        currentEmissive: profile.baseEmissive,
        targetEmissive: profile.baseEmissive,
        currentHaloOpacity: 0,
        targetHaloOpacity: 0,
      };

      this.visuals.push(visual);
      this.visualById.set(structure.id, visual);
      for (const hit of hitObjects) {
        this.hitTargetToVisual.set(hit, visual);
        this.hitTargets.push(hit);
      }
      this.pathwaysGroup.add(group);
    }
  }

  private computePeelAlpha(effectiveDepth: number): number {
    const peel = this.layerPeelDepth;
    if (peel <= 0.001 || effectiveDepth >= peel) return 1.0;
    const over = peel - effectiveDepth;
    const fadeWindow = 0.65;
    if (over >= fadeWindow) return 0.0;
    return smoothstep01(1 - over / fadeWindow);
  }

  private getBaseModeAppearance(v: PathwayVisual): {
    opacity: number;
    emissive: number;
    color: THREE.Color;
    depthWrite: boolean;
  } {
    const p = v.profile;
    const isBoneLandmark = v.isBoneLandmark;

    if (this.viewMode === "xray") {
      const xrayOp = isBoneLandmark ? SYSTEM_XRAY_PROFILES.skeletal.xrayOpacity : p.xrayOpacity;
      return {
        opacity: xrayOp,
        emissive: isBoneLandmark ? 0.32 : p.baseEmissive,
        color: v.baseColor,
        depthWrite: isBoneLandmark ? true : p.xrayDepthWrite,
      };
    }

    if (this.viewMode === "ct_slice") {
      const op = isBoneLandmark ? 0.98 : p.ctOpacity;
      return {
        opacity: op,
        emissive: isBoneLandmark ? 0.36 : p.ctEmissive,
        color: isBoneLandmark ? CT_BONE_COLOR : v.baseColor,
        depthWrite: op > 0.78,
      };
    }

    if (this.viewMode === "peel") {
      const op = isBoneLandmark ? 1.0 : p.peelOpacity;
      return {
        opacity: op,
        emissive: isBoneLandmark ? 0.08 : p.baseEmissive * 0.72,
        color: isBoneLandmark ? PEEL_BONE_COLOR : v.baseColor,
        depthWrite: op > 0.78,
      };
    }

    if (this.viewMode === "wireframe") {
      return {
        opacity: v.structure.system === "integumentary" ? 0.32 : 0.88,
        emissive: 0.58,
        color: v.baseColor,
        depthWrite: false,
      };
    }

    /* "solid" mode — clean bright anatomical textbook shading. */
    const op = isBoneLandmark ? 0.96 : p.solidOpacity;
    return {
      opacity: op,
      emissive: p.baseEmissive,
      color: isBoneLandmark ? PEEL_BONE_COLOR : v.baseColor,
      depthWrite: op > 0.80,
    };
  }

  private getConnectedIdSet(id: string | null): Set<string> {
    const out = new Set<string>();
    if (!id || !this.highlightConnected) return out;
    for (const neighbor of getConnectedStructures(id)) {
      out.add(neighbor.id);
    }
    return out;
  }

  private recomputeInjuryCascade(): void {
    this.injuryHop1Ids.clear();
    this.injuryHop2Ids.clear();
    if (!this.injuryTargetId) return;

    const hop1 = getConnectedStructures(this.injuryTargetId);
    for (const n1 of hop1) {
      if (n1.id !== this.injuryTargetId) {
        this.injuryHop1Ids.add(n1.id);
      }
    }

    for (const h1Id of this.injuryHop1Ids) {
      const hop2 = getConnectedStructures(h1Id);
      for (const n2 of hop2) {
        if (n2.id !== this.injuryTargetId && !this.injuryHop1Ids.has(n2.id)) {
          this.injuryHop2Ids.add(n2.id);
        }
      }
    }
  }

  private applyViewMode(immediate = false): void {
    const theme = VIEW_MODE_THEMES[this.viewMode];
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(theme.background);
    } else {
      this.scene.background = new THREE.Color(theme.background);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(theme.fog);
    }
    this.renderer.toneMappingExposure = theme.exposure;
    this.hemiLight.intensity = theme.hemiIntensity;
    this.keyLight.intensity = theme.keyIntensity;
    this.fillLight.intensity = theme.fillIntensity;
    this.rimCyanLight.intensity = theme.rimCyanIntensity;
    this.rimRoseLight.intensity = theme.rimRoseIntensity;
    this.floorHandles.accentRingMat.color.setHex(theme.floorAccentColor);
    this.floorHandles.crossMat.color.setHex(theme.floorAccentColor);
    this.floorHandles.diskMat.opacity = theme.floorBaseOpacity;

    const useXrayShader = this.viewMode === "xray";
    const isWire = this.viewMode === "wireframe";
    const needDoubleSide =
      this.sliceState.enabled ||
      this.viewMode === "ct_slice" ||
      this.viewMode === "xray";

    for (const v of this.visuals) {
      v.mainMaterial.wireframe = isWire;
      v.mainMaterial.side = needDoubleSide ? THREE.DoubleSide : THREE.FrontSide;
      v.xrayMaterial.side =
        this.sliceState.enabled || v.structure.system === "integumentary"
          ? THREE.DoubleSide
          : THREE.FrontSide;

      const activeMat: THREE.Material = useXrayShader
        ? v.xrayMaterial
        : v.mainMaterial;
      for (const mesh of v.mainMeshes) {
        if (mesh.material !== activeMat) {
          mesh.material = activeMat;
        }
      }
    }

    this.applyShellMode();
    this.applyHighlightTargets(immediate);
  }

  private syncClippingPlanes(): void {
    const enabled = this.sliceState.enabled;
    this.axialPlane.constant = this.sliceState.axialY;
    this.sagittalPlane.constant = this.sliceState.sagittalX;
    this.coronalPlane.constant = this.sliceState.coronalZ;

    const planes = enabled ? this.activeClippingPlanes : [];
    const activeFlags = this.sliceRig.update(
      this.sliceState,
      this.viewMode,
      this.elapsedSec
    );
    const maskX = activeFlags.sagittalActive ? 1 : 0;
    const maskY = activeFlags.axialActive ? 1 : 0;
    const maskZ = activeFlags.coronalActive ? 1 : 0;

    const applyShaderSliceUniforms = (mat: THREE.ShaderMaterial): void => {
      mat.clippingPlanes = planes;
      const uEn = mat.uniforms["uSliceEnabled"];
      const uPl = mat.uniforms["uSlicePlanes"];
      const uMk = mat.uniforms["uSliceActiveMask"];
      if (uEn) uEn.value = enabled ? 1.0 : 0.0;
      if (uPl && uPl.value instanceof THREE.Vector3) {
        uPl.value.set(
          this.sliceState.sagittalX,
          this.sliceState.axialY,
          this.sliceState.coronalZ
        );
      }
      if (uMk && uMk.value instanceof THREE.Vector3) {
        uMk.value.set(maskX, maskY, maskZ);
      }
    };

    const needDoubleSide =
      enabled || this.viewMode === "ct_slice" || this.viewMode === "xray";

    for (const v of this.visuals) {
      v.mainMaterial.clippingPlanes = planes;
      v.mainMaterial.side = needDoubleSide ? THREE.DoubleSide : THREE.FrontSide;
      applyShaderSliceUniforms(v.xrayMaterial);
      v.xrayMaterial.side =
        enabled || v.structure.system === "integumentary"
          ? THREE.DoubleSide
          : THREE.FrontSide;
      if (v.hitMaterial) {
        v.hitMaterial.side = enabled ? THREE.DoubleSide : THREE.FrontSide;
      }
      if (v.haloMaterial) {
        v.haloMaterial.clippingPlanes = planes;
      }
    }

    applyShaderSliceUniforms(this.xrayMaterial);
    this.xrayMaterial.side = enabled ? THREE.DoubleSide : THREE.FrontSide;
    this.matteMaterial.clippingPlanes = planes;
    this.matteMaterial.side = enabled ? THREE.DoubleSide : THREE.FrontSide;
    this.wireMaterial.clippingPlanes = planes;
    this.pulseMaterial.clippingPlanes = planes;
  }

  private applyHighlightTargets(immediate = false): void {
    const hasInjury = this.injuryTargetId !== null;
    const connectedIds = this.getConnectedIdSet(this.selectedId);
    const hasSelection = this.selectedId !== null;

    for (const v of this.visuals) {
      const sysVisible = this.visibleSystems[v.structure.system] !== false;
      v.peelAlpha = this.computePeelAlpha(v.effectiveLayerDepth);
      v.isPeeledOut = v.peelAlpha <= 0.03;

      const visible = sysVisible && !v.isPeeledOut;
      v.group.visible = visible;
      if (!visible) continue;

      const id = v.structure.id;
      const isSelected = id === this.selectedId;
      const isHovered = id === this.hoveredId;
      const isConnected = connectedIds.has(id);

      let tier: HighlightTier = "normal";
      if (hasInjury) {
        if (id === this.injuryTargetId) {
          tier = "injury_root";
        } else if (this.injuryHop1Ids.has(id)) {
          tier = "injury_hop1";
        } else if (this.injuryHop2Ids.has(id)) {
          tier = "injury_hop2";
        } else if (isSelected) {
          tier = "selected";
        } else if (isHovered) {
          tier = "hovered";
        } else {
          tier = "dimmed";
        }
      } else {
        if (isSelected) {
          tier = "selected";
        } else if (isConnected) {
          tier = "connected";
        } else if (isHovered) {
          tier = "hovered";
        } else if (hasSelection) {
          tier = "dimmed";
        }
      }

      v.currentTier = tier;
      const base = this.getBaseModeAppearance(v);
      const peel = v.peelAlpha;

      const uHighlightColor = v.xrayMaterial.uniforms["uHighlightColor"]?.value as
        | THREE.Color
        | undefined;
      const uHighlightMix = v.xrayMaterial.uniforms["uHighlightMix"];

      if (tier === "injury_root") {
        v.targetOpacity = 1.0 * peel;
        v.targetEmissive = 1.38;
        v.targetHaloOpacity = 0.72 * peel;
        v.mainMaterial.color.copy(INJURY_ROOT_COLOR);
        v.mainMaterial.emissive.copy(INJURY_ROOT_COLOR);
        v.mainMaterial.depthWrite = peel > 0.85;
        if (v.haloMaterial) v.haloMaterial.color.copy(INJURY_ROOT_FLASH);
        if (uHighlightColor) uHighlightColor.copy(INJURY_ROOT_COLOR);
        if (uHighlightMix) uHighlightMix.value = 0.92;
      } else if (tier === "injury_hop1") {
        v.targetOpacity = 0.94 * peel;
        v.targetEmissive = 0.92;
        v.targetHaloOpacity = 0.44 * peel;
        v.mainMaterial.color.copy(INJURY_HOP1_COLOR);
        v.mainMaterial.emissive.copy(INJURY_HOP1_COLOR);
        v.mainMaterial.depthWrite = peel > 0.85 && !v.isOrgan;
        if (v.haloMaterial) v.haloMaterial.color.copy(INJURY_HOP1_COLOR);
        if (uHighlightColor) uHighlightColor.copy(INJURY_HOP1_COLOR);
        if (uHighlightMix) uHighlightMix.value = 0.82;
      } else if (tier === "injury_hop2") {
        v.targetOpacity = 0.78 * peel;
        v.targetEmissive = 0.56;
        v.targetHaloOpacity = 0.24 * peel;
        v.mainMaterial.color.copy(INJURY_HOP2_COLOR);
        v.mainMaterial.emissive.copy(INJURY_HOP2_COLOR);
        v.mainMaterial.depthWrite = false;
        if (v.haloMaterial) v.haloMaterial.color.copy(INJURY_HOP2_COLOR);
        if (uHighlightColor) uHighlightColor.copy(INJURY_HOP2_COLOR);
        if (uHighlightMix) uHighlightMix.value = 0.64;
      } else if (tier === "selected") {
        v.targetOpacity = (v.isOrgan ? 0.92 : 1.0) * peel;
        v.targetEmissive = v.isOrgan ? 0.68 : 1.35;
        v.targetHaloOpacity = 0.56 * peel;
        v.mainMaterial.color.copy(base.color).lerp(WHITE_COLOR, 0.34);
        v.mainMaterial.emissive.copy(v.baseColor);
        v.mainMaterial.depthWrite = peel > 0.85 && !v.isOrgan;
        if (v.haloMaterial) {
          v.haloMaterial.color.copy(v.baseColor).lerp(WHITE_COLOR, 0.35);
        }
        if (uHighlightColor) {
          uHighlightColor.copy(v.xrayRimBase).lerp(WHITE_COLOR, 0.55);
        }
        if (uHighlightMix) uHighlightMix.value = 0.55;
      } else if (tier === "connected") {
        v.targetOpacity = (v.isOrgan ? 0.78 : 0.96) * peel;
        v.targetEmissive = v.isOrgan ? 0.44 : 0.92;
        v.targetHaloOpacity = (isHovered ? 0.42 : 0.28) * peel;
        v.mainMaterial.color.copy(base.color).lerp(WHITE_COLOR, 0.22);
        v.mainMaterial.emissive.copy(v.baseColor);
        v.mainMaterial.depthWrite = peel > 0.85 && !v.isOrgan;
        if (v.haloMaterial) {
          v.haloMaterial.color.copy(v.baseColor).lerp(WHITE_COLOR, 0.35);
        }
        if (uHighlightColor) {
          uHighlightColor.copy(v.xrayRimBase).lerp(WHITE_COLOR, 0.35);
        }
        if (uHighlightMix) uHighlightMix.value = 0.32;
      } else if (tier === "hovered") {
        v.targetOpacity = (v.isOrgan ? 0.84 : 1.0) * peel;
        v.targetEmissive = v.isOrgan ? 0.50 : 1.05;
        v.targetHaloOpacity = 0.36 * peel;
        v.mainMaterial.color.copy(base.color).lerp(WHITE_COLOR, 0.24);
        v.mainMaterial.emissive.copy(v.baseColor);
        v.mainMaterial.depthWrite = peel > 0.85 && !v.isOrgan;
        if (v.haloMaterial) {
          v.haloMaterial.color.copy(v.baseColor).lerp(WHITE_COLOR, 0.35);
        }
        if (uHighlightColor) {
          uHighlightColor.copy(v.xrayRimBase).lerp(WHITE_COLOR, 0.42);
        }
        if (uHighlightMix) uHighlightMix.value = 0.38;
      } else if (tier === "dimmed") {
        const boneContextFloor =
          v.isBoneLandmark && this.viewMode === "xray" ? 0.16 : 0.10;
        v.targetOpacity =
          (v.structure.system === "integumentary" ? 0.04 : boneContextFloor) *
          peel;
        v.targetEmissive = 0.04;
        v.targetHaloOpacity = 0;
        v.mainMaterial.color.copy(base.color);
        v.mainMaterial.emissive.copy(v.baseColor);
        v.mainMaterial.depthWrite = false;
        if (uHighlightMix) uHighlightMix.value = 0.0;
      } else {
        v.targetOpacity = base.opacity * peel;
        v.targetEmissive = base.emissive;
        v.targetHaloOpacity = 0;
        v.mainMaterial.color.copy(base.color);
        v.mainMaterial.emissive.copy(v.baseColor);
        v.mainMaterial.depthWrite = base.depthWrite && peel > 0.88;
        if (uHighlightMix) uHighlightMix.value = 0.0;
      }

      v.xrayMaterial.depthWrite =
        v.currentTier === "dimmed"
          ? false
          : (v.isBoneLandmark || v.profile.xrayDepthWrite) &&
            v.targetOpacity > 0.72 &&
            peel > 0.88;

      if (immediate) {
        v.currentOpacity = v.targetOpacity;
        v.currentEmissive = v.targetEmissive;
        v.currentHaloOpacity = v.targetHaloOpacity;
        v.mainMaterial.opacity = v.currentOpacity;
        v.mainMaterial.emissiveIntensity = v.currentEmissive;
        const uOp = v.xrayMaterial.uniforms["uOpacity"];
        const uEm = v.xrayMaterial.uniforms["uEmissiveBoost"];
        if (uOp) uOp.value = v.currentOpacity;
        if (uEm) uEm.value = v.currentEmissive;
        if (v.haloMesh && v.haloMaterial) {
          v.haloMaterial.opacity = v.currentHaloOpacity;
          v.haloMesh.visible = v.currentHaloOpacity > 0.01;
        }
      }
    }
  }

  private rebuildPulsePool(): void {
    this.pulseSlots.length = 0;
    const hasInjury = this.injuryTargetId !== null;
    const connectedIds = this.getConnectedIdSet(this.selectedId);

    const eligible = this.visuals.filter((v) => {
      if (!v.curve || v.curveLength <= 0.025) return false;
      if (!v.group.visible || v.isPeeledOut) return false;
      const sys = v.structure.system;
      if (
        sys === "arterial" ||
        sys === "venous" ||
        sys === "pulmonary" ||
        sys === "lymphatic" ||
        sys === "cns" ||
        sys === "peripheral" ||
        sys === "autonomic"
      ) {
        return true;
      }
      /* Allow GI motility or injured bone/muscle pathways only when actively targeted in injury cascade. */
      if (
        hasInjury &&
        (v.structure.id === this.injuryTargetId ||
          this.injuryHop1Ids.has(v.structure.id))
      ) {
        return true;
      }
      return false;
    });

    if (eligible.length === 0) {
      this.pulseMesh.count = 0;
      return;
    }

    const pushSlots = (
      visual: PathwayVisual,
      count: number,
      isFocus: boolean,
      colorOverride?: THREE.Color
    ): void => {
      const sys = visual.structure.system;
      const isNerve =
        sys === "cns" || sys === "peripheral" || sys === "autonomic";
      const isLymph = sys === "lymphatic";
      const baseDir = visual.structure.flowDirection === -1 ? -1 : 1;
      const rawSpeed = isNerve
        ? sys === "cns"
          ? 1.55
          : sys === "peripheral"
            ? 1.40
            : 1.05
        : sys === "arterial"
          ? 0.94
          : sys === "pulmonary"
            ? 0.82
            : isLymph
              ? 0.34
              : 0.54;
      const speedNorm = clamp(
        (rawSpeed / Math.max(0.18, visual.curveLength)) *
          (isNerve ? 0.24 : isLymph ? 0.14 : 0.16),
        0.10,
        1.15
      );
      const baseColor = colorOverride
        ? colorOverride.clone()
        : new THREE.Color(SYSTEM_PULSE_COLORS[sys] ?? 0xffffff).lerp(
            visual.baseColor,
            0.22
          );

      for (let i = 0; i < count; i++) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) return;
        const beadColor = baseColor.clone();
        if (isFocus && !colorOverride) {
          beadColor.lerp(WHITE_COLOR, 0.45);
        }
        this.pulseSlots.push({
          visual,
          t: (i + Math.random() * 0.25) / Math.max(1, count),
          speed: speedNorm * (isFocus ? 1.18 : 1.0),
          dir: baseDir,
          scale: isFocus
            ? isNerve
              ? 1.58
              : 1.78
            : isLymph
              ? 0.88
              : isNerve
                ? 0.92
                : 1.05,
          color: beadColor,
          isFocus,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    /* 1. Injury cascade priority pulses when injury mode is active. */
    if (hasInjury) {
      const rootVis = eligible.find((v) => v.structure.id === this.injuryTargetId);
      if (rootVis) {
        pushSlots(
          rootVis,
          clamp(Math.round(rootVis.curveLength * 26), 8, 28),
          true,
          INJURY_ROOT_FLASH
        );
      }
      for (const v of eligible) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
        if (this.injuryHop1Ids.has(v.structure.id)) {
          pushSlots(
            v,
            clamp(Math.round(v.curveLength * 14), 4, 14),
            true,
            INJURY_HOP1_COLOR
          );
        }
      }
      for (const v of eligible) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
        if (this.injuryHop2Ids.has(v.structure.id)) {
          pushSlots(
            v,
            clamp(Math.round(v.curveLength * 8), 2, 8),
            true,
            INJURY_HOP2_COLOR
          );
        }
      }
    }

    /* 2. High-density pulses on the selected pathway. */
    if (this.selectedId && this.selectedId !== this.injuryTargetId) {
      const sel = eligible.find((v) => v.structure.id === this.selectedId);
      if (sel) {
        const denseCount = clamp(Math.round(sel.curveLength * 22), 6, 26);
        pushSlots(sel, denseCount, true);
      }
    }

    /* 3. Medium-density pulses on connected upstream/downstream partners. */
    if (!hasInjury && connectedIds.size > 0) {
      for (const v of eligible) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
        if (connectedIds.has(v.structure.id)) {
          const count = clamp(Math.round(v.curveLength * 11), 3, 12);
          pushSlots(v, count, true);
        }
      }
    }

    /* 4. Ambient physiological flow across remaining visible pathways. */
    const remainingBudget = MAX_PULSE_INSTANCES - this.pulseSlots.length;
    if (remainingBudget > 0) {
      const ambientTargets = eligible.filter(
        (v) =>
          v.structure.id !== this.selectedId &&
          v.structure.id !== this.injuryTargetId &&
          !connectedIds.has(v.structure.id) &&
          !this.injuryHop1Ids.has(v.structure.id) &&
          !this.injuryHop2Ids.has(v.structure.id)
      );
      if (ambientTargets.length > 0) {
        const perPath = Math.max(
          1,
          Math.min(3, Math.floor(remainingBudget / ambientTargets.length))
        );
        for (const v of ambientTargets) {
          if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
          const lengthFactor =
            v.curveLength > 0.45 ? perPath : Math.min(2, perPath);
          pushSlots(
            v,
            this.selectedId || hasInjury
              ? Math.min(1, lengthFactor)
              : lengthFactor,
            false
          );
        }
      }
    }

    this.pulseMesh.count = this.pulseSlots.length;
    for (let i = 0; i < this.pulseSlots.length; i++) {
      const slot = this.pulseSlots[i];
      if (slot) {
        this.pulseMesh.setColorAt(i, slot.color);
      }
    }
    if (this.pulseMesh.instanceColor) {
      this.pulseMesh.instanceColor.needsUpdate = true;
    }
    this.pulseMesh.visible =
      this.physiology.showPulses && this.pulseSlots.length > 0;
  }

  private applyShellMode(): void {
    if (this.shellMode === "hidden" || this.shellOpacity === 0) {
      this.shellGroup.visible = false;
      return;
    }

    /* In Peel mode, smoothly fade & hide the generic outer silhouette once skin peels away
       (or keep it subtle when real integumentary cutaneous shells are already displayed). */
    const peelFactor = smoothstep01(1 - this.layerPeelDepth / 0.85);
    if (this.viewMode === "peel" && peelFactor <= 0.04) {
      this.shellGroup.visible = false;
      return;
    }

    this.shellGroup.visible = true;

    let effectiveMode: BodyShellMode = this.shellMode;
    let opacityScale = 1.0;

    if (this.viewMode === "wireframe") {
      effectiveMode = "wireframe";
      opacityScale = 0.85;
    } else if (this.viewMode === "ct_slice") {
      effectiveMode = "xray";
      opacityScale = 0.55;
    } else if (this.viewMode === "peel") {
      opacityScale =
        peelFactor *
        (this.hasIntegumentaryStructures && this.visibleSystems.integumentary
          ? 0.28
          : 0.92);
    } else if (this.viewMode === "xray") {
      opacityScale = 0.42 + 0.58 * peelFactor;
    }

    const scaledOpacity = clamp(this.shellOpacity * opacityScale, 0.03, 0.95);
    let activeMat: THREE.Material = this.xrayMaterial;

    if (effectiveMode === "xray") {
      const u = this.xrayMaterial.uniforms["uOpacity"];
      if (u) u.value = scaledOpacity;
      activeMat = this.xrayMaterial;
    } else if (effectiveMode === "matte") {
      this.matteMaterial.opacity = clamp(scaledOpacity * 1.45, 0.06, 0.90);
      this.matteMaterial.depthWrite = this.matteMaterial.opacity > 0.72;
      activeMat = this.matteMaterial;
    } else if (effectiveMode === "wireframe") {
      this.wireMaterial.opacity = clamp(scaledOpacity * 1.35, 0.08, 0.65);
      activeMat = this.wireMaterial;
    }

    for (const mesh of this.shellMeshes) {
      if (mesh.material !== activeMat) {
        mesh.material = activeMat;
      }
    }
  }

  private isPointClipped(point: THREE.Vector3): boolean {
    if (!this.sliceState.enabled) return false;
    return (
      this.axialPlane.distanceToPoint(point) < -0.001 ||
      this.sagittalPlane.distanceToPoint(point) < -0.001 ||
      this.coronalPlane.distanceToPoint(point) < -0.001
    );
  }

  private pickStructure(clientX: number, clientY: number): PathwayVisual | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const activeTargets = this.hitTargets.filter((obj) => {
      const v = this.hitTargetToVisual.get(obj);
      if (!v) return false;
      /* Disable picking on hidden or actively peeling-out outer layers so J can click straight through! */
      return v.group.visible && !v.isPeeledOut && v.peelAlpha >= 0.35;
    });
    const hits = this.raycaster.intersectObjects(activeTargets, false);
    if (hits.length === 0) return null;

    const isTranslucentXray =
      this.viewMode === "xray" || this.viewMode === "ct_slice";

    let softVeilFallback: PathwayVisual | null = null;
    let organFallback: PathwayVisual | null = null;

    for (const hit of hits) {
      if (this.isPointClipped(hit.point)) continue;
      const visual = this.hitTargetToVisual.get(hit.object);
      if (!visual || !visual.group.visible || visual.isPeeledOut) continue;

      const isGhostVeil =
        (isTranslucentXray &&
          (visual.structure.system === "integumentary" ||
            (visual.structure.system === "muscular" &&
              visual.currentOpacity < 0.32))) ||
        (this.viewMode === "solid" &&
          visual.structure.system === "integumentary" &&
          visual.currentOpacity < 0.36);

      if (isGhostVeil) {
        if (!softVeilFallback) softVeilFallback = visual;
        continue;
      }

      /* In Peel dissection mode, solid opaque outer skin/muscle stops clicks naturally until peeled back. */
      if (this.viewMode === "peel" && visual.currentOpacity >= 0.65) {
        return visual;
      }

      /* Prefer focused thin vessels/nerves/bones over translucent enveloping organs like ribcage! */
      if (!visual.isOrgan || visual.isBoneLandmark) {
        return visual;
      }
      if (!organFallback) organFallback = visual;
    }

    return organFallback ?? softVeilFallback;
  }

  private readonly handleControlStart = (): void => {
    this.cameraFlight = null;
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const hit = this.pickStructure(e.clientX, e.clientY);
    const nextHoverId = hit ? hit.structure.id : null;

    if (nextHoverId !== this.hoveredId) {
      this.hoveredId = nextHoverId;
      this.applyHighlightTargets(false);
    }

    if (hit) {
      this.renderer.domElement.style.cursor = "pointer";
      this.callbacks.onHover({
        id: hit.structure.id,
        name: hit.structure.name,
        system: hit.structure.system,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else {
      this.renderer.domElement.style.cursor = "grab";
      this.callbacks.onHover(null);
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    const down = this.pointerDownPos;
    this.pointerDownPos = null;
    if (!down || e.button !== 0) return;

    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (dx * dx + dy * dy > CLICK_DRAG_THRESHOLD_PX * CLICK_DRAG_THRESHOLD_PX) {
      return;
    }

    const hit = this.pickStructure(e.clientX, e.clientY);
    const nextId = hit ? hit.structure.id : null;
    this.setSelected(nextId, this.highlightConnected);
    this.callbacks.onSelect(nextId);
  };

  private readonly handlePointerLeave = (): void => {
    this.pointerDownPos = null;
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.applyHighlightTargets(false);
    }
    this.renderer.domElement.style.cursor = "grab";
    this.callbacks.onHover(null);
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.(true);
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost?.(false);
  };

  private fitViewport(): void {
    // Leave room for feet and hands in the full-body view, even in tall tabs.
    this.camera.zoom = Math.min(0.91, 1.9 * this.camera.aspect);
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.fitViewport();
    this.renderer.setSize(width, height, false);
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (this.contextLost) return;

    const dt = clamp((nowMs - this.lastFrameMs) * 0.001, 0, 0.05);
    this.lastFrameMs = nowMs;
    this.elapsedSec += dt;

    /* Advance live physiological heartbeat & breathing cycles (respecting pause). */
    const physDt = this.physiology.paused ? 0 : dt;
    this.physioSec += physDt;
    const bpm = clamp(this.physiology.bpm, 30, 180);
    const breathsPerMin = clamp(this.physiology.breathsPerMin, 6, 40);
    this.heartPhase = (this.heartPhase + physDt * (bpm / 60)) % 1;
    this.breathPhase = (this.breathPhase + physDt * (breathsPerMin / 60)) % 1;

    const beat = systolicWave(this.heartPhase);
    const breath = respiratoryWave(this.breathPhase);

    /* Keep CT/MRI slice frame subtle glow animated. */
    if (this.sliceState.enabled) {
      this.sliceRig.update(this.sliceState, this.viewMode, this.elapsedSec);
    }

    /* Thoracic heartbeat point light pulse. */
    this.heartLight.intensity =
      (this.visibleSystems.organ ? 0.36 : 0.14) + beat * 0.52;

    const lerpAlpha = 1 - Math.exp(-dt * 10.0);
    const haloPulse = 0.86 + 0.14 * Math.sin(this.elapsedSec * 5.2);
    const injuryPulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 6.8);
    const hop1Wave = 0.5 + 0.5 * Math.sin(this.elapsedSec * 4.4 - 0.9);
    const isXrayMode = this.viewMode === "xray";

    for (const v of this.visuals) {
      if (!v.group.visible) continue;

      if (Math.abs(v.currentOpacity - v.targetOpacity) > 0.0015) {
        v.currentOpacity += (v.targetOpacity - v.currentOpacity) * lerpAlpha;
      } else {
        v.currentOpacity = v.targetOpacity;
      }

      if (Math.abs(v.currentEmissive - v.targetEmissive) > 0.0015) {
        v.currentEmissive += (v.targetEmissive - v.currentEmissive) * lerpAlpha;
      } else {
        v.currentEmissive = v.targetEmissive;
      }

      let extraEmissive = 0;
      if (v.currentTier === "injury_root") {
        extraEmissive += 0.58 * injuryPulse;
        TEMP_COLOR.copy(INJURY_ROOT_COLOR).lerp(
          INJURY_ROOT_FLASH,
          injuryPulse * 0.65
        );
        v.mainMaterial.color.copy(TEMP_COLOR);
        v.mainMaterial.emissive.copy(TEMP_COLOR);
        const uHc = v.xrayMaterial.uniforms["uHighlightColor"]?.value as
          | THREE.Color
          | undefined;
        if (uHc) uHc.copy(TEMP_COLOR);
      } else if (v.currentTier === "injury_hop1") {
        extraEmissive += 0.28 * hop1Wave;
      } else if (v.currentTier === "selected") {
        extraEmissive += 0.22 * (0.5 + 0.5 * Math.sin(this.elapsedSec * 4.5));
      }

      /* Physiological organ & thoracic biomechanics. */
      if (v.organKind === "heart") {
        const radial = 1 + beat * 0.082;
        const axial = 1 + beat * 0.052;
        v.group.scale.set(
          v.baseScale.x * radial,
          v.baseScale.y * axial,
          v.baseScale.z * radial
        );
        extraEmissive += beat * 0.30;
      } else if (v.isBreathingLung) {
        const b = 1 + breath * 0.048;
        const by = 1 + breath * 0.028;
        v.group.scale.set(
          v.baseScale.x * b,
          v.baseScale.y * by,
          v.baseScale.z * b
        );
      } else if (v.isBreathingDiaphragm) {
        /* Diaphragm contracts downward and flattens slightly on inhalation! */
        v.group.position.set(
          v.basePosition.x,
          v.basePosition.y - breath * 0.015,
          v.basePosition.z
        );
        v.group.scale.set(
          v.baseScale.x * (1 + breath * 0.024),
          v.baseScale.y * (1 - breath * 0.20),
          v.baseScale.z * (1 + breath * 0.024)
        );
      } else if (v.isBreathingRib) {
        const b = 1 + breath * 0.020;
        v.group.position.set(
          v.basePosition.x,
          v.basePosition.y + breath * 0.0025,
          v.basePosition.z
        );
        v.group.scale.set(v.baseScale.x * b, v.baseScale.y, v.baseScale.z * b);
      }

      const finalEmissive = v.currentEmissive + extraEmissive;
      if (isXrayMode) {
        const uOp = v.xrayMaterial.uniforms["uOpacity"];
        const uEm = v.xrayMaterial.uniforms["uEmissiveBoost"];
        if (uOp) uOp.value = v.currentOpacity;
        if (uEm) uEm.value = finalEmissive;
      } else {
        v.mainMaterial.opacity = v.currentOpacity;
        v.mainMaterial.emissiveIntensity = finalEmissive;
      }

      if (v.haloMesh && v.haloMaterial) {
        v.currentHaloOpacity +=
          (v.targetHaloOpacity - v.currentHaloOpacity) * lerpAlpha;
        const effectiveHalo =
          v.currentTier === "injury_root"
            ? v.currentHaloOpacity * (0.72 + 0.42 * injuryPulse)
            : v.currentTier === "selected"
              ? v.currentHaloOpacity * haloPulse
              : v.currentHaloOpacity;
        v.haloMaterial.opacity = effectiveHalo;
        v.haloMesh.visible = effectiveHalo > 0.01;
      }
    }

    /* Animate physiological blood, lymph & nerve impulse beads along curves. */
    this.pulseMesh.visible =
      this.physiology.showPulses && this.pulseSlots.length > 0;
    if (this.pulseMesh.visible) {
      const hasFocus = this.selectedId !== null || this.injuryTargetId !== null;
      const heartRateScale = bpm / 72;
      const breathRateScale = breathsPerMin / 14;
      const systolicSurge = (0.58 + beat * 1.10) * heartRateScale;
      const breathPump = (0.76 + breath * 0.52) * breathRateScale;
      const baseFlow = this.physiology.paused ? 0 : this.physiology.flowSpeed;

      for (let i = 0; i < this.pulseSlots.length; i++) {
        const slot = this.pulseSlots[i];
        if (!slot) continue;
        const curve = slot.visual.curve;
        if (!curve || !slot.visual.group.visible || slot.visual.isPeeledOut) {
          this.dummyScale.set(0, 0, 0);
          this.dummyMatrix.compose(
            this.dummyPos.set(0, -10, 0),
            this.dummyQuat,
            this.dummyScale
          );
          this.pulseMesh.setMatrixAt(i, this.dummyMatrix);
          continue;
        }

        const sys = slot.visual.structure.system;
        const physMult =
          sys === "arterial"
            ? systolicSurge
            : sys === "pulmonary"
              ? slot.visual.structure.id.startsWith("resp-")
                ? breathPump
                : systolicSurge * 0.92
              : sys === "venous"
                ? 0.72 + breath * 0.35
                : sys === "lymphatic"
                  ? 0.65 + breath * 0.55
                  : 1.0;

        if (baseFlow > 0) {
          slot.t =
            (((slot.t + physDt * slot.speed * slot.dir * baseFlow * physMult) %
              1) +
              1) %
            1;
        }

        curve.getPointAt(slot.t, this.dummyPos);

        const edgeFade = Math.sin(slot.t * Math.PI);
        const dimFactor = hasFocus && !slot.isFocus ? 0.30 : 1.0;
        const shimmer =
          0.88 + 0.16 * Math.sin(this.physioSec * 7 + slot.phase);
        const s =
          slot.scale *
          slot.visual.peelAlpha *
          dimFactor *
          shimmer *
          Math.max(0.25, edgeFade);

        this.dummyScale.set(s, s, s);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.pulseMesh.setMatrixAt(i, this.dummyMatrix);
      }
      this.pulseMesh.instanceMatrix.needsUpdate = true;
    }

    /* Smooth camera flight animation (presets, focus, reset). */
    if (this.cameraFlight) {
      const fl = this.cameraFlight;
      fl.elapsed += dt;
      const u = clamp(fl.elapsed / fl.duration, 0, 1);
      const k = easeOutCubic(u);
      this.camera.position.lerpVectors(fl.fromPos, fl.toPos, k);
      this.controls.target.lerpVectors(fl.fromTarget, fl.toTarget, k);
      if (u >= 1) {
        this.cameraFlight = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private flyTo(
    toPos: THREE.Vector3,
    toTarget: THREE.Vector3,
    duration = 0.55
  ): void {
    this.cameraFlight = {
      fromPos: this.camera.position.clone(),
      toPos: toPos.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: toTarget.clone(),
      elapsed: 0,
      duration: Math.max(0.15, duration),
    };
  }

  /* =========================================================================
   * Public Phase 3 APIs (X-Ray / CT Slice / Layer Peel / Physiology / Injury)
   * ========================================================================= */

  public setViewMode(mode: AnatomyViewMode): void {
    if (!Object.hasOwn(VIEW_MODE_THEMES, mode) || this.viewMode === mode) return;
    this.viewMode = mode;
    this.applyViewMode(false);
    this.syncClippingPlanes();
  }

  public setSliceState(slice: AnatomySliceState | null | undefined): void {
    if (!slice) return;
    this.sliceState = {
      enabled: Boolean(slice.enabled),
      axialY: Number.isFinite(slice.axialY) ? slice.axialY : 1.80,
      sagittalX: Number.isFinite(slice.sagittalX) ? slice.sagittalX : 0.45,
      coronalZ: Number.isFinite(slice.coronalZ) ? slice.coronalZ : 0.22,
    };
    this.syncClippingPlanes();
  }

  public setLayerPeelDepth(depth: number): void {
    const next = clamp(Number.isFinite(depth) ? depth : 0, 0, 5);
    if (Math.abs(next - this.layerPeelDepth) < 1e-4) return;
    const prevPeeledCount = this.visuals.reduce(
      (acc, v) => acc + (v.isPeeledOut ? 1 : 0),
      0
    );
    this.layerPeelDepth = next;
    this.applyShellMode();
    this.applyHighlightTargets(false);
    const nextPeeledCount = this.visuals.reduce(
      (acc, v) => acc + (v.isPeeledOut ? 1 : 0),
      0
    );
    if (nextPeeledCount !== prevPeeledCount) {
      this.rebuildPulsePool();
    }
  }

  public setPhysiology(state: AnatomyPhysiologyState | null | undefined): void {
    if (!state) return;
    const prevShow = this.physiology.showPulses;
    this.physiology = {
      bpm: clamp(Number.isFinite(state.bpm) ? state.bpm : 72, 30, 180),
      breathsPerMin: clamp(
        Number.isFinite(state.breathsPerMin) ? state.breathsPerMin : 14,
        6,
        40
      ),
      flowSpeed: clamp(
        Number.isFinite(state.flowSpeed) ? state.flowSpeed : 1.0,
        0,
        4
      ),
      showPulses: Boolean(state.showPulses),
      paused: Boolean(state.paused),
    };
    this.pulseMesh.visible =
      this.physiology.showPulses && this.pulseSlots.length > 0;
    if (!prevShow && this.physiology.showPulses && this.pulseSlots.length === 0) {
      this.rebuildPulsePool();
    }
  }

  public setInjuryTarget(id: string | null): void {
    const normalized = id && this.visualById.has(id) ? id : null;
    if (this.injuryTargetId === normalized) return;
    this.injuryTargetId = normalized;
    this.recomputeInjuryCascade();
    this.applyHighlightTargets(false);
    this.rebuildPulsePool();
  }

  public setSystemVisibility(visible: Record<AnatomySystem, boolean>): void {
    this.setVisibleSystems(visible);
  }

  /* =========================================================================
   * Backwards-Compatible Stage APIs
   * ========================================================================= */

  public setVisibleSystems(
    systems: Partial<Record<AnatomySystem, boolean>>
  ): void {
    this.visibleSystems = {
      ...this.visibleSystems,
      ...systems,
    };
    this.applyShellMode();
    this.applyHighlightTargets(false);
    this.rebuildPulsePool();
  }

  public setSelected(id: string | null, highlightConnected?: boolean): void {
    this.selectedId = id && this.visualById.has(id) ? id : null;
    if (typeof highlightConnected === "boolean") {
      this.highlightConnected = highlightConnected;
    }
    this.applyHighlightTargets(false);
    this.rebuildPulsePool();
  }

  public setHighlightConnected(enabled: boolean): void {
    this.highlightConnected = enabled;
    this.applyHighlightTargets(false);
    this.rebuildPulsePool();
  }

  public setShellMode(mode: BodyShellMode): void {
    this.shellMode = mode;
    this.applyShellMode();
  }

  public setBodyShellMode(mode: BodyShellMode): void {
    this.setShellMode(mode);
  }

  public setShellOpacity(opacity: number): void {
    if (!Number.isFinite(opacity)) return;
    this.shellOpacity = clamp(opacity, 0, 1);
    this.applyShellMode();
  }

  public setShowPulses(enabled: boolean): void {
    this.physiology.showPulses = enabled;
    this.pulseMesh.visible = enabled && this.pulseSlots.length > 0;
  }

  public setPulseSpeed(multiplier: number): void {
    if (!Number.isFinite(multiplier)) return;
    this.physiology.flowSpeed = clamp(multiplier, 0, 4);
  }

  public setFlowSpeed(multiplier: number): void {
    this.setPulseSpeed(multiplier);
  }

  public setHeartBpm(bpm: number): void {
    if (!Number.isFinite(bpm)) return;
    this.physiology.bpm = clamp(bpm, 30, 180);
  }

  public goToPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.flyTo(
      new THREE.Vector3(
        preset.position[0],
        preset.position[1],
        preset.position[2]
      ),
      new THREE.Vector3(preset.target[0], preset.target[1], preset.target[2]),
      0.55
    );
  }

  public flyToPreset(presetId: CameraPresetId): void {
    this.goToPreset(presetId);
  }

  public resetCamera(): void {
    this.goToPreset("full_body");
  }

  public focusStructure(id: string): void {
    const visual = this.visualById.get(id);
    if (!visual) return;
    const bounds = getStructureBounds(visual.structure);
    const target = new THREE.Vector3(
      bounds.center[0],
      bounds.center[1],
      bounds.center[2]
    );

    const viewDir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (!Number.isFinite(viewDir.x) || viewDir.lengthSq() < 0.01) {
      viewDir.set(0.28, 0.14, 0.95).normalize();
    } else {
      viewDir.y = clamp(viewDir.y, -0.15, 0.35);
      viewDir.normalize();
    }

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const idealDist = (bounds.radius / Math.sin(fovRad * 0.5)) * 1.18;
    const distance = clamp(idealDist, 0.34, 2.75);
    const nextPos = target.clone().addScaledVector(viewDir, distance);
    this.flyTo(nextPos, target, 0.55);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver.disconnect();
    this.controls.removeEventListener("start", this.handleControlStart);
    this.controls.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointermove", this.handlePointerMove);
    dom.removeEventListener("pointerup", this.handlePointerUp);
    dom.removeEventListener("pointerleave", this.handlePointerLeave);
    dom.removeEventListener("webglcontextlost", this.handleContextLost);
    dom.removeEventListener("webglcontextrestored", this.handleContextRestored);

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });

    /* Explicitly dispose inactive dual materials (e.g. PBR or X-Ray shader not currently bound to meshes). */
    for (const v of this.visuals) {
      if (!disposedMats.has(v.mainMaterial)) {
        disposedMats.add(v.mainMaterial);
        v.mainMaterial.dispose();
      }
      if (!disposedMats.has(v.xrayMaterial)) {
        disposedMats.add(v.xrayMaterial);
        v.xrayMaterial.dispose();
      }
      if (v.haloMaterial && !disposedMats.has(v.haloMaterial)) {
        disposedMats.add(v.haloMaterial);
        v.haloMaterial.dispose();
      }
      if (v.hitMaterial && !disposedMats.has(v.hitMaterial)) {
        disposedMats.add(v.hitMaterial);
        v.hitMaterial.dispose();
      }
    }

    // The scene traversal above already disposed the slice rig.

    if (!disposedMats.has(this.xrayMaterial)) this.xrayMaterial.dispose();
    if (!disposedMats.has(this.matteMaterial)) this.matteMaterial.dispose();
    if (!disposedMats.has(this.wireMaterial)) this.wireMaterial.dispose();
    if (!disposedGeos.has(this.pulseGeometry)) this.pulseGeometry.dispose();
    if (!disposedMats.has(this.pulseMaterial)) this.pulseMaterial.dispose();
    this.pulseMesh.dispose();

    this.visuals.length = 0;
    this.visualById.clear();
    this.hitTargetToVisual.clear();
    this.hitTargets.length = 0;
    this.pulseSlots.length = 0;
    this.injuryHop1Ids.clear();
    this.injuryHop2Ids.clear();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
