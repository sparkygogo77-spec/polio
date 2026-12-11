"use client";
/**
 * 🧭 SANDUI (J, 11 Dec: "allow me to recolor … from there"): the right-click menu's Recolour.
 * - A creature or a part of it: its meshes draw in the colour (each mesh's own copy of its material, so another copy of
 *   the same model keeps its colours); "Its own colours" puts them back.
 * - Blocks (a block, a tree, a lake, the ground round here): a coat of the colour over exactly those blocks, kept while
 *   the sandbox is open (the world's own blocks are not rewritten; Clear takes the coat off).
 */
import * as THREE from "three";
import type { Rung } from "./pick";

type Painted = { mesh: THREE.Mesh; was: THREE.Material | THREE.Material[] };
const painted = new Map<THREE.Mesh, Painted>();

export const SWATCHES = ["#ff4d6d", "#ff9f1c", "#ffd166", "#7bd389", "#2ec4b6", "#4cc9f0", "#7b61ff", "#f15bb5", "#ffffff", "#2b2d42"] as const;

/** Colour a creature or a part (null: its own colours back). Returns how many meshes changed. */
export function paintObject(obj: THREE.Object3D, hex: string | null): number {
  let n = 0;
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || !mesh.material) return;
    const had = painted.get(mesh);
    if (hex === null) {
      if (!had) return;
      const now = mesh.material;
      mesh.material = had.was;
      for (const m of Array.isArray(now) ? now : [now]) m.dispose();
      painted.delete(mesh);
      n++;
      return;
    }
    if (!had) {
      const was = mesh.material;
      const list = Array.isArray(was) ? was : [was];
      const own = list.map((m) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; });
      mesh.material = Array.isArray(was) ? own : own[0]!;
      painted.set(mesh, { mesh, was });
    }
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const c = (m as THREE.MeshStandardMaterial).color;
      if (c) c.set(hex);
      /* a texture under the colour multiplies it: lighten it so the colour reads, its pixels still show through */
      const t = m as THREE.MeshStandardMaterial;
      if (t.map) { t.color.lerp(new THREE.Color("#ffffff"), 0.15); }
      m.needsUpdate = true;
    }
    n++;
  });
  return n;
}
export const isPainted = (obj: THREE.Object3D) => { let yes = false; obj.traverse((o) => { if (painted.has(o as THREE.Mesh)) yes = true; }); return yes; };

/** The coats on blocks, one group per scene. */
const coats = new WeakMap<THREE.Scene, THREE.Group>();
function coatGroup(scene: THREE.Scene): THREE.Group {
  let g = coats.get(scene);
  if (!g || !g.parent) { g = new THREE.Group(); g.name = "__sandui-coats"; scene.add(g); coats.set(scene, g); }
  return g;
}
const COAT_MOST = 12000;

/** A coat of `hex` over a world thing's blocks. Returns how many blocks it covers (0: not blocks). */
export function paintBlocks(scene: THREE.Scene, r: Rung, hex: string): number {
  const cells = r.thing?.cells ?? [];
  if (!cells.length) return 0;
  const g = coatGroup(scene);
  const key = r.thing!.key;
  const old = g.children.find((c) => c.userData.key === key);
  if (old) { old.removeFromParent(); (old as THREE.InstancedMesh).geometry.dispose(); ((old as THREE.InstancedMesh).material as THREE.Material).dispose(); }
  const n = Math.min(cells.length, COAT_MOST);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), new THREE.MeshLambertMaterial({ color: hex, transparent: true, opacity: 0.86 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const [x, y, z] = cells[i]!; mesh.setMatrixAt(i, m.makeTranslation(x + 0.5, y + 0.5, z + 0.5)); }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.userData.key = key;
  mesh.userData.sandui = "coat";
  mesh.name = `coat:${r.what}`;
  g.add(mesh);
  return n;
}
/** Take the coat off a world thing (or every coat with no thing). */
export function clearBlocks(scene: THREE.Scene, r?: Rung): number {
  const g = coats.get(scene);
  if (!g) return 0;
  const gone = g.children.filter((c) => !r || c.userData.key === r.thing?.key);
  for (const c of gone) { c.removeFromParent(); (c as THREE.InstancedMesh).geometry.dispose(); ((c as THREE.InstancedMesh).material as THREE.Material).dispose(); }
  return gone.length;
}
export const coatCount = (scene: THREE.Scene) => coats.get(scene)?.children.length ?? 0;
