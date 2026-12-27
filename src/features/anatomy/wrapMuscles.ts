/** Muscles wrapped round a curved bone: the forehead, temple and face on the skull, the front of the neck, and the cap of the shoulder. */
import * as THREE from "three";
import { outsideSkin, trunkFace } from "./bodyOutline.ts";
import { join, sheet, solid } from "./boneSheets.ts";
import { closeSheet, read, type Knots } from "./trunkMuscles.ts";

const DEG = Math.PI / 180;

/** The skull with its thin cover of muscle at each height: half its width, and how far forward it reaches. */
export const HEAD_WIDTH: Knots = [
  [1.585, 0.06], [1.61, 0.067], [1.64, 0.071], [1.66, 0.076], [1.68, 0.076], [1.7, 0.068], [1.715, 0.056], [1.725, 0.045],
];
export const HEAD_FRONT: Knots = [
  [1.585, 0.08], [1.64, 0.083], [1.652, 0.088], [1.665, 0.0895], [1.68, 0.0865], [1.7, 0.074], [1.715, 0.06], [1.725, 0.048],
];

/** Share of the way out from the middle line, then the upper and lower edge of the forehead sheet. */
const FOREHEAD_EDGES: Knots = [[0, 1.706, 1.654], [0.4, 1.716, 1.651], [0.75, 1.71, 1.65], [1, 1.692, 1.654]];
/** Height, then the front and back edge of the temple fan in degrees round from the nose. */
const TEMPLE_EDGES: Knots = [
  [1.704, 72, 96], [1.69, 57, 112], [1.665, 51, 116], [1.64, 53, 106], [1.615, 59, 90], [1.59, 63, 79],
];

export type HeadSheet = "frontalis" | "temporalis";

export function buildHeadSheet(sheet: HeadSheet, side: 1 | -1): THREE.BufferGeometry {
  const forehead = sheet === "frontalis";
  const [nu, nv, thick] = forehead ? [16, 12, 0.0042] : [14, 18, 0.005];
  const across = nu + 1;
  const layer = across * (nv + 1);
  const verts = new Float32Array(layer * 6);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = j / nv;
      let y: number;
      let angle: number;
      if (forehead) {
        const top = read(FOREHEAD_EDGES, u, 1);
        y = top + (read(FOREHEAD_EDGES, u, 2) - top) * v;
        angle = (1.2 + 46 * u) * DEG;
      } else {
        y = 1.704 - 0.114 * v;
        const front = read(TEMPLE_EDGES, y, 1);
        angle = (front + (read(TEMPLE_EDGES, y, 2) - front) * u) * DEG;
      }
      const edge = Math.sqrt((1 - Math.pow(Math.abs(2 * u - 1), forehead ? 24 : 6)) * (1 - Math.pow(Math.abs(2 * v - 1), 6)));
      const fibres = 0.86 + 0.14 * Math.cos(u * (forehead ? 6 : 7) * Math.PI * 2);
      const outer = thick * 0.6 * (1 - edge * fibres);
      for (const [k, down] of [[0, outer], [1, thick]] as const) {
        const at = (k * layer + j * across + i) * 3;
        verts[at] = side * (read(HEAD_WIDTH, y) - down) * Math.sin(angle);
        verts[at + 1] = y;
        verts[at + 2] = (read(HEAD_FRONT, y) - down) * Math.cos(angle);
      }
    }
  }
  return closeSheet(verts, nu, nv);
}

/** The middle of the eye socket. */
export const EYE_RING = { x: 0.0315, y: 1.627 } as const;

/**
 * The front of the face, in millimetres: height, then how far forward the bone reaches every 6 mm out from the middle line.
 * The sockets, the nose and the space between the jaws are bridged, so a muscle can lie across them.
 */
const FACE: Knots = [
  [1.66, 84, 84, 83, 81, 79, 76, 72, 67, 61, 53, 41], [1.654, 83, 83, 82, 80, 78, 75, 71, 66, 59, 51, 40],
  [1.648, 81, 81, 80, 79, 76, 73, 69, 63, 56, 47, 35], [1.642, 79, 79, 78, 76, 74, 70, 65, 60, 53, 44, 31],
  [1.636, 80, 78, 77, 75, 71, 68, 64, 59, 53, 43, 30], [1.63, 81, 79, 76, 72, 68, 65, 62, 59, 56, 43, 30],
  [1.624, 82, 80, 77, 72, 67, 64, 62, 60, 57, 48, 30], [1.618, 82, 80, 78, 74, 70, 67, 64, 61, 56, 46, 30],
  [1.612, 82, 80, 78, 77, 73, 67, 65, 61, 54, 46, 33], [1.606, 82, 80, 78, 76, 74, 70, 66, 60, 53, 45, 31],
  [1.6, 81, 80, 78, 76, 73, 70, 64, 59, 51, 42, 29], [1.594, 79, 79, 78, 76, 70, 64, 60, 54, 46, 37, 26],
  [1.588, 79, 79, 78, 76, 70, 64, 58, 51, 43, 34, 24], [1.582, 79, 79, 78, 76, 70, 63, 56, 49, 41, 32, 22],
  [1.576, 79, 79, 78, 76, 69, 62, 55, 47, 38, 29, 19], [1.57, 78, 77, 76, 74, 67, 60, 52, 44, 35, 26, 16],
  [1.564, 78, 78, 76, 72, 65, 57, 48, 39, 30, 21, 12], [1.558, 76, 75, 73, 69, 62, 53, 43, 33, 24, 15, 6],
];

/** A point `lift` metres in front of the face bones at (x, y), measured straight out from them. */
function onFace(x: number, y: number, lift: number): THREE.Vector3 {
  const depth = (px: number, py: number): number => {
    const at = Math.min(9.999, Math.abs(px) / 0.006);
    const col = Math.floor(at);
    const near = read(FACE, py, col + 1);
    return (near + (read(FACE, py, col + 2) - near) * (at - col)) / 1000;
  };
  const h = 0.003;
  const out = new THREE.Vector3((depth(x - h, y) - depth(x + h, y)) / (2 * h), (depth(x, y - h) - depth(x, y + h)) / (2 * h), 1).normalize();
  return out.multiplyScalar(lift).add(new THREE.Vector3(x, y, depth(x, y)));
}

/** A flat ring on the face with no ends. `rim` gives its inner and outer edge at each angle. */
function faceRing(around: number, lift: number, thick: number, rim: (angle: number) => readonly [readonly [number, number], readonly [number, number]]): THREE.BufferGeometry {
  /* Across the front from the hole outwards, then back along the bone: share of the width, share of the thickness. */
  const section = [[0, 0.35], [0.2, 0.92], [0.5, 1], [0.8, 0.8], [1, 0.25], [0.95, 0], [0.5, 0], [0.05, 0]] as const;
  const verts = new Float32Array(around * section.length * 3);
  const index: number[] = [];
  for (let i = 0; i < around; i++) {
    const [inner, outer] = rim((i / around) * Math.PI * 2);
    section.forEach(([across, tall], j) => {
      const p = onFace(inner[0] + (outer[0] - inner[0]) * across, inner[1] + (outer[1] - inner[1]) * across, lift + thick * tall);
      verts.set([p.x, p.y, p.z], (i * section.length + j) * 3);
      const ni = ((i + 1) % around) * section.length;
      const [at, nj] = [i * section.length, (j + 1) % section.length];
      index.push(at + j, ni + j, ni + nj, at + j, ni + nj, at + nj);
    });
  }
  return solid(verts, index);
}

/** Round the eye: flat on the rim of the socket, wider towards the temple. */
function eyeRing(): THREE.BufferGeometry {
  return faceRing(40, 0.0008, 0.0028, (a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const wide = 0.0075 + 0.0025 * Math.max(0, c) - 0.0015 * Math.max(0, -c);
    return [
      [EYE_RING.x + 0.0155 * c, EYE_RING.y + 0.0115 * s],
      [EYE_RING.x + (0.0155 + wide) * c, EYE_RING.y + (0.0115 + wide) * s],
    ];
  });
}

/** Round the mouth, over the teeth, with the mouth line across its middle. */
const MOUTH = { y: 1.5745, line: 0.0175, wide: 0.0265, tall: 0.0135 } as const;
function mouthRing(): THREE.BufferGeometry {
  return faceRing(40, 0.0008, 0.0034, (a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [[MOUTH.line * c, MOUTH.y + 0.0005 * s], [MOUTH.wide * c, MOUTH.y + MOUTH.tall * s]];
  });
}

const softEnds = (u: number, v: number): number =>
  Math.sqrt((1 - Math.pow(Math.abs(2 * u - 1), 6)) * (1 - Math.pow(Math.abs(2 * v - 1), 6))) * 0.7 + 0.3;
const behind = (p: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(p.x * 0.3, p.y, p.z - 0.1);

/** A thin strap from the cheekbone down to the corner of the mouth. */
function smileStrap(): THREE.BufferGeometry {
  const [fx, fy, tx, ty] = [0.0465, 1.6115, 0.0235, 1.577];
  const long = Math.hypot(tx - fx, ty - fy);
  return sheet(6, 14, (u, v) => 0.0024 * softEnds(u, v), behind, (u, v) => {
    const off = (u - 0.5) * (0.0085 - 0.0025 * v);
    return onFace(fx + (tx - fx) * v + (off * (fy - ty)) / long, fy + (ty - fy) * v + (off * (tx - fx)) / long, 0.0034 + 0.0016 * Math.sin(v * Math.PI));
  });
}

/** The cheek's flat sheet between the upper and the lower jaw, from the corner of the mouth back to the jaw muscle. */
function cheekSheet(): THREE.BufferGeometry {
  return sheet(12, 8, (u, v) => 0.0018 * softEnds(u, v), behind, (u, v) => {
    const half = 0.008 + 0.0045 * u;
    return onFace(0.0235 + 0.0245 * u, 1.577 + 0.002 * u + half * (1 - 2 * v), 0.0026);
  });
}

/** Height, then the bone and the muscle's outer face (out from the middle line), and its back and front edge. */
const JAW_MUSCLE: Knots = [
  [1.6075, 0.0575, 0.0652, 0.014, 0.044], [1.594, 0.0562, 0.0645, 0.01, 0.041], [1.582, 0.0525, 0.0605, 0.006, 0.037],
  [1.57, 0.0484, 0.0535, 0.003, 0.032], [1.564, 0.0462, 0.0482, 0.003, 0.029], [1.557, 0.0418, 0.0442, 0.005, 0.025],
];

/** The thick jaw muscle, from the arch of the cheekbone to the corner of the lower jaw. */
function jawMuscle(): THREE.BufferGeometry {
  const [nu, nv] = [12, 14];
  const layer = (nu + 1) * (nv + 1);
  const verts = new Float32Array(layer * 6);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [u, v] = [i / nu, j / nv];
    const y = 1.6075 - 0.0505 * v;
    const [bone, outer, back, front] = [1, 2, 3, 4].map((col) => read(JAW_MUSCLE, y, col)) as [number, number, number, number];
    const full = Math.sqrt(1 - Math.pow(Math.abs(2 * u - 1), 4)) * (0.93 + 0.07 * Math.cos(u * 5 * Math.PI * 2));
    const z = back + (front - back) * u;
    /* The front part bends in with the cheek. */
    const bend = 0.004 * u * u;
    const k = (j * (nu + 1) + i) * 3;
    verts.set([bone + (outer - bone) * (0.15 + 0.85 * full) - bend, y, z], k);
    verts.set([bone - bend, y, z], k + layer * 3);
  }
  return closeSheet(verts, nu, nv);
}

/** The lower edge of the jaw, from the chin to its corner. */
const JAW_EDGE: Knots = [[0, 0.003, 1.5495, 0.0725], [0.35, 0.017, 1.5495, 0.0655], [0.7, 0.031, 1.552, 0.05], [1, 0.041, 1.5535, 0.027]];
/** Height, then the inner and outer edge of the neck sheet. */
const NECK_EDGES: Knots = [[1.532, 0.0035, 0.049], [1.505, 0.006, 0.052], [1.478, 0.012, 0.06], [1.4, 0.03, 0.118]];

/** The thin sheet over the front of the neck, from the jaw to just past the collarbone. */
function neckSheet(): THREE.BufferGeometry {
  const lines = new Map<number, Knots>();
  const line = (u: number): Knots => {
    const known = lines.get(u);
    if (known) return known;
    const x = (y: number): number => { const inner = read(NECK_EDGES, y, 1); return inner + (read(NECK_EDGES, y, 2) - inner) * u; };
    const skin = (y: number, under: number): number[] => [x(y), y, (trunkFace(x(y), y, 1) ?? 0) - under];
    const jaw = [1, 2, 3].map((col) => read(JAW_EDGE, u, col));
    const [neck, base, chest] = [skin(1.532, 0.002), skin(1.478, 0.002), skin(1.4, 0.0015)];
    /* Back under the chin, down the neck, then a straight slope over the collarbone. */
    const under = jaw.map((n, k) => (n + neck[k]!) / 2 + (k === 1 ? 0.0055 : 0));
    const slope = [0.3, 0.65].map((t) => base.map((n, k) => n + (chest[k]! - n) * t));
    const made = [jaw, under, neck, skin(1.505, 0.002), base, ...slope, chest].map((p, i) => [i / 7, ...p]);
    lines.set(u, made);
    return made;
  };
  return sheet(12, 22, (u, v) => 0.0018 * softEnds(u, v) * (0.9 + 0.1 * Math.cos(u * 6 * Math.PI * 2)), (p) => new THREE.Vector3(p.x * 0.3, p.y - 0.01, p.z - 0.1), (u, v) => {
    const own = line(u);
    /* The corners are rounded off at the lower end. */
    const base = 4 / 7;
    if (v > base) v = base + (v - base) * (1 - 0.4 * Math.pow(Math.abs(2 * u - 1), 3));
    return new THREE.Vector3(read(own, v, 1), read(own, v, 2), read(own, v, 3));
  });
}

/** One muscle of the face or the front of the neck in body coordinates, or null for any other id. */
export function buildFaceMuscle(id: string): THREE.BufferGeometry | null {
  if (id === "musc-orbicularis-oris") return mouthRing();
  const [, part, side] = /^musc-(.+)-(left|right)$/.exec(id) ?? [];
  const make = {
    "orbicularis-oculi": eyeRing, "zygomaticus-major": smileStrap, buccinator: cheekSheet, masseter: jawMuscle, platysma: neckSheet,
  }[part ?? ""];
  return make ? join([make()], side === "right" ? -1 : 1) : null;
}

/** The middle of the upper arm bone's head, and where the shoulder cap ends on the shaft. */
const HEAD_OF_ARM = new THREE.Vector3(0.208, 1.392, -0.006);
const CAP_END = new THREE.Vector3(0.236, 1.262, -0.004);

/** The shoulder cap: over the top of the arm bone, then down its outer side to a point. */
export function buildShoulderCap(side: 1 | -1): THREE.BufferGeometry {
  const [nu, nv] = [22, 22];
  const across = nu + 1;
  const layer = across * (nv + 1);
  const verts = new Float32Array(layer * 6);
  const from = new THREE.Vector3();
  const way = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const over = Math.min(1, v / 0.4);
    const down = Math.max(0, (v - 0.4) / 0.6);
    from.copy(HEAD_OF_ARM).lerp(CAP_END, down);
    const lift = (1 - over) * 89 * DEG;
    const spread = 118 * DEG * (1 - 0.8 * Math.pow(down, 1.3));
    const most = 0.047 - 0.012 * down;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const round = (2 * u - 1) * spread;
      way.set(Math.cos(round) * Math.cos(lift), Math.sin(lift), Math.sin(round) * Math.cos(lift));
      /* As far out as the skin allows, up to a full cap. */
      let near = 0.01;
      let far = most;
      const fits = (r: number): boolean => (outsideSkin(p.copy(from).addScaledVector(way, r)) ?? -1) <= -0.0004;
      if (fits(far)) near = far;
      for (let step = 0; step < 14 && far - near > 1e-5; step++) {
        const mid = (near + far) / 2;
        if (fits(mid)) near = mid;
        else far = mid;
      }
      const edge = Math.sqrt(1 - Math.pow(Math.abs(2 * u - 1), 6)) * Math.sqrt(1 - Math.pow(down, 8));
      const fibres = 0.0008 * over * (1 - Math.cos(u * 7 * Math.PI * 2));
      const outer = near - fibres - 0.004 * (1 - edge) * over;
      for (const [k, r] of [[0, outer], [1, outer - 0.004 - 0.008 * edge]] as const) {
        p.copy(from).addScaledVector(way, r);
        verts.set([side * p.x, p.y, p.z], (k * layer + j * across + i) * 3);
      }
    }
  }
  return closeSheet(verts, nu, nv);
}
