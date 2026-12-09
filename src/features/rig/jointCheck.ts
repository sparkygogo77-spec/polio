/**
 * 🦑 CREATURESIM (J, 7 Dec 01:04: "disconnections of the spiders joints"): a check any model can run. For each leg
 * (`findLegs`: loose parts or a chain of joints), how far apart two neighbouring parts' meshes are as posed now: the
 * closest distance between their surfaces (sampled vertices). 0 = they touch or overlap; a gap opens when a clip, a
 * stand or a bend pulls a leg apart. Also: whether a leg part goes inside the body's box (🦵 LEGFIX's crab circle).
 * Only three.js: Node tests load it as it is.
 */
import * as THREE from "three";
import { findLegs, type LegChain } from "../creatures/legReach.ts";

const SKIP = /silk_?line|dragline|web|thread|strand/i;

/** A part's own vertices in the world (not those of a later part under it), at most ~600. */
function worldPoints(node: THREE.Object3D, others: readonly THREE.Object3D[]): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const out: THREE.Vector3[] = [], v = new THREE.Vector3();
  const walk = (o: THREE.Object3D) => {
    if (o !== node && others.includes(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position) {
      const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 600));
      for (let i = 0; i < pos.count; i += step) out.push(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).clone());
    }
    for (const c of o.children) walk(c);
  };
  walk(node);
  return out;
}

/* 🧪 REDSANDBOX: the same closest distance, faster: a point of `a` farther from `b`'s box than the best so far cannot
   win, and once they touch nothing can beat 0 (every clip of a spider took minutes point by point). */
const boxB = new THREE.Box3();
function closest(a: readonly THREE.Vector3[], b: readonly THREE.Vector3[]): number {
  let best = Infinity;
  boxB.setFromPoints(b as THREE.Vector3[]);
  for (const p of a) {
    if (boxB.distanceToPoint(p) ** 2 >= best) continue;
    for (const q of b) { const d = p.distanceToSquared(q); if (d < best) { best = d; if (d === 0) return 0; } }
  }
  return Math.sqrt(best);
}

export type JointGap = { leg: string; from: string; to: string; gap: number };

/** The legs a joint check walks: the drawn leg itself (hanging lines left out). */
export function checkLegs(root: THREE.Object3D, skip: readonly THREE.Object3D[] = []): LegChain[] {
  return findLegs(root, skip).map((l) => ({ ...l, segs: l.segs.filter((s) => !SKIP.test(s.node.name)) })).filter((l) => l.segs.length >= 2);
}

/** Every joint's gap as posed now (world units). */
export function jointGaps(legs: readonly LegChain[]): JointGap[] {
  const out: JointGap[] = [];
  for (const l of legs) {
    const nodes = l.segs.map((s) => s.node);
    const pts = nodes.map((n) => worldPoints(n, nodes));
    for (let k = 1; k < nodes.length; k++) out.push({ leg: l.name, from: nodes[k - 1]!.name, to: nodes[k]!.name, gap: closest(pts[k - 1]!, pts[k]!) });
  }
  return out;
}

/** The widest joint gap now (0 when every joint touches). */
export function widestGap(legs: readonly LegChain[]): JointGap | null {
  let w: JointGap | null = null;
  for (const g of jointGaps(legs)) if (!w || g.gap > w.gap) w = g;
  return w;
}
