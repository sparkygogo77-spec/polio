/** The skull: one shared surface under the face muscles, cut along its seams into the bones, and the face hung from it. */
import * as THREE from "three";
import { tuckUnderSkin } from "./bodyOutline.ts";
import { between, bothSides, edge, join, knob, rod, sheet, type Edge, type P3 } from "./boneSheets.ts";
import { read, type Knots } from "./trunkMuscles.ts";
import { EYE_RING, HEAD_FRONT, HEAD_WIDTH } from "./wrapMuscles.ts";

/** How far the bone lies under the outside of the forehead and temple muscles. */
const UNDER_MUSCLE = 0.0056;
const inset = (knots: Knots): Knots => knots.map(([y, r]) => [y!, r! - UNDER_MUSCLE]);
/** Height, then half the skull's width, its reach forward and its reach back. */
const WIDTH: Knots = [[1.565, 0.001], [1.569, 0.03], [1.576, 0.044], ...inset(HEAD_WIDTH), [1.731, 0.03], [1.7345, 0.018], [1.736, 0.001]];
const FRONT: Knots = [[1.565, 0.001], [1.569, 0.05], [1.576, 0.07], ...inset(HEAD_FRONT), [1.731, 0.032], [1.7345, 0.019], [1.736, 0.001]];
const BACK: Knots = [
  [1.565, 0.001], [1.569, 0.03], [1.576, 0.05], [1.59, 0.068], [1.61, 0.08], [1.64, 0.088], [1.66, 0.094], [1.68, 0.097],
  [1.7, 0.093], [1.715, 0.078], [1.725, 0.058], [1.731, 0.038], [1.7345, 0.022], [1.736, 0.001],
];
const CORE: P3 = [0, 1.65, 0];
const EAR: P3 = [0.0625, 1.604, -0.01];

/** Slides a point straight out from the middle of the head until it lies on the skull. */
function onSkull(p: THREE.Vector3): THREE.Vector3 {
  const way = p.clone().sub(new THREE.Vector3(...CORE)).normalize();
  let near = 0.02;
  let far = 0.12;
  for (let step = 0; step < 22; step++) {
    const r = (near + far) / 2;
    const y = CORE[1] + way.y * r;
    const x = way.x * r;
    const z = way.z * r;
    /* The front's curve runs on a little past the ear, where the temple muscle still lies. */
    const behind = THREE.MathUtils.smoothstep(-z / Math.max(1e-6, Math.hypot(x, z)), 0, 0.85);
    const deep = read(FRONT, y) + (read(BACK, y) - read(FRONT, y)) * behind;
    if (y > 1.566 && y < 1.7359 && Math.hypot(x / read(WIDTH, y), z / deep) < 1) near = r;
    else far = r;
  }
  return p.set(CORE[0] + way.x * near, CORE[1] + way.y * near, CORE[2] + way.z * near);
}

/* The corners where the bones meet, on the left. */
const CROWN: P3 = [0, 1.7355, 0.012];
const TEMPLE: P3 = [0.066, 1.672, 0.036];
const BEHIND_EAR: P3 = [0.056, 1.632, -0.062];
const BACK_TOP: P3 = [0, 1.706, -0.078];
const MASTOID: P3 = [0.05, 1.588, -0.04];
const JAW_ROOT: P3 = [0.06, 1.618, 0.03];

/* The seams. Two bones share each one. */
const CORONAL = edge(CROWN, [0.044, 1.721, 0.024], TEMPLE);
const SAGITTAL = edge(CROWN, [0, 1.733, -0.035], BACK_TOP);
const LAMBDOID = edge(BACK_TOP, [0.032, 1.676, -0.078], BEHIND_EAR);
const SQUAMOUS = edge(TEMPLE, [0.0705, 1.68, 0.002], [0.069, 1.662, -0.036], BEHIND_EAR);
const MASTOID_SEAM = edge(BEHIND_EAR, [0.054, 1.608, -0.054], MASTOID);
const WING_BACK = edge(TEMPLE, [0.065, 1.644, 0.034], JAW_ROOT);
/* Built on first use, as the socket's rim is defined further down. */
let wingTop: Edge | null = null;
const WING_TOP: Edge = (t) => (wingTop ??= edge(TEMPLE, [0.06, 1.652, 0.046], at3(socketRim(BROW_OUT))))(t);

/** The seams of the skull's dome, by the bones on each side of them. */
export const SEAMS: readonly (readonly [string, string, Edge])[] = [
  ["bone-frontal", "bone-parietal-left", CORONAL],
  ["bone-parietal-left", "bone-parietal-right", SAGITTAL],
  ["bone-occipital", "bone-parietal-left", LAMBDOID],
  ["bone-parietal-left", "bone-temporal-left", SQUAMOUS],
  ["bone-occipital", "bone-temporal-left", MASTOID_SEAM],
  ["bone-sphenoid", "bone-temporal-left", WING_BACK],
  ["bone-frontal", "bone-sphenoid", WING_TOP],
].map(([a, b, line]) => [a, b, (t: number) => onSkull((line as Edge)(t))] as [string, string, Edge]);

/** The eye socket's opening. Degrees run from the outer corner up over the top. */
const SOCKET = { rx: 0.0172, ry: 0.0152 } as const;
function socketRim(degrees: number): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(degrees);
  return onSkull(new THREE.Vector3(EYE_RING.x + SOCKET.rx * Math.cos(a), EYE_RING.y + SOCKET.ry * Math.sin(a), 0.07));
}
const rimEdge = (from: number, to: number): Edge => (t) => socketRim(from + (to - from) * t);
const at3 = (p: THREE.Vector3): P3 => [p.x, p.y, p.z];

/** Where the brow, the cheek and the upper jaw meet round the socket. */
const [BROW_OUT, BROW_IN, CHEEK_LOW] = [22, 158, -98] as const;
const SOCKET_END = new THREE.Vector3(0.017, 1.622, 0.034);

/** Part of the socket's wall, narrowing back to the opening for the nerve. */
function socketWall(from: number, to: number): THREE.BufferGeometry {
  return sheet(Math.max(4, Math.round(Math.abs(to - from) / 12)), 5, 0.0012, (p) => {
    const t = (p.z - SOCKET_END.z) / 0.036;
    return SOCKET_END.clone().lerp(new THREE.Vector3(EYE_RING.x, EYE_RING.y, 0.07), t).sub(p).multiplyScalar(-1).add(p);
  }, (u, v) => {
    const rim = socketRim(from + (to - from) * u);
    const a = THREE.MathUtils.degToRad(from + (to - from) * u);
    const end = SOCKET_END.clone().add(new THREE.Vector3(Math.cos(a) * 0.004, Math.sin(a) * 0.004, 0));
    const p = rim.clone().lerp(end, v);
    /* Stays wide for the eyeball before it narrows. */
    const wide = 0.0035 * Math.sin(v * Math.PI);
    return p.add(new THREE.Vector3(Math.cos(a) * wide, Math.sin(a) * wide, 0));
  }, 0.004);
}

const vault = (at: (u: number, v: number) => THREE.Vector3) => (u: number, v: number): THREE.Vector3 => onSkull(at(u, v));

function frontal(): THREE.BufferGeometry {
  const nasion: P3 = [0, 1.638, 0.08];
  const rim = rimEdge(BROW_IN, BROW_OUT);
  const low = edge(nasion, ...[0, 0.25, 0.5, 0.75, 1].map((t) => at3(rim(t))));
  const half = between(CORONAL, low, edge(CROWN, [0, 1.71, 0.062], [0, 1.67, 0.083], nasion), WING_TOP);
  const plate = sheet(36, 14, 0.003, CORE, bothSides((u, v) => {
    const p = onSkull(half(u, v));
    /* The brow stands a little proud over each eye. */
    const brow = 0.0016 * Math.exp(-Math.pow((v - 0.9) / 0.1, 2)) * Math.exp(-Math.pow((p.x - 0.028) / 0.018, 2));
    return p.setZ(p.z + brow);
  }), 0.006);
  return join([plate, socketWall(BROW_OUT, BROW_IN), join([socketWall(BROW_OUT, BROW_IN)], -1)]);
}

function temporal(side: 1 | -1): THREE.BufferGeometry {
  const low = edge(JAW_ROOT, [0.061, 1.601, 0.004], [0.057, 1.592, -0.022], MASTOID);
  const at = vault(between(SQUAMOUS, low, WING_BACK, MASTOID_SEAM));
  const ear = new THREE.Vector3(...EAR);
  return join([
    sheet(20, 14, 0.0028, CORE, (u, v) => {
      const p = at(u, v);
      p.x -= 0.006 * Math.exp(-Math.pow(p.distanceTo(ear) / 0.0048, 2));
      return p;
    }),
    knob([0.0515, 1.583, -0.032], [0.0085, 0.015, 0.0115]),
    /* The root of the cheek's bridge, above the jaw's hinge. */
    rod(edge([0.058, 1.611, -0.001], [0.062, 1.611, 0.008], [0.0625, 1.611, 0.0175]), 8, 8, () => [0.0022, 0.0034]),
  ], side);
}

function occipital(): THREE.BufferGeometry {
  const half = between(LAMBDOID, edge([0, 1.5675, -0.024], [0.024, 1.5705, -0.032], MASTOID), edge(BACK_TOP, [0, 1.66, -0.092], [0, 1.605, -0.076], [0, 1.574, -0.044], [0, 1.5675, -0.024]), MASTOID_SEAM);
  return sheet(30, 14, 0.003, CORE, bothSides(vault(half)), 0.006);
}

function sphenoid(): THREE.BufferGeometry {
  const corner = at3(socketRim(BROW_OUT));
  const low: P3 = [0.049, 1.612, 0.05];
  const wing = (): THREE.BufferGeometry => sheet(8, 12, 0.0024, CORE, vault(between(
    WING_TOP, edge(JAW_ROOT, low),
    WING_BACK, edge(corner, at3(socketRim(-10)), low)
  )), 0.02);
  return join([
    wing(), join([wing()], -1),
    rod(edge([-0.052, 1.62, 0.03], [-0.026, 1.611, 0.018], [0, 1.608, 0.014], [0.026, 1.611, 0.018], [0.052, 1.62, 0.03]), 22, 10, (t) => {
      const mid = 1 - Math.abs(2 * t - 1);
      return [0.005 + 0.006 * mid, 0.004 + 0.005 * mid];
    }),
  ]);
}

const CHEEK_FOOT: P3 = [0.036, 1.597, 0.063];

function zygomatic(side: 1 | -1): THREE.BufferGeometry {
  const rim = rimEdge(BROW_OUT, CHEEK_LOW);
  const outer = edge([0.0535, 1.6345, 0.05], [0.0572, 1.617, 0.049], [0.0545, 1.603, 0.054], CHEEK_FOOT);
  const plate = between(rim, outer, edge(at3(rim(0)), [0.0535, 1.6345, 0.05]), edge(at3(rim(1)), [0.034, 1.604, 0.067], CHEEK_FOOT));
  return join([
    sheet(18, 8, 0.0032, [0.02, 1.62, 0.02], (u, v) => {
      const p = plate(u, v);
      const full = 0.0028 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      return p.add(new THREE.Vector3(full * 0.6, 0, full));
    }),
    socketWall(CHEEK_LOW, BROW_OUT),
    rod(edge([0.0545, 1.61, 0.05], [0.06, 1.6105, 0.039], [0.0625, 1.611, 0.028], [0.0625, 1.611, 0.0185]), 12, 8, () => [0.0022, 0.0038]),
  ], side);
}

/** The curve of the teeth, from the middle to the last one. */
const TOOTH_ARCH = edge([0, 1.58, 0.0815], [0.014, 1.58, 0.0785], [0.026, 1.58, 0.066], [0.031, 1.58, 0.05], [0.032, 1.58, 0.038]);

/** A band that follows the teeth, with a soft swell for each one along `teeth`, the share of its height nearest the bite. */
function toothBand(top: number, bottom: number, bite: "up" | "down", grow: number): THREE.BufferGeometry {
  const half = (u: number, v: number): THREE.Vector3 => {
    const p = TOOTH_ARCH(u);
    const near = THREE.MathUtils.smoothstep(bite === "down" ? v : 1 - v, 0.4, 0.7);
    const out = new THREE.Vector3(p.x, 0, p.z - 0.04).normalize();
    p.y = top + (bottom - top) * v;
    return p.addScaledVector(out, grow + near * 0.0011 * (Math.abs(Math.sin(u * 7 * Math.PI)) - 0.7));
  };
  return sheet(60, 4, 0.0065, [0, 1.58, 0.03], bothSides(half), 0.001);
}

function facePlate(side: 1 | -1): THREE.BufferGeometry {
  const plate = (): THREE.BufferGeometry => {
    const rim = rimEdge(BROW_IN, 360 + CHEEK_LOW);
    const [top, foot] = [at3(rim(0)), at3(TOOTH_ARCH(0.72))];
    const nose = edge([0.0065, 1.632, 0.076], [0.0095, 1.618, 0.0755], [0.0125, 1.606, 0.075], [0.0085, 1.5985, 0.077], [0, 1.5965, 0.0785]);
    const cheek = edge(at3(rim(1)), [0.034, 1.604, 0.067], CHEEK_FOOT, [foot[0], 1.593, foot[2]]);
    const outer: Edge = (t) => (t < 0.6 ? rim(t / 0.6) : cheek((t - 0.6) / 0.4));
    return sheet(18, 9, 0.0028, [0.012, 1.61, 0.02], between(
      nose, outer, edge([0.0065, 1.632, 0.076], top), edge([0, 1.5965, 0.0785], [0.018, 1.595, 0.076], [foot[0], 1.593, foot[2]])
    ));
  };
  return join([plate(), socketWall(BROW_IN, 360 + CHEEK_LOW)], side);
}

function mandible(): THREE.BufferGeometry {
  /* From the chin round to the angle, then the flat upright part to the hinge. */
  const low = edge([0, 1.5495, 0.0715], [0.013, 1.5495, 0.069], [0.028, 1.5515, 0.055], [0.0385, 1.554, 0.03], [0.0435, 1.5595, 0.006]);
  const high = edge([0, 1.5672, 0.0795], [0.014, 1.5672, 0.0765], [0.0275, 1.5672, 0.06], [0.0375, 1.567, 0.04], [0.0445, 1.571, 0.027]);
  const body = bothSides((u, v) => {
    const p = high(u).lerp(low(u), v);
    const chin = 0.0018 * Math.exp(-Math.pow(p.x / 0.014, 2)) * THREE.MathUtils.smoothstep(v, 0.45, 0.8);
    const teeth = (1 - THREE.MathUtils.smoothstep(v, 0.25, 0.45)) * THREE.MathUtils.smoothstep(0.75 - u, 0, 0.1) * 0.0011;
    p.z += chin - 0.001 * Math.sin(v * Math.PI);
    return p.addScaledVector(new THREE.Vector3(p.x, 0, p.z - 0.03).normalize(), teeth * (Math.abs(Math.sin(u * 9 * Math.PI)) - 0.7));
  });
  const ramus = (): THREE.BufferGeometry[] => [
    sheet(8, 12, 0.0046, [0, 1.57, 0.02], between(
      /* The notch between the hinge and the front peak. */
      edge([0.0565, 1.5985, 0.003], [0.055, 1.591, 0.013], [0.053, 1.599, 0.025]), edge([0.0435, 1.5595, 0.006], [0.0405, 1.5555, 0.024]),
      edge([0.0565, 1.5985, 0.003], [0.0505, 1.579, 0.002], [0.0435, 1.5595, 0.006]), edge([0.053, 1.599, 0.025], [0.0475, 1.582, 0.0265], [0.0405, 1.5555, 0.024])
    ), 0),
    knob([0.0535, 1.5995, 0.003], [0.0075, 0.0042, 0.0042]),
  ];
  return join([sheet(56, 6, 0.0085, [0, 1.555, 0.02], body, 0.001), ...ramus(), join(ramus(), -1)]);
}

/** Draws the cheek and jaw in where they would stand out past the muscles of the face. */
function underFace(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.attributes.position!;
  let moved = false;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    if (y < 1.575 || y > 1.725 || z < 0) continue;
    const pull = 0.985 / Math.hypot(x / read(HEAD_WIDTH, y), z / read(HEAD_FRONT, y));
    if (pull >= 1) continue;
    pos.setXYZ(i, x * pull, y, z * pull);
    moved = true;
  }
  if (moved) geo.computeVertexNormals();
  return geo;
}

/** The bone with this id in body coordinates, or null if it is not part of the fitted skull. */
export function buildSkullBone(id: string): THREE.BufferGeometry | null {
  const side = id.endsWith("-right") ? -1 : 1;
  const build = (): THREE.BufferGeometry | null => {
    switch (id.replace(/-(left|right)$/, "")) {
      case "bone-frontal": return frontal();
      case "bone-parietal":
        return join([sheet(18, 16, 0.003, CORE, vault(between(CORONAL, LAMBDOID, SAGITTAL, SQUAMOUS)))], side);
      case "bone-temporal": return temporal(side);
      case "bone-occipital": return occipital();
      case "bone-sphenoid": return sphenoid();
      case "bone-zygomatic": return zygomatic(side);
      /* The upper jaw is three parts: a face plate each side, and the row of teeth's block between them. */
      case "bone-maxilla": return id === "bone-maxilla" ? toothBand(1.5985, 1.5712, "down", 0) : facePlate(side);
      case "bone-mandible": return mandible();
      default: return null;
    }
  };
  const geo = build();
  return geo && tuckUnderSkin(underFace(geo), undefined, 0.002);
}
