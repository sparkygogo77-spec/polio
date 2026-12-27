/** The knee: a kneecap with its point down, a shin bone that flares out under the joint, and the flat tendons above and below the kneecap. */
import * as THREE from "three";
import { edge, join, loft, rod, type P3, type Ring } from "./boneSheets.ts";
import { read, type Knots } from "./trunkMuscles.ts";

/** Middle of the kneecap, and half its width, height and depth. */
export const KNEECAP = { at: [0.098, 0.4905, 0.0335] as P3, half: [0.0226, 0.0226, 0.0088] as P3 } as const;

/** Height from the point (-1) to the top edge (1), then the share of the full width. */
const KNEECAP_WIDTH: Knots = [[-1, 0], [-0.92, 0.27], [-0.7, 0.5], [-0.3, 0.79], [0.1, 0.97], [0.4, 1], [0.7, 0.87], [0.92, 0.5], [1, 0]];

function kneecap(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 18, 14);
  geo.deleteAttribute("uv");
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const round = Math.hypot(x, z);
    const wide = round > 1e-6 ? Math.max(0, read(KNEECAP_WIDTH, y)) / round : 0;
    /* Domed in front, flatter behind. */
    pos.setXYZ(
      i,
      KNEECAP.at[0] + x * wide * KNEECAP.half[0],
      KNEECAP.at[1] + y * KNEECAP.half[1],
      KNEECAP.at[2] + z * (z < 0 ? 0.85 : 1) * KNEECAP.half[2]
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** The shin bone from the joint down: middle x, height, middle z, half width, half depth. */
const SHIN: readonly Ring[] = [
  [0.1025, 0.4672, 0.0, 0.024, 0.0185], [0.1025, 0.4655, 0.0, 0.0288, 0.0225], [0.1025, 0.461, 0.0005, 0.029, 0.023],
  [0.0985, 0.4565, 0.003, 0.0235, 0.0215], [0.0958, 0.45, 0.0065, 0.0182, 0.0185], [0.0955, 0.437, 0.0085, 0.0162, 0.0175],
  [0.0953, 0.428, 0.0078, 0.015, 0.0165], [0.095, 0.41, 0.006, 0.0135, 0.0138], [0.0945, 0.37, 0.0065, 0.0118, 0.012],
  [0.093, 0.305, 0.008, 0.0106, 0.0106], [0.091, 0.215, 0.008, 0.0102, 0.01], [0.09, 0.14, 0.008, 0.0112, 0.0106],
  [0.089, 0.105, 0.008, 0.0136, 0.0128], [0.0885, 0.085, 0.008, 0.0156, 0.0148], [0.088, 0.075, 0.008, 0.0156, 0.0148],
  [0.0882, 0.0712, 0.008, 0.0154, 0.0142], [0.0884, 0.0708, 0.008, 0.0118, 0.0125], [0.0895, 0.0705, 0.008, 0.0098, 0.0105],
];

/** The way straight out of the shin bone on the left, level with the point, and how far outside the bone it is. Null above and below it. */
export function outsideShin(x: number, y: number, z: number): { x: number; z: number; off: number } | null {
  /* The joint's cushion stands as wide as the bone under it. */
  const level = Math.min(y, 0.461);
  const below = SHIN.findIndex((ring) => ring[1] <= level);
  if (y > 0.476 || below < 1) return null;
  const [a, b] = [SHIN[below - 1]!, SHIN[below]!];
  const t = (a[1] - level) / (a[1] - b[1]);
  const [midX, , midZ, wide, deep] = a.map((n, k) => n + (b[k]! - n) * t) as [number, number, number, number, number];
  const [dx, dz] = [x - midX, z - midZ];
  const away = Math.hypot(dx, dz);
  if (away < 1e-6) return { x: -1, z: 0, off: -wide };
  return { x: dx / away, z: dz / away, off: away - away / Math.hypot(dx / wide, dz / deep) };
}

/** Draws the inner side of the shin bone's lower end down into a knob beside the ankle bone. */
function innerKnob(geo: THREE.BufferGeometry, round: number): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  [0.006, 0.0125, 0.0125].forEach((down, i) => {
    const ring = SHIN.length - 4 + i;
    for (let k = 0; k < round; k++) {
      const inward = Math.min(1, Math.max(0, (-Math.cos((k / round) * Math.PI * 2) - 0.35) / 0.5));
      const at = ring * round + k;
      pos.setY(at, pos.getY(at) - down * inward * inward * (3 - 2 * inward));
    }
  });
  geo.computeVertexNormals();
  return geo;
}

/** From the kneecap's point to the raised spot on the front of the shin bone. */
const BELOW: readonly Ring[] = [
  [0.098, 0.472, 0.0338, 0.007, 0.0026], [0.098, 0.464, 0.0338, 0.0105, 0.003], [0.0972, 0.452, 0.0318, 0.0115, 0.003],
  [0.0962, 0.441, 0.0285, 0.0108, 0.0032], [0.0955, 0.431, 0.0255, 0.009, 0.003], [0.0955, 0.426, 0.0235, 0.006, 0.002],
];

/** The flat tendon the thigh muscles share, down to the kneecap's top edge. */
const ABOVE: readonly Ring[] = [
  [0.0995, 0.592, 0.045, 0.007, 0.002], [0.099, 0.575, 0.0452, 0.0135, 0.003], [0.098, 0.552, 0.0446, 0.019, 0.0034],
  [0.098, 0.528, 0.0395, 0.0186, 0.0034], [0.098, 0.513, 0.0345, 0.0165, 0.0034], [0.098, 0.508, 0.0338, 0.013, 0.003],
];

/** The two cushions between the thighbone and the shin bone, each an open ring round its own half of the joint. */
const PADS: Record<string, readonly P3[]> = {
  "cart-knee-medial-meniscus": [[0.093, 0.4722, 0.0185], [0.0825, 0.4722, 0.0155], [0.0765, 0.4722, 0.003], [0.081, 0.4722, -0.013], [0.092, 0.4722, -0.0195]],
  "cart-knee-lateral-meniscus": [[0.1135, 0.4722, 0.0175], [0.1235, 0.4722, 0.014], [0.1295, 0.4722, 0.002], [0.1245, 0.4722, -0.013], [0.1145, 0.4722, -0.0185]],
};

/** One part of the knee in body coordinates, or null for any other id. */
export function buildKneePart(id: string): THREE.BufferGeometry | null {
  const [, part, sideName] = /^(.+)-(left|right)$/.exec(id) ?? [];
  if (!part) return null;
  const side = sideName === "right" ? -1 : 1;
  const pad = PADS[part];
  if (pad) return join([rod(edge(...pad), 16, 8, () => [0.0034, 0.0032])], side);
  if (part === "bone-patella") return join([kneecap()], side);
  if (part === "bone-tibia") return join([innerKnob(loft(SHIN, 16), 16)], side);
  if (part === "tendon-patellar") return join([loft(BELOW, 12)], side);
  return null;
}

const THIGH = /^musc-(rectus-femoris|vastus-lateralis|vastus-medialis)-(left|right)$/;
/** Where the lower part of these muscles starts to draw up, and where they end: inside the shared tendon. */
const DRAW_UP = { from: 0.66, to: 0.548 } as const;
/** The inner and outer muscle narrow from here down to a point this far to the side of the tendon's middle. */
const NARROW = { from: 0.65, aside: 0.0145, x: 0.098, z: 0.0445, most: 0.93 } as const;

/** Ends the front thigh muscles in one flat tendon, which is part of the middle one. The shape is in body coordinates. */
export function endInKneeTendon(id: string, geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const side = THIGH.exec(id);
  if (!side) return geo;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let low = Infinity;
  for (let i = 0; i < pos.count; i++) low = Math.min(low, pos.getY(i));
  const squeeze = (DRAW_UP.from - DRAW_UP.to) / (DRAW_UP.from - low);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < DRAW_UP.from) pos.setY(i, DRAW_UP.from - (DRAW_UP.from - y) * squeeze);
  }
  if (side[1] !== "rectus-femoris") {
    const x = (NARROW.x + (side[1] === "vastus-lateralis" ? 1 : -1) * NARROW.aside) * (side[2] === "right" ? -1 : 1);
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, Math.max(0, (NARROW.from - pos.getY(i)) / (NARROW.from - DRAW_UP.to)));
      const pull = NARROW.most * t * t * (3 - 2 * t);
      pos.setX(i, pos.getX(i) + (x - pos.getX(i)) * pull);
      pos.setZ(i, pos.getZ(i) + (NARROW.z - pos.getZ(i)) * pull);
    }
  }
  geo.computeVertexNormals();
  return side[1] === "rectus-femoris" ? join([geo, join([loft(ABOVE, 12)], side[2] === "right" ? -1 : 1)]) : geo;
}
