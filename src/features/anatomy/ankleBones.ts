/** The heel bone and the ankle bone at adult size on the left, and the knob the thin outer shin bone ends in. */
import * as THREE from "three";
import { clearOf, egg, limb, melt, surface } from "./blendBones.ts";

/** A short deep block: a round back end that stands on the floor, narrower and off the floor in front. */
const HEEL = melt(
  melt(egg([0.1, 0.038, -0.0475], [0.0145, 0.0225, 0.0243]), egg([0.1015, 0.0375, -0.028], [0.0138, 0.0172, 0.027]), 0.01),
  limb([0.101, 0.037, -0.036], [0.1115, 0.0365, -0.0065], 0.0142, 0.0118), 0.008
);

/** Where the big shin bone ends, less a thin gap. */
const UNDER_SHIN = 0.0698;

/** A dome under the shin bone, a head that points forwards to the midfoot, and a seat cut to the shape of the heel bone. */
const SADDLE = clearOf(
  melt(
    melt(egg([0.0932, 0.0565, 0.0065], [0.0148, 0.0142, 0.0205]), egg([0.098, 0.052, -0.006], [0.0115, 0.0105, 0.0145]), 0.006),
    limb([0.0925, 0.0525, 0.018], [0.0885, 0.0475, 0.0315], 0.0105, 0.0098), 0.006
  ),
  (x, y, z) => Math.min(HEEL(x, y, z), UNDER_SHIN - y), 0.0005, 0.002
);

const kept = new Map<"calcaneus" | "talus", THREE.BufferGeometry>();

/** The left heel bone or ankle bone in body coordinates. Worked out once. */
export function ankleBone(part: "calcaneus" | "talus"): THREE.BufferGeometry {
  let geo = kept.get(part);
  if (!geo) {
    geo = part === "calcaneus"
      ? surface(HEEL, [0.076, 0.01, -0.078], [0.13, 0.068, 0.014], 0.0042)
      : surface(SADDLE, [0.073, 0.03, -0.028], [0.114, 0.076, 0.046], 0.0039);
    kept.set(part, geo);
  }
  return geo.clone();
}

/** The outer shin bone: from here down it is drawn out into a knob beside the ankle bone. */
const OUTER = { from: 0.12, x: 0.1166, z: -0.004, low: 0.0515 } as const;

/** Lengthens and widens the lower end of the thin outer shin bone. Any other shape comes back as it was. */
export function endBesideAnkle(id: string, geo: THREE.BufferGeometry): void {
  const [, sideName] = /^bone-fibula-(left|right)$/.exec(id) ?? [];
  if (!sideName) return;
  const side = sideName === "right" ? -1 : 1;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let low = Infinity;
  for (let i = 0; i < pos.count; i++) low = Math.min(low, pos.getY(i));
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y >= OUTER.from) continue;
    const t = (OUTER.from - y) / (OUTER.from - low);
    const grow = t * t * (3 - 2 * t);
    /* The last bit closes to a round tip. */
    const tip = 0.5 * Math.max(0, (t - 0.82) / 0.18) ** 2;
    const x = pos.getX(i) * side;
    pos.setXYZ(
      i,
      side * (x + (x - OUTER.x) * (0.12 * grow - tip)),
      OUTER.from - t * (OUTER.from - OUTER.low),
      pos.getZ(i) + (pos.getZ(i) - OUTER.z) * (0.3 * grow - tip) + 0.003 * grow
    );
  }
  /* Its triangles share no points, so working the shading out again would show every facet. The old shading still fits. */
  pos.needsUpdate = true;
}
