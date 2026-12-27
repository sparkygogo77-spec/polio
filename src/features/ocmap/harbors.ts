/**
 * Newport Harbor, the Back Bay and Huntington Harbour: calm water shapes too narrow for the 240 m land grid, so each is its own
 * small mesh over ground that is eased flat for it. Shapes are simplified. No Three.js.
 */
import { KM_PER_DEG_LAT, KM_PER_DEG_LNG, OC_LANDMARKS, latLngToWorld, sampleElevationFt, signedCoastDistanceKm } from "./data/terrain.ts";
import { lakePlace } from "./lakes.ts";
import { depthColor, mixInto, srgbToLinear, type Rgb } from "./palette.ts";
import type { LatLng, OcLandmark } from "./types";

export interface Harbor {
  /** The place a click on the water selects. */
  id: string;
  name: string;
  /** Centre line, with the water's full width at each point. */
  line: ReadonlyArray<LatLng & { widthKm: number }>;
}

export const OC_HARBORS: readonly Harbor[] = [
  {
    id: "newport-harbor",
    name: "Newport Harbor",
    line: [
      { lat: 33.62, lng: -117.935, widthKm: 0.16 },
      { lat: 33.613, lng: -117.922, widthKm: 0.54 },
      { lat: 33.607, lng: -117.905, widthKm: 0.57 },
      { lat: 33.602, lng: -117.89, widthKm: 0.52 },
      { lat: 33.597, lng: -117.881, widthKm: 0.32 },
      { lat: 33.589, lng: -117.878, widthKm: 0.25 }, // out past the Wedge, to the surf
    ],
  },
  {
    // Already a named place on the map: the water shares its card.
    id: "upper-newport-bay",
    name: "Upper Newport Bay (Back Bay)",
    line: [
      { lat: 33.608, lng: -117.905, widthKm: 0.3 }, // in the harbor
      { lat: 33.617, lng: -117.904, widthKm: 0.3 }, // under the PCH bridge
      { lat: 33.628, lng: -117.893, widthKm: 0.35 },
      { lat: 33.638, lng: -117.886, widthKm: 0.35 },
      { lat: 33.648, lng: -117.879, widthKm: 0.35 },
      { lat: 33.65, lng: -117.868, widthKm: 0.3 },
    ],
  },
  {
    id: "huntington-harbour",
    name: "Huntington Harbour",
    line: [
      { lat: 33.725, lng: -118.068, widthKm: 0.4 },
      { lat: 33.712, lng: -118.055, widthKm: 0.4 },
    ],
  },
];

/** Dry ground inside a harbor: an oval, its long half and short half, turned this far from due east. */
const ISLANDS = [
  { name: "Lido Isle", lat: 33.611, lng: -117.916, longKm: 0.45, shortKm: 0.1, turnDeg: -23 },
  { name: "Balboa Island", lat: 33.606, lng: -117.889, longKm: 0.45, shortKm: 0.12, turnDeg: -20 },
] as const;

/** Harbor places that are not in the landmark list, so they get no pin: only their water leads to them. */
const HARBOR_PLACES: readonly OcLandmark[] = [
  {
    id: "newport-harbor",
    name: "Newport Harbor",
    kind: "coastal",
    lat: 33.607,
    lng: -117.905,
    elevationFt: 0,
    microclimateZone: "coast",
    description:
      "Sheltered boat harbor behind the Balboa Peninsula, with Lido Isle and Balboa Island inside it. It opens to the sea by the Wedge and leads inland to the Back Bay. Its shape here is simplified.",
  },
  {
    id: "huntington-harbour",
    name: "Huntington Harbour",
    kind: "coastal",
    lat: 33.7185,
    lng: -118.0615,
    elevationFt: 0,
    microclimateZone: "coast",
    description:
      "Waterfront neighbourhood of man-made channels and islands in north-west Huntington Beach, behind Sunset Beach. Its many channels are drawn here as one simple shape.",
  },
];

/** A named place, pinned, harbor or lake, by its id. */
export function placeById(id: string): OcLandmark | undefined {
  return OC_LANDMARKS.find((l) => l.id === id) ?? HARBOR_PLACES.find((l) => l.id === id) ?? lakePlace(id, sampleElevationFt);
}

/** Kilometres from a spot to a harbor's edge, below zero on the water. Islands are not left out here. */
export function kmToHarbor(harbor: Harbor, lat: number, lng: number): number {
  let best = Infinity;
  for (let i = 1; i < harbor.line.length; i++) {
    const a = harbor.line[i - 1]!;
    const b = harbor.line[i]!;
    const px = (lng - a.lng) * KM_PER_DEG_LNG;
    const py = (lat - a.lat) * KM_PER_DEG_LAT;
    const dx = (b.lng - a.lng) * KM_PER_DEG_LNG;
    const dy = (b.lat - a.lat) * KM_PER_DEG_LAT;
    const u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - dx * u, py - dy * u) - (a.widthKm + (b.widthKm - a.widthKm) * u) / 2);
  }
  return best;
}

/** About how far a spot is from the nearest island's edge, below zero on the island. */
function kmToIsland(lat: number, lng: number): number {
  return Math.min(
    ...ISLANDS.map((o) => {
      const east = (lng - o.lng) * KM_PER_DEG_LNG;
      const north = (lat - o.lat) * KM_PER_DEG_LAT;
      const cos = Math.cos((o.turnDeg * Math.PI) / 180);
      const sin = Math.sin((o.turnDeg * Math.PI) / 180);
      const u = (east * cos + north * sin) / o.longKm;
      const v = (north * cos - east * sin) / o.shortKm;
      const out = Math.hypot(u, v);
      // Divided by how fast `out` grows here, so the pale shore is as thin at the oval's ends as along its sides.
      return out < 0.01 ? -o.shortKm : ((out - 1) * out) / Math.hypot(u / o.longKm, v / o.shortKm);
    }),
  );
}

/** Kilometres to the edge of any harbor water, below zero on the water. */
export function harborKm(lat: number, lng: number): number {
  return Math.max(Math.min(...OC_HARBORS.map((h) => kmToHarbor(h, lat, lng))), -kmToIsland(lat, lng));
}

/** The harbor whose water covers a spot. */
export function harborAt(lat: number, lng: number): Harbor | null {
  if (kmToIsland(lat, lng) < 0) return null;
  return OC_HARBORS.find((h) => kmToHarbor(h, lat, lng) < 0) ?? null;
}

export const HARBOR_GROUND_FT = 2;
/** Flat this far past the water: a land cell is up to 357 m corner to corner, so a nearer slope would poke through the water's edge. */
const FLAT_KM = 0.36;
const EASE_KM = 0.3;

let reach: Array<{ harbor: Harbor; south: number; north: number; west: number; east: number }> | null = null;

/** The ground near a harbor eased down to its shore, islands and all. Never raises ground, and leaves the rest of the map alone. */
export function easeToHarborFt(lat: number, lng: number, groundFt: number): number {
  reach ??= OC_HARBORS.map((harbor) => {
    const km = FLAT_KM + EASE_KM + Math.max(...harbor.line.map((p) => p.widthKm)) / 2;
    const lats = harbor.line.map((p) => p.lat);
    const lngs = harbor.line.map((p) => p.lng);
    return {
      harbor,
      south: Math.min(...lats) - km / KM_PER_DEG_LAT,
      north: Math.max(...lats) + km / KM_PER_DEG_LAT,
      west: Math.min(...lngs) - km / KM_PER_DEG_LNG,
      east: Math.max(...lngs) + km / KM_PER_DEG_LNG,
    };
  });
  let out = groundFt;
  for (const r of reach) {
    if (lat < r.south || lat > r.north || lng < r.west || lng > r.east) continue;
    const t = Math.min(1, Math.max(0, (kmToHarbor(r.harbor, lat, lng) - FLAT_KM) / EASE_KM));
    out = Math.min(out, HARBOR_GROUND_FT + (groundFt - HARBOR_GROUND_FT) * t * t * (3 - 2 * t));
  }
  return out;
}

const CELL_KM = 0.035;
/** The pale line along the shore fades into the water over this. */
const EDGE_KM = 0.05;
const EDGE: Rgb = { r: 0.8, g: 0.93, b: 0.92 };
/** Past the shore the channel melts into the open sea, and is gone where the surf is drawn. */
const SEA_FADE_KM = [0.15, 0.42] as const;

export interface HarborShape {
  harbor: Harbor;
  /** World x, 0, z for each corner of each triangle, facing up. */
  positions: Float32Array;
  /** Linear light and cover, four numbers a corner. */
  colors: Float32Array;
}

export const harborShapes = (): HarborShape[] => waterShapes(OC_HARBORS, harborKm);

/**
 * Each stretch of calm water as flat triangles: a fine grid, cut along the line where the distance to the edge is zero.
 * `shoreKm` is the distance to the edge of all of them together, for the pale line along the shore.
 */
export function waterShapes(waters: readonly Harbor[], shoreKm: (lat: number, lng: number) => number): HarborShape[] {
  const cellLat = CELL_KM / KM_PER_DEG_LAT;
  const cellLng = CELL_KM / KM_PER_DEG_LNG;
  const water: Rgb = { r: 0, g: 0, b: 0 };
  depthColor(35, water);
  return waters.map((harbor, n) => {
    // Where two harbors meet the first one keeps the water, so nothing is drawn twice.
    const edgeKm = (lat: number, lng: number) =>
      Math.max(kmToHarbor(harbor, lat, lng), -kmToIsland(lat, lng), ...waters.slice(0, n).map((h) => -kmToHarbor(h, lat, lng)));
    const half = Math.max(...harbor.line.map((p) => p.widthKm)) / 2 + CELL_KM;
    const south = Math.min(...harbor.line.map((p) => p.lat)) - half / KM_PER_DEG_LAT;
    const west = Math.min(...harbor.line.map((p) => p.lng)) - half / KM_PER_DEG_LNG;
    const rows = Math.ceil((Math.max(...harbor.line.map((p) => p.lat)) + half / KM_PER_DEG_LAT - south) / cellLat);
    const cols = Math.ceil((Math.max(...harbor.line.map((p) => p.lng)) + half / KM_PER_DEG_LNG - west) / cellLng);
    const km = new Float64Array((rows + 1) * (cols + 1));
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) km[r * (cols + 1) + c] = edgeKm(south + r * cellLat, west + c * cellLng);

    const positions: number[] = [];
    const colors: number[] = [];
    const color: Rgb = { r: 0, g: 0, b: 0 };
    const push = (lat: number, lng: number) => {
      const w = latLngToWorld(lat, lng);
      positions.push(w.x, 0, w.z);
      const coastKm = signedCoastDistanceKm(lat, lng);
      const shore = Math.min(1, Math.max(0, 1 + shoreKm(lat, lng) / EDGE_KM)) * Math.min(1, Math.max(0, coastKm / 0.1));
      Object.assign(color, water);
      mixInto(color, EDGE, shore * 0.85);
      const [near, far] = SEA_FADE_KM;
      colors.push(srgbToLinear(color.r), srgbToLinear(color.g), srgbToLinear(color.b), Math.min(1, Math.max(0, (far + coastKm) / (far - near))));
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const at = r * (cols + 1) + c;
        // North-west, south-west, south-east, north-east: anticlockwise from above.
        const corners = [[r + 1, c, km[at + cols + 1]!], [r, c, km[at]!], [r, c + 1, km[at + 1]!], [r + 1, c + 1, km[at + cols + 2]!]] as const;
        if (corners.every((k) => k[2] >= 0)) continue;
        const cut: Array<[number, number]> = [];
        corners.forEach((a, i) => {
          const b = corners[(i + 1) % 4]!;
          if (a[2] < 0) cut.push([a[0], a[1]]);
          if (a[2] < 0 !== b[2] < 0) {
            const u = a[2] / (a[2] - b[2]);
            cut.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
          }
        });
        for (let i = 2; i < cut.length; i++) {
          for (const [row, col] of [cut[0]!, cut[i - 1]!, cut[i]!]) push(south + row * cellLat, west + col * cellLng);
        }
      }
    }
    return { harbor, positions: Float32Array.from(positions), colors: Float32Array.from(colors) };
  });
}
