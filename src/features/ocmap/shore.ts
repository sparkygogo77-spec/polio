/** How far every grid point is from the shore and from the county line, and the sums that draw both from it. No Three.js. */
import { EXTENDED_COASTLINE, KM_PER_DEG_LAT, KM_PER_DEG_LNG, OC_COASTLINE_POINTS, OC_COUNTY_POLYGON, signedCoastDistanceKm, worldToLatLng } from "./data/terrain.ts";
import type { LatLng, TerrainGrid } from "./types";

/** Distances are exact up to here and stop here: nothing is drawn further from a line than this. */
export const LINE_REACH_KM = 1.6;
/** 3 km straight out to sea from the shore's end `from`, square to its last stretch. */
function outToSea(from: LatLng, before: LatLng, after: LatLng): LatLng {
  const east = (after.lng - before.lng) * KM_PER_DEG_LNG;
  const north = (after.lat - before.lat) * KM_PER_DEG_LAT;
  const k = 3 / Math.hypot(east, north);
  return { lat: from.lat - (east * k) / KM_PER_DEG_LAT, lng: from.lng + (north * k) / KM_PER_DEG_LNG };
}

const SHORE_END = OC_COASTLINE_POINTS.length - 1;
/**
 * The county's border on land, San Mateo Point round to Seal Beach, and a short way out to sea at both ends so the distance never
 * jumps on the beach. The shore itself is left out: it has no county line.
 */
export const COUNTY_LAND_LINE: readonly LatLng[] = [
  outToSea(OC_COASTLINE_POINTS[SHORE_END]!, OC_COASTLINE_POINTS[SHORE_END - 1]!, OC_COASTLINE_POINTS[SHORE_END]!),
  ...OC_COUNTY_POLYGON.slice(SHORE_END),
  outToSea(OC_COASTLINE_POINTS[0]!, OC_COASTLINE_POINTS[0]!, OC_COASTLINE_POINTS[1]!),
];

/** Kilometres from each grid point to a line, LINE_REACH_KM at most. Each stretch only visits the points near it. */
function kmToLine(grid: TerrainGrid, line: readonly LatLng[]): Float32Array {
  const { resX, resZ } = grid;
  const nw = worldToLatLng(-grid.worldWidth / 2, -grid.worldDepth / 2);
  const se = worldToLatLng(grid.worldWidth / 2, grid.worldDepth / 2);
  const cellX = ((se.lng - nw.lng) * KM_PER_DEG_LNG) / (resX - 1);
  const cellZ = ((nw.lat - se.lat) * KM_PER_DEG_LAT) / (resZ - 1);
  const pts = line.map((p) => ({ x: (p.lng - nw.lng) * KM_PER_DEG_LNG, z: (nw.lat - p.lat) * KM_PER_DEG_LAT }));
  const sq = new Float32Array(resX * resZ).fill(LINE_REACH_KM * LINE_REACH_KM);
  for (let s = 1; s < pts.length; s++) {
    const a = pts[s - 1]!;
    const b = pts[s]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = dx * dx + dz * dz || 1;
    const x0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - LINE_REACH_KM) / cellX));
    const x1 = Math.min(resX - 1, Math.floor((Math.max(a.x, b.x) + LINE_REACH_KM) / cellX));
    const z0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - LINE_REACH_KM) / cellZ));
    const z1 = Math.min(resZ - 1, Math.floor((Math.max(a.z, b.z) + LINE_REACH_KM) / cellZ));
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const px = ix * cellX - a.x;
        const pz = iz * cellZ - a.z;
        const u = Math.min(1, Math.max(0, (px * dx + pz * dz) / len));
        const ox = px - dx * u;
        const oz = pz - dz * u;
        const at = iz * resX + ix;
        const d = ox * ox + oz * oz;
        if (d < sq[at]!) sq[at] = d;
      }
    }
  }
  return sq.map(Math.sqrt);
}

/** Which side of the line a-b a point is on: positive on its left, looking from a to b with north up. */
const leftOf = (a: LatLng, b: LatLng, lat: number, lng: number) =>
  (b.lng - a.lng) * KM_PER_DEG_LNG * (lat - a.lat) * KM_PER_DEG_LAT - (b.lat - a.lat) * KM_PER_DEG_LAT * (lng - a.lng) * KM_PER_DEG_LNG;

export interface ShoreDistances {
  /** Above zero on land, below on the sea. */
  coastKm: Float32Array;
  /** Above zero inside the county, and off its shore. */
  countyKm: Float32Array;
}

export function shoreDistances(grid: TerrainGrid): ShoreDistances {
  const coastKm = kmToLine(grid, EXTENDED_COASTLINE);
  const countyKm = kmToLine(grid, COUNTY_LAND_LINE);
  const [south0, south1] = [COUNTY_LAND_LINE[1]!, COUNTY_LAND_LINE[0]!];
  const [north0, north1] = COUNTY_LAND_LINE.slice(-2) as [LatLng, LatLng];
  for (let i = 0; i < coastKm.length; i++) {
    let inside = grid.ocMask[i]! > 0.5;
    if (grid.landMask[i]! < 0.5) {
      coastKm[i] = -coastKm[i]!;
      const at = worldToLatLng(
        ((i % grid.resX) / (grid.resX - 1) - 0.5) * grid.worldWidth,
        (Math.floor(i / grid.resX) / (grid.resZ - 1) - 0.5) * grid.worldDepth,
      );
      // Heading out to sea, the county is on the right of its south border and on the left of its north one.
      inside = leftOf(south0, south1, at.lat, at.lng) < 0 && leftOf(north0, north1, at.lat, at.lng) > 0;
    }
    if (!inside) countyKm[i] = -countyKm[i]!;
  }
  return { coastKm, countyKm };
}

const ramp = (lo: number, hi: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

// SHORE_GLSL is these same sums for the graphics card: change both together.

/**
 * Where the surf is drawn. A bluff's face reaches from the shore to the next grid point out, up to 357 m (a cell's diagonal);
 * a line on that face climbs up and down it like saw teeth. Past its foot the sea bed is smooth, and so is the line, inner edge and all.
 */
export const SURF_AT_KM = -0.42;

/** The land edge of the surf, which is 120 m wide. */
export const SURF_INNER_KM = SURF_AT_KM + 0.06;

/**
 * A creek that ends on the shore line, run on straight out over the drawn sand to the edge of the surf. Any other line comes back
 * as it is.
 */
export function runToSurf(points: readonly LatLng[]): readonly LatLng[] {
  const end = points[points.length - 1]!;
  if (Math.abs(signedCoastDistanceKm(end.lat, end.lng)) > 0.03) return points;
  return [...points, seaward(end, -SURF_INNER_KM)];
}

/** The spot this far straight out to sea: of all ways to go, the one that gets furthest from the shore. */
export function seaward(from: LatLng, km: number): LatLng {
  let best = from;
  let least = Infinity;
  for (let i = 0; i < 72; i++) {
    const at = {
      lat: from.lat + (Math.sin((i * Math.PI) / 36) * km) / KM_PER_DEG_LAT,
      lng: from.lng + (Math.cos((i * Math.PI) / 36) * km) / KM_PER_DEG_LNG,
    };
    const coastKm = signedCoastDistanceKm(at.lat, at.lng);
    if (coastKm >= least) continue;
    least = coastKm;
    best = at;
  }
  return best;
}

/** Sand, 0 to 1: whole from the surf up to the shore, easing off over the first 250 m of land. */
export function sandStrength(coastKm: number): number {
  return ramp(-0.44, -0.4, coastKm) * (1 - ramp(0.08, 0.25, coastKm));
}

/**
 * Even shallow water just past the surf, 0 to 1. The sea bed's points nearest the shore are sand coloured, and would show there as
 * small teeth: a cell reaches 357 m, so their colour is gone by 0.72 km out.
 */
export function shallowStrength(coastKm: number): number {
  return ramp(-0.72, -0.52, coastKm) * (1 - ramp(-0.44, -0.4, coastKm));
}

/** Surf, 0 to 1: 120 m wide, and never under 2 pixels. */
export function surfStrength(coastKm: number, kmPerPx: number): number {
  const px = Math.max(kmPerPx, 0.00001);
  return Math.min(1, Math.max(0, (Math.max(0.06, px) - Math.abs(coastKm - SURF_AT_KM)) / px + 0.5));
}

/** The county line, 0 to 1: 2 pixels wide at any zoom, down to the surf and no further. */
export function countyLineStrength(countyKm: number, coastKm: number, kmPerPx: number): number {
  if (coastKm < SURF_AT_KM) return 0;
  return Math.min(1, Math.max(0, 1.5 - Math.abs(countyKm) / Math.max(kmPerPx, 0.00001)));
}

/** Land outside the county is drawn at half brightness; the sea is not dimmed. */
export function countyDim(countyKm: number, coastKm: number, kmPerPx: number): number {
  if (coastKm < SURF_AT_KM) return 1;
  return 0.5 + 0.5 * Math.min(1, Math.max(0, countyKm / Math.max(kmPerPx, 0.00001) + 0.5));
}

export const SHORE_GLSL = `
float sandStrength(float coastKm) {
  return smoothstep(-0.44, -0.4, coastKm) * (1.0 - smoothstep(0.08, 0.25, coastKm));
}
float shallowStrength(float coastKm) {
  return smoothstep(-0.72, -0.52, coastKm) * (1.0 - smoothstep(-0.44, -0.4, coastKm));
}
float surfStrength(float coastKm, float kmPerPx) {
  float px = max(kmPerPx, 0.00001);
  return min(1.0, max(0.0, (max(0.06, px) - abs(coastKm - (${SURF_AT_KM}))) / px + 0.5));
}
float countyLineStrength(float countyKm, float coastKm, float kmPerPx) {
  if (coastKm < ${SURF_AT_KM}) return 0.0;
  return min(1.0, max(0.0, 1.5 - abs(countyKm) / max(kmPerPx, 0.00001)));
}
float countyDim(float countyKm, float coastKm, float kmPerPx) {
  if (coastKm < ${SURF_AT_KM}) return 1.0;
  return 0.5 + 0.5 * min(1.0, max(0.0, countyKm / max(kmPerPx, 0.00001) + 0.5));
}
`;
