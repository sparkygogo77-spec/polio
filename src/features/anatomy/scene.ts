/**
 * Interactive 3D Adult Human Anatomy Stage (Three.js).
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
  AnatomyStructure,
  AnatomySystem,
  BodySegmentSpec,
  BodyShellMode,
  CameraPresetId,
} from "./types.ts";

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

type HighlightTier = "normal" | "selected" | "connected" | "hovered" | "dimmed";

interface PathwayVisual {
  structure: AnatomyStructure;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3 | null;
  curveLength: number;
  baseColor: THREE.Color;
  mainMeshes: THREE.Mesh[];
  mainMaterial: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh | null;
  haloMaterial: THREE.MeshBasicMaterial | null;
  hitObjects: THREE.Object3D[];
  isOrgan: boolean;
  organKind: AnatomyOrganShape["kind"] | null;
  baseScale: THREE.Vector3;
  baseOpacity: number;
  baseEmissiveIntensity: number;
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

const MAX_PULSE_INSTANCES = 520;
const CLICK_DRAG_THRESHOLD_PX = 6;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

const SYSTEM_PULSE_COLORS: Record<AnatomySystem, number> = {
  arterial: 0xffa3b5,
  venous: 0x7dd3fc,
  pulmonary: 0xf0abfc,
  cns: 0xfef08a,
  peripheral: 0xfde047,
  autonomic: 0x5eead4,
  organ: 0xffffff,
};

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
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

/** Gentle breathing wave in [0, 1], ~14 breaths/minute (~4.28s period). */
function breathingWave(elapsedSec: number): number {
  const cycle = ((elapsedSec / 4.28) % 1 + 1) % 1;
  return 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
}

function createXrayShellMaterial(opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uColorCore: { value: new THREE.Color(0x0f2744) },
      uColorRim: { value: new THREE.Color(0x67d2ff) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorCore;
      uniform vec3 uColorRim;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.35);
        vec3 color = mix(uColorCore, uColorRim, fresnel);
        float alpha = clamp((0.12 + fresnel * 0.92) * (uOpacity * 2.1), 0.0, 0.72);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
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

function createBodySegmentMesh(
  seg: BodySegmentSpec,
  material: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = `shell_${seg.id}`;
  const sx = seg.scaleX ?? 1;
  const sz = seg.scaleZ ?? 1;

  const length = orientGroupBetween(group, seg.from, seg.to);
  /* Axial segments go bottom->top (from.y < to.y); limb segments go proximal->distal (from.y > to.y),
     so when orientGroupBetween points local +Y downward, radiusTop sits at -0.5 and radiusBottom at +0.5. */
  const descending = seg.from[1] > seg.to[1];
  const rTop = Math.max(0.008, descending ? seg.radiusBottom : seg.radiusTop);
  const rBot = Math.max(0.008, descending ? seg.radiusTop : seg.radiusBottom);

  let mainGeo: THREE.BufferGeometry;

  if (seg.part === "head") {
    /* Sculpted cranium with slightly fuller parietal region and tapered jaw. */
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
    /* Anatomical ribcage -> waist taper -> broad shoulder girdle silhouette. */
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
    const geo = new THREE.CapsuleGeometry(rTop * 0.68, Math.max(0.02, length * 0.56), 10, 18);
    geo.scale(sx * 0.82, 1, sz * 0.65);
    mainGeo = geo;
  } else {
    /* Smooth muscular taper for upper arms, forearms, thighs, and shins. */
    const isCalfOrThigh = seg.part.startsWith("thigh") || seg.part.startsWith("shin");
    const midSwell = isCalfOrThigh ? 1.08 : 1.05;
    const midRadius = ((rBot + rTop) * 0.5) * midSwell;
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

function buildFloorReference(): THREE.Group {
  const floorGroup = new THREE.Group();
  floorGroup.name = "studio_floor_reference";

  /* Subtle dark reflective base disk. */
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

  /* Concentric calibration rings beneath the feet. */
  const ringRadii = [0.22, 0.42, 0.68, 1.05, 1.5];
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
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.002;
    floorGroup.add(ring);
  }

  /* Subtle radial crosshair ticks (A-P & L-R axes). */
  const linePositions = new Float32Array([
    -1.5, 0.0025, 0, 1.5, 0.0025, 0,
    0, 0.0025, -1.5, 0, 0.0025, 1.5,
  ]);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const cross = new THREE.LineSegments(lineGeo, lineMat);
  floorGroup.add(cross);

  return floorGroup;
}

function buildOrganGeometryGroup(
  shape: AnatomyOrganShape,
  material: THREE.MeshStandardMaterial
): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  const [sx, sy, sz] = shape.scale;

  const addPart = (geo: THREE.BufferGeometry, pos?: [number, number, number], rot?: [number, number, number], scl?: [number, number, number]): THREE.Mesh => {
    const m = new THREE.Mesh(geo, material);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scl) m.scale.set(scl[0], scl[1], scl[2]);
    meshes.push(m);
    return m;
  };

  switch (shape.kind) {
    case "heart": {
      /* Tilted ventricular apex cone + left/right atria + aortic root nub. */
      const apexGeo = new THREE.SphereGeometry(1, 24, 20);
      const posAttr = apexGeo.attributes.position;
      if (posAttr) {
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const z = posAttr.getZ(i);
          const taper = y < 0 ? 1 + y * 0.42 : 1;
          posAttr.setXYZ(i, x * taper, y * 1.18, z * taper * 0.88);
        }
        apexGeo.computeVertexNormals();
      }
      addPart(apexGeo, [0.004, -0.004, 0], [0.16, 0.12, 0.42], [sx * 0.86, sy * 0.88, sz * 0.84]);
      addPart(new THREE.SphereGeometry(1, 18, 14), [-sx * 0.42, sy * 0.56, sz * 0.08], undefined, [sx * 0.46, sy * 0.42, sz * 0.42]);
      addPart(new THREE.SphereGeometry(1, 18, 14), [sx * 0.34, sy * 0.54, -sz * 0.16], undefined, [sx * 0.44, sy * 0.4, sz * 0.4]);
      addPart(new THREE.CylinderGeometry(sx * 0.2, sx * 0.24, sy * 0.55, 14), [sx * 0.06, sy * 0.88, 0.002], [0.08, 0, -0.18]);
      break;
    }

    case "brain": {
      /* Left & right cerebral hemispheres with subtle cortical gyri undulation. */
      for (const side of [-1, 1]) {
        const hemi = new THREE.SphereGeometry(1, 26, 22);
        const pos = hemi.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const flattenMedial = (side === -1 && x > 0) || (side === 1 && x < 0) ? 0.52 : 1.0;
            const gyri = 1 + 0.032 * Math.sin(x * 11 + z * 7) * Math.cos(y * 10 - z * 5);
            pos.setXYZ(i, x * flattenMedial * gyri, y * gyri, z * 1.18 * gyri);
          }
          hemi.computeVertexNormals();
        }
        addPart(
          hemi,
          [side * sx * 0.44, sy * 0.14, 0.004],
          [0.06, 0, 0],
          [sx * 0.56, sy * 0.72, sz * 0.84]
        );
      }
      /* Cerebellum paired lobes underneath occipital poles. */
      for (const side of [-1, 1]) {
        addPart(
          new THREE.SphereGeometry(1, 18, 14),
          [side * sx * 0.34, -sy * 0.48, -sz * 0.46],
          [0.12, 0, 0],
          [sx * 0.38, sy * 0.32, sz * 0.36]
        );
      }
      /* Pons / brainstem descent stub. */
      addPart(
        new THREE.CylinderGeometry(sx * 0.22, sx * 0.15, sy * 0.65, 14),
        [0, -sy * 0.68, -sz * 0.18],
        [0.24, 0, 0]
      );
      break;
    }

    case "lung_left":
    case "lung_right": {
      const isLeft = shape.kind === "lung_left";
      const profile: [number, number][] = [
        [0.002, -0.52],
        [0.92, -0.46],
        [1.02, -0.26],
        [0.96, 0.02],
        [0.82, 0.28],
        [0.54, 0.46],
        [0.24, 0.54],
        [0.002, 0.56],
      ];
      const geo = buildLatheProfile(profile, 24);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          const y = pos.getY(i);
          let z = pos.getZ(i);
          /* Medial cardiac notch on the anatomical left lung (+X side is left, medial faces -X). */
          if (isLeft && x < 0 && y < 0.05 && z > -0.3) {
            x *= 0.62;
          }
          /* Gentle anterior curve. */
          z += 0.06 * Math.cos(y * Math.PI);
          pos.setXYZ(i, x, y, z);
        }
        geo.computeVertexNormals();
      }
      addPart(geo, [0, 0, 0], [0.05, 0, isLeft ? -0.06 : 0.06], [sx, sy * 2.0, sz]);
      break;
    }

    case "liver": {
      /* Asymmetrical wedge-shaped right/left hepatic lobes. */
      const geo = new THREE.SphereGeometry(1, 24, 18);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          let y = pos.getY(i);
          const z = pos.getZ(i);
          /* Anatomical right (-X) lobe thick, left (+X) lobe tapers neatly. */
          const taperY = x > 0 ? Math.max(0.32, 1 - x * 0.62) : 1 + Math.abs(x) * 0.14;
          const taperZ = x > 0 ? Math.max(0.45, 1 - x * 0.48) : 1;
          if (y < 0) y *= 0.78;
          pos.setXYZ(i, x, y * taperY, z * taperZ);
        }
        geo.computeVertexNormals();
      }
      addPart(geo, [0, 0, 0], [0.06, -0.1, -0.12], [sx * 1.15, sy * 0.92, sz * 0.95]);
      break;
    }

    case "stomach": {
      /* J-shaped curved hollow sac using smooth custom tube. */
      const jCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-sx * 0.18, sy * 0.78, -sz * 0.05),
        new THREE.Vector3(sx * 0.36, sy * 0.56, sz * 0.12),
        new THREE.Vector3(sx * 0.48, -sy * 0.08, sz * 0.16),
        new THREE.Vector3(sx * 0.16, -sy * 0.62, sz * 0.08),
        new THREE.Vector3(-sx * 0.44, -sy * 0.48, -sz * 0.08),
        new THREE.Vector3(-sx * 0.72, -sy * 0.24, -sz * 0.14),
      ]);
      const baseR = Math.max(0.014, (sx + sz) * 0.32);
      const geo = new THREE.TubeGeometry(jCurve, 28, baseR, 14, false);
      addPart(geo);
      addPart(new THREE.SphereGeometry(baseR * 1.05, 14, 12), [sx * 0.36, sy * 0.58, sz * 0.06]);
      break;
    }

    case "kidney_left":
    case "kidney_right": {
      const isLeft = shape.kind === "kidney_left";
      const medialDir = isLeft ? -1 : 1;
      const geo = new THREE.SphereGeometry(1, 20, 16);
      const pos = geo.attributes.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          /* Concave renal hilum facing midline. */
          const hilum = Math.exp(-(y * y) * 3.8);
          if (Math.sign(x) === medialDir) {
            x -= medialDir * hilum * 0.32;
          }
          pos.setXYZ(i, x * 0.72, y * 1.15, z * 0.58);
        }
        geo.computeVertexNormals();
      }
      addPart(geo, [0, 0, 0], [0.06, 0, medialDir * 0.14], [sx * 1.25, sy, sz * 1.25]);
      break;
    }

    case "spine": {
      /* 24 vertebral segments along a physiological S-curve (C1-L5 + sacrum). */
      const count = 24;
      const topY = sy;
      const botY = -sy;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const y = topY + (botY - topY) * u;
        /* S-curve in Z: cervical (+), thoracic (-), lumbar (+), sacral (-). */
        const z =
          u < 0.28
            ? Math.sin((u / 0.28) * Math.PI) * sz * 0.36
            : u < 0.72
              ? -Math.sin(((u - 0.28) / 0.44) * Math.PI) * sz * 0.65
              : Math.sin(((u - 0.72) / 0.28) * Math.PI) * sz * 0.42;
        const sizeFactor = 0.68 + u * 0.56;
        const discGeo = new THREE.CylinderGeometry(
          sx * 0.58 * sizeFactor,
          sx * 0.62 * sizeFactor,
          ((topY - botY) / count) * 0.72,
          12
        );
        discGeo.scale(1.12, 1, 0.92);
        addPart(discGeo, [0, y, z], [0.04 * Math.cos(u * Math.PI * 3), 0, 0]);
        /* Subtle posterior spinous process stub. */
        const spGeo = new THREE.BoxGeometry(sx * 0.22 * sizeFactor, ((topY - botY) / count) * 0.38, sz * 0.45);
        addPart(spGeo, [0, y - 0.002, z - sx * 0.58 * sizeFactor], [0.22, 0, 0]);
      }
      break;
    }

    case "ribcage": {
      /* 10 delicate paired curved ribs + slender sternum bar. */
      const pairs = 10;
      for (let i = 0; i < pairs; i++) {
        const u = i / (pairs - 1);
        const y = sy * (0.86 - u * 1.66);
        const widthProfile = 0.68 + Math.sin(Math.pow(u, 0.72) * Math.PI * 0.95) * 0.36;
        const rx = sx * widthProfile;
        const rz = sz * (0.76 + Math.sin(u * Math.PI) * 0.24);
        const isFloating = i >= 8;
        const ribPts: THREE.Vector3[] = [];
        const steps = 16;
        for (const side of [-1, 1]) {
          ribPts.length = 0;
          const endAngle = isFloating ? Math.PI * 0.62 : Math.PI * 0.93;
          for (let s = 0; s <= steps; s++) {
            const ang = (s / steps) * endAngle;
            const px = side * Math.sin(ang) * rx;
            const pz = -Math.cos(ang) * rz;
            const py = y - (1 - Math.cos(ang)) * sy * 0.095;
            ribPts.push(new THREE.Vector3(px, py, pz));
          }
          const ribCurve = new THREE.CatmullRomCurve3(ribPts);
          const ribGeo = new THREE.TubeGeometry(ribCurve, 18, 0.0042, 6, false);
          addPart(ribGeo);
        }
      }
      /* Sternum plate in front. */
      const sternumGeo = new THREE.CapsuleGeometry(0.011, sy * 1.05, 6, 10);
      sternumGeo.scale(1.25, 1, 0.42);
      addPart(sternumGeo, [0, sy * 0.14, sz * 0.92], [0.1, 0, 0]);
      break;
    }
  }

  return meshes;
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
  private readonly heartLight: THREE.PointLight;

  private readonly xrayMaterial: THREE.ShaderMaterial;
  private readonly matteMaterial: THREE.MeshStandardMaterial;
  private readonly wireMaterial: THREE.MeshBasicMaterial;
  private readonly shellMeshes: THREE.Mesh[] = [];

  private readonly visuals: PathwayVisual[] = [];
  private readonly visualById = new Map<string, PathwayVisual>();
  private readonly hitTargetToVisual = new Map<THREE.Object3D, PathwayVisual>();
  private readonly hitTargets: THREE.Object3D[] = [];

  private readonly pulseMesh: THREE.InstancedMesh;
  private readonly pulseGeometry: THREE.SphereGeometry;
  private readonly pulseMaterial: THREE.MeshBasicMaterial;
  private readonly pulseSlots: PulseSlot[] = [];
  private readonly dummyMatrix = new THREE.Matrix4();
  private readonly dummyPos = new THREE.Vector3();
  private readonly dummyScale = new THREE.Vector3();
  private readonly dummyQuat = new THREE.Quaternion();

  private visibleSystems: Record<AnatomySystem, boolean> = {
    arterial: true,
    venous: true,
    pulmonary: true,
    cns: true,
    peripheral: true,
    autonomic: true,
    organ: true,
  };
  private shellMode: BodyShellMode = "xray";
  private shellOpacity = 0.22;
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private highlightConnected = true;
  private showPulses = true;
  private pulseSpeed = 1.0;
  private heartBpm = 72;

  private heartPhase = 0;
  private elapsedSec = 0;
  private lastFrameMs = 0;
  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private pointerDownPos: { x: number; y: number } | null = null;
  private cameraFlight: CameraFlight | null = null;

  constructor(container: HTMLElement, callbacks: AnatomyStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth || 800);
    const height = Math.max(1, container.clientHeight || 600);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.Fog(0x070b14, 4.6, 10.5);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.04, 24);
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.style.touchAction = "none";
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.22;
    this.controls.maxDistance = 4.5;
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

    /* Cancel smooth camera flight immediately if user orbits/zooms. */
    this.controls.addEventListener("start", this.handleControlStart);

    /* Studio 3-point + dual rim lighting. */
    const hemi = new THREE.HemisphereLight(0xc2dcff, 0x161d2e, 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e8, 1.55);
    key.position.set(2.4, 3.2, 3.0);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xc2dcff, 0.52);
    fill.position.set(-2.3, 1.5, 2.2);
    this.scene.add(fill);

    const rimCyan = new THREE.DirectionalLight(0x38bdf8, 1.38);
    rimCyan.position.set(-2.2, 2.3, -2.5);
    this.scene.add(rimCyan);

    const rimRose = new THREE.DirectionalLight(0xf43f5e, 0.98);
    rimRose.position.set(2.2, 1.8, -2.4);
    this.scene.add(rimRose);

    this.heartLight = new THREE.PointLight(0xff4d6d, 0.42, 0.72, 1.8);
    this.heartLight.position.set(0.025, 1.24, 0.04);
    this.scene.add(this.heartLight);

    /* Floor reference disc + rings. */
    this.scene.add(buildFloorReference());

    /* Sculpted translucent adult 1.75m body shell. */
    this.xrayMaterial = createXrayShellMaterial(this.shellOpacity);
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

    /* Build all interactive organs, vessels, and nerves. */
    this.pathwaysGroup.name = "anatomy_pathways";
    this.buildStructures();
    this.scene.add(this.pathwaysGroup);

    /* Pulse beads instanced mesh pool. */
    this.pulseGeometry = new THREE.SphereGeometry(0.0056, 10, 8);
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

    this.rebuildPulsePool();
    this.applyHighlightTargets(true);
    this.applyShellMode();

    /* Listeners. */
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
      const group = new THREE.Group();
      group.name = `struct_${structure.id}`;
      const baseColor = new THREE.Color(structure.color);
      const isOrgan = structure.system === "organ";

      const isNerve =
        structure.system === "cns" ||
        structure.system === "peripheral" ||
        structure.system === "autonomic";

      const baseOpacity = isOrgan
        ? structure.organShape?.kind === "ribcage" ||
          structure.organShape?.kind === "spine"
          ? 0.42
          : 0.56
        : 0.92;
      const baseEmissiveIntensity = isOrgan
        ? 0.16
        : isNerve
          ? 0.52
          : 0.4;

      const mainMaterial = new THREE.MeshStandardMaterial({
        color: baseColor.clone(),
        emissive: baseColor.clone(),
        emissiveIntensity: baseEmissiveIntensity,
        roughness: isOrgan ? 0.46 : 0.28,
        metalness: isOrgan ? 0.08 : 0.18,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: !isOrgan,
      });

      const mainMeshes: THREE.Mesh[] = [];
      const hitObjects: THREE.Object3D[] = [];
      let curve: THREE.CatmullRomCurve3 | null = null;
      let curveLength = 0;
      let haloMesh: THREE.Mesh | null = null;
      let haloMaterial: THREE.MeshBasicMaterial | null = null;
      const baseScale = new THREE.Vector3(1, 1, 1);

      if (isOrgan && structure.organShape) {
        const organ = structure.organShape;
        group.position.set(organ.center[0], organ.center[1], organ.center[2]);
        if (organ.rotation) {
          group.rotation.set(
            organ.rotation[0],
            organ.rotation[1],
            organ.rotation[2]
          );
        }
        const organMeshes = buildOrganGeometryGroup(organ, mainMaterial);
        for (const m of organMeshes) {
          m.renderOrder = 3;
          group.add(m);
          mainMeshes.push(m);
          hitObjects.push(m);
        }
      } else if (structure.points.length >= 2) {
        const vecs = structure.points.map(
          (p) => new THREE.Vector3(p[0], p[1], p[2])
        );
        curve = new THREE.CatmullRomCurve3(vecs, false, "centripetal", 0.45);
        curveLength = Math.max(0.01, curve.getLength());

        const radius = clamp(structure.radiusMm * 0.00055, 0.0022, 0.011);
        const tubularSegments = clamp(Math.round(curveLength * 110), 16, 96);
        const radialSegments = radius > 0.005 ? 10 : 8;

        const tubeGeo = new THREE.TubeGeometry(
          curve,
          tubularSegments,
          radius,
          radialSegments,
          false
        );
        const tubeMesh = new THREE.Mesh(tubeGeo, mainMaterial);
        tubeMesh.renderOrder = 4;
        group.add(tubeMesh);
        mainMeshes.push(tubeMesh);

        /* Smooth rounded caps at pathway endpoints. */
        const capGeo = new THREE.SphereGeometry(radius * 1.02, 8, 8);
        const firstPt = vecs[0];
        const lastPt = vecs[vecs.length - 1];
        if (firstPt) {
          const capA = new THREE.Mesh(capGeo, mainMaterial);
          capA.position.copy(firstPt);
          capA.renderOrder = 4;
          group.add(capA);
          mainMeshes.push(capA);
        }
        if (lastPt) {
          const capB = new THREE.Mesh(capGeo, mainMaterial);
          capB.position.copy(lastPt);
          capB.renderOrder = 4;
          group.add(capB);
          mainMeshes.push(capB);
        }

        /* Additive glow halo tube shown when selected, hovered, or connected. */
        const haloGeo = new THREE.TubeGeometry(
          curve,
          Math.max(14, Math.round(tubularSegments * 0.75)),
          radius * 2.15,
          8,
          false
        );
        haloMaterial = new THREE.MeshBasicMaterial({
          color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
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

        /* Invisible wider hit-tube for effortless picking of thin vessels/nerves. */
        const hitRadius = Math.max(0.011, radius * 2.5);
        const hitGeo = new THREE.TubeGeometry(
          curve,
          Math.max(12, Math.round(tubularSegments * 0.5)),
          hitRadius,
          6,
          false
        );
        const hitMat = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
          colorWrite: false,
        });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.renderOrder = 0;
        group.add(hitMesh);
        hitObjects.push(hitMesh);
      } else if (structure.points.length === 1) {
        const pt = structure.points[0];
        if (pt) {
          const radius = clamp(structure.radiusMm * 0.0008, 0.008, 0.025);
          const nodeGeo = new THREE.SphereGeometry(radius, 14, 12);
          const nodeMesh = new THREE.Mesh(nodeGeo, mainMaterial);
          nodeMesh.position.set(pt[0], pt[1], pt[2]);
          nodeMesh.renderOrder = 4;
          group.add(nodeMesh);
          mainMeshes.push(nodeMesh);
          hitObjects.push(nodeMesh);
        }
      }

      const visual: PathwayVisual = {
        structure,
        group,
        curve,
        curveLength,
        baseColor,
        mainMeshes,
        mainMaterial,
        haloMesh,
        haloMaterial,
        hitObjects,
        isOrgan,
        organKind: structure.organShape?.kind ?? null,
        baseScale,
        baseOpacity,
        baseEmissiveIntensity,
        currentTier: "normal",
        currentOpacity: baseOpacity,
        targetOpacity: baseOpacity,
        currentEmissive: baseEmissiveIntensity,
        targetEmissive: baseEmissiveIntensity,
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

  private getConnectedIdSet(id: string | null): Set<string> {
    const out = new Set<string>();
    if (!id || !this.highlightConnected) return out;
    for (const neighbor of getConnectedStructures(id)) {
      out.add(neighbor.id);
    }
    return out;
  }

  private applyHighlightTargets(immediate = false): void {
    const connectedIds = this.getConnectedIdSet(this.selectedId);
    const hasSelection = this.selectedId !== null;

    for (const v of this.visuals) {
      const visible = this.visibleSystems[v.structure.system];
      v.group.visible = visible;
      if (!visible) continue;

      const isSelected = v.structure.id === this.selectedId;
      const isHovered = v.structure.id === this.hoveredId;
      const isConnected = connectedIds.has(v.structure.id);

      let tier: HighlightTier = "normal";
      if (isSelected) {
        tier = "selected";
      } else if (isConnected) {
        tier = "connected";
      } else if (isHovered) {
        tier = "hovered";
      } else if (hasSelection) {
        tier = "dimmed";
      }

      v.currentTier = tier;

      if (tier === "selected") {
        v.targetOpacity = v.isOrgan ? 0.86 : 1.0;
        v.targetEmissive = v.isOrgan ? 0.65 : 1.35;
        v.targetHaloOpacity = 0.56;
        v.mainMaterial.color
          .copy(v.baseColor)
          .lerp(new THREE.Color(0xffffff), 0.34);
        v.mainMaterial.depthWrite = !v.isOrgan;
      } else if (tier === "connected") {
        v.targetOpacity = v.isOrgan ? 0.72 : 0.96;
        v.targetEmissive = v.isOrgan ? 0.42 : 0.92;
        v.targetHaloOpacity = isHovered ? 0.42 : 0.28;
        v.mainMaterial.color
          .copy(v.baseColor)
          .lerp(new THREE.Color(0xffffff), 0.22);
        v.mainMaterial.depthWrite = !v.isOrgan;
      } else if (tier === "hovered") {
        v.targetOpacity = v.isOrgan ? 0.78 : 1.0;
        v.targetEmissive = v.isOrgan ? 0.48 : 1.05;
        v.targetHaloOpacity = 0.36;
        v.mainMaterial.color
          .copy(v.baseColor)
          .lerp(new THREE.Color(0xffffff), 0.24);
        v.mainMaterial.depthWrite = !v.isOrgan;
      } else if (tier === "dimmed") {
        v.targetOpacity = v.isOrgan ? 0.12 : 0.14;
        v.targetEmissive = 0.06;
        v.targetHaloOpacity = 0;
        v.mainMaterial.color.copy(v.baseColor);
        v.mainMaterial.depthWrite = false;
      } else {
        v.targetOpacity = v.baseOpacity;
        v.targetEmissive = v.baseEmissiveIntensity;
        v.targetHaloOpacity = 0;
        v.mainMaterial.color.copy(v.baseColor);
        v.mainMaterial.depthWrite = !v.isOrgan;
      }

      if (immediate) {
        v.currentOpacity = v.targetOpacity;
        v.currentEmissive = v.targetEmissive;
        v.currentHaloOpacity = v.targetHaloOpacity;
        v.mainMaterial.opacity = v.currentOpacity;
        v.mainMaterial.emissiveIntensity = v.currentEmissive;
        if (v.haloMesh && v.haloMaterial) {
          v.haloMaterial.opacity = v.currentHaloOpacity;
          v.haloMesh.visible = v.currentHaloOpacity > 0.01;
        }
      }
    }
  }

  private rebuildPulsePool(): void {
    this.pulseSlots.length = 0;
    const connectedIds = this.getConnectedIdSet(this.selectedId);

    const eligible = this.visuals.filter(
      (v) =>
        !v.isOrgan &&
        v.curve !== null &&
        v.curveLength > 0.025 &&
        this.visibleSystems[v.structure.system]
    );

    if (eligible.length === 0) {
      this.pulseMesh.count = 0;
      return;
    }

    const pushSlots = (
      visual: PathwayVisual,
      count: number,
      isFocus: boolean
    ): void => {
      const sys = visual.structure.system;
      const isNerve =
        sys === "cns" || sys === "peripheral" || sys === "autonomic";
      const baseDir = visual.structure.flowDirection === -1 ? -1 : 1;
      const rawSpeed = isNerve
        ? sys === "cns"
          ? 1.55
          : sys === "peripheral"
            ? 1.4
            : 1.05
        : sys === "arterial"
          ? 0.92
          : sys === "pulmonary"
            ? 0.82
            : 0.54;
      const speedNorm = clamp(
        (rawSpeed / Math.max(0.18, visual.curveLength)) * (isNerve ? 0.24 : 0.16),
        0.14,
        1.15
      );
      const baseColor = new THREE.Color(
        SYSTEM_PULSE_COLORS[sys] ?? 0xffffff
      ).lerp(visual.baseColor, 0.22);

      for (let i = 0; i < count; i++) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) return;
        const beadColor = baseColor.clone();
        if (isFocus) {
          beadColor.lerp(new THREE.Color(0xffffff), 0.45);
        }
        this.pulseSlots.push({
          visual,
          t: (i + Math.random() * 0.25) / Math.max(1, count),
          speed: speedNorm * (isFocus ? 1.15 : 1.0),
          dir: baseDir,
          scale: isFocus
            ? isNerve
              ? 1.55
              : 1.75
            : isNerve
              ? 0.92
              : 1.05,
          color: beadColor,
          isFocus,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    /* 1. High-density pulses on the selected pathway first. */
    if (this.selectedId) {
      const sel = eligible.find((v) => v.structure.id === this.selectedId);
      if (sel) {
        const denseCount = clamp(Math.round(sel.curveLength * 22), 6, 26);
        pushSlots(sel, denseCount, true);
      }
    }

    /* 2. Medium-density pulses on connected upstream/downstream partners. */
    if (connectedIds.size > 0) {
      for (const v of eligible) {
        if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
        if (connectedIds.has(v.structure.id)) {
          const count = clamp(Math.round(v.curveLength * 11), 3, 12);
          pushSlots(v, count, true);
        }
      }
    }

    /* 3. Ambient physiological flow across remaining visible pathways. */
    const remainingBudget = MAX_PULSE_INSTANCES - this.pulseSlots.length;
    if (remainingBudget > 0) {
      const ambientTargets = eligible.filter(
        (v) =>
          v.structure.id !== this.selectedId && !connectedIds.has(v.structure.id)
      );
      if (ambientTargets.length > 0) {
        const perPath = Math.max(
          1,
          Math.min(3, Math.floor(remainingBudget / ambientTargets.length))
        );
        for (const v of ambientTargets) {
          if (this.pulseSlots.length >= MAX_PULSE_INSTANCES) break;
          const lengthFactor = v.curveLength > 0.45 ? perPath : Math.min(2, perPath);
          pushSlots(v, this.selectedId ? Math.min(1, lengthFactor) : lengthFactor, false);
        }
      }
    }

    /* Apply instance colors. */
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
  }

  private applyShellMode(): void {
    if (this.shellMode === "hidden") {
      this.shellGroup.visible = false;
      return;
    }
    this.shellGroup.visible = true;

    let activeMat: THREE.Material = this.xrayMaterial;
    if (this.shellMode === "xray") {
      const u = this.xrayMaterial.uniforms["uOpacity"];
      if (u) u.value = this.shellOpacity;
      activeMat = this.xrayMaterial;
    } else if (this.shellMode === "matte") {
      this.matteMaterial.opacity = clamp(this.shellOpacity * 1.45, 0.08, 0.92);
      this.matteMaterial.depthWrite = this.matteMaterial.opacity > 0.72;
      activeMat = this.matteMaterial;
    } else if (this.shellMode === "wireframe") {
      this.wireMaterial.opacity = clamp(this.shellOpacity * 1.35, 0.08, 0.65);
      activeMat = this.wireMaterial;
    }

    for (const mesh of this.shellMeshes) {
      mesh.material = activeMat;
    }
  }

  private pickStructure(clientX: number, clientY: number): PathwayVisual | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const activeTargets = this.hitTargets.filter((obj) => {
      const v = this.hitTargetToVisual.get(obj);
      return v ? v.group.visible : false;
    });
    const hits = this.raycaster.intersectObjects(activeTargets, false);
    if (hits.length === 0) return null;

    /* Prefer non-organ thin vessels/nerves over translucent enveloping organs like ribcage! */
    let organFallback: PathwayVisual | null = null;
    for (const hit of hits) {
      const visual = this.hitTargetToVisual.get(hit.object);
      if (!visual || !visual.group.visible) continue;
      if (!visual.isOrgan) return visual;
      if (!organFallback) organFallback = visual;
    }
    return organFallback;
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

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (this.contextLost) return;

    const dt = clamp((nowMs - this.lastFrameMs) * 0.001, 0, 0.05);
    this.lastFrameMs = nowMs;
    this.elapsedSec += dt;

    /* Advance physiological heart beat & breathing waves. */
    const beatsPerSec = clamp(this.heartBpm, 30, 180) / 60;
    this.heartPhase = (this.heartPhase + dt * beatsPerSec) % 1;
    const beat = systolicWave(this.heartPhase);
    const breath = breathingWave(this.elapsedSec);

    /* Subtle thoracic heartbeat point light pulse. */
    this.heartLight.intensity =
      (this.visibleSystems.organ ? 0.36 : 0.14) + beat * 0.48;

    /* Smoothly interpolate highlights + physiological organ animations. */
    const lerpAlpha = 1 - Math.exp(-dt * 9.5);
    const haloPulse = 0.86 + 0.14 * Math.sin(this.elapsedSec * 5.2);

    for (const v of this.visuals) {
      if (!v.group.visible) continue;

      if (Math.abs(v.currentOpacity - v.targetOpacity) > 0.002) {
        v.currentOpacity += (v.targetOpacity - v.currentOpacity) * lerpAlpha;
        v.mainMaterial.opacity = v.currentOpacity;
      }
      if (Math.abs(v.currentEmissive - v.targetEmissive) > 0.002) {
        v.currentEmissive += (v.targetEmissive - v.currentEmissive) * lerpAlpha;
      }
      let extraEmissive = 0;
      if (v.currentTier === "selected") {
        extraEmissive = 0.22 * (0.5 + 0.5 * Math.sin(this.elapsedSec * 4.5));
      }
      if (v.organKind === "heart") {
        const s = 1 + beat * 0.075;
        v.group.scale.set(
          v.baseScale.x * s,
          v.baseScale.y * (1 + beat * 0.05),
          v.baseScale.z * s
        );
        extraEmissive += beat * 0.28;
      } else if (v.organKind === "lung_left" || v.organKind === "lung_right") {
        const b = 1 + breath * 0.042;
        v.group.scale.set(
          v.baseScale.x * b,
          v.baseScale.y * (1 + breath * 0.025),
          v.baseScale.z * b
        );
      } else if (v.organKind === "ribcage") {
        const b = 1 + breath * 0.018;
        v.group.scale.set(v.baseScale.x * b, v.baseScale.y, v.baseScale.z * b);
      }

      v.mainMaterial.emissiveIntensity = v.currentEmissive + extraEmissive;

      if (v.haloMesh && v.haloMaterial) {
        v.currentHaloOpacity +=
          (v.targetHaloOpacity - v.currentHaloOpacity) * lerpAlpha;
        const effectiveHalo =
          v.currentTier === "selected"
            ? v.currentHaloOpacity * haloPulse
            : v.currentHaloOpacity;
        v.haloMaterial.opacity = effectiveHalo;
        v.haloMesh.visible = effectiveHalo > 0.01;
      }
    }

    /* Animate glowing blood flow & nerve impulse beads along curves. */
    this.pulseMesh.visible = this.showPulses && this.pulseSlots.length > 0;
    if (this.pulseMesh.visible) {
      const hasSel = this.selectedId !== null;
      const systolicBoost = 0.72 + beat * 0.78;
      for (let i = 0; i < this.pulseSlots.length; i++) {
        const slot = this.pulseSlots[i];
        if (!slot) continue;
        const curve = slot.visual.curve;
        if (!curve || !slot.visual.group.visible) {
          this.dummyScale.set(0, 0, 0);
          this.dummyMatrix.compose(
            this.dummyPos.set(0, -10, 0),
            this.dummyQuat,
            this.dummyScale
          );
          this.pulseMesh.setMatrixAt(i, this.dummyMatrix);
          continue;
        }

        const isArterial = slot.visual.structure.system === "arterial";
        const speedMult =
          this.pulseSpeed * (isArterial ? systolicBoost : 1.0);
        slot.t = ((slot.t + dt * slot.speed * slot.dir * speedMult) % 1 + 1) % 1;

        curve.getPointAt(slot.t, this.dummyPos);

        const edgeFade = Math.sin(slot.t * Math.PI);
        const dimFactor = hasSel && !slot.isFocus ? 0.34 : 1.0;
        const shimmer = 0.88 + 0.16 * Math.sin(this.elapsedSec * 7 + slot.phase);
        const s = slot.scale * dimFactor * shimmer * Math.max(0.25, edgeFade);

        this.dummyScale.set(s, s, s);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.pulseMesh.setMatrixAt(i, this.dummyMatrix);
      }
      this.pulseMesh.instanceMatrix.needsUpdate = true;
    }

    /* Smooth camera flight animation (presets & focus). */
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

  public setVisibleSystems(systems: Record<AnatomySystem, boolean>): void {
    this.visibleSystems = { ...systems };
    this.applyHighlightTargets(false);
    this.rebuildPulsePool();
  }

  public setSelected(id: string | null, highlightConnected?: boolean): void {
    this.selectedId = id;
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

  public setShellOpacity(opacity: number): void {
    this.shellOpacity = clamp(opacity, 0, 1);
    this.applyShellMode();
  }

  public setShowPulses(enabled: boolean): void {
    this.showPulses = enabled;
    this.pulseMesh.visible = enabled && this.pulseSlots.length > 0;
  }

  public setPulseSpeed(multiplier: number): void {
    this.pulseSpeed = clamp(multiplier, 0, 4);
  }

  public setHeartBpm(bpm: number): void {
    this.heartBpm = clamp(bpm, 30, 180);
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
      /* Gently bias horizontal elevation for clear frontal inspection. */
      viewDir.y = clamp(viewDir.y, -0.15, 0.35);
      viewDir.normalize();
    }

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const idealDist = bounds.radius / Math.sin(fovRad * 0.5) * 1.18;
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
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });

    if (!disposedMats.has(this.xrayMaterial)) this.xrayMaterial.dispose();
    if (!disposedMats.has(this.matteMaterial)) this.matteMaterial.dispose();
    if (!disposedMats.has(this.wireMaterial)) this.wireMaterial.dispose();
    if (!disposedGeos.has(this.pulseGeometry)) this.pulseGeometry.dispose();
    if (!disposedMats.has(this.pulseMaterial)) this.pulseMaterial.dispose();
    this.pulseMesh.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
