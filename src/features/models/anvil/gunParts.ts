import * as THREE from "three";

function meshTriangles(node: THREE.Mesh) {
  const geometry = node.geometry;
  const vertices = geometry.index?.count ?? geometry.getAttribute("position")?.count ?? 0;
  return vertices / 3 * (node instanceof THREE.InstancedMesh ? node.count : 1);
}

export function voxelBoxes(root: THREE.Object3D) {
  let tris = 0;
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    tris += meshTriangles(node);
  });
  return Math.round(tris / 12);
}

/** Ordered anatomical gun part groups so the Coverage slider (0-100%) cleanly jumps camo part-by-part! */
export const CAMO_PART_ORDER = ["receiver", "barrel", "mag", "stock", "grip", "sight"] as const;
export type CamoPart = (typeof CAMO_PART_ORDER)[number];

const fragments: [RegExp, string, CamoPart][] = [
  [/^a guard\s*\d*$/, "Guard Laser", "receiver"],
  [/^a side\s*\d*$/, "Side Laser", "receiver"],
  [/muzzle|compensator|\bcomp|flash|silencer|suppressor|brake/, "Muzzle / Comp", "sight"],
  [/fore\s*grip|front\s*grip|vertical\s*grip/, "Foregrip", "grip"],
  [/hand\s*guard|fore\s*end|shroud|pump/, "Handguard", "barrel"],
  [/mag|drum|clip|cell/, "Magazine / Drum", "mag"],
  [/trigger/, "Trigger", "grip"],
  [/sight|scope|optic|iron|red\s*dot/, "Iron Sights / Optic", "sight"],
  [/bolt|slide|charging\s*handle/, "Bolt / Slide", "receiver"],
  [/rail(?!gun)|coil|fin/, "Rail / Coils", "barrel"],
  [/stock|butt/, "Stock", "stock"],
  [/grip|handle/, "Grip", "grip"],
  [/barrel/, "Barrel", "barrel"],
  [/lower|frame/, "Lower Frame", "receiver"],
  [/upper|receiver|body/, "Upper Receiver", "receiver"],
];
const receiver = fragments[fragments.length - 1]!;
function fragment(name: string) {
  const normalized = name.toLowerCase().replace(/[_-]+/g, " ");
  return fragments.find(([pattern]) => pattern.test(normalized));
}

export function fragmentPartName(meshName: string): string {
  return (fragment(meshName) ?? receiver)[1];
}

// GLB primitives often have generic names under a named attachment bone.
function meshFragment(mesh: THREE.Object3D, root: THREE.Object3D) {
  for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
    const match = fragment(node.name);
    if (match) return match;
    if (node === root || node.parent === root) break;
  }
  return receiver;
}

export function attachmentName(mesh: THREE.Object3D, root: THREE.Object3D) {
  return meshFragment(mesh, root)[1];
}

/** Pick a physical part for the outline. The rating groups include animation
 * effects and put every unclassified detail in Upper Receiver. */
export function attachmentHighlight(root: THREE.Object3D, name: string): THREE.Mesh | undefined {
  let best: THREE.Mesh | undefined, priority = 0;
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    if (!materials.some(m => m.visible && m.opacity > 0)) return;
    let names = "";
    for (let p: THREE.Object3D | null = node; p && p !== root; p = p.parent) {
      if (!p.scale.x || !p.scale.y || !p.scale.z) return;
      names += " " + p.name;
    }
    const part = attachmentName(node, root);
    let rank = part === name ? 1 : 0;
    if (name === "Muzzle / Comp") {
      if (/flash(?![_ -]?(?:hider|suppressor))|casing|smoke|spark/i.test(names)) return;
      rank = part === name ? 2 : part === "Barrel" ? 1 : 0;
    } else if (name === "Upper Receiver") {
      if (/hammer|casing|flash|slide[_ -]?stop/i.test(names)) return;
      if (part === name && /upper|receiver|body/i.test(names)) rank = 3;
      else if (part === "Bolt / Slide" && /slide/i.test(names)) rank = 2;
    }
    if (rank > priority) { best = node; priority = rank; }
  });
  return best;
}

export function listAttachments(root: THREE.Object3D) {
  const groups = new Map<string, { name: string; bucket: CamoPart; meshes: number; boxes: number }>();
  root.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const [, name, bucket] = meshFragment(node, root);
    const group = groups.get(name) ?? { name, bucket, meshes: 0, boxes: 0 };
    group.meshes++;
    group.boxes += meshTriangles(node) / 12;
    groups.set(name, group);
  });
  return Array.from(groups.values(), group => ({ ...group, boxes: Math.round(group.boxes) }));
}

export function classifyGunPart(name: string): CamoPart {
  const n = name.toLowerCase();
  if (/mag|drum|clip|cell/.test(n)) return "mag";
  if (/stock|butt/.test(n)) return "stock";
  if (/grip|trigger|handle/.test(n)) return "grip";
  if (/sight|scope|optic|iron|muzzle|comp|flash/.test(n)) return "sight";
  if (/barrel|handguard|forend|shroud|rail|pump|fin|coil/.test(n)) return "barrel";
  return "receiver";
}

/** Returns which gun parts receive camo at a given coverage percentage (0..100). */
export function partsForCoverage(coveragePct: number): CamoPart[] {
  const clamped = Math.max(0, Math.min(100, coveragePct));
  if (clamped <= 0) return [];
  const count = Math.max(1, Math.min(CAMO_PART_ORDER.length, Math.ceil((clamped / 100) * CAMO_PART_ORDER.length)));
  return CAMO_PART_ORDER.slice(0, count);
}

export const finishes = {
  Original: null,
  "Woodland Camo": { colors: ["#2d4a26", "#4c6b35", "#6e5536", "#1e2a1b"], coil: 0x72ff8a, glow: 0.08, pattern: "woodland" },
  "Digital Urban": { colors: ["#4e5866", "#788596", "#2b323c", "#a3b0c2"], coil: 0x7fd8ff, glow: 0.1, pattern: "digital" },
  "Desert Tiger": { colors: ["#c9a675", "#9c7448", "#e0c79e", "#5c4329"], coil: 0xffc66d, glow: 0.06, pattern: "tiger" },
  "Arctic Hex": { colors: ["#d7e8f5", "#9eb9cf", "#f2f8fc", "#597085"], coil: 0x8be2ff, glow: 0.16, pattern: "digital" },
  "Matte Black": { colors: ["#32363d", "#3d424b", "#26292f", "#4a505c"], coil: 0x999dab, glow: 0.04, pattern: "digital" },
  "Emerald Hard-Light": { colors: ["#137846", "#22b86d", "#5effa8", "#0c4729"], coil: 0x5effa8, glow: 0.72, pattern: "tiger" },
  "Red/Green Energy": { colors: ["#b82836", "#1f8c4d", "#ff525e", "#4dff7c"], coil: 0x66ff63, glow: 0.65, pattern: "digital" },
  "Purple Plasma": { colors: ["#5c2c96", "#8c4be0", "#2f1754", "#cf7aff"], coil: 0xee80ff, glow: 0.75, pattern: "tiger" },
} as const;
export type Finish = keyof typeof finishes;

const camoTexCache = new Map<string, THREE.DataTexture>();
function camoTexture(finish: Exclude<Finish, "Original">): THREE.DataTexture {
  const hit = camoTexCache.get(finish);
  if (hit) return hit;
  const spec = finishes[finish]!;
  const S = 32, data = new Uint8Array(S * S * 4);
  const pal = spec.colors.map(hex => {
    const c = new THREE.Color(hex).convertLinearToSRGB();
    return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
  });
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let idx = 0;
      if (spec.pattern === "tiger") {
        const stripe = Math.floor((x * 0.45 + Math.sin(y * 0.42) * 2.4 + y * 0.18) * 0.65);
        idx = Math.abs(stripe) % pal.length;
      } else if (spec.pattern === "woodland") {
        const bx = Math.floor(x / 4), by = Math.floor(y / 4);
        const n = Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453;
        idx = Math.floor((n - Math.floor(n)) * pal.length) % pal.length;
      } else {
        const bx = Math.floor(x / 2), by = Math.floor(y / 2);
        const n = Math.sin(bx * 17.13 + by * 91.7) * 19432.17;
        idx = Math.floor((n - Math.floor(n)) * pal.length) % pal.length;
      }
      const px = pal[idx]!, o = (y * S + x) * 4;
      data[o] = px[0]!; data[o + 1] = px[1]!; data[o + 2] = px[2]!; data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  camoTexCache.set(finish, tex);
  return tex;
}

/**
 * Applies crisp procedural pixel-art camo textures ONLY to the covered gun parts (controlled by
 * coveragePct 0-100% or explicit allowedParts set) so camo jumps cleanly between parts without
 * smearing flat color over untouched parts or crushing textures black.
 */
export function previewFinish(
  root: THREE.Object3D,
  finish: Finish,
  coveragePct = 100,
  allowedParts?: readonly CamoPart[] | null,
) {
  const palette = finishes[finish];
  if (!palette) return () => {};
  const activeParts = new Set<CamoPart>(allowedParts ?? partsForCoverage(coveragePct));
  if (!activeParts.size) return () => {};

  const tex = camoTexture(finish as Exclude<Finish, "Original">);
  const restore: (() => void)[] = [];
  const body = new Map<THREE.Material, THREE.Material>(), coils = new Map<THREE.Material, THREE.Material>();

  function tint(source: THREE.Material, coil: boolean) {
    const cache = coil ? coils : body;
    const prior = cache.get(source);
    if (prior) return prior;
    const copy = source.clone();
    const tone = new THREE.Color(coil ? palette!.coil : palette!.colors[0]);
    if (copy instanceof THREE.MeshStandardMaterial) {
      if (!coil) {
        copy.map = tex;
        copy.color.set(0xffffff);
      } else {
        copy.color.lerp(tone, 0.85);
      }
      copy.roughness = finish === "Matte Black" ? 0.88 : coil ? 0.24 : 0.48;
      copy.metalness = finish === "Matte Black" ? 0.14 : 0.28;
      copy.emissive.copy(tone).multiplyScalar(coil ? palette!.glow : Math.max(0.08, palette!.glow * 0.25));
      copy.emissiveIntensity = 1;
      copy.needsUpdate = true;
    }
    cache.set(source, copy);
    return copy;
  }

  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    let chain = node.name;
    let coil = false;
    for (let p: THREE.Object3D | null = node; p && p !== root; p = p.parent) {
      chain += " " + p.name;
      if (/coil|cell|energy|glow|wire|plasma|core|emitter|lens|inlay/i.test(p.name)) coil = true;
    }
    const partBucket = classifyGunPart(chain);
    if (!coil && !activeParts.has(partBucket)) return;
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
