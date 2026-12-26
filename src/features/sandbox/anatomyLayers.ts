/**
 * PixelGore+ Layered Anatomy & Progressive Wound Peel Engine.
 *
 * Pure Three.js + TypeScript module (zero browser/DOM globals) so it runs identically
 * in headless Node verification suites and in the live unified Builder 3D sandbox.
 *
 * Supports real layered anatomy GLB rigs (e.g. Villager `outer_*`/`inner_*`,
 * Cow `hide_*`/`organ_*`/enclosed limb bones, Zombie `shell_*`/`organ_*`/enclosed
 * pelvis & limb bones) as well as 4-tier (`outer`/`muscle`/`organs`/`skeleton`)
 * models and standard non-layered models without ever hiding the root rig or
 * breaking animation bones or shared atlas materials.
 */
import * as THREE from "three";
import { unflashPart } from "../creatures/oneBody.ts";

export const ANATOMY_TIERS = ["outer", "muscle", "organs", "skeleton"] as const;
export type AnatomyTier = (typeof ANATOMY_TIERS)[number];

export const ANATOMY_REGIONS = [
  "head",
  "torso",
  "left_arm",
  "right_arm",
  "left_leg",
  "right_leg",
] as const;
export type AnatomyRegion = (typeof ANATOMY_REGIONS)[number];

export type PeelDepth = 0 | 1 | 2 | 3;

export type AnatomyPresetId =
  | "intact"
  | "peel_outer"
  | "organs_xray"
  | "skeleton_only"
  | "full_autopsy";

export interface RegionPeelState {
  depth: PeelDepth;
  hits: number;
  damage: number;
}

export interface AnatomyHitRecord {
  region: AnatomyRegion;
  depth: PeelDepth;
  previousDepth: PeelDepth;
  strippedTiers: AnatomyTier[];
  nodeName?: string;
}

export interface AnatomyPeelState {
  visibleTiers: Record<AnatomyTier, boolean>;
  regions: Record<AnatomyRegion, RegionPeelState>;
  lastHit: AnatomyHitRecord | null;
}

export interface ClassifiedAnatomyNode {
  node: THREE.Object3D;
  name: string;
  path: string;
  isMesh: boolean;
  isBoneContainer: boolean;
  hasChildren: boolean;
  tier: AnatomyTier | null;
  region: AnatomyRegion;
  fallback: boolean;
}

export interface AnatomyClassification {
  root: THREE.Object3D;
  nodes: ClassifiedAnatomyNode[];
  meshes: ClassifiedAnatomyNode[];
  boneContainers: ClassifiedAnatomyNode[];
  byTier: Record<AnatomyTier, ClassifiedAnatomyNode[]>;
  byRegion: Record<AnatomyRegion, ClassifiedAnatomyNode[]>;
  tierCounts: Record<AnatomyTier, number>;
  regionCounts: Record<AnatomyRegion, number>;
  presentTiers: AnatomyTier[];
  presentRegions: AnatomyRegion[];
  isLayered: boolean;
  isQuadruped: boolean;
}

export interface AnatomyApplySummary {
  visibleMeshes: number;
  hiddenMeshes: number;
  maskedPivotMeshes: number;
  preservedBones: number;
  visibleByTier: Record<AnatomyTier, number>;
  hiddenByTier: Record<AnatomyTier, number>;
}

export interface AnatomyNodeSpec {
  name: string;
  isMesh?: boolean;
  parent?: string;
  ancestors?: string[];
  children?: AnatomyNodeSpec[];
  localX?: number;
}

export const ANATOMY_TIER_LABELS: Record<AnatomyTier, string> = {
  outer: "Outer",
  muscle: "Muscle",
  organs: "Organs",
  skeleton: "Skeleton",
};

export const ANATOMY_PRESET_LABELS: Record<AnatomyPresetId, string> = {
  intact: "Intact",
  peel_outer: "Peel Outer",
  organs_xray: "Organs X-Ray",
  skeleton_only: "Skeleton Only",
  full_autopsy: "Full Autopsy",
};

const HUMANOID_REGION_LABELS: Record<AnatomyRegion, string> = {
  head: "Head",
  torso: "Torso",
  left_arm: "L Arm",
  right_arm: "R Arm",
  left_leg: "L Leg",
  right_leg: "R Leg",
};

const QUADRUPED_REGION_LABELS: Record<AnatomyRegion, string> = {
  head: "Head",
  torso: "Torso",
  left_arm: "F-Left",
  right_arm: "F-Right",
  left_leg: "B-Left",
  right_leg: "B-Right",
};

export function regionDisplayLabel(region: AnatomyRegion, quadruped = false): string {
  return quadruped ? QUADRUPED_REGION_LABELS[region] : HUMANOID_REGION_LABELS[region];
}

// ---------------------------------------------------------------------------
// Tokenization & Naming Classification
// ---------------------------------------------------------------------------

/** Normalize GLB/Blender node names (e.g. `LeftForeArm.001` -> `["left", "fore", "arm"]`). */
export function tokenizeNodeName(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const cleaned = raw
    .trim()
    .replace(/\.\d+$/g, "") // strip Blender `.001` suffixes
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/);
}

function safeNodeName(node: THREE.Object3D): string {
  if (typeof node.name === "string" && node.name.trim().length > 0) return node.name.trim();
  const partId = (node.userData as { part_id?: unknown } | undefined)?.part_id;
  if (typeof partId === "string" && partId.trim().length > 0) return partId.trim();
  return "";
}

const SHELL = new Set(["outer", "hide", "skin", "shell", "epidermis", "carapace", "chitin"]);
const OUTER_PREFIXES = new Set([
  "outer",
  "hide",
  "shell",
  "skin",
  "coat",
  "garment",
  "armor",
  "armour",
  "cloth",
  "fur",
  "wool",
  "robe",
  "suit",
  "outfit",
  "carapace",
  "chitin",
  "epidermis",
  "exo",
]);

const OUTER_TOKENS = new Set([
  "outer",
  "skin",
  "hide",
  "shell",
  "coat",
  "sleeve",
  "sleeves",
  "trouser",
  "trousers",
  "pant",
  "pants",
  "skirt",
  "boot",
  "boots",
  "shoe",
  "shoes",
  "glove",
  "gloves",
  "shirt",
  "vest",
  "jacket",
  "dress",
  "robe",
  "hood",
  "hat",
  "helm",
  "helmet",
  "armor",
  "armour",
  "garment",
  "cloth",
  "fur",
  "wool",
  "cape",
  "cloak",
  "epidermis",
  "carapace",
  "chitin",
  "scales",
  "plumage",
  "feather",
  "feathers",
]);

const SKELETON_TOKENS = new Set([
  "bone",
  "bones",
  "skeleton",
  "skel",
  "skull",
  "cranium",
  "jaw",
  "mandible",
  "spine",
  "vertebra",
  "vertebrae",
  "rib",
  "ribs",
  "ribcage",
  "sternum",
  "clavicle",
  "collarbone",
  "scapula",
  "humerus",
  "radius",
  "ulna",
  "femur",
  "tibia",
  "fibula",
  "patella",
  "phalange",
  "phalanges",
  "knuckle",
  "teeth",
  "tooth",
  "horn",
  "horns",
  "antler",
  "antlers",
  "hoof",
  "hooves",
  "tusk",
  "tusks",
  "sacrum",
  "coccyx",
  "cartilage",
]);

const ORGAN_TOKENS = new Set([
  "organ",
  "organs",
  "heart",
  "lung",
  "lungs",
  "brain",
  "viscera",
  "gut",
  "guts",
  "intestine",
  "intestines",
  "stomach",
  "liver",
  "kidney",
  "kidneys",
  "spleen",
  "pancreas",
  "trachea",
  "esophagus",
  "oesophagus",
  "aorta",
  "artery",
  "vein",
  "bladder",
  "gallbladder",
  "diaphragm",
  "eyeball",
  "eyeballs",
  "retina",
  "marrow",
  "nerve",
  "nerves",
  "innards",
  "entrails",
  "bowel",
  "colon",
]);

const MUSCLE_TOKENS = new Set([
  "muscle",
  "muscles",
  "flesh",
  "meat",
  "tendon",
  "tendons",
  "sinew",
  "bicep",
  "biceps",
  "tricep",
  "triceps",
  "pectoral",
  "pectorals",
  "pec",
  "deltoid",
  "quad",
  "quads",
  "hamstring",
  "calf",
  "glute",
  "glutes",
  "fascia",
  "tissue",
  "myo",
  "flank",
  "loin",
  "rump",
  "brisket",
  "sirloin",
  "steak",
  "ligament",
  "ligaments",
  "subcut",
  "subcutaneous",
  "dermis",
]);

const HEAD_REGION_TOKENS = new Set([
  "head",
  "skull",
  "cranium",
  "jaw",
  "mandible",
  "brain",
  "face",
  "eye",
  "eyes",
  "eyeball",
  "eyeballs",
  "snout",
  "muzzle",
  "ear",
  "ears",
  "horn",
  "horns",
  "antler",
  "antlers",
  "neck",
  "throat",
  "helmet",
  "helm",
  "hat",
  "hood",
  "brow",
  "nose",
  "teeth",
  "tooth",
  "cap",
]);

const ARM_REGION_TOKENS = new Set([
  "arm",
  "arms",
  "forearm",
  "forearms",
  "upperarm",
  "shoulder",
  "elbow",
  "wrist",
  "hand",
  "hands",
  "fist",
  "sleeve",
  "sleeves",
  "glove",
  "gloves",
  "humerus",
  "radius",
  "ulna",
  "bicep",
  "biceps",
  "tricep",
  "triceps",
  "wing",
  "wings",
  "gauntlet",
  "foreleg",
  "forelimb",
]);

const LEG_REGION_TOKENS = new Set([
  "leg",
  "legs",
  "thigh",
  "thighs",
  "shin",
  "shins",
  "calf",
  "knee",
  "ankle",
  "foot",
  "feet",
  "boot",
  "boots",
  "shoe",
  "shoes",
  "trouser",
  "trousers",
  "pant",
  "pants",
  "skirt",
  "femur",
  "tibia",
  "fibula",
  "patella",
  "hoof",
  "hooves",
  "quad",
  "quads",
  "hamstring",
  "hindleg",
  "hindlimb",
]);

const TORSO_REGION_TOKENS = new Set([
  "torso",
  "chest",
  "body",
  "spine",
  "vertebra",
  "vertebrae",
  "rib",
  "ribs",
  "ribcage",
  "sternum",
  "heart",
  "lung",
  "lungs",
  "viscera",
  "gut",
  "guts",
  "stomach",
  "liver",
  "kidney",
  "kidneys",
  "pelvis",
  "hip",
  "hips",
  "waist",
  "abdom",
  "abdomen",
  "belly",
  "dorsal",
  "ventral",
  "tail",
  "coat",
  "vest",
  "shirt",
  "robe",
  "cape",
  "cloak",
  "flank",
  "loin",
  "rump",
  "brisket",
  "pectoral",
  "scapula",
  "clavicle",
  "collarbone",
  "diaphragm",
  "intestine",
  "intestines",
  "innards",
  "entrails",
]);

export interface TierMatchResult {
  tier: AnatomyTier;
  explicit: boolean;
}

/**
 * Classifies a single node name into an anatomical depth tier.
 * Explicit anatomical keywords (`skull`, `ribcage`, `heart`, `muscle`, `hide`, `outer`, etc.)
 * take precedence over generic prefixes like `inner_` so Villager bones (`inner_skull`,
 * `inner_femur_l`) classify cleanly as `skeleton` while `inner_brain`/`inner_heart`
 * classify as `organs`.
 */
export function classifyNodeTierName(rawName: unknown): TierMatchResult {
  const tokens = tokenizeNodeName(rawName);
  if (tokens.length === 0) return { tier: "outer", explicit: false };

  const first = tokens[0]!;
  if (/^(g|a|c|fx|vfx)$/.test(first)) return { tier: "outer", explicit: false };
  if (/^(muscles?|flesh|meat|tendons?|sinew|myo|subcut|dermis)$/.test(first)) return { tier: "muscle", explicit: true };
  if (/^(organs?|viscera|innards|entrails)$/.test(first)) return { tier: "organs", explicit: true };
  if (/^(skeleton|skel|bones?)$/.test(first)) return { tier: "skeleton", explicit: true };
  // 1. Explicit outer-layer prefixes (`outer_*`, `hide_*`, `shell_*`, `armor_*`, `coat_*`)
  //    always belong to the outer shell, even when named after an underlying bone (e.g. `hide_jaw_l`, `shell_pelvis`).
  if (OUTER_PREFIXES.has(first)) {
    return { tier: "outer", explicit: true };
  }

  // 2. Explicit skeletal tokens (`skull`, `spine`, `ribcage`, `jaw`, `femur`, `humerus`, `inner_skull`, `bone_*`).
  if (tokens.some((t) => SKELETON_TOKENS.has(t))) {
    return { tier: "skeleton", explicit: true };
  }

  // 3. Explicit organ tokens (`organ_heart`, `inner_brain`, `inner_lungs`, `organ_viscera`, `gut`).
  if (tokens.some((t) => ORGAN_TOKENS.has(t))) {
    return { tier: "organs", explicit: true };
  }

  // 4. Explicit muscle / soft-tissue tokens (`muscle_*`, `flesh_*`, `meat_*`, `tendon_*`).
  if (tokens.some((t) => MUSCLE_TOKENS.has(t))) {
    return { tier: "muscle", explicit: true };
  }

  // 5. Remaining outer surface tokens anywhere in name (`head_skin`, `left_boot`, `chest_armor`).
  if (tokens.some((t) => OUTER_TOKENS.has(t))) {
    return { tier: "outer", explicit: true };
  }

  // 6. Generic `inner_*` or `internal_*` or `core_*` fallback -> `organs`.
  if (first === "inner" || first === "internal" || first === "core" || first === "deep") {
    return { tier: "organs", explicit: true };
  }

  return { tier: "outer", explicit: false };
}

function detectSide(tokens: readonly string[]): "left" | "right" | null {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i]!;
    if (t === "left" || t === "l" || t === "fl" || t === "bl") return "left";
    if (t === "right" || t === "r" || t === "fr" || t === "br") return "right";
  }
  return null;
}

function detectSideFromAncestors(ancestors: readonly string[], localX?: number): "left" | "right" {
  for (const anc of ancestors) {
    const side = detectSide(tokenizeNodeName(anc));
    if (side) return side;
  }
  if (typeof localX === "number" && Number.isFinite(localX) && Math.abs(localX) > 1e-4) {
    return localX >= 0 ? "left" : "right";
  }
  return "left";
}

function regionFromTokens(
  tokens: readonly string[],
  ancestors: readonly string[],
  localX?: number,
): AnatomyRegion | null {
  if (tokens.length === 0) return null;

  // Quadruped explicit 4-limb suffixes (`leg_fl`, `shin_fr`, `hide_leg_bl`, `hide_shin_br`)
  if (tokens.includes("fl")) return "left_arm";
  if (tokens.includes("fr")) return "right_arm";
  if (tokens.includes("bl")) return "left_leg";
  if (tokens.includes("br")) return "right_leg";

  const hasFront = tokens.includes("front") || tokens.includes("fore");
  const hasBack = tokens.includes("back") || tokens.includes("hind") || tokens.includes("rear");

  // Head / skull / jaw / brain / neck take priority before side suffixes (`outer_head_skin_l`, `inner_skull_cap_r`)
  if (tokens.some((t) => HEAD_REGION_TOKENS.has(t))) {
    // Guard: `cap` alone only means head if skull/head/brain is present or ancestor is head
    if (tokens.includes("cap") && !tokens.some((t) => t !== "cap" && HEAD_REGION_TOKENS.has(t))) {
      // let ancestor resolution handle generic `cap`
    } else {
      return "head";
    }
  }

  // Arms / forelimbs (check before torso so `coat_sleeve_l` -> `left_arm`)
  if (tokens.some((t) => ARM_REGION_TOKENS.has(t))) {
    const side = detectSide(tokens) ?? detectSideFromAncestors(ancestors, localX);
    return side === "right" ? "right_arm" : "left_arm";
  }

  // Legs / hindlimbs (check before torso so `outer_coat_skirt_l` -> `left_leg`)
  if (tokens.some((t) => LEG_REGION_TOKENS.has(t))) {
    const side = detectSide(tokens) ?? detectSideFromAncestors(ancestors, localX);
    if (hasFront && !hasBack) return side === "right" ? "right_arm" : "left_arm";
    return side === "right" ? "right_leg" : "left_leg";
  }

  // Torso / chest / pelvis / spine / ribcage / viscera / tail
  if (tokens.some((t) => TORSO_REGION_TOKENS.has(t))) {
    return "torso";
  }

  return null;
}

/**
 * Classifies a node name + parent chain (nearest parent first) into one of the 6 body regions.
 * Supports humanoid limbs (`arm_l`, `leg_r`, `outer_sleeve_upper_r`) and quadrupeds
 * (`leg_fl`/`leg_fr` -> forelimbs `left_arm`/`right_arm`, `leg_bl`/`leg_br` -> hindlimbs `left_leg`/`right_leg`).
 */
export function classifyAnatomyRegion(
  rawName: unknown,
  ancestorNames: readonly string[] = [],
  localX?: number,
): AnatomyRegion {
  const ownTokens = tokenizeNodeName(rawName);
  const direct = regionFromTokens(ownTokens, ancestorNames, localX);
  if (direct) return direct;

  for (let i = 0; i < ancestorNames.length; i++) {
    const ancTokens = tokenizeNodeName(ancestorNames[i]);
    const inherited = regionFromTokens(ancTokens, ancestorNames.slice(i + 1), localX);
    if (inherited) return inherited;
  }

  return "torso";
}

function isMeshObject(node: THREE.Object3D): node is THREE.Mesh {
  return (node as THREE.Mesh).isMesh === true;
}

function isBoneObject(node: THREE.Object3D): boolean {
  return (node as THREE.Bone).isBone === true;
}

/**
 * Traverses a Three.js scene graph and classifies every node into anatomical depth tiers
 * (`outer`, `muscle`, `organs`, `skeleton`) and body regions (`head`, `torso`, `left_arm`,
 * `right_arm`, `left_leg`, `right_leg`), while explicitly protecting the root rig and
 * pure bone containers from ever being hidden.
 */
export function classifyAnatomyNodes(root: THREE.Object3D | null | undefined): AnatomyClassification {
  const safeRoot = root ?? new THREE.Group();
  const byTier: Record<AnatomyTier, ClassifiedAnatomyNode[]> = {
    outer: [],
    muscle: [],
    organs: [],
    skeleton: [],
  };
  const byRegion: Record<AnatomyRegion, ClassifiedAnatomyNode[]> = {
    head: [],
    torso: [],
    left_arm: [],
    right_arm: [],
    left_leg: [],
    right_leg: [],
  };
  const nodes: ClassifiedAnatomyNode[] = [];
  const meshes: ClassifiedAnatomyNode[] = [];
  const boneContainers: ClassifiedAnatomyNode[] = [];

  // Pass 1: Walk hierarchy and collect initial classifications
  interface PendingEntry {
    entry: ClassifiedAnatomyNode;
    explicitTier: boolean;
    directChildEntries: PendingEntry[];
    parentEntry: PendingEntry | null;
  }

  const pendingList: PendingEntry[] = [];
  const nodeToPending = new Map<THREE.Object3D, PendingEntry>();
  let quadrupedCues = 0;

  function visit(node: THREE.Object3D, ancestors: string[], pathPrefix: string, parentPending: PendingEntry | null) {
    if (node.userData?.outlineShell || nodeToPending.has(node)) return;
    const name = safeNodeName(node);
    const path = pathPrefix ? `${pathPrefix}/${name || "(unnamed)"}` : (name || "root");
    const mesh = isMeshObject(node);
    const bone = !mesh || isBoneObject(node) || node === safeRoot;
    const tokens = tokenizeNodeName(name);
    if (
      tokens.includes("fl") ||
      tokens.includes("fr") ||
      tokens.includes("bl") ||
      tokens.includes("br") ||
      (tokens.includes("leg") && (tokens.includes("front") || tokens.includes("rear"))) ||
      tokens.includes("dorsal") ||
      tokens.includes("ventral") ||
      tokens.includes("hoof") ||
      tokens.includes("hooves") ||
      tokens.includes("tail") ||
      tokens.includes("snout") ||
      tokens.includes("muzzle")
    ) {
      quadrupedCues++;
    }

    const region = classifyAnatomyRegion(name, ancestors, node.position?.x);
    const tierMatch = mesh && !isBoneObject(node) ? classifyNodeTierName(name) : null;

    const entry: ClassifiedAnatomyNode = {
      node,
      name,
      path,
      isMesh: mesh && !isBoneObject(node),
      isBoneContainer: bone && !mesh,
      hasChildren: Array.isArray(node.children) && node.children.length > 0,
      tier: tierMatch ? tierMatch.tier : null,
      region,
      fallback: tierMatch ? !tierMatch.explicit : false,
    };

    // Root itself is ALWAYS protected as a structural rig container even if someone passed a Mesh directly.
    if (node === safeRoot && !mesh) {
      entry.isBoneContainer = true;
      entry.tier = null;
    }

    const pending: PendingEntry = {
      entry,
      explicitTier: tierMatch ? tierMatch.explicit : false,
      directChildEntries: [],
      parentEntry: parentPending,
    };
    if (parentPending) parentPending.directChildEntries.push(pending);
    pendingList.push(pending);
    nodeToPending.set(node, pending);

    const nextAncestors = name ? [name, ...ancestors] : ancestors;
    const children = Array.isArray(node.children) ? node.children : [];
    for (const child of children) {
      if (child && typeof child === "object") {
        visit(child, nextAncestors, path, pending);
      }
    }
  }

  if (root) {
    visit(safeRoot, [], "", null);
  }

  // Pass 2: Enclosed-core inference for Cow/Zombie style layered hierarchies.
  // When an unlabelled mesh (e.g. `pelvis`, `neck`, `tail`, `arm_l`, `hand_l`, `leg_fl`, `shin_fl`)
  // directly encloses an explicit `outer` shell child (`hide_*`, `shell_*`, `outer_*`), or has a
  // direct sibling outer wrapper (`hide_<name>` / `shell_<name>` / `outer_<name>`), it is the
  // inner anatomy core (`skeleton`, or `muscle` if it also encloses a `skeleton` child).
  const explicitInner = pendingList.some(({ entry }) => entry.isMesh && !entry.fallback && entry.tier !== "outer");
  for (const item of pendingList) {
    if (!explicitInner) break;
    if (!item.entry.isMesh || item.explicitTier) continue;
    const ownNorm = tokenizeNodeName(item.entry.name).join("_");
    const hasOuterChild = item.directChildEntries.some(
      (c) => c.entry.isMesh && c.explicitTier && c.entry.tier === "outer" && SHELL.has(tokenizeNodeName(c.entry.name)[0]!),
    );
    const hasSkeletonChild = item.directChildEntries.some(
      (c) => c.entry.isMesh && c.explicitTier && c.entry.tier === "skeleton",
    );
    const hasMatchingOuterSibling =
      ownNorm.length > 0 &&
      !!item.parentEntry?.directChildEntries.some((sib) => {
        if (sib === item || !sib.entry.isMesh || !sib.explicitTier || sib.entry.tier !== "outer") {
          return false;
        }
        const sibTokens = tokenizeNodeName(sib.entry.name);
        return sibTokens.length >= 2 && SHELL.has(sibTokens[0]!) && sibTokens.slice(1).join("_") === ownNorm;
      });

    if (hasOuterChild || hasMatchingOuterSibling) {
      item.entry.tier = hasSkeletonChild ? "muscle" : "skeleton";
      item.entry.fallback = false;
      item.explicitTier = true;
    }
  }

  // Pass 3: Populate indexed buckets and summary flags
  for (const { entry } of pendingList) {
    nodes.push(entry);
    if (entry.isBoneContainer) {
      boneContainers.push(entry);
    }
    if (entry.isMesh && entry.tier) {
      meshes.push(entry);
      byTier[entry.tier].push(entry);
      byRegion[entry.region].push(entry);
    }
  }

  const tierCounts: Record<AnatomyTier, number> = {
    outer: byTier.outer.length,
    muscle: byTier.muscle.length,
    organs: byTier.organs.length,
    skeleton: byTier.skeleton.length,
  };
  const regionCounts: Record<AnatomyRegion, number> = {
    head: byRegion.head.length,
    torso: byRegion.torso.length,
    left_arm: byRegion.left_arm.length,
    right_arm: byRegion.right_arm.length,
    left_leg: byRegion.left_leg.length,
    right_leg: byRegion.right_leg.length,
  };

  const presentTiers = ANATOMY_TIERS.filter((t) => tierCounts[t] > 0);
  const presentRegions = ANATOMY_REGIONS.filter((r) => regionCounts[r] > 0);
  // Clothing, a jaw or a gun rib alone are not evidence of a layered rig.
  const isLayered = explicitInner && byTier.outer.some((m) =>
    !m.fallback && tokenizeNodeName(m.name).some((t) => SHELL.has(t))
  ) && meshes.filter((m) => !m.fallback).length * 2 >= meshes.length;
  return {
    root: safeRoot,
    nodes,
    meshes,
    boneContainers,
    byTier,
    byRegion,
    tierCounts,
    regionCounts,
    presentTiers,
    presentRegions,
    isLayered,
    isQuadruped: quadrupedCues >= 2,
  };
}

// Keep direct classification fresh for editors. Cache the repeated live stage probes.
const probes = new WeakMap<THREE.Object3D, AnatomyClassification>();
function probe(root: THREE.Object3D) {
  let result = probes.get(root);
  if (!result) {
    result = classifyAnatomyNodes(root);
    probes.set(root, result);
    const { nodes } = result;
    const invalidate = ({ child }: { child: THREE.Object3D }) => {
      if (child.userData?.outlineShell) return;
      probes.delete(root);
      for (const { node } of nodes) {
        node.removeEventListener("childadded", invalidate);
        node.removeEventListener("childremoved", invalidate);
      }
    };
    for (const { node } of nodes) {
      node.addEventListener("childadded", invalidate);
      node.addEventListener("childremoved", invalidate);
    }
  }
  return result;
}

export function hasLayeredAnatomy(root: THREE.Object3D | null | undefined): boolean {
  if (!root?.isObject3D) return false;
  return probe(root).isLayered;
}

// ---------------------------------------------------------------------------
// Progressive Wound-Peel State Machine (Pure, Immutable)
// ---------------------------------------------------------------------------

export function clampPeelDepth(depth: number): PeelDepth {
  if (typeof depth !== "number" || Number.isNaN(depth)) return 0;
  if (depth <= 0) return 0;
  if (depth >= 3) return 3;
  return Math.round(depth) as PeelDepth;
}

export function createAnatomyPeelState(): AnatomyPeelState {
  return {
    visibleTiers: {
      outer: true,
      muscle: true,
      organs: true,
      skeleton: true,
    },
    regions: {
      head: { depth: 0, hits: 0, damage: 0 },
      torso: { depth: 0, hits: 0, damage: 0 },
      left_arm: { depth: 0, hits: 0, damage: 0 },
      right_arm: { depth: 0, hits: 0, damage: 0 },
      left_leg: { depth: 0, hits: 0, damage: 0 },
      right_leg: { depth: 0, hits: 0, damage: 0 },
    },
    lastHit: null,
  };
}

export function resetAnatomyState(): AnatomyPeelState {
  return createAnatomyPeelState();
}

/**
 * Returns which tiers are stripped at a regional peel depth (`0..3`).
 * - `0`: Intact (none stripped)
 * - `1`: Surface breached (`outer` stripped -> exposes `muscle`/`organs`/`skeleton`)
 * - `2`: Deep tissue wound (`outer` + `muscle` stripped -> exposes `organs`/`skeleton`)
 * - `3`: Down to bone (`outer` + `muscle` + `organs` stripped -> exposes `skeleton` only)
 * `skeleton` is NEVER stripped by regional damage peel.
 */
export function strippedTiersAtDepth(depth: PeelDepth): AnatomyTier[] {
  const d = clampPeelDepth(depth);
  if (d === 0) return [];
  if (d === 1) return ["outer"];
  if (d === 2) return ["outer", "muscle"];
  return ["outer", "muscle", "organs"];
}

export function isTierStrippedAtDepth(tier: AnatomyTier, depth: PeelDepth): boolean {
  const d = clampPeelDepth(depth);
  if (tier === "outer") return d >= 1;
  if (tier === "muscle") return d >= 2;
  if (tier === "organs") return d >= 3;
  return false; // skeleton always preserved under regional wound peel
}

export function setTierVisibility(
  state: AnatomyPeelState,
  tier: AnatomyTier,
  visible: boolean,
): AnatomyPeelState {
  if (!ANATOMY_TIERS.includes(tier) || typeof visible !== "boolean") return state;
  if (state.visibleTiers[tier] === visible) return state;
  return {
    ...state,
    visibleTiers: {
      ...state.visibleTiers,
      [tier]: Boolean(visible),
    },
  };
}

export function toggleTierVisibility(
  state: AnatomyPeelState,
  tier: AnatomyTier,
): AnatomyPeelState {
  return setTierVisibility(state, tier, !state.visibleTiers[tier]);
}

export function setAllTiersVisibility(
  state: AnatomyPeelState,
  patch: Partial<Record<AnatomyTier, boolean>>,
): AnatomyPeelState {
  for (const tier of ANATOMY_TIERS) {
    const value = patch?.[tier];
    if (typeof value === "boolean") state = setTierVisibility(state, tier, value);
  }
  return state;
}

export function applyAnatomyPreset(
  _state: AnatomyPeelState,
  preset: AnatomyPresetId,
): AnatomyPeelState {
  const base = createAnatomyPeelState();
  switch (preset) {
    case "intact":
      return base;
    case "peel_outer":
      return {
        ...base,
        visibleTiers: { outer: false, muscle: true, organs: true, skeleton: true },
      };
    case "organs_xray":
      return {
        ...base,
        visibleTiers: { outer: false, muscle: false, organs: true, skeleton: true },
      };
    case "skeleton_only":
      return {
        ...base,
        visibleTiers: { outer: false, muscle: false, organs: false, skeleton: true },
      };
    case "full_autopsy": {
      const regions = { ...base.regions };
      for (const region of ANATOMY_REGIONS) {
        regions[region] = { depth: 2, hits: 2, damage: 50 };
      }
      return { ...base, regions };
    }
    default:
      return _state;
  }
}

export function setRegionPeelDepth(
  state: AnatomyPeelState,
  region: AnatomyRegion,
  depth: number,
  nodeName?: string,
): AnatomyPeelState {
  if (!Number.isFinite(depth)) return state;
  const clamped = clampPeelDepth(depth);
  if (!ANATOMY_REGIONS.includes(region)) return state;
  const prev = state.regions[region];
  const nextRegion: RegionPeelState = {
    depth: clamped,
    hits: clamped > prev.depth ? prev.hits + 1 : clamped === 0 ? 0 : prev.hits,
    damage: clamped === 0 ? 0 : prev.damage,
  };
  return {
    ...state,
    regions: {
      ...state.regions,
      [region]: nextRegion,
    },
    lastHit:
      clamped > 0
        ? {
            region,
            depth: clamped,
            previousDepth: prev.depth,
            strippedTiers: strippedTiersAtDepth(clamped),
            nodeName,
          }
        : state.lastHit?.region === region ? null : state.lastHit,
  };
}

export function peelRegion(
  state: AnatomyPeelState,
  region: AnatomyRegion,
  step = 1,
  nodeName?: string,
): AnatomyPeelState {
  if (!Number.isInteger(step) || step === 0) return state;
  if (!ANATOMY_REGIONS.includes(region)) return state;
  const prev = state.regions[region];
  const nextDepth = clampPeelDepth(prev.depth + step);
  if (step < 0 && nextDepth === prev.depth) return state;
  const nextRegion: RegionPeelState = {
    depth: nextDepth,
    hits: step > 0 ? prev.hits + 1 : nextDepth === 0 ? 0 : prev.hits,
    damage: nextDepth === 0 ? 0 : prev.damage,
  };
  return {
    ...state,
    regions: {
      ...state.regions,
      [region]: nextRegion,
    },
    lastHit:
      step > 0
        ? {
            region,
            depth: nextDepth,
            previousDepth: prev.depth,
            strippedTiers: strippedTiersAtDepth(nextDepth),
            nodeName,
          }
        : state.lastHit?.region === region ? null : state.lastHit,
  };
}

/**
 * Applies a regional weapon/gunshot hit. Standard hits advance peel by 1 tier,
 * heavy rounds (`>= 60` dmg) breach 2 tiers, and extreme blasts (`>= 120` dmg) strip straight to bone.
 */
export function hitAnatomyRegion(
  state: AnatomyPeelState,
  region: AnatomyRegion,
  damage = 25,
  nodeName?: string,
): AnatomyPeelState {
  if (typeof damage !== "number" || !Number.isFinite(damage) || damage <= 0) {
    return state;
  }
  const step = damage >= 120 ? 3 : damage >= 60 ? 2 : 1;
  if (!ANATOMY_REGIONS.includes(region)) return state;
  const prev = state.regions[region];
  const nextDepth = clampPeelDepth(prev.depth + step);
  return {
    ...state,
    regions: {
      ...state.regions,
      [region]: {
        depth: nextDepth,
        hits: prev.hits + 1,
        damage: Math.min(Number.MAX_VALUE, prev.damage + damage),
      },
    },
    lastHit: {
      region,
      depth: nextDepth,
      previousDepth: prev.depth,
      strippedTiers: strippedTiersAtDepth(nextDepth),
      nodeName,
    },
  };
}

/** Maps a Builder hit-zone string (e.g. `"head"`, `"body"`, `"chest"`, `"limb"`) or Object3D to an `AnatomyRegion`. */
export function resolveAnatomyRegion(
  target: string | THREE.Object3D | null | undefined,
  classification?: AnatomyClassification,
): AnatomyRegion {
  if (!target) return "torso";
  if (typeof target === "string") {
    const clean = target.trim().toLowerCase();
    if ((ANATOMY_REGIONS as readonly string[]).includes(clean)) {
      return clean as AnatomyRegion;
    }
    if (clean === "body" || clean === "chest" || clean === "center") return "torso";
    if (clean === "limb") return "left_leg";
    return classifyAnatomyRegion(clean);
  }

  // Three.js Object3D lookup (walk up until we hit a classified mesh or named ancestor)
  if (classification) {
    for (let cur: THREE.Object3D | null = target; cur; cur = cur.parent) {
      const found = classification.nodes.find((n) => n.node === cur);
      if (found && (found.isMesh || cur !== classification.root)) {
        return found.region;
      }
      if (cur === classification.root) break;
    }
  }
  const ancestors: string[] = [];
  for (let p = target.parent; p; p = p.parent) {
    const n = safeNodeName(p);
    if (n) ancestors.push(n);
  }
  return classifyAnatomyRegion(safeNodeName(target), ancestors, target.position?.x);
}

// ---------------------------------------------------------------------------
// Safe Three.js Visibility & Pivot-Mesh Masking (Zero Shared-Material Mutation)
// ---------------------------------------------------------------------------

// OneBody replaces Layers when it rebuilds. Mask raycasts independently and
// keep pivots out of new batches with an invisible, transparent material.
const ignoreRay: THREE.Mesh["raycast"] = () => {};
type Paint = THREE.Mesh["material"];
const originals = new WeakMap<THREE.Material, Paint>();
const masks = new WeakMap<Paint, THREE.Material>();
const savedMeshState = new WeakMap<THREE.Mesh, {
  pivot: boolean;
  raycast: THREE.Mesh["raycast"];
  ownRaycast: boolean;
  release?: () => void;
}>();

/** The surface a part wears, looking under the mask of a peeled pivot. */
export function anatomyPaint(mesh: THREE.Mesh): Paint {
  const paint = mesh.material;
  return Array.isArray(paint) ? paint : originals.get(paint) ?? paint;
}

/** Gives a part a new surface. A peeled pivot stays masked and shows it once revealed. */
export function setAnatomyPaint(mesh: THREE.Mesh, paint: Paint): void {
  const masked = !Array.isArray(mesh.material) && originals.has(mesh.material);
  mesh.material = masked && mesh.userData.__anatomyHidden === true ? maskOf(paint) : paint;
}

function maskOf(paint: Paint): THREE.Material {
  let mask = masks.get(paint);
  if (!mask) {
    mask = new THREE.MeshBasicMaterial({ visible: false, transparent: true, opacity: 0, depthWrite: false });
    masks.set(paint, mask);
    originals.set(mask, paint);
  }
  return mask;
}

function restoreMesh(mesh: THREE.Mesh) {
  const saved = savedMeshState.get(mesh);
  // Object3D.clone copies userData and shares materials, but not method overrides.
  const baseline = mesh.userData.__anatomyBaseline;
  if (!baseline || mesh.userData.__anatomyHidden !== true) return;
  mesh.visible = baseline.visible;
  for (const child of mesh.children) {
    if (child.userData.outlineShell) child.visible = child.userData.outlineOn ?? child.visible;
  }
  mesh.material = anatomyPaint(mesh);
  if (saved && mesh.raycast === ignoreRay) {
    if (saved.ownRaycast) mesh.raycast = saved.raycast;
    else Reflect.deleteProperty(mesh, "raycast");
  }
  saved?.release?.();
  savedMeshState.delete(mesh);
  delete mesh.userData.__anatomyHidden;
  delete mesh.userData.__anatomyBaseline;
}

function hideMesh(mesh: THREE.Mesh, pivot: boolean) {
  // A live edit can turn a hidden leaf into a parent or remove its last child.
  if (savedMeshState.get(mesh)?.pivot !== pivot) {
    restoreMesh(mesh);
    // A hit flashes the part red before it peels. Mask its own paint, not the
    // flash, or the flash ending would bring the peeled part back.
    unflashPart(mesh);
    mesh.userData.__anatomyBaseline = { visible: mesh.visible };
    mesh.userData.__anatomyHidden = true;
    const saved = {
      pivot,
      raycast: mesh.raycast,
      ownRaycast: Object.hasOwn(mesh, "raycast"),
      release: undefined as (() => void) | undefined,
    };
    savedMeshState.set(mesh, saved);
    if (pivot) {
      // freeScene disposes geometry before collecting materials and textures.
      const geometry = mesh.geometry;
      const ref = new WeakRef(mesh);
      const onDispose = () => {
        const target = ref.deref();
        if (target) {
          // Cloned actors may share geometry. Teardown detaches its root by
          // the end of this turn. Keep a surviving actor masked in its scene.
          const paint = target.material;
          const original = !Array.isArray(paint) && originals.get(paint);
          if (original) target.material = original;
          queueMicrotask(() => {
            if (savedMeshState.get(target) !== saved) return;
            let top: THREE.Object3D = target;
            while (top.parent) top = top.parent;
            if ((top as THREE.Scene).isScene) {
              if (target.material === original) target.material = paint;
              geometry.addEventListener("dispose", onDispose);
            } else restoreMesh(target);
          });
        }
        geometry.removeEventListener("dispose", onDispose);
      };
      geometry.addEventListener("dispose", onDispose);
      saved.release = () => geometry.removeEventListener("dispose", onDispose);
    }
  }
  mesh.raycast = ignoreRay;
  for (const child of mesh.children) {
    if (!child.userData.outlineShell) continue;
    child.userData.outlineOn ??= child.visible;
    child.visible = false;
  }
  if (!pivot) {
    mesh.visible = false;
    return;
  }
  const paint = mesh.material;
  if (!Array.isArray(paint) && originals.has(paint)) return;
  mesh.material = maskOf(paint);
}

function visibleParents(node: THREE.Object3D): boolean {
  for (let p = node.parent; p; p = p.parent) if (!p.visible) return false;
  return true;
}

export function isAnatomyMeshVisible(node: THREE.Object3D): boolean {
  if (!node.visible) return false;
  if ((node.userData as { __anatomyHidden?: boolean } | undefined)?.__anatomyHidden === true) {
    return false;
  }
  if (isMeshObject(node)) {
    const mat = node.material;
    if (Array.isArray(mat)) {
      if (mat.length > 0 && mat.every((m) => !m.visible)) return false;
    } else if (mat && !mat.visible) {
      return false;
    }
  }
  return true;
}

/**
 * Applies tier visibility and regional wound-peel state to a classified 3D model.
 * - Root & bone containers ALWAYS stay `visible = true` so animations and transforms never break.
 * - Leaf meshes toggle `.visible` and layer 0 directly.
 * - Pivot-meshes (meshes that also parent child bones/shells, such as Cow `leg_fl`/`neck`/`jaw`
 *   and Zombie `pelvis`/`arm_l`/`leg_l`) keep `.visible = true` so child subtrees stay visible and
 *   animated, while masking ONLY their own surface via a non-rendering sentinel material + layer 0 disable.
 */
export function applyAnatomyState(
  classification: AnatomyClassification,
  state: AnatomyPeelState,
): AnatomyApplySummary {
  const visibleByTier: Record<AnatomyTier, number> = {
    outer: 0,
    muscle: 0,
    organs: 0,
    skeleton: 0,
  };
  const hiddenByTier: Record<AnatomyTier, number> = {
    outer: 0,
    muscle: 0,
    organs: 0,
    skeleton: 0,
  };
  let visibleMeshes = 0;
  let hiddenMeshes = 0;
  let maskedPivotMeshes = 0;

  // Always preserve root & bone containers
  for (const entry of classification.meshes) {
    const mesh = entry.node as THREE.Mesh;
    const tier = entry.tier!;
    const regionDepth = state.regions[entry.region].depth;
    const shouldShow = state.visibleTiers[tier] && !isTierStrippedAtDepth(tier, regionDepth);
    if (classification.isLayered) {
      if (shouldShow) restoreMesh(mesh);
      else {
        const pivot = mesh.children.some(child => !child.userData.outlineShell);
        hideMesh(mesh, pivot);
        if (pivot) maskedPivotMeshes++;
      }
    }
    if (isAnatomyMeshVisible(mesh)) {
      visibleMeshes++;
      visibleByTier[tier]++;
    } else {
      hiddenMeshes++;
      hiddenByTier[tier]++;
    }
  }

  return {
    visibleMeshes,
    hiddenMeshes,
    maskedPivotMeshes,
    preservedBones: classification.boneContainers.length,
    visibleByTier,
    hiddenByTier,
  };
}

/** Restores every mesh's original visibility, material, and raycast layer mask cleanly. */
export function restoreAnatomyNodes(target: THREE.Object3D | AnatomyClassification): void {
  if (!target) return;
  if ("root" in target && "meshes" in target) {
    for (const entry of target.meshes) restoreMesh(entry.node as THREE.Mesh);
  } else {
    target.traverse((obj) => { if (isMeshObject(obj)) restoreMesh(obj); });
  }
}

// ---------------------------------------------------------------------------
// Headless & Live Controller + Per-Root WeakMap Registry
// ---------------------------------------------------------------------------

export interface AnatomyLayerController {
  readonly root: THREE.Object3D;
  getClassification(): AnatomyClassification;
  getState(): AnatomyPeelState;
  getSummary(): AnatomyApplySummary;
  toggleTier(tier: AnatomyTier): AnatomyPeelState;
  setTier(tier: AnatomyTier, visible: boolean): AnatomyPeelState;
  setTiers(patch: Partial<Record<AnatomyTier, boolean>>): AnatomyPeelState;
  applyPreset(preset: AnatomyPresetId): AnatomyPeelState;
  setRegionDepth(region: AnatomyRegion, depth: number, nodeName?: string): AnatomyPeelState;
  peel(region: AnatomyRegion, step?: number, nodeName?: string): AnatomyPeelState;
  hit(region: AnatomyRegion, damage?: number, nodeName?: string): AnatomyPeelState;
  hitObject(object: THREE.Object3D, damage?: number): AnatomyHitRecord | null;
  reset(): AnatomyPeelState;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

function measureSummaryReadOnly(classification: AnatomyClassification): AnatomyApplySummary {
  const visibleByTier: Record<AnatomyTier, number> = {
    outer: 0,
    muscle: 0,
    organs: 0,
    skeleton: 0,
  };
  const hiddenByTier: Record<AnatomyTier, number> = {
    outer: 0,
    muscle: 0,
    organs: 0,
    skeleton: 0,
  };
  let visibleMeshes = 0;
  let hiddenMeshes = 0;
  for (const entry of classification.meshes) {
    const tier = entry.tier!;
    if (isAnatomyMeshVisible(entry.node)) {
      visibleMeshes++;
      visibleByTier[tier]++;
    } else {
      hiddenMeshes++;
      hiddenByTier[tier]++;
    }
  }
  return {
    visibleMeshes,
    hiddenMeshes,
    maskedPivotMeshes: 0,
    preservedBones: classification.boneContainers.length,
    visibleByTier,
    hiddenByTier,
  };
}

export function createAnatomyController(root: THREE.Object3D): AnatomyLayerController {
  let classification = root?.isObject3D ? probe(root) : classifyAnatomyNodes(null);
  for (const { node } of classification.meshes) {
    if (!savedMeshState.has(node as THREE.Mesh)) restoreMesh(node as THREE.Mesh);
  }
  let disposed = false;
  let state = createAnatomyPeelState();
  // Read-only initial summary avoids mutating non-layered models or pre-hidden props before user action.
  let summary = measureSummaryReadOnly(classification);
  const listeners = new Set<() => void>();

  function refresh() {
    if (disposed || !root?.isObject3D || probes.get(root) === classification) return;
    const next = probe(root);
    const retained = new Set(next.meshes.map(m => m.node));
    for (const { node } of classification.meshes) {
      if (!next.isLayered || !retained.has(node)) restoreMesh(node as THREE.Mesh);
    }
    if (!next.isLayered || !classification.meshes.some(m => retained.has(m.node))) state = createAnatomyPeelState();
    classification = next;
    summary = applyAnatomyState(classification, state);
  }

  function current() { refresh(); return state; }

  function commit(next: AnatomyPeelState): AnatomyPeelState {
    if (disposed || next === state || !classification.isLayered) return state;
    state = next;
    summary = applyAnatomyState(classification, state);
    for (const fn of listeners) {
      try {
        fn();
      } catch {
        // isolate subscriber errors
      }
    }
    return state;
  }

  const controller: AnatomyLayerController = {
    root: classification.root,
    getClassification: () => { refresh(); return classification; },
    getState: current,
    getSummary: () => { refresh(); return summary; },
    toggleTier: (tier) => commit(toggleTierVisibility(current(), tier)),
    setTier: (tier, visible) => commit(setTierVisibility(current(), tier, visible)),
    setTiers: (patch) => commit(setAllTiersVisibility(current(), patch)),
    applyPreset: (preset) => commit(applyAnatomyPreset(current(), preset)),
    setRegionDepth: (region, depth, nodeName) =>
      commit(setRegionPeelDepth(current(), region, depth, nodeName)),
    peel: (region, step = 1, nodeName) => commit(peelRegion(current(), region, step, nodeName)),
    hit: (region, damage = 25, nodeName) => commit(hitAnatomyRegion(current(), region, damage, nodeName)),
    hitObject: (object, damage = 25) => {
      refresh();
      if (!object || !classification.nodes.some((n) => n.node === object)) return null;
      const previous = state;
      const region = resolveAnatomyRegion(object, classification);
      const nodeName = safeNodeName(object) || undefined;
      const next = commit(hitAnatomyRegion(current(), region, damage, nodeName));
      return next === previous ? null : next.lastHit;
    },
    reset: () => { refresh(); return commit(resetAnatomyState()); },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (controllers.get(root) === controller) controllers.delete(root);
      restoreAnatomyNodes(classification);
      listeners.clear();
    },
  };
  return controller;
}

const controllers = new WeakMap<THREE.Object3D, AnatomyLayerController>();

/** Returns the shared live `AnatomyLayerController` for a loaded Three.js model root. */
export function getAnatomyController(root: THREE.Object3D): AnatomyLayerController {
  if (!root?.isObject3D) return createAnatomyController(new THREE.Group());
  let ctrl = controllers.get(root);
  if (!ctrl) {
    ctrl = createAnatomyController(root);
    controllers.set(root, ctrl);
  } else ctrl.getClassification();
  return ctrl;
}

/** A live round, blast or power that landed on `root`. Returns false (and does nothing) unless it is a layered model. */
export function applyLiveAnatomyHit(
  root: THREE.Object3D,
  hit?: { point?: THREE.Vector3; damage: number; zone?: string },
): boolean {
  if (!hit || !Number.isFinite(hit.damage) || hit.damage <= 0 || !hasLayeredAnatomy(root)) return false;
  const { point, zone } = hit;
  if (point && ![point.x, point.y, point.z].every(Number.isFinite)) return false;
  const ctrl = getAnatomyController(root);
  let region = resolveAnatomyRegion(zone);
  // A hit carries a world position but no mesh. Resolve generic zones against
  // the nearest part instead of always peeling the torso or the left leg.
  if (point && (!zone || zone === "limb" || zone === "body")) {
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    let best = Infinity;
    for (const part of ctrl.getClassification().meshes) {
      const mesh = part.node as THREE.Mesh;
      if (!isAnatomyMeshVisible(mesh)) continue;
      if (!visibleParents(mesh)) continue;
      if (zone === "limb" && (part.region === "head" || part.region === "torso")) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingBox) continue;
      const d = box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld).distanceToPoint(point);
      if (d < best) { best = d; region = part.region; }
    }
  }
  ctrl.hit(region, hit.damage);
  return true;
}

/** Builds a serializable snapshot of a controller for UI/hooks/tests. */
export function snapshotAnatomyController(ctrl: AnatomyLayerController) {
  const c = ctrl.getClassification();
  const s = ctrl.getState();
  const sum = ctrl.getSummary();
  return {
    isLayered: c.isLayered,
    isQuadruped: c.isQuadruped,
    tierCounts: { ...c.tierCounts },
    regionCounts: { ...c.regionCounts },
    presentTiers: [...c.presentTiers],
    presentRegions: [...c.presentRegions],
    boneContainers: c.boneContainers.length,
    visibleTiers: { ...s.visibleTiers },
    regions: Object.fromEntries(
      ANATOMY_REGIONS.map((r) => [r, { ...s.regions[r] }]),
    ) as Record<AnatomyRegion, RegionPeelState>,
    lastHit: s.lastHit ? { ...s.lastHit, strippedTiers: [...s.lastHit.strippedTiers] } : null,
    summary: {
      ...sum,
      visibleByTier: { ...sum.visibleByTier },
      hiddenByTier: { ...sum.hiddenByTier },
    },
  };
}
