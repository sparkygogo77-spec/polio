/**
 * Pure anatomy catalog and graph/search helpers.
 * No DOM, no `window`, no `document`, and no `three` imports so Node 24 tests
 * can import this module directly with type stripping.
 */
import { ARTERIAL_STRUCTURES } from "./data/arteries.ts";
import { VENOUS_STRUCTURES } from "./data/veins.ts";
import { CNS_STRUCTURES } from "./data/nervousCentral.ts";
import { PERIPHERAL_NERVOUS_STRUCTURES } from "./data/nervousPeripheral.ts";
import { ORGAN_STRUCTURES, ADULT_BODY_SEGMENTS } from "./data/organs.ts";
import {
  SYSTEM_META,
  CAMERA_PRESETS,
  type AnatomyRegion,
  type AnatomyStructure,
  type AnatomySystem,
  type CameraPreset,
  type CameraPresetId,
} from "./types.ts";

export { SYSTEM_META, CAMERA_PRESETS, ADULT_BODY_SEGMENTS };
export type {
  AnatomyRegion,
  AnatomyStructure,
  AnatomySystem,
  CameraPreset,
  CameraPresetId,
};

export const ANATOMY_RESEARCH_REPORT_ID = "anatomy-vascular-nervous";
export const ROADMAP_RESEARCH_REPORT_ID = "learning-models-roadmap";

export const ALL_ANATOMY_STRUCTURES: AnatomyStructure[] = [
  ...ARTERIAL_STRUCTURES,
  ...VENOUS_STRUCTURES,
  ...CNS_STRUCTURES,
  ...PERIPHERAL_NERVOUS_STRUCTURES,
  ...ORGAN_STRUCTURES,
];

const byId = new Map<string, AnatomyStructure>();
for (const item of ALL_ANATOMY_STRUCTURES) {
  byId.set(item.id, item);
}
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

/* Precompute normalized searchable text per structure for fast filtering. */
const searchIndex = new Map<string, string>();
for (const item of ALL_ANATOMY_STRUCTURES) {
  searchIndex.set(
    item.id,
    [
      item.name,
      item.latinName,
      item.subsystem,
      item.whatItDoes,
      item.pathwaySummary,
      item.clinicalRelevance,
    ]
      .join(" ")
      .toLowerCase()
  );
}

const ALL_SYSTEMS: readonly AnatomySystem[] = [
  "arterial",
  "venous",
  "pulmonary",
  "cns",
  "peripheral",
  "autonomic",
  "organ",
];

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

export function getStructuresBySystem(
  system: AnatomySystem
): AnatomyStructure[] {
  return ALL_ANATOMY_STRUCTURES.filter((item) => item.system === system);
}

export function searchAnatomyStructures(opts: {
  query?: string;
  systems?: AnatomySystem[];
  region?: AnatomyRegion | "all";
}): AnatomyStructure[] {
  const allowedSystems =
    opts.systems && opts.systems.length > 0
      ? new Set<AnatomySystem>(opts.systems)
      : null;
  const region = opts.region && opts.region !== "all" ? opts.region : null;
  const normalizedQuery = (opts.query ?? "").trim().toLowerCase();
  const tokens =
    normalizedQuery.length > 0 ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  return ALL_ANATOMY_STRUCTURES.filter((item) => {
    if (allowedSystems && !allowedSystems.has(item.system)) return false;
    if (region && item.region !== region) return false;
    if (tokens.length > 0) {
      const haystack = searchIndex.get(item.id) ?? "";
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });
}

export function getSystemCounts(): Record<AnatomySystem, number> {
  const counts: Record<AnatomySystem, number> = {
    arterial: 0,
    venous: 0,
    pulmonary: 0,
    cns: 0,
    peripheral: 0,
    autonomic: 0,
    organ: 0,
  };
  for (const system of ALL_SYSTEMS) {
    counts[system] = 0;
  }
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
