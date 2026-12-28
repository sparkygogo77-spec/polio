/**
 * Pure anatomy catalog and graph/search/layer/injury helpers.
 * No DOM, no `window`, no `document`, and no `three` imports so Node 24 tests
 * can import this module directly with native TypeScript type stripping.
 */
import { INTEGUMENTARY_STRUCTURES } from "./data/integumentary.ts";
import { MUSCULAR_STRUCTURES } from "./data/muscular.ts";
import { SKELETAL_STRUCTURES } from "./data/skeletal.ts";
import { ARTERIAL_STRUCTURES } from "./data/arteries.ts";
import { VENOUS_STRUCTURES } from "./data/veins.ts";
import { RESPIRATORY_STRUCTURES } from "./data/respiratory.ts";
import { CNS_STRUCTURES } from "./data/nervousCentral.ts";
import { PERIPHERAL_NERVOUS_STRUCTURES } from "./data/nervousPeripheral.ts";
import { ORGAN_STRUCTURES, ADULT_BODY_SEGMENTS } from "./data/organs.ts";
import { DIGESTIVE_URINARY_STRUCTURES } from "./data/digestiveUrinary.ts";
import { LYMPHATIC_STRUCTURES } from "./data/lymphatic.ts";
import { growStructure } from "./limbSize.ts";
import {
  ANATOMY_LAYERS,
  SYSTEM_META,
  CAMERA_PRESETS,
  type AnatomyLayerDepth,
  type AnatomyLayerMeta,
  type AnatomyPhysiologyState,
  type AnatomyRegion,
  type AnatomyShapeKind,
  type AnatomySliceState,
  type AnatomyStructure,
  type AnatomySystem,
  type AnatomyViewMode,
  type BodyShellMode,
  type CameraPreset,
  type CameraPresetId,
  type SystemMeta,
} from "./types.ts";
import {
  EVERYDAY_WORDS,
  RANK,
  searchEntry,
  searchRanker,
  slipCorrections,
  type SearchEntry,
} from "./searchRank.ts";

export { ANATOMY_LAYERS, SYSTEM_META, CAMERA_PRESETS, ADULT_BODY_SEGMENTS };
export type {
  AnatomyLayerDepth,
  AnatomyLayerMeta,
  AnatomyPhysiologyState,
  AnatomyRegion,
  AnatomyShapeKind,
  AnatomySliceState,
  AnatomyStructure,
  AnatomySystem,
  AnatomyViewMode,
  BodyShellMode,
  CameraPreset,
  CameraPresetId,
  SystemMeta,
};

export const ANATOMY_RESEARCH_REPORT_ID = "anatomy-vascular-nervous";
export const ROADMAP_RESEARCH_REPORT_ID = "learning-models-roadmap";

export const ALL_SYSTEMS: readonly AnatomySystem[] = [
  "integumentary",
  "muscular",
  "skeletal",
  "arterial",
  "venous",
  "pulmonary",
  "cns",
  "peripheral",
  "autonomic",
  "organ",
  "lymphatic",
];

const RAW_ANATOMY_STRUCTURES: readonly AnatomyStructure[] = [
  ...INTEGUMENTARY_STRUCTURES,
  ...MUSCULAR_STRUCTURES,
  ...SKELETAL_STRUCTURES,
  ...ARTERIAL_STRUCTURES,
  ...VENOUS_STRUCTURES,
  ...RESPIRATORY_STRUCTURES,
  ...CNS_STRUCTURES,
  ...PERIPHERAL_NERVOUS_STRUCTURES,
  ...ORGAN_STRUCTURES,
  ...DIGESTIVE_URINARY_STRUCTURES,
  ...LYMPHATIC_STRUCTURES,
];

/* Safely deduplicate by ID while preserving first-seen canonical structure order. */
const byId = new Map<string, AnatomyStructure>();
const dedupedStructures: AnatomyStructure[] = [];
for (const raw of RAW_ANATOMY_STRUCTURES) {
  if (!raw?.id || byId.has(raw.id)) continue;
  const item = growStructure(raw);
  byId.set(item.id, item);
  dedupedStructures.push(item);
}

export const ALL_ANATOMY_STRUCTURES: AnatomyStructure[] = dedupedStructures;
export const ANATOMY_BY_ID: ReadonlyMap<string, AnatomyStructure> = byId;

/* Build undirected adjacency index (outgoing `connectedTo` + incoming back-refs). */
const adjacency = new Map<string, Set<string>>();
function addEdge(a: string, b: string): void {
  if (a === b) return;
  if (!byId.has(a) || !byId.has(b)) return;
  let setA = adjacency.get(a);
  if (!setA) {
    setA = new Set<string>();
    adjacency.set(a, setA);
  }
  setA.add(b);
  let setB = adjacency.get(b);
  if (!setB) {
    setB = new Set<string>();
    adjacency.set(b, setB);
  }
  setB.add(a);
}
for (const item of ALL_ANATOMY_STRUCTURES) {
  for (const targetId of item.connectedTo) {
    addEdge(item.id, targetId);
  }
}

export const REGION_LABELS: Record<AnatomyRegion, string> = {
  head_neck: "Head & Neck",
  thorax: "Thorax",
  abdomen_pelvis: "Abdomen & Pelvis",
  upper_limb: "Upper Limb",
  lower_limb: "Lower Limb",
  spine_trunk: "Spine & Trunk",
};

const REGION_SEARCH_LABELS: Record<AnatomyRegion, string> = {
  head_neck: "head neck skull brain face cranial cervical",
  thorax: "thorax chest ribcage heart lung mediastinum",
  abdomen_pelvis: "abdomen pelvis stomach liver kidney intestine bladder gut",
  upper_limb: "upper limb arm shoulder elbow forearm wrist hand",
  lower_limb: "lower limb leg hip thigh knee shin ankle foot",
  spine_trunk: "spine trunk back vertebra spinal cord torso",
};

/* Each part's text, prepared once. */
const searchIndex = new Map<string, SearchEntry>();
for (const item of ALL_ANATOMY_STRUCTURES) {
  const meta = SYSTEM_META[item.system];
  searchIndex.set(
    item.id,
    searchEntry({
      id: item.id,
      name: item.name,
      latinName: item.latinName,
      subsystem: item.subsystem,
      descriptions: [item.whatItDoes, item.pathwaySummary, item.clinicalRelevance, item.clinicalImpact ?? ""].join(" "),
      extra: [item.system, meta?.label ?? "", meta?.shortLabel ?? "", item.region, REGION_SEARCH_LABELS[item.region] ?? ""].join(" "),
    })
  );
}

/** Every word used in a part's name or in the everyday list: what a misspelt word is compared with. */
const nameWords = new Set<string>(
  [...[...searchIndex.values()].map((entry) => entry.name), ...Object.keys(EVERYDAY_WORDS)]
    .flatMap((name) => name.split(" "))
    .filter((word) => word.length >= 3)
);

export type AnatomyPresetId =
  | "full_xray"
  | "skeleton_only"
  | "musculoskeletal"
  | "vascular_cardio"
  | "nervous_full"
  | "visceral_organs"
  | "lymphatic_immune";

export interface AnatomyPreset {
  id: AnatomyPresetId;
  label: string;
  shortLabel: string;
  description: string;
  viewMode: AnatomyViewMode;
  shellMode: BodyShellMode;
  shellOpacity: number;
  layerPeelDepth: AnatomyLayerDepth;
  systems: readonly AnatomySystem[];
  cameraPreset: CameraPresetId;
  focusId?: string;
}

export const ANATOMY_PRESETS: readonly AnatomyPreset[] = [
  {
    id: "full_xray",
    label: "Full X-Ray",
    shortLabel: "Full X-Ray",
    description:
      "Diagnostic full-body X-Ray showing all 11 standard human systems inside a translucent silhouette.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.24,
    layerPeelDepth: 0,
    systems: [...ALL_SYSTEMS],
    cameraPreset: "full_body",
  },
  {
    id: "skeleton_only",
    label: "Pure Skeleton X-Ray",
    shortLabel: "Skeleton",
    description:
      "Isolates the skull, spine, ribcage, shoulder girdle, pelvis, and limb bones in high-contrast X-Ray.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.14,
    layerPeelDepth: 2,
    systems: ["skeletal"],
    cameraPreset: "full_body",
    focusId: "bone-sternum-body",
  },
  {
    id: "musculoskeletal",
    label: "Muscles + Bones",
    shortLabel: "Muscles+Bones",
    description:
      "Peels away the skin layer to inspect superficial and deep skeletal muscles anchored across bones and joints.",
    viewMode: "peel",
    shellMode: "xray",
    shellOpacity: 0.1,
    layerPeelDepth: 1,
    systems: ["muscular", "skeletal"],
    cameraPreset: "full_body",
  },
  {
    id: "vascular_cardio",
    label: "Heart, Arteries & Veins",
    shortLabel: "Vascular",
    description:
      "Highlights the beating heart, systemic arterial tree, venous return, and pulmonary circuit.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.22,
    layerPeelDepth: 3,
    systems: ["arterial", "venous", "pulmonary", "organ"],
    cameraPreset: "heart_thorax",
    focusId: "organ-heart",
  },
  {
    id: "nervous_full",
    label: "Brain, Spine & All Nerves",
    shortLabel: "Nervous",
    description:
      "Exposes the brain, brainstem, spinal cord, peripheral nerve trunks, and autonomic pathways.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.2,
    layerPeelDepth: 4,
    systems: ["cns", "peripheral", "autonomic", "organ"],
    cameraPreset: "full_body",
    focusId: "cns-cn10-vagus",
  },
  {
    id: "visceral_organs",
    label: "Lungs, Heart & Abdominal Organs",
    shortLabel: "Organs",
    description:
      "Inspects the respiratory airways, lungs, heart, digestive tract, liver, spleen, kidneys, and bladder.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.22,
    layerPeelDepth: 3,
    systems: ["organ", "pulmonary"],
    cameraPreset: "abdomen_pelvis",
    focusId: "organ-heart",
  },
  {
    id: "lymphatic_immune",
    label: "Lymphatic & Immune Network",
    shortLabel: "Lymphatic",
    description:
      "Maps regional lymph node chains, thymus, thoracic duct, and venous junction drainage.",
    viewMode: "xray",
    shellMode: "xray",
    shellOpacity: 0.22,
    layerPeelDepth: 3,
    systems: ["lymphatic", "venous"],
    cameraPreset: "heart_thorax",
    focusId: "lymph-thoracic-duct",
  },
];

export interface InjuryCascadeResult {
  target: AnatomyStructure;
  directConnections: AnatomyStructure[];
  secondaryConnections: AnatomyStructure[];
  impactedSystems: AnatomySystem[];
  summary: string;
}

export function getAnatomyPresetById(
  id: AnatomyPresetId | string | null | undefined
): AnatomyPreset | undefined {
  if (!id) return undefined;
  return ANATOMY_PRESETS.find((preset) => preset.id === id);
}

export function getDefaultLayerDepth(system: AnatomySystem): AnatomyLayerDepth {
  return SYSTEM_META[system]?.layerDepth ?? 3;
}

export function getStructureLayerDepth(
  structure: AnatomyStructure
): AnatomyLayerDepth {
  if (typeof structure.layerDepth === "number") {
    return structure.layerDepth;
  }
  const kind = structure.organShape?.kind;
  switch (structure.system) {
    case "integumentary":
      return 0;
    case "muscular":
      return structure.subsystem.toLowerCase().includes("deep") ? 2 : 1;
    case "skeletal":
      return 2;
    case "organ":
      if (kind === "ribcage" || kind === "spine") return 2;
      if (kind === "brain") return 5;
      return 3;
    case "pulmonary":
    case "arterial":
    case "venous":
    case "lymphatic":
      return 3;
    case "peripheral":
    case "autonomic":
      return 4;
    case "cns":
      return 5;
    default:
      return getDefaultLayerDepth(structure.system);
  }
}

/**
 * Returns structures that remain visible at the given outside-in peel depth (`0..5`).
 * Matches `scene.ts` peel-back semantics:
 * - `0`: Full intact body (skin and everything deeper).
 * - `1`: Skin peeled off (superficial muscle and deeper).
 * - `2`: Superficial muscle peeled off (deep muscle, skeleton, organs, vessels, nerves).
 * - `3`: Skeleton & deep muscles peeled off (organs, vessels, lymphatics, nerves).
 * - `4`: Visceral & vascular layers peeled off (brain, CNS, PNS, autonomic nerves).
 * - `5`: Deepest core reference (brain & central nervous system core).
 */
export function getLayerStructures(maxDepth: number): AnatomyStructure[] {
  const depth = Number.isFinite(maxDepth)
    ? Math.max(0, Math.min(5, maxDepth))
    : 0;
  return ALL_ANATOMY_STRUCTURES.filter(
    (item) => getStructureLayerDepth(item) >= depth
  );
}

export function getStructureById(
  id: string | null | undefined
): AnatomyStructure | undefined {
  if (!id) return undefined;
  return ANATOMY_BY_ID.get(id);
}

export function getConnectedStructures(id: string): AnatomyStructure[] {
  const neighborIds = adjacency.get(id);
  if (!neighborIds || neighborIds.size === 0) return [];
  const out: AnatomyStructure[] = [];
  for (const nid of neighborIds) {
    if (nid === id) continue;
    const found = ANATOMY_BY_ID.get(nid);
    if (found) out.push(found);
  }
  return out;
}

export function getInjuryCascade(
  id: string | null | undefined
): InjuryCascadeResult | null {
  if (!id) return null;
  const target = ANATOMY_BY_ID.get(id);
  if (!target) return null;

  const directConnections = getConnectedStructures(target.id);
  const directIds = new Set<string>(directConnections.map((item) => item.id));
  const secondaryIds = new Set<string>();
  const secondaryConnections: AnatomyStructure[] = [];

  for (const direct of directConnections) {
    const hop2 = getConnectedStructures(direct.id);
    for (const candidate of hop2) {
      if (
        candidate.id === target.id ||
        directIds.has(candidate.id) ||
        secondaryIds.has(candidate.id)
      ) {
        continue;
      }
      secondaryIds.add(candidate.id);
      secondaryConnections.push(candidate);
    }
  }

  const systemSet = new Set<AnatomySystem>([target.system]);
  for (const item of directConnections) systemSet.add(item.system);
  for (const item of secondaryConnections) systemSet.add(item.system);

  const impactedSystems: AnatomySystem[] = [
    target.system,
    ...ALL_SYSTEMS.filter((sys) => sys !== target.system && systemSet.has(sys)),
  ];

  const systemLabels = impactedSystems
    .map((sys) => SYSTEM_META[sys]?.shortLabel ?? sys)
    .join(", ");
  const clinicalDetail = (
    target.clinicalImpact ?? target.clinicalRelevance
  ).trim();

  const directLabel =
    directConnections.length === 1
      ? "1 directly linked structure"
      : `${directConnections.length} directly linked structures`;
  const secondaryLabel =
    secondaryConnections.length === 1
      ? "1 structure two links away"
      : `${secondaryConnections.length} structures two links away`;
  const systemCountLabel =
    impactedSystems.length === 1
      ? "1 body system"
      : `${impactedSystems.length} body systems`;

  const summary = `${target.name} has ${directLabel} and ${secondaryLabel} across ${systemCountLabel} (${systemLabels}). These links do not predict how an injury will spread. ${clinicalDetail}`;

  return {
    target,
    directConnections,
    secondaryConnections,
    impactedSystems,
    summary,
  };
}

export function getStructuresBySystem(
  system: AnatomySystem
): AnatomyStructure[] {
  return ALL_ANATOMY_STRUCTURES.filter((item) => item.system === system);
}

/**
 * Returns sorted unique subsystem names belonging to a given body system.
 */
export function getSubsystemsForSystem(system: AnatomySystem): string[] {
  const unique = new Set<string>();
  for (const item of ALL_ANATOMY_STRUCTURES) {
    if (item.system !== system) continue;
    const sub = item.subsystem?.trim();
    if (sub) unique.add(sub);
  }
  return [...unique].sort((a, b) => a.localeCompare(b));
}

export interface StructureResearchProfile {
  researchKey: string;
  histology: string | null;
  biologyTopics: string[];
  bloodSupply: string | null;
  innervation: string | null;
  originInsertion: string | null;
  articulations: string | null;
  readyForResearchTab: boolean;
}

function cleanOptionalText(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes a structure's biology and citation metadata into a research-tab-ready profile.
 * Falls back cleanly to `anatomy-${structure.system}-${structure.id}` when no explicit
 * `researchKey` has been assigned yet.
 */
export function getStructureResearchProfile(
  structure: AnatomyStructure
): StructureResearchProfile {
  const researchKey =
    cleanOptionalText(structure.researchKey) ??
    `anatomy-${structure.system}-${structure.id}`;
  const histology = cleanOptionalText(structure.histology);
  const bloodSupply = cleanOptionalText(structure.bloodSupply);
  const innervation = cleanOptionalText(structure.innervation);
  const originInsertion = cleanOptionalText(structure.originInsertion);
  const articulations = cleanOptionalText(structure.articulations);
  const biologyTopics = Array.isArray(structure.biologyTopics)
    ? structure.biologyTopics
        .map((t) => (typeof t === "string" ? t.trim() : ""))
        .filter((t) => t.length > 0)
    : [];

  const hasRichBiology =
    Boolean(histology) ||
    biologyTopics.length > 0 ||
    Boolean(bloodSupply) ||
    Boolean(innervation) ||
    Boolean(originInsertion) ||
    Boolean(articulations);
  const hasCoreReferences =
    Boolean(structure.researchSectionId?.trim()) &&
    Array.isArray(structure.sources) &&
    structure.sources.length >= 2;

  return {
    researchKey,
    histology,
    biologyTopics,
    bloodSupply,
    innervation,
    originInsertion,
    articulations,
    readyForResearchTab:
      researchKey.length > 0 && (hasRichBiology || hasCoreReferences),
  };
}

const SYSTEM_SOLO_CAMERA_MAP: Record<AnatomySystem, CameraPresetId> = {
  integumentary: "full_body",
  muscular: "full_body",
  skeletal: "full_body",
  arterial: "full_body",
  venous: "full_body",
  pulmonary: "heart_thorax",
  cns: "head_brain",
  peripheral: "full_body",
  autonomic: "heart_thorax",
  organ: "abdomen_pelvis",
  lymphatic: "heart_thorax",
};

/**
 * Returns the optimal framing camera preset when isolating a single anatomy system.
 */
export function getSystemSoloCamera(system: AnatomySystem): CameraPresetId {
  return SYSTEM_SOLO_CAMERA_MAP[system] ?? "full_body";
}

export function searchAnatomyStructures(opts: {
  query?: string;
  systems?: AnatomySystem[];
  region?: AnatomyRegion | "all";
  peelDepth?: number;
}): AnatomyStructure[] {
  const allowedSystems =
    opts.systems && opts.systems.length > 0
      ? new Set<AnatomySystem>(opts.systems)
      : null;
  const region = opts.region && opts.region !== "all" ? opts.region : null;
  const peelDepth =
    typeof opts.peelDepth === "number" && Number.isFinite(opts.peelDepth)
      ? Math.max(0, Math.min(5, opts.peelDepth))
      : null;
  const query = (opts.query ?? "").trim();
  const inScope = ALL_ANATOMY_STRUCTURES.filter(
    (item) =>
      (!allowedSystems || allowedSystems.has(item.system)) &&
      (!region || item.region === region) &&
      (peelDepth === null || getStructureLayerDepth(item) >= peelDepth)
  );
  return query ? rankStructures(inScope, query, RANK.other) : inScope;
}

/** The parts that answer `query` at `worst` rank or better, best first; ties keep catalog order. */
function rankStructures(items: AnatomyStructure[], query: string, worst: number): AnatomyStructure[] {
  const rankOf = searchRanker(query);
  return items
    .map((item) => ({ item, rank: rankOf(searchIndex.get(item.id)!) }))
    .filter((hit) => hit.rank <= worst)
    .sort((a, b) => a.rank - b.rank)
    .map((hit) => hit.item);
}

/** Parts whose names are one letter away from what was typed. For when a search finds nothing at all. */
export function closestAnatomyNames(query: string): AnatomyStructure[] {
  const found = new Set<AnatomyStructure>();
  for (const meant of slipCorrections(query, nameWords)) {
    for (const item of rankStructures(ALL_ANATOMY_STRUCTURES, meant, RANK.nameWord)) found.add(item);
  }
  return [...found];
}

export function getSystemCounts(): Record<AnatomySystem, number> {
  const counts: Record<AnatomySystem, number> = {
    integumentary: 0,
    muscular: 0,
    skeletal: 0,
    arterial: 0,
    venous: 0,
    pulmonary: 0,
    cns: 0,
    peripheral: 0,
    autonomic: 0,
    organ: 0,
    lymphatic: 0,
  };
  for (const item of ALL_ANATOMY_STRUCTURES) {
    counts[item.system] += 1;
  }
  return counts;
}

export function getStructureBounds(structure: AnatomyStructure): {
  center: [number, number, number];
  radius: number;
} {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  let hasBounds = false;

  const expand = (x: number, y: number, z: number): void => {
    hasBounds = true;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  };

  if (structure.organShape) {
    const [cx, cy, cz] = structure.organShape.center;
    const [sx, sy, sz] = structure.organShape.scale;
    const hx = Math.max(0.015, Math.abs(sx));
    const hy = Math.max(0.015, Math.abs(sy));
    const hz = Math.max(0.015, Math.abs(sz));
    expand(cx - hx, cy - hy, cz - hz);
    expand(cx + hx, cy + hy, cz + hz);
  }

  for (const pt of structure.points) {
    expand(pt[0], pt[1], pt[2]);
  }

  if (!hasBounds) {
    return { center: [0, 0.92, 0], radius: 0.25 };
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  let maxDistSq = 0;
  if (structure.organShape) {
    const [ox, oy, oz] = structure.organShape.center;
    const [sx, sy, sz] = structure.organShape.scale;
    const dx = Math.abs(ox - cx) + Math.abs(sx);
    const dy = Math.abs(oy - cy) + Math.abs(sy);
    const dz = Math.abs(oz - cz) + Math.abs(sz);
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxDistSq) maxDistSq = d2;
  }

  for (const pt of structure.points) {
    const dx = pt[0] - cx;
    const dy = pt[1] - cy;
    const dz = pt[2] - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > maxDistSq) maxDistSq = d2;
  }

  const pad = Math.max(0.012, structure.radiusMm * 0.0012);
  const radius = Math.max(0.045, Math.sqrt(maxDistSq) + pad);

  return {
    center: [cx, cy, cz],
    radius,
  };
}
