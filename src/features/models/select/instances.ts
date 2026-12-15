/**
 * 🧺 LEFTOVERS (🎯 SANDSELECT's Not done: "fish in a school and grass tufts of the generated land are not pickable, the
 * ray passes through to the block"): the drawn-many-times things (one InstancedMesh each: the fish, the plants and
 * flowers of the generated land) are met by the ray too. Rungs, smallest first: this one < its school or its patch < all.
 */
import * as THREE from "three";

export const PICKABLE_INSTANCED: Record<string, { one: string; group: string; all: string }> = {
  sim_fish: { one: "this fish", group: "its school", all: "every fish here" },
  gen_plants: { one: "this plant", group: "the patch of plants", all: "the plants round here" },
  gen_flowers: { one: "this flower", group: "the patch of flowers", all: "the flowers round here" },
};

export type InstRung = { what: string; kind: string; size: string; box: THREE.Box3; count: number; key: string };

/** The world box of instance i. */
export function instanceBox(mesh: THREE.InstancedMesh, i: number): THREE.Box3 {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  m.premultiply(mesh.matrixWorld);
  return g.boundingBox!.clone().applyMatrix4(m);
}

const words = (b: THREE.Box3) => { const s = b.getSize(new THREE.Vector3()); return `${Math.max(s.x, s.y, s.z).toFixed(1)} blocks`; };

/**
 * The ladder for instance `i` of `mesh`. `groupOf` gives each instance's group (a fish's school); without it the group
 * is every instance within `near` blocks (a patch of plants).
 */
export function instanceRungs(mesh: THREE.InstancedMesh, i: number, groupOf?: (j: number) => number, near = 4): InstRung[] {
  const names = PICKABLE_INSTANCED[mesh.name];
  if (!names) return [];
  const one = instanceBox(mesh, i);
  const at = one.getCenter(new THREE.Vector3());
  const group = new THREE.Box3(), all = new THREE.Box3();
  let gn = 0;
  const c = new THREE.Vector3();
  for (let j = 0; j < mesh.count; j++) {
    const b = instanceBox(mesh, j);
    all.union(b);
    const same = groupOf ? groupOf(j) === groupOf(i) : b.getCenter(c).distanceTo(at) <= near;
    if (same) { group.union(b); gn++; }
  }
  const out: InstRung[] = [{ what: names.one, kind: "thing", size: words(one), box: one, count: 1, key: `${mesh.uuid}:${i}` }];
  if (gn > 1) out.push({ what: `${names.group} (${gn})`, kind: "group", size: words(group), box: group, count: gn, key: `${mesh.uuid}:g${groupOf ? groupOf(i) : i}` });
  if (mesh.count > gn) out.push({ what: `${names.all} (${mesh.count})`, kind: "group", size: words(all), box: all, count: mesh.count, key: `${mesh.uuid}:all` });
  return out;
}
