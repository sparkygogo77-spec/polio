import * as THREE from "three";

export function voxelBoxes(root: THREE.Object3D) {
  let tris = 0;
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry;
    const vertices = geometry.index?.count ?? geometry.getAttribute("position")?.count ?? 0;
    tris += vertices / 3 * (node instanceof THREE.InstancedMesh ? node.count : 1);
  });
  return Math.round(tris / 12);
}

export const finishes = {
  Original: null,
  "Matte Black": { body: 0x454850, coil: 0x999dab, glow: 0 },
  "Tactical Tan": { body: 0xe0bc8a, coil: 0xa99777, glow: 0 },
  Arctic: { body: 0xe5f5ff, coil: 0x79caff, glow: 0.16 },
  "Emerald Hard-Light": { body: 0x369e83, coil: 0x39ffc1, glow: 1.25 },
  "Red/Green Energy": { body: 0xde3947, coil: 0x66ff63, glow: 1.1 },
  "Purple Plasma": { body: 0x9459dc, coil: 0xee80ff, glow: 1.25 },
} as const;
export type Finish = keyof typeof finishes;

/** Keep atlas textures and share clones within each finish. Never dye another copy of the gun. */
export function previewFinish(root: THREE.Object3D, finish: Finish) {
  const palette = finishes[finish];
  if (!palette) return () => {};
  const restore: (() => void)[] = [];
  const body = new Map<THREE.Material, THREE.Material>(), coils = new Map<THREE.Material, THREE.Material>();
  function tint(source: THREE.Material, coil: boolean) {
    const cache = coil ? coils : body;
    const prior = cache.get(source);
    if (prior) return prior;
    const copy = source.clone();
    const tone = new THREE.Color(coil ? palette!.coil : palette!.body);
    if ("color" in copy && copy.color instanceof THREE.Color) copy.color.lerp(tone, 0.92);
    if (copy instanceof THREE.MeshStandardMaterial) {
      copy.roughness = finish === "Matte Black" ? 0.96 : coil ? 0.24 : 0.52;
      copy.metalness = finish === "Matte Black" ? 0.08 : 0.35;
    }
    if ("emissive" in copy && copy.emissive instanceof THREE.Color) {
      // A little fill keeps pale finishes legible on dark pixel atlases.
      copy.emissive.copy(tone).multiplyScalar(coil ? palette!.glow : finish === "Arctic" ? 0.22 : 0.06);
      if ("emissiveIntensity" in copy) copy.emissiveIntensity = 1;
    }
    cache.set(source, copy);
    return copy;
  }
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    let coil = false;
    for (let p: THREE.Object3D | null = node; p && p !== root; p = p.parent) {
      if (/coil|cell|energy|glow|wire|plasma|core|emitter|lens|inlay/i.test(p.name)) coil = true;
    }
    const original = node.material;
    const tinted = Array.isArray(original) ? original.map(m => tint(m, coil)) : tint(original, coil);
    node.material = tinted;
    restore.push(() => { if (node.material === tinted) node.material = original; });
  });
  return () => {
    for (const undo of restore) undo();
    for (const cache of [body, coils]) for (const mat of cache.values()) mat.dispose();
  };
}
