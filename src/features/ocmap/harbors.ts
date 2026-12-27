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
  /** The harbor whose water runs into this one: the two shores meet in a curve. */
  meets?: string;
}

export const OC_HARBORS: readonly Harbor[] = [
  {
    id: "newport-harbor",
    name: "Newport Harbor",
    meets: "upper-newport-bay",
    line: [
      { lat: 33.62, lng: -117.935, widthKm: 0.18 },
      { lat: 33.613, lng: -117.922, widthKm: 0.54 },
      { lat: 33.607, lng: -117.905, widthKm: 0.57 },
      { lat: 33.602, lng: -117.89, widthKm: 0.52 },
      { lat: 33.597, lng: -117.881, widthKm: 0.38 },
      { lat: 33.589, lng: -117.878, widthKm: 0.25 }, // out past the Wedge, to the surf
    ],
  },
  {
    // Already a named place on the map: the water shares its card.
    id: "upper-newport-bay",
    name: "Upper Newport Bay (Back Bay)",
    meets: "newport-harbor",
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

/** Dry ground inside a harbor: a strip with round ends, half as long and half as wide as this, turned this far from due east. */
const ISLANDS = [
  { harbor: "newport-harbor", name: "Lido Isle", lat: 33.611, lng: -117.916, longKm: 0.45, shortKm: 0.1, turnDeg: -23 },
  { harbor: "newport-harbor", name: "Balboa Island", lat: 33.606, lng: -117.889, longKm: 0.45, shortKm: 0.11, turnDeg: -20 },
].map((o) => ({ ...o, cos: Math.cos((o.turnDeg * Math.PI) / 180), sin: Math.sin((o.turnDeg * Math.PI) / 180) }));
type Island = (typeof ISLANDS)[number];

/** An island's harbor reaches at least this far past it on every side. */
const CHANNEL_KM = 0.09;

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

/** Kilometres from a spot to an island's edge, below zero on the island. */
function kmToOneIsland(o: Island, lat: number, lng: number): number {
  const east = (lng - o.lng) * KM_PER_DEG_LNG;
  const north = (lat - o.lat) * KM_PER_DEG_LAT;
  const past = Math.max(0, Math.abs(east * o.cos + north * o.sin) - (o.longKm - o.shortKm));
  const over = north * o.cos - east * o.sin;
  return Math.sqrt(past * past + over * over) - o.shortKm;
}

/** Kilometres to the nearest island's edge, below zero on the island. */
function kmToIsland(lat: number, lng: number): number {
  let best = Infinity;
  for (const o of ISLANDS) best = Math.min(best, kmToOneIsland(o, lat, lng));
  return best;
}

/** Two waters that meet are joined by a curve about this wide. */
const JOIN_KM = 0.15;
/** The same for the channel round an island, which meets its harbor at a flatter angle. */
const CHANNEL_JOIN_KM = 0.22;
/** How much nearer the edge of two waters together is than that of the nearer one: only something where they are about as near. */
function joinBite(a: number, b: number, joinKm = JOIN_KM): number {
  const close = Math.max(0, joinKm - Math.abs(a - b));
  return (close * close) / (4 * joinKm);
}

/** Kilometres to a harbor's listed outline, sharp corners and all. From BLEND_KM[1] out it is the same distance kmToHarbor gives. */
export function kmToListedShape(harbor: Harbor, lat: number, lng: number): number {
  let best = Infinity;
  for (let i = 1; i < harbor.line.length; i++) {
    const a = harbor.line[i - 1]!;
    const b = harbor.line[i]!;
    const px = (lng - a.lng) * KM_PER_DEG_LNG;
    const py = (lat - a.lat) * KM_PER_DEG_LAT;
    const dx = (b.lng - a.lng) * KM_PER_DEG_LNG;
    const dy = (b.lat - a.lat) * KM_PER_DEG_LAT;
    const u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const x = px - dx * u;
    const y = py - dy * u;
    best = Math.min(best, Math.sqrt(x * x + y * y) - (a.widthKm + (b.widthKm - a.widthKm) * u) / 2);
  }
  for (const o of ISLANDS) if (o.harbor === harbor.id) {
    const channel = kmToOneIsland(o, lat, lng) - CHANNEL_KM;
    best = Math.min(best, channel) - joinBite(best, channel, CHANNEL_JOIN_KM);
  }
  return best;
}

/** The rounded shape is worked out once on this grid, which the drawn water is cut from too: one shape for all. */
// About 17.5 m a side, in degrees: terrain.ts reads this file while it is still loading, so its scale is not ready here.
const CELL_LAT = 0.0001578;
const CELL_LNG = 0.0001894;
/** Averaging the distance over this many cells each way, three times over, turns each corner into a curve. */
const ROUND_CELLS = 3;
/** The rounded distance hands over to the listed one this far from the edge, on both sides: well short of where the ground starts to rise. */
const BLEND_KM = [0.08, 0.15] as const;

interface WaterField {
  south: number;
  west: number;
  rows: number;
  cols: number;
  /** Kilometres to the edge at each grid point, row by row from the south-west. */
  km: Float64Array;
}

const fields = new Map<Harbor, WaterField>();

function fieldOf(harbor: Harbor): WaterField {
  const made = fields.get(harbor);
  if (made) return made;
  const reachKm = Math.max(...harbor.line.map((p) => p.widthKm)) / 2 + BLEND_KM[1];
  const lats = harbor.line.map((p) => p.lat);
  const lngs = harbor.line.map((p) => p.lng);
  const south = Math.min(...lats) - reachKm / KM_PER_DEG_LAT;
  const west = Math.min(...lngs) - reachKm / KM_PER_DEG_LNG;
  // Even counts, so that the drawn water can go two by two.
  const rows = 2 * Math.ceil((Math.max(...lats) + reachKm / KM_PER_DEG_LAT - south) / CELL_LAT / 2);
  const cols = 2 * Math.ceil((Math.max(...lngs) + reachKm / KM_PER_DEG_LNG - west) / CELL_LNG / 2);
  const wide = cols + 1;
  const listed = new Float64Array((rows + 1) * wide);
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) listed[r * wide + c] = kmToListedShape(harbor, south + r * CELL_LAT, west + c * CELL_LNG);

  let km = listed;
  /** A running average along rows (`step` 1) or columns (`step` wide). */
  const average = (lines: number, lineStep: number, count: number, step: number) => {
    const out = new Float64Array(km.length);
    for (let n = 0; n < lines; n++) {
      const at = (k: number) => n * lineStep + Math.min(count - 1, Math.max(0, k)) * step;
      let sum = 0;
      for (let k = -ROUND_CELLS; k <= ROUND_CELLS; k++) sum += km[at(k)]!;
      for (let k = 0; k < count; k++) {
        out[at(k)] = sum / (2 * ROUND_CELLS + 1);
        sum += km[at(k + ROUND_CELLS + 1)]! - km[at(k - ROUND_CELLS)]!;
      }
    }
    km = out;
  };
  for (let pass = 0; pass < 3; pass++) {
    average(rows + 1, wide, wide, 1);
    average(wide, 1, rows + 1, wide);
  }
  const [near, far] = BLEND_KM;
  km = km.map((v, i) => {
    const t = Math.min(1, Math.max(0, (Math.abs(listed[i]!) - near) / (far - near)));
    return v + (listed[i]! - v) * t * t * (3 - 2 * t);
  });
  const field = { south, west, rows, cols, km };
  fields.set(harbor, field);
  return field;
}

function kmToRounded(harbor: Harbor, lat: number, lng: number): number {
  const f = fieldOf(harbor);
  const v = (lat - f.south) / CELL_LAT;
  const u = (lng - f.west) / CELL_LNG;
  if (!(v >= 0 && u >= 0 && v <= f.rows && u <= f.cols)) return kmToListedShape(harbor, lat, lng);
  const r = Math.min(f.rows - 1, Math.floor(v));
  const c = Math.min(f.cols - 1, Math.floor(u));
  const at = r * (f.cols + 1) + c;
  const low = f.km[at]! + (f.km[at + 1]! - f.km[at]!) * (u - c);
  const up = at + f.cols + 1;
  const high = f.km[up]! + (f.km[up + 1]! - f.km[up]!) * (u - c);
  return low + (high - low) * (v - r);
}

/** Kilometres from a spot to a harbor's or lake's edge, below zero on the water. Islands are not left out here. */
export function kmToHarbor(harbor: Harbor, lat: number, lng: number): number {
  const own = kmToRounded(harbor, lat, lng);
  const other = harbor.meets ? OC_HARBORS.find((h) => h.id === harbor.meets) : undefined;
  if (!other) return own;
  // Both harbors take the same bite out of the corner between them.
  return own - joinBite(own, kmToRounded(other, lat, lng));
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
    const t = Math.min(1, Math.max(0, (kmToListedShape(r.harbor, lat, lng) - FLAT_KM) / EASE_KM));
    out = Math.min(out, HARBOR_GROUND_FT + (groundFt - HARBOR_GROUND_FT) * t * t * (3 - 2 * t));
  }
  return out;
}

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
 * Each stretch of calm water as flat triangles: the grid of its shape, two cells at a time where it is all water, cut along the line where the distance to the edge is zero.
 * `shoreKm` is the distance to the edge of all of them together, for the pale line along the shore.
 */
export function waterShapes(waters: readonly Harbor[], shoreKm: (lat: number, lng: number) => number): HarborShape[] {
  const water: Rgb = { r: 0, g: 0, b: 0 };
  depthColor(35, water);
  return waters.map((harbor, n) => {
    // Where two harbors meet the first one keeps the water, so nothing is drawn twice.
    const edgeKm = (lat: number, lng: number) =>
      Math.max(kmToHarbor(harbor, lat, lng), -kmToIsland(lat, lng), ...waters.slice(0, n).map((h) => -kmToHarbor(h, lat, lng)));
    const { south, west, rows, cols, km: shape } = fieldOf(harbor);
    const wide = cols + 1;
    const km = new Float64Array((rows + 1) * wide);
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        // Clear of the water by more than the join's bite, nothing can be drawn: the grid's own distance will do.
        const own = shape[r * wide + c]!;
        const v = own > JOIN_KM / 2 ? own : edgeKm(south + r * CELL_LAT, west + c * CELL_LNG);
        // An edge that passes this close to a grid point goes through it, so no side of it is a hair long.
        km[r * wide + c] = Math.abs(v) < 0.0003 ? -1e-9 : v;
      }
    }
    /** Is this block of two by two cells all water? */
    const whole = (r: number, c: number) => {
      if (r < 0 || c < 0 || r >= rows || c >= cols) return false;
      for (let i = 0; i <= 2; i++) for (let k = 0; k <= 2; k++) if (km[(r + i) * wide + c + k]! >= 0) return false;
      return true;
    };

    const positions: number[] = [];
    const colors: number[] = [];
    const color: Rgb = { r: 0, g: 0, b: 0 };
    // Each point is shared by about six triangles: work it out once.
    const known = new Map<number, number>();
    const push = (row: number, col: number) => {
      const key = row * 8192 + col;
      const before = known.get(key);
      if (before !== undefined) {
        for (let i = 0; i < 3; i++) positions.push(positions[before * 3 + i]!);
        for (let i = 0; i < 4; i++) colors.push(colors[before * 4 + i]!);
        return;
      }
      known.set(key, positions.length / 3);
      const lat = south + row * CELL_LAT;
      const lng = west + col * CELL_LNG;
      const w = latLngToWorld(lat, lng);
      positions.push(w.x, 0, w.z);
      const coastKm = signedCoastDistanceKm(lat, lng);
      const shore = Math.min(1, Math.max(0, 1 + shoreKm(lat, lng) / EDGE_KM)) * Math.min(1, Math.max(0, coastKm / 0.1));
      Object.assign(color, water);
      mixInto(color, EDGE, shore * 0.85);
      const [near, far] = SEA_FADE_KM;
      colors.push(srgbToLinear(color.r), srgbToLinear(color.g), srgbToLinear(color.b), Math.min(1, Math.max(0, (far + coastKm) / (far - near))));
    };
    const fan = (around: ReadonlyArray<readonly [number, number]>, closed: boolean) => {
      for (let i = 2; i < around.length + (closed ? 1 : 0); i++) {
        for (const [row, col] of [around[0]!, around[i - 1]!, around[i] ?? around[1]!]) push(row, col);
      }
    };
    const cutCell = (r: number, c: number) => {
      const at = r * wide + c;
      // North-west, south-west, south-east, north-east: anticlockwise from above.
      const corners = [[r + 1, c, km[at + wide]!], [r, c, km[at]!], [r, c + 1, km[at + 1]!], [r + 1, c + 1, km[at + wide + 1]!]] as const;
      if (corners.every((k) => k[2] >= 0)) return;
      const cut: Array<[number, number]> = [];
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % 4]!;
        if (a[2] < 0) cut.push([a[0], a[1]]);
        // An edge through the grid point itself has that point already.
        if (a[2] < 0 !== b[2] < 0 && Math.min(a[2], b[2]) < -1e-8) {
          const u = a[2] / (a[2] - b[2]);
          cut.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
        }
      });
      fan(cut, false);
    };
    for (let r = 0; r < rows; r += 2) {
      for (let c = 0; c < cols; c += 2) {
        if (!whole(r, c)) {
          for (const [i, k] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) cutCell(r + i, c + k);
          continue;
        }
        // A side shared with cut cells has a point halfway along it, so no hairline gap can open there.
        const ring: Array<[number, number]> = [[r + 2, c]];
        if (!whole(r, c - 2)) ring.push([r + 1, c]);
        ring.push([r, c]);
        if (!whole(r - 2, c)) ring.push([r, c + 1]);
        ring.push([r, c + 2]);
        if (!whole(r, c + 2)) ring.push([r + 1, c + 2]);
        ring.push([r + 2, c + 2]);
        if (!whole(r + 2, c)) ring.push([r + 2, c + 1]);
        if (ring.length === 4) fan(ring, false);
        else fan([[r + 1, c + 1], ...ring], true);
      }
    }
    return { harbor, positions: Float32Array.from(positions), colors: Float32Array.from(colors) };
  });
}
