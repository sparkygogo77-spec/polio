import type {
  GeoBounds,
  LatLng,
  MicroclimateZone,
  OcLandmark,
  OcPolylineFeature,
  SourceRef,
  TerrainGrid,
  WorldXZ,
} from "../types.ts";
import { OC_CITIES } from "./cities.ts";
import { OC_ZIPS } from "./zips.ts";
// harbors.ts reads this file too: each only calls the other from inside functions.
import { easeToHarborFt } from "../harbors.ts";
import { levelForLakesFt } from "../lakes.ts";
import { roundedLine, type FlatPoint } from "../lines.ts";

/** Geographic bounding box covering Orange County and immediate coastal/mountain context. */
export const OC_BOUNDS: GeoBounds = {
  minLat: 33.38,
  maxLat: 33.95,
  minLng: -118.12,
  maxLng: -117.41,
};

/** World dimensions in Three.js units matching cos(33.68 deg) * dLng (~65.8 km) vs dLat (~63.4 km). */
export const OC_WORLD_WIDTH = 120;
export const OC_WORLD_DEPTH = 114;

/** Real USGS elevation of Santiago Peak, the highest summit in Orange County. */
const SANTIAGO_PEAK_FT = 5689;

export const KM_PER_DEG_LAT = 110.916;
export const KM_PER_DEG_LNG = 92.42; // cos(33.665 deg) * 111.32

/** Convert geographic lat/lng to Three.js world XZ (North = -Z, South = +Z, West = -X, East = +X). */
export function latLngToWorld(lat: number, lng: number): WorldXZ {
  const u = (lng - OC_BOUNDS.minLng) / (OC_BOUNDS.maxLng - OC_BOUNDS.minLng);
  const v = (OC_BOUNDS.maxLat - lat) / (OC_BOUNDS.maxLat - OC_BOUNDS.minLat);
  return {
    x: (u - 0.5) * OC_WORLD_WIDTH,
    z: (v - 0.5) * OC_WORLD_DEPTH,
  };
}

/** Exact inverse of latLngToWorld. */
export function worldToLatLng(x: number, z: number): LatLng {
  const u = x / OC_WORLD_WIDTH + 0.5;
  const v = z / OC_WORLD_DEPTH + 0.5;
  return {
    lat: OC_BOUNDS.maxLat - v * (OC_BOUNDS.maxLat - OC_BOUNDS.minLat),
    lng: OC_BOUNDS.minLng + u * (OC_BOUNDS.maxLng - OC_BOUNDS.minLng),
  };
}

/** Convert elevation in feet to Three.js Y units with subtle offshore bathymetry below sea level. */
export function elevationFtToWorldY(elevFt: number, verticalExaggeration = 2.6): number {
  if (elevFt >= 0) {
    return (elevFt / SANTIAGO_PEAK_FT) * 8.5 * verticalExaggeration;
  }
  const depthRatio = Math.max(-1, elevFt / 500);
  return depthRatio * 0.45 * Math.min(verticalExaggeration, 3.5);
}

/** The Pacific shore as listed, ordered strictly West-to-East (NW-to-SE). Nothing is drawn from these: the map uses the rounded line below. */
export const OC_SHORE_SOURCE_POINTS: readonly LatLng[] = [
  { lat: 33.742, lng: -118.113 }, // Seal Beach / San Gabriel River mouth
  { lat: 33.729, lng: -118.089 }, // Surfside
  { lat: 33.719, lng: -118.074 }, // Sunset Beach
  { lat: 33.704, lng: -118.057 }, // Bolsa Chica State Beach
  { lat: 33.681, lng: -118.032 }, // Huntington Cliffs / Dog Beach
  { lat: 33.655, lng: -118.005 }, // Huntington Beach Pier
  { lat: 33.631, lng: -117.959 }, // Santa Ana River mouth
  { lat: 33.610, lng: -117.932 }, // West Newport
  { lat: 33.605, lng: -117.921 }, // Newport Pier
  { lat: 33.597, lng: -117.901 }, // Balboa Pier
  { lat: 33.593, lng: -117.880 }, // Newport Beach Peninsula tip (The Wedge)
  { lat: 33.591, lng: -117.868 }, // Corona del Mar / Buck Gully
  { lat: 33.574, lng: -117.840 }, // Crystal Cove State Park
  { lat: 33.556, lng: -117.816 }, // Crescent Bay / Shaw's Cove
  { lat: 33.542, lng: -117.785 }, // Laguna Beach Main Beach
  { lat: 33.527, lng: -117.768 }, // Victoria Beach
  { lat: 33.510, lng: -117.752 }, // Aliso Beach
  { lat: 33.494, lng: -117.737 }, // Salt Creek Beach
  { lat: 33.479, lng: -117.723 }, // Monarch Beach
  { lat: 33.458, lng: -117.714 }, // Dana Point Headlands
  { lat: 33.462, lng: -117.686 }, // Doheny State Beach
  { lat: 33.449, lng: -117.665 }, // Capistrano Beach
  { lat: 33.434, lng: -117.643 }, // Poche / North Beach
  { lat: 33.419, lng: -117.622 }, // San Clemente Pier
  { lat: 33.399, lng: -117.604 }, // Trestles / Cottons Point
  { lat: 33.386, lng: -117.594 }, // San Mateo Point (San Diego County line)
];

/** Furthest the rounded shore may leave a listed corner. Dana Point's two are so sharp that they need more. */
export const SHORE_SHIFT_KM = 0.06;
export const DANA_SHIFT_KM = 0.147;
const DANA_CORNERS_LNG: readonly number[] = [-117.714, -117.686];

/** Past the county's two ends the shore runs straight on for this long before it turns, so the ends themselves are not corners. */
const END_STRAIGHT_KM = 0.2;

function straightOn(end: LatLng, before: LatLng): LatLng {
  const k = END_STRAIGHT_KM / Math.hypot((end.lng - before.lng) * KM_PER_DEG_LNG, (end.lat - before.lat) * KM_PER_DEG_LAT);
  return { lat: end.lat + (end.lat - before.lat) * k, lng: end.lng + (end.lng - before.lng) * k };
}

function roundShore(points: readonly LatLng[]): LatLng[] {
  const listed = new Map<FlatPoint, LatLng>(points.map((p) => [{ x: p.lng * KM_PER_DEG_LNG, z: p.lat * KM_PER_DEG_LAT }, p]));
  const line = roundedLine([...listed.keys()], {
    step: Infinity,
    reach: Infinity,
    maxShift: (corner) => (DANA_CORNERS_LNG.includes(listed.get(corner)!.lng) ? DANA_SHIFT_KM : SHORE_SHIFT_KM),
  });
  return line.map((p) => listed.get(p) ?? { lat: p.z / KM_PER_DEG_LAT, lng: p.x / KM_PER_DEG_LNG });
}

const SHORE_FIRST = OC_SHORE_SOURCE_POINTS[0]!;
const SHORE_LAST = OC_SHORE_SOURCE_POINTS[OC_SHORE_SOURCE_POINTS.length - 1]!;

/** The shore as drawn, run on past both ends of the county to the edges of the map. Longitude always rises along it. */
export const EXTENDED_COASTLINE: LatLng[] = roundShore([
  { lat: 33.758, lng: -118.175 },
  straightOn(SHORE_FIRST, OC_SHORE_SOURCE_POINTS[1]!),
  ...OC_SHORE_SOURCE_POINTS,
  straightOn(SHORE_LAST, OC_SHORE_SOURCE_POINTS[OC_SHORE_SOURCE_POINTS.length - 2]!),
  { lat: 33.338, lng: -117.528 },
]);

/** The county's own part of that same line. */
export const OC_COASTLINE_POINTS: LatLng[] = EXTENDED_COASTLINE.slice(
  EXTENDED_COASTLINE.indexOf(SHORE_FIRST),
  EXTENDED_COASTLINE.indexOf(SHORE_LAST) + 1,
);

/** The spot on the drawn shore nearest to a listed one: creeks end here, at the water. */
function onShore(lat: number, lng: number): LatLng {
  let best: LatLng = { lat, lng };
  let least = Infinity;
  for (let i = 1; i < OC_COASTLINE_POINTS.length; i++) {
    const a = OC_COASTLINE_POINTS[i - 1]!;
    const b = OC_COASTLINE_POINTS[i]!;
    const dx = (b.lng - a.lng) * KM_PER_DEG_LNG;
    const dy = (b.lat - a.lat) * KM_PER_DEG_LAT;
    const px = (lng - a.lng) * KM_PER_DEG_LNG;
    const py = (lat - a.lat) * KM_PER_DEG_LAT;
    const u = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const far = Math.hypot(px - dx * u, py - dy * u);
    if (far >= least) continue;
    least = far;
    best = { lat: a.lat + (b.lat - a.lat) * u, lng: a.lng + (b.lng - a.lng) * u };
  }
  return best;
}

/** Closed polygon tracing Orange County's real political & watershed boundary. */
export const OC_COUNTY_POLYGON: LatLng[] = [
  // Pacific shoreline (NW -> SE)
  ...OC_COASTLINE_POINTS,
  // Camp Pendleton / San Diego County SE border (SW -> NE)
  { lat: 33.409, lng: -117.561 },
  { lat: 33.443, lng: -117.516 },
  { lat: 33.469, lng: -117.468 },
  { lat: 33.498, lng: -117.424 }, // Tri-point OC / Riverside / San Diego
  // Santa Ana Mountains crest (Riverside County E border, S -> N)
  { lat: 33.545, lng: -117.432 },
  { lat: 33.595, lng: -117.436 },
  { lat: 33.635, lng: -117.442 },
  { lat: 33.6667, lng: -117.4608 }, // Los Pinos Peak
  { lat: 33.6817, lng: -117.515 }, // Trabuco Peak
  { lat: 33.7106, lng: -117.5342 }, // Santiago Peak
  { lat: 33.7267, lng: -117.5478 }, // Modjeska Peak
  { lat: 33.760, lng: -117.575 },
  { lat: 33.7908, lng: -117.6003 }, // Pleasants Peak
  { lat: 33.822, lng: -117.630 },
  { lat: 33.8453, lng: -117.6561 }, // Sierra Peak
  { lat: 33.876, lng: -117.674 }, // Santa Ana Canyon / Prado / Riverside-SB line
  // Puente / Chino Hills (San Bernardino County NE border)
  { lat: 33.896, lng: -117.680 },
  { lat: 33.914, lng: -117.716 },
  { lat: 33.930, lng: -117.748 },
  { lat: 33.944, lng: -117.792 },
  // LA County N border (Brea / La Habra)
  { lat: 33.947, lng: -117.855 },
  { lat: 33.947, lng: -117.925 },
  { lat: 33.946, lng: -117.972 }, // La Habra NW corner
  { lat: 33.924, lng: -117.988 },
  { lat: 33.902, lng: -118.012 }, // Fullerton / Buena Park
  // LA County NW border along Coyote Creek / San Gabriel River
  { lat: 33.874, lng: -118.034 }, // Buena Park / La Palma
  { lat: 33.848, lng: -118.047 }, // La Palma / Cerritos
  { lat: 33.816, lng: -118.055 }, // Cypress
  { lat: 33.798, lng: -118.081 }, // Los Alamitos
  { lat: 33.777, lng: -118.096 }, // Rossmoor / Seal Beach
  { lat: 33.758, lng: -118.109 },
  { lat: 33.742, lng: -118.113 }, // Close loop at Seal Beach
];

/** Compute interpolated coastline latitude for a given longitude. */
function coastlineLatAtLng(lng: number): number {
  const pts = EXTENDED_COASTLINE;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return 33.5;
  if (lng <= first.lng) return first.lat;
  if (lng >= last.lng) return last.lat;

  // Longitude rises along the line, so halve the search each time.
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid]!.lng <= lng) lo = mid;
    else hi = mid;
  }
  const a = pts[lo]!;
  const b = pts[hi]!;
  const span = b.lng - a.lng;
  return span > 1e-9 ? a.lat + ((b.lat - a.lat) * (lng - a.lng)) / span : a.lat;
}

/** Minimum unsigned distance in km from (lat, lng) to a polyline in local tangent plane. */
function distanceKmToPolyline(lat: number, lng: number, pts: LatLng[]): number {
  let minSq = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b) continue;
    const ax = (a.lng - lng) * KM_PER_DEG_LNG;
    const ay = (a.lat - lat) * KM_PER_DEG_LAT;
    const bx = (b.lng - lng) * KM_PER_DEG_LNG;
    const by = (b.lat - lat) * KM_PER_DEG_LAT;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = -(ax * dx + ay * dy) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const dSq = cx * cx + cy * cy;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** Stretches of shore kept together, with the box round them: a box further off than the best stretch so far is skipped whole. */
const SHORE_PIECE = 8;
const shorePieces = Array.from({ length: Math.ceil((EXTENDED_COASTLINE.length - 1) / SHORE_PIECE) }, (_, n) => {
  const line = EXTENDED_COASTLINE.slice(n * SHORE_PIECE, (n + 1) * SHORE_PIECE + 1);
  const lats = line.map((p) => p.lat);
  const lngs = line.map((p) => p.lng);
  return { line, south: Math.min(...lats), north: Math.max(...lats), west: Math.min(...lngs), east: Math.max(...lngs) };
});

/** Kilometres to the shore, exact however far away. */
function kmToShore(lat: number, lng: number): number {
  const kmToBox = (p: (typeof shorePieces)[number]) => {
    const x = Math.max(p.west - lng, lng - p.east, 0) * KM_PER_DEG_LNG;
    const y = Math.max(p.south - lat, lat - p.north, 0) * KM_PER_DEG_LAT;
    return Math.sqrt(x * x + y * y);
  };
  let first = shorePieces[0]!;
  let nearest = Infinity;
  for (const p of shorePieces) {
    const km = kmToBox(p);
    if (km >= nearest) continue;
    nearest = km;
    first = p;
  }
  let best = distanceKmToPolyline(lat, lng, first.line);
  for (const p of shorePieces) if (p !== first && kmToBox(p) < best) best = Math.min(best, distanceKmToPolyline(lat, lng, p.line));
  return best;
}

/** True if point lies southwest of the interpolated Orange County coastline curve (Pacific Ocean). */
export function isOcean(lat: number, lng: number): boolean {
  return lat < coastlineLatAtLng(lng);
}

/** Signed distance in km to coastline: positive on land, negative over the Pacific Ocean. */
export function signedCoastDistanceKm(lat: number, lng: number): number {
  const dist = kmToShore(lat, lng);
  return isOcean(lat, lng) ? -dist : dist;
}

/** Ray-casting point-in-polygon check for Orange County boundary (excluding Pacific Ocean). */
export function isInsideOrangeCounty(lat: number, lng: number): boolean {
  if (isOcean(lat, lng)) return false;
  const poly = OC_COUNTY_POLYGON;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if (!pi || !pj) continue;
    const intersects =
      pi.lat > lat !== pj.lat > lat &&
      lng < ((pj.lng - pi.lng) * (lat - pi.lat)) / (pj.lat - pi.lat + 1e-12) + pi.lng;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Classify microclimate zone from geography and sampled elevation. */
export function classifyMicroclimate(
  lat: number,
  lng: number,
  elevFt: number,
): MicroclimateZone {
  if (elevFt >= 1800 || (lng > -117.64 && lat > 33.62 && elevFt >= 1200)) {
    return "santa_ana_mountains";
  }
  const coastKm = signedCoastDistanceKm(lat, lng);
  if (coastKm <= 5.5) {
    return "coast";
  }
  if (lat >= 33.865 && lng >= -117.98 && elevFt >= 250) {
    return "north_hills";
  }
  if (lat < 33.635 && (lng >= -117.79 || elevFt >= 320)) {
    return "south_foothills";
  }
  if (lat < 33.54 && lng >= -117.76) {
    return "south_foothills";
  }
  return "inland_basin";
}

// ---------------------------------------------------------------------------
// Deterministic pseudo-noise / fBm (100% pure, zero Math.random())
// ---------------------------------------------------------------------------

function hash2D(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fz;
}

function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(x * freq, z * freq) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return norm > 0 ? sum / norm : 0;
}

/** Anisotropic rotated Gaussian massif helper in km coordinates. */
function massif(
  lat: number,
  lng: number,
  cLat: number,
  cLng: number,
  heightFt: number,
  sigmaAlongKm: number,
  sigmaAcrossKm: number,
  angleDeg = -40,
): number {
  const dx = (lng - cLng) * KM_PER_DEG_LNG;
  const dy = (lat - cLat) * KM_PER_DEG_LAT;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const u = dx * cos + dy * sin;
  const v = -dx * sin + dy * cos;
  const d2 = (u * u) / (sigmaAlongKm * sigmaAlongKm) + (v * v) / (sigmaAcrossKm * sigmaAcrossKm);
  if (d2 > 14) return 0;
  return heightFt * Math.exp(-d2);
}

/** Smooth polyline ridge contribution (height in ft, width sigma in km). */
interface RidgePoint {
  lat: number;
  lng: number;
  elevFt: number;
}

function sampleRidgeFt(lat: number, lng: number, pts: RidgePoint[], sigmaKm: number): number {
  let best = 0;
  const inv2Sigma2 = 1 / (sigmaKm * sigmaKm);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b) continue;
    const ax = (a.lng - lng) * KM_PER_DEG_LNG;
    const ay = (a.lat - lat) * KM_PER_DEG_LAT;
    const bx = (b.lng - lng) * KM_PER_DEG_LNG;
    const by = (b.lat - lat) * KM_PER_DEG_LAT;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = -(ax * dx + ay * dy) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const dSq = cx * cx + cy * cy;
    if (dSq > sigmaKm * sigmaKm * 12) continue;
    const h = a.elevFt + (b.elevFt - a.elevFt) * t;
    const contribution = h * Math.exp(-dSq * inv2Sigma2);
    if (contribution > best) best = contribution;
  }
  return best;
}

/** Main Santa Ana Mountains crest spine from Santa Ana Canyon SE to San Mateo Canyon. */
const SANTA_ANA_CREST: RidgePoint[] = [
  { lat: 33.862, lng: -117.684, elevFt: 1650 }, // Gypsum / Coal Canyon shoulder
  { lat: 33.8453, lng: -117.6561, elevFt: 2920 }, // Sierra Peak shoulder
  { lat: 33.822, lng: -117.630, elevFt: 3350 },
  { lat: 33.7908, lng: -117.6003, elevFt: 3820 }, // Pleasants Peak shoulder
  { lat: 33.760, lng: -117.575, elevFt: 4250 },
  { lat: 33.7267, lng: -117.5478, elevFt: 5250 }, // Modjeska Peak
  { lat: 33.7106, lng: -117.5342, elevFt: 5480 }, // Santiago Peak
  { lat: 33.6817, lng: -117.515, elevFt: 4460 }, // Trabuco Peak
  { lat: 33.6667, lng: -117.4608, elevFt: 4320 }, // Los Pinos Peak
  { lat: 33.620, lng: -117.442, elevFt: 3350 }, // Sitton Peak / Ortega area
  { lat: 33.575, lng: -117.438, elevFt: 2680 },
  { lat: 33.520, lng: -117.428, elevFt: 2350 }, // Elsinore / San Mateo ridge
  { lat: 33.475, lng: -117.415, elevFt: 2250 },
];

/** Lower western foothill spine (Loma Ridge -> Santiago Hills -> Coto de Caza). */
const WESTERN_FOOTHILL_SPINE: RidgePoint[] = [
  { lat: 33.818, lng: -117.716, elevFt: 1120 }, // Peralta / Weir Canyon hills
  { lat: 33.776, lng: -117.728, elevFt: 980 }, // Irvine Regional / Loma Ridge N
  { lat: 33.732, lng: -117.712, elevFt: 1160 }, // Loma Ridge
  { lat: 33.688, lng: -117.668, elevFt: 1080 }, // Whiting Ranch / Foothill Ranch
  { lat: 33.642, lng: -117.612, elevFt: 1180 }, // Coto de Caza / Bell Canyon ridges
  { lat: 33.588, lng: -117.558, elevFt: 1220 }, // Caspers Wilderness hills
  { lat: 33.515, lng: -117.530, elevFt: 1050 }, // Rancho Mission Viejo ridges
  { lat: 33.462, lng: -117.552, elevFt: 760 }, // San Clemente backcountry
];

/** Puente / Chino Hills northern ridge above Brea, Yorba Linda, and La Habra Heights. */
const NORTH_HILLS_SPINE: RidgePoint[] = [
  { lat: 33.946, lng: -117.955, elevFt: 520 }, // La Habra north hills
  { lat: 33.942, lng: -117.895, elevFt: 820 }, // Puente Hills above Brea
  { lat: 33.930, lng: -117.822, elevFt: 1180 }, // Chino Hills W (Tonner / Carbon Canyon)
  { lat: 33.922, lng: -117.772, elevFt: 1260 }, // Chino Hills State Park high ridge
  { lat: 33.914, lng: -117.728, elevFt: 1160 }, // San Juan Hill / Yorba Linda ridge
  { lat: 33.902, lng: -117.684, elevFt: 920 }, // Above Prado Dam
];

/** San Joaquin Hills coastal ridge from Corona del Mar SE to Aliso Viejo / Laguna Niguel. */
const SAN_JOAQUIN_SPINE: RidgePoint[] = [
  { lat: 33.620, lng: -117.848, elevFt: 480 },
  { lat: 33.6064, lng: -117.8075, elevFt: 1080 }, // Signal Peak
  { lat: 33.580, lng: -117.798, elevFt: 860 }, // Laguna Coast ridge
  { lat: 33.555, lng: -117.775, elevFt: 720 }, // Top of the World / Aliso ridge
  { lat: 33.526, lng: -117.742, elevFt: 580 }, // Laguna Beach southern hills
  { lat: 33.495, lng: -117.716, elevFt: 490 }, // Niguel Hill / Monarch ridge
];

/** Canyon incision polylines (each carves a smooth valley down through ridges). */
const CANYON_CUTS: Array<{ pts: LatLng[]; widthKm: number; depthFrac: number; maxCutFt: number }> = [
  // Santa Ana Canyon (separates Chino Hills from Santa Ana Mountains along SR-91)
  {
    pts: [
      { lat: 33.872, lng: -117.658 },
      { lat: 33.870, lng: -117.705 },
      { lat: 33.863, lng: -117.752 },
      { lat: 33.854, lng: -117.795 },
    ],
    widthKm: 1.9,
    depthFrac: 0.72,
    maxCutFt: 1050,
  },
  // Silverado Canyon
  {
    pts: [
      { lat: 33.748, lng: -117.575 },
      { lat: 33.746, lng: -117.618 },
      { lat: 33.748, lng: -117.658 },
      { lat: 33.752, lng: -117.694 },
    ],
    widthKm: 1.25,
    depthFrac: 0.42,
    maxCutFt: 1450,
  },
  // Modjeska Canyon
  {
    pts: [
      { lat: 33.719, lng: -117.565 },
      { lat: 33.712, lng: -117.605 },
      { lat: 33.718, lng: -117.648 },
    ],
    widthKm: 1.05,
    depthFrac: 0.36,
    maxCutFt: 1150,
  },
  // Trabuco Canyon
  {
    pts: [
      { lat: 33.679, lng: -117.542 },
      { lat: 33.672, lng: -117.588 },
      { lat: 33.661, lng: -117.630 },
      { lat: 33.635, lng: -117.668 },
    ],
    widthKm: 1.3,
    depthFrac: 0.4,
    maxCutFt: 1200,
  },
  // Santiago Canyon
  {
    pts: [
      { lat: 33.778, lng: -117.734 },
      { lat: 33.758, lng: -117.698 },
      { lat: 33.726, lng: -117.656 },
      { lat: 33.688, lng: -117.624 },
    ],
    widthKm: 1.35,
    depthFrac: 0.38,
    maxCutFt: 720,
  },
  // Laguna Canyon (cuts cleanly through San Joaquin Hills to Main Beach)
  {
    pts: [
      { lat: 33.628, lng: -117.742 },
      { lat: 33.596, lng: -117.758 },
      { lat: 33.568, lng: -117.772 },
      { lat: 33.543, lng: -117.784 },
    ],
    widthKm: 0.95,
    depthFrac: 0.62,
    maxCutFt: 560,
  },
  // San Juan Creek / Ortega Highway pass
  {
    pts: [
      { lat: 33.594, lng: -117.456 },
      { lat: 33.566, lng: -117.520 },
      { lat: 33.524, lng: -117.590 },
      { lat: 33.495, lng: -117.648 },
      { lat: 33.462, lng: -117.684 },
    ],
    widthKm: 1.65,
    depthFrac: 0.56,
    maxCutFt: 1180,
  },
  // Aliso Creek valley
  {
    pts: [
      { lat: 33.588, lng: -117.700 },
      { lat: 33.550, lng: -117.718 },
      { lat: 33.522, lng: -117.735 },
      onShore(33.510, -117.752),
    ],
    widthKm: 0.95,
    depthFrac: 0.48,
    maxCutFt: 420,
  },
];

/** Exact USGS target calibrations applied softly at each summit after canyon & fBm evaluation. */
const PEAK_CALIBRATIONS: Array<{
  lat: number;
  lng: number;
  targetFt: number;
  sigmaKm: number;
}> = [
  { lat: 33.7106, lng: -117.5342, targetFt: 5689, sigmaKm: 1.15 }, // Santiago Peak
  { lat: 33.7267, lng: -117.5478, targetFt: 5496, sigmaKm: 1.05 }, // Modjeska Peak
  { lat: 33.6817, lng: -117.515, targetFt: 4604, sigmaKm: 1.1 }, // Trabuco Peak
  { lat: 33.6667, lng: -117.4608, targetFt: 4510, sigmaKm: 1.15 }, // Los Pinos Peak
  { lat: 33.7908, lng: -117.6003, targetFt: 4007, sigmaKm: 1.25 }, // Pleasants Peak
  { lat: 33.8453, lng: -117.6561, targetFt: 3045, sigmaKm: 1.25 }, // Sierra Peak
  { lat: 33.6064, lng: -117.8075, targetFt: 1164, sigmaKm: 1.0 }, // Signal Peak
  { lat: 33.462, lng: -117.709, targetFt: 242, sigmaKm: 0.75 }, // Dana Point Headlands
];

/** Evaluate base uncalibrated land elevation in feet (for interior land points). */
function evaluateRawLandElevationFt(lat: number, lng: number, coastKm: number): number {
  // 1. Alluvial coastal plain rising very gently inland toward Santa Ana River canyon apron
  const inlandGrad = clamp(coastKm / 26, 0, 1);
  let elev = 12 + inlandGrad * 145;

  // Subtle rise in N Anaheim/Fullerton/Yorba Linda toward Santa Ana Canyon mouth
  elev += massif(lat, lng, 33.855, -117.845, 72, 10.5, 6.2, -12);
  elev += massif(lat, lng, 33.865, -117.775, 115, 8.5, 6.0, -15);
  // Broad gentle Irvine / Tustin alluvial fan
  elev += massif(lat, lng, 33.715, -117.785, 65, 9.0, 5.5, -35);

  // Coastal mesas and headlands
  elev += massif(lat, lng, 33.675, -118.015, 22, 3.0, 1.4, -40); // Huntington Cliffs / Mesa
  elev += massif(lat, lng, 33.635, -117.928, 62, 3.8, 2.2, -30); // Costa Mesa / Newport Mesa
  elev += massif(lat, lng, 33.596, -117.868, 72, 2.2, 1.3, -38); // Corona del Mar bluffs
  elev += massif(lat, lng, 33.462, -117.709, 255, 2.2, 1.4, -25); // Dana Point Headlands
  elev += massif(lat, lng, 33.434, -117.612, 360, 4.5, 2.4, -35); // San Clemente coastal hills

  // Coastal wetland depressions (Bolsa Chica + Upper Newport Bay Back Bay)
  elev -= massif(lat, lng, 33.700, -118.044, 18, 1.9, 1.1, -40);

  // 2. Major mountain & hill systems
  const santaAnaMain = sampleRidgeFt(lat, lng, SANTA_ANA_CREST, 5.6);
  const santaAnaApron = sampleRidgeFt(lat, lng, SANTA_ANA_CREST, 9.2) * 0.28;
  const westernFoothills = sampleRidgeFt(lat, lng, WESTERN_FOOTHILL_SPINE, 4.1);
  const northHills = sampleRidgeFt(lat, lng, NORTH_HILLS_SPINE, 3.3);
  const coyoteHills = massif(lat, lng, 33.898, -117.930, 310, 3.4, 1.4, -10);
  const sanJoaquin = sampleRidgeFt(lat, lng, SAN_JOAQUIN_SPINE, 3.0);

  // Keep mountain front from spilling into flat Santa Ana / Anaheim / Garden Grove basin
  const mountainMass =
    Math.max(
      santaAnaMain,
      santaAnaApron,
      westernFoothills,
      northHills,
      sanJoaquin,
      coyoteHills,
    ) +
    Math.min(westernFoothills, santaAnaMain) * 0.16;

  // Combine plain and mountains smoothly (avoid additive double-inflation in the flat basin)
  elev = Math.max(elev, mountainMass + elev * 0.12);

  // Carve Upper Newport Bay (Back Bay) tidal estuary between Newport Mesa and San Joaquin Hills
  const backBay = massif(lat, lng, 33.635, -117.889, 1.0, 2.3, 0.95, 18);
  elev = elev * (1 - 0.88 * backBay) + 8 * (0.88 * backBay);

  // Subtle south OC rolling hills (Mission Viejo / Lake Forest / Rancho Santa Margarita)
  elev += massif(lat, lng, 33.595, -117.655, 240, 6.2, 4.2, -35);
  elev += massif(lat, lng, 33.535, -117.645, 260, 5.8, 3.8, -32);

  // 3. Carve real canyon incisions
  for (const canyon of CANYON_CUTS) {
    const dKm = distanceKmToPolyline(lat, lng, canyon.pts);
    if (dKm < canyon.widthKm * 2.6) {
      const weight = Math.exp(-(dKm * dKm) / (canyon.widthKm * canyon.widthKm));
      const cut = Math.min(canyon.maxCutFt, Math.max(0, elev - 40) * canyon.depthFrac) * weight;
      elev -= cut;
    }
  }

  // 4. Deterministic multi-octave fBm micro-relief (low on flat basin, richer on hills/peaks)
  const reliefScale = clamp((elev - 120) / 1400, 0.04, 1.0);
  const ridgeNoise = fbm2D(lng * 19.5 + 11.3, lat * 23.4 - 4.7, 4);
  const fineNoise = fbm2D(lng * 52.0 - 3.1, lat * 61.5 + 8.9, 3);
  elev += ridgeNoise * (260 * reliefScale + 14) + fineNoise * (85 * reliefScale + 4);

  // Keep coastal flat beaches low right at the water's edge (while preserving Laguna/Dana Point/SC bluffs)
  if (coastKm < 1.35) {
    const bluffAllow = lng > -117.875 ? 1.0 : 0.25;
    const beachFactor = smoothstep(clamp(coastKm / 1.35, 0, 1));
    if (lng <= -117.875) {
      const maxEdgeFt = 18 + 40 * beachFactor;
      if (elev > maxEdgeFt) {
        elev = maxEdgeFt + (elev - maxEdgeFt) * beachFactor;
      }
      // Seal Beach / HB flat barrier coast stays gently above sea level (~10-20 ft)
      elev = Math.max(10, elev * (0.62 + 0.38 * beachFactor));
    } else {
      // South OC rocky coastline keeps headlands & bluffs crisp right above the surf
      const headlandWeight = massif(lat, lng, 33.462, -117.709, 1.0, 1.5, 0.9, -25);
      const minScale = 0.28 + 0.68 * Math.max(headlandWeight, bluffAllow * 0.25);
      elev = elev * (minScale + (1 - minScale) * beachFactor);
    }
  }

  return Math.max(4, elev);
}

/** How far each summit's raw height is from its real one. Worked out once, on first use. */
let peakDeltasFt: number[] | null = null;

function getPeakDeltasFt(): number[] {
  peakDeltasFt ??= PEAK_CALIBRATIONS.map((peak) => {
    const coastKm = Math.max(0.1, signedCoastDistanceKm(peak.lat, peak.lng));
    return peak.targetFt - evaluateRawLandElevationFt(peak.lat, peak.lng, coastKm);
  });
  return peakDeltasFt;
}

/** The land's shape before it is fitted to the listed heights: ridges, canyons, texture and the exact summits. */
export function shapedLandElevationFt(lat: number, lng: number, coastKm: number): number {
  let elev = evaluateRawLandElevationFt(lat, lng, coastKm);

  // Small-radius summit calibrations so every major named peak matches real USGS elevation
  const deltas = getPeakDeltasFt();
  for (let i = 0; i < PEAK_CALIBRATIONS.length; i++) {
    const peak = PEAK_CALIBRATIONS[i]!;
    const dx = (lng - peak.lng) * KM_PER_DEG_LNG;
    const dy = (lat - peak.lat) * KM_PER_DEG_LAT;
    const d2 = (dx * dx + dy * dy) / (peak.sigmaKm * peak.sigmaKm);
    if (d2 > 12) continue;
    elev += deltas[i]! * Math.exp(-d2);
  }

  return Math.max(2, elev);
}

// ---------------------------------------------------------------------------
// Fitting the land to the heights the page lists for its cities, ZIPs and places
// ---------------------------------------------------------------------------

/** How far one listed height pulls the ground around it. */
const FIT_SIGMA_KM = 1.5;
/** Past this a listed height moves the ground by well under a foot. */
const FIT_REACH_KM = 4.5;
/** Keeps a lone listed height from pulling at full strength far away. */
const FIT_DAMPING = 0.08;
/** The fit fades to nothing over this last stretch before the water. */
const FIT_SHORE_KM = 0.6;
const FIT_CELL_KM = 1.5;
/** Summits this tall keep their own height: the fit fades out around them. */
const FIT_PEAK_MIN_FT = 1000;
const FIT_PEAK_SIGMA_KM = 2.5;

/** For each lookup cell, x km, y km and miss in feet of every listed height that can reach it. */
let heightFit: Float64Array[] | null = null;

const kmEast = (lng: number) => (lng - OC_BOUNDS.minLng) * KM_PER_DEG_LNG;
const kmNorth = (lat: number) => (lat - OC_BOUNDS.minLat) * KM_PER_DEG_LAT;

const FIT_COLS = Math.ceil(kmEast(OC_BOUNDS.maxLng) / FIT_CELL_KM);
const FIT_ROWS = Math.ceil(kmNorth(OC_BOUNDS.maxLat) / FIT_CELL_KM);

/** The lookup cell a spot is in. Spots off the map use the nearest edge cell. */
function fitCell(x: number, y: number): number {
  const col = clamp(Math.floor(x / FIT_CELL_KM), 0, FIT_COLS - 1);
  const row = clamp(Math.floor(y / FIT_CELL_KM), 0, FIT_ROWS - 1);
  return row * FIT_COLS + col;
}

/** Distance from a spot to the nearest edge of a lookup cell; 0 inside it. */
function kmToFitCell(cell: number, x: number, y: number): number {
  const left = (cell % FIT_COLS) * FIT_CELL_KM;
  const bottom = Math.floor(cell / FIT_COLS) * FIT_CELL_KM;
  return Math.hypot(x - clamp(x, left, left + FIT_CELL_KM), y - clamp(y, bottom, bottom + FIT_CELL_KM));
}

function getHeightFit(): Float64Array[] {
  if (heightFit) return heightFit;
  const refs: Array<[number, number, number]> = [];
  const listed = [...OC_CITIES, ...OC_ZIPS, ...OC_LANDMARKS.filter((l) => l.kind !== "peak")];
  for (const p of listed) {
    const coastKm = signedCoastDistanceKm(p.lat, p.lng);
    if (coastKm <= 0) continue;
    refs.push([kmEast(p.lng), kmNorth(p.lat), p.elevationFt - shapedLandElevationFt(p.lat, p.lng, coastKm)]);
  }
  heightFit = Array.from({ length: FIT_COLS * FIT_ROWS }, (_, cell) =>
    Float64Array.from(refs.filter(([x, y]) => kmToFitCell(cell, x, y) < FIT_REACH_KM).flat()),
  );
  return heightFit;
}

/** Feet to add at a spot so the ground agrees with the listed heights around it. */
function heightFitFt(lat: number, lng: number, coastKm: number): number {
  const x = kmEast(lng);
  const y = kmNorth(lat);
  const near = getHeightFit()[fitCell(x, y)]!;
  let sum = 0;
  let weights = FIT_DAMPING;
  for (let i = 0; i < near.length; i += 3) {
    const dx = near[i]! - x;
    const dy = near[i + 1]! - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > FIT_REACH_KM * FIT_REACH_KM) continue;
    const w = Math.exp(-d2 / (FIT_SIGMA_KM * FIT_SIGMA_KM));
    sum += w * near[i + 2]!;
    weights += w;
  }
  if (sum === 0) return 0;

  let fit = (sum / weights) * smoothstep(clamp(coastKm / FIT_SHORE_KM, 0, 1));
  for (const peak of PEAK_CALIBRATIONS) {
    if (peak.targetFt < FIT_PEAK_MIN_FT) continue;
    const dx = (lng - peak.lng) * KM_PER_DEG_LNG;
    const dy = (lat - peak.lat) * KM_PER_DEG_LAT;
    const d2 = (dx * dx + dy * dy) / (FIT_PEAK_SIGMA_KM * FIT_PEAK_SIGMA_KM);
    if (d2 < 9) fit *= 1 - Math.exp(-d2);
  }
  return fit;
}

function fittedLandElevationFt(lat: number, lng: number, coastKm: number): number {
  return Math.max(2, shapedLandElevationFt(lat, lng, coastKm) + heightFitFt(lat, lng, coastKm));
}

// ---------------------------------------------------------------------------
// Creek beds that only ever run downhill
// ---------------------------------------------------------------------------

const CREEK_STEP_KM = 0.2;
/** Half the width of the bed itself: grid cells are 240 m wide, so a narrower bed would fall between them. */
const CREEK_BED_KM = 0.26;
/** Bank width on each side: a shallow cut gets the first figure, and deeper cuts widen into a valley. */
const CREEK_BANK_KM = 0.8;
const CREEK_BANK_KM_PER_FT = 1 / 130;
const CREEK_BANK_MAX_KM = 3.2;
const CREEK_MIN_FT = 2;
/** No creek cuts this close to a named summit; the cut eases in over the next stretch. */
const CREEK_PEAK_KM = 1.5;
const CREEK_PEAK_EASE_KM = 0.5;

/** One creek line, high end first: x km, y km, bed height and bank width at every step. */
interface CreekBed {
  x: number[];
  y: number[];
  bedFt: number[];
  bankKm: number[];
  /** For each lookup cell, the first and last step that can reach it; -1 where the creek is too far away. */
  from: Int16Array;
  to: Int16Array;
}

let creekBeds: CreekBed[] | null = null;

/** Pull the ground down to the creek beds near it. Never raises ground. */
function carveCreeks(lat: number, lng: number, groundFt: number, beds: CreekBed[]): number {
  const px = kmEast(lng);
  const py = kmNorth(lat);
  const cell = fitCell(px, py);
  let out = groundFt;
  for (const c of beds) {
    const from = c.from[cell]!;
    if (from < 0) continue;
    const to = c.to[cell]!;
    let best = Number.POSITIVE_INFINITY;
    let at = from;
    let along = 0;
    for (let i = from; i < to; i++) {
      const ax = c.x[i]!;
      const ay = c.y[i]!;
      const dx = c.x[i + 1]! - ax;
      const dy = c.y[i + 1]! - ay;
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      const ex = ax + dx * t - px;
      const ey = ay + dy * t - py;
      const d2 = ex * ex + ey * ey;
      if (d2 < best) {
        best = d2;
        at = i;
        along = t;
      }
    }
    const bedFt = c.bedFt[at]! + (c.bedFt[at + 1]! - c.bedFt[at]!) * along;
    if (out <= bedFt) continue;
    const bankKm = c.bankKm[at]! + (c.bankKm[at + 1]! - c.bankKm[at]!) * along;
    const up = clamp((Math.sqrt(best) - CREEK_BED_KM) / bankKm, 0, 1);
    if (up < 1) out -= (out - bedFt) * (1 - smoothstep(up));
  }
  if (out === groundFt) return groundFt;

  let ease = 1;
  for (const peak of PEAK_CALIBRATIONS) {
    const km = Math.hypot((lng - peak.lng) * KM_PER_DEG_LNG, (lat - peak.lat) * KM_PER_DEG_LAT);
    ease *= smoothstep(clamp((km - CREEK_PEAK_KM) / CREEK_PEAK_EASE_KM, 0, 1));
  }
  return groundFt - (groundFt - out) * ease;
}

/** Walk every creek from its high end to the sea, keeping the lowest ground met so far as its bed. */
function getCreekBeds(): CreekBed[] {
  if (creekBeds) return creekBeds;
  const beds: CreekBed[] = [];
  for (const river of OC_RIVERS) {
    const x: number[] = [];
    const y: number[] = [];
    const bedFt: number[] = [];
    const cutFt: number[] = [];
    let lowest = Number.POSITIVE_INFINITY;
    const step = (lat: number, lng: number) => {
      const coastKm = signedCoastDistanceKm(lat, lng);
      const ground =
        coastKm > 0 ? carveCreeks(lat, lng, fittedLandElevationFt(lat, lng, coastKm), beds) : CREEK_MIN_FT;
      lowest = Math.max(CREEK_MIN_FT, Math.min(lowest, ground));
      x.push(kmEast(lng));
      y.push(kmNorth(lat));
      bedFt.push(lowest);
      cutFt.push(ground - lowest);
    };
    for (let i = 0; i < river.points.length - 1; i++) {
      const a = river.points[i]!;
      const b = river.points[i + 1]!;
      const km = Math.hypot((b.lng - a.lng) * KM_PER_DEG_LNG, (b.lat - a.lat) * KM_PER_DEG_LAT);
      const steps = Math.ceil(km / CREEK_STEP_KM);
      for (let s = 0; s < steps; s++) {
        step(a.lat + ((b.lat - a.lat) * s) / steps, a.lng + ((b.lng - a.lng) * s) / steps);
      }
    }
    const mouth = river.points[river.points.length - 1]!;
    step(mouth.lat, mouth.lng);

    // Average the cut over about a kilometre each way, so the valley widens and narrows gently.
    const bankKm = cutFt.map((_, i) => {
      const around = cutFt.slice(Math.max(0, i - 5), i + 6);
      const mean = around.reduce((sum, v) => sum + v, 0) / around.length;
      return Math.min(CREEK_BANK_MAX_KM, CREEK_BANK_KM + mean * CREEK_BANK_KM_PER_FT);
    });
    const from = new Int16Array(FIT_COLS * FIT_ROWS).fill(-1);
    const to = new Int16Array(FIT_COLS * FIT_ROWS).fill(-1);
    const reach = CREEK_BED_KM + CREEK_BANK_MAX_KM + CREEK_STEP_KM;
    for (let cell = 0; cell < from.length; cell++) {
      for (let i = 0; i < x.length; i++) {
        if (kmToFitCell(cell, x[i]!, y[i]!) > reach) continue;
        if (from[cell] === -1) from[cell] = Math.max(0, i - 1);
        to[cell] = Math.min(x.length - 1, i + 1);
      }
    }
    beds.push({ x, y, bedFt, bankKm, from, to });
  }
  creekBeds = beds;
  return beds;
}

/** The land before its two lakes are levelled into it. */
function dryLandFt(lat: number, lng: number, coastKm = signedCoastDistanceKm(lat, lng)): number {
  return easeToHarborFt(lat, lng, carveCreeks(lat, lng, fittedLandElevationFt(lat, lng, coastKm), getCreekBeds()));
}

/**
 * Sample deterministic elevation in feet for any lat/lng in or near Orange County, fitted to the listed heights.
 * Pacific Ocean returns negative bathymetry (-10 to -450 ft).
 */
export function sampleElevationFt(lat: number, lng: number): number {
  const coastKm = signedCoastDistanceKm(lat, lng);
  if (coastKm <= 0) {
    // Smooth offshore shelf dipping down toward the San Pedro / Newport submarine basin
    const offKm = -coastKm;
    const shelf = -12 - Math.min(438, offKm * 18 + Math.pow(offKm, 1.28) * 5.2);
    const seabedNoise = fbm2D(lng * 18.0, lat * 22.0, 2) * 14 * clamp(offKm / 3, 0, 1);
    return Math.min(-4, shelf + seabedNoise);
  }
  return levelForLakesFt(lat, lng, dryLandFt(lat, lng, coastKm), dryLandFt);
}

/** Build a complete 2D terrain grid for Three.js heightfield mesh generation and CPU queries. */
export function buildTerrainGrid(resX = 128, resZ = 128): TerrainGrid {
  const count = resX * resZ;
  const elevationsFt = new Float32Array(count);
  const landMask = new Float32Array(count);
  const ocMask = new Float32Array(count);

  let maxElevationFt = 0;

  for (let iz = 0; iz < resZ; iz++) {
    const v = iz / (resZ - 1);
    const lat = OC_BOUNDS.maxLat - v * (OC_BOUNDS.maxLat - OC_BOUNDS.minLat);
    for (let ix = 0; ix < resX; ix++) {
      const u = ix / (resX - 1);
      const lng = OC_BOUNDS.minLng + u * (OC_BOUNDS.maxLng - OC_BOUNDS.minLng);
      const idx = iz * resX + ix;

      const elev = sampleElevationFt(lat, lng);
      const ocean = elev < 0; // land is never under 2 ft, sea never above -4
      elevationsFt[idx] = elev;

      if (elev > maxElevationFt) {
        maxElevationFt = elev;
      }

      if (ocean) {
        landMask[idx] = 0;
        ocMask[idx] = 0;
      } else {
        landMask[idx] = 1;
        ocMask[idx] = isInsideOrangeCounty(lat, lng) ? 1 : 0.3;
      }
    }
  }

  return {
    resX,
    resZ,
    worldWidth: OC_WORLD_WIDTH,
    worldDepth: OC_WORLD_DEPTH,
    maxElevationFt,
    elevationsFt,
    landMask,
    ocMask,
  };
}

/** 14 named Orange County topographic landmarks anchored to real USGS coordinates & elevations. */
export const OC_LANDMARKS: OcLandmark[] = [
  {
    id: "santiago-peak",
    name: "Santiago Peak",
    kind: "peak",
    lat: 33.7106,
    lng: -117.5342,
    elevationFt: 5689,
    prominenceFt: 4399,
    microclimateZone: "santa_ana_mountains",
    description:
      "Highest point in Orange County and the southern summit of Saddleback Mountain in Cleveland National Forest. Often catches cool marine clouds, winter rain enhancements, and rare dustings of snow.",
  },
  {
    id: "modjeska-peak",
    name: "Modjeska Peak",
    kind: "peak",
    lat: 33.7267,
    lng: -117.5478,
    elevationFt: 5496,
    prominenceFt: 256,
    microclimateZone: "santa_ana_mountains",
    description:
      "Northern twin summit of Saddleback Mountain overlooking Modjeska Canyon, named after 19th-century actress Helena Modjeska. Forms a steep rain-intercepting ridge facing the Pacific.",
  },
  {
    id: "trabuco-peak",
    name: "Trabuco Peak",
    kind: "peak",
    lat: 33.6817,
    lng: -117.515,
    elevationFt: 4604,
    prominenceFt: 164,
    microclimateZone: "santa_ana_mountains",
    description:
      "Rugged ridge summit south of Santiago Peak rising steeply above Trabuco Canyon and Holy Jim Creek along the Orange–Riverside county crest.",
  },
  {
    id: "los-pinos-peak",
    name: "Los Pinos Peak",
    kind: "peak",
    lat: 33.6667,
    lng: -117.4608,
    elevationFt: 4510,
    prominenceFt: 510,
    microclimateZone: "santa_ana_mountains",
    description:
      "Prominent southern Santa Ana Mountains crest peak above San Juan Canyon and Ortega Highway, marked by chaparral, Coulter pines, and strong Santa Ana canyon winds.",
  },
  {
    id: "pleasants-peak",
    name: "Pleasants Peak",
    kind: "peak",
    lat: 33.7908,
    lng: -117.6003,
    elevationFt: 4007,
    prominenceFt: 567,
    microclimateZone: "santa_ana_mountains",
    description:
      "Distinctive chaparral crest rising above Silverado Canyon and Fremont Canyon, bridging the central Saddleback massif toward Sierra Peak.",
  },
  {
    id: "sierra-peak",
    name: "Sierra Peak",
    kind: "peak",
    lat: 33.8453,
    lng: -117.6561,
    elevationFt: 3045,
    prominenceFt: 625,
    microclimateZone: "santa_ana_mountains",
    description:
      "Northernmost major peak of the Santa Ana Mountains overlooking Santa Ana Canyon, Yorba Linda, and Corona. Acts as a funnel wall during offshore Santa Ana wind events.",
  },
  {
    id: "signal-peak",
    name: "Signal Peak",
    kind: "peak",
    lat: 33.6064,
    lng: -117.8075,
    elevationFt: 1164,
    prominenceFt: 744,
    microclimateZone: "coast",
    description:
      "Highest point in the San Joaquin Hills above Newport Coast and Laguna Coast Wilderness Park, shaping marine-layer depth between Newport Bay and Laguna Beach.",
  },
  {
    id: "silverado-canyon",
    name: "Silverado Canyon",
    kind: "canyon",
    lat: 33.7478,
    lng: -117.631,
    elevationFt: 1250,
    microclimateZone: "santa_ana_mountains",
    description:
      "Steep oak-shaded canyon carved into the west flank of the Santa Ana Mountains between Pleasants Peak and Modjeska Peak, draining west to Santiago Creek.",
  },
  {
    id: "trabuco-canyon",
    name: "Trabuco Canyon",
    kind: "canyon",
    lat: 33.668,
    lng: -117.596,
    elevationFt: 1120,
    microclimateZone: "south_foothills",
    description:
      "Deep forested canyon draining the southwest face of Saddleback and Trabuco Peak into Arroyo Trabuco and San Juan Creek.",
  },
  {
    id: "laguna-canyon",
    name: "Laguna Canyon",
    kind: "canyon",
    lat: 33.575,
    lng: -117.768,
    elevationFt: 185,
    microclimateZone: "coast",
    description:
      "Narrow coastal gap slicing through the San Joaquin Hills along SR-133, channeling cool ocean air inland while concentrating storm runoff toward Main Beach.",
  },
  {
    id: "upper-newport-bay",
    name: "Upper Newport Bay",
    kind: "coastal",
    lat: 33.635,
    lng: -117.889,
    elevationFt: 8,
    microclimateZone: "coast",
    description:
      "One of Southern California's largest remaining coastal estuaries (the Back Bay), framed by Pleistocene sandstone bluffs and fed by San Diego Creek.",
  },
  {
    id: "bolsa-chica",
    name: "Bolsa Chica Ecological Reserve",
    kind: "coastal",
    lat: 33.699,
    lng: -118.044,
    elevationFt: 5,
    microclimateZone: "coast",
    description:
      "Broad tidal marsh and coastal wetland tucked behind Huntington Beach barrier dunes, sitting near sea level along the Newport–Inglewood fault line.",
  },
  {
    id: "dana-point-headlands",
    name: "Dana Point Headlands",
    kind: "coastal",
    lat: 33.462,
    lng: -117.709,
    elevationFt: 242,
    microclimateZone: "coast",
    description:
      "Dramatic volcanic-and-sandstone coastal promontory rising over 200 ft above Dana Point Harbor, anchoring the northern rim of Capistrano Bight.",
  },
  {
    id: "santa-ana-river-basin",
    name: "Santa Ana River Basin",
    kind: "valley",
    lat: 33.765,
    lng: -117.888,
    elevationFt: 120,
    microclimateZone: "inland_basin",
    description:
      "Low-relief alluvial plain built over millennia by the Santa Ana River exiting Santa Ana Canyon, hosting Orange County's densest urban core across Anaheim, Santa Ana, and Garden Grove.",
  },
];

/** Major Orange County freeway corridors for 3D map overlay. */
export const OC_FREEWAYS: OcPolylineFeature[] = [
  {
    id: "i-5",
    name: "Interstate 5",
    kind: "freeway",
    label: "I-5",
    color: "#f59e0b",
    points: [
      { lat: 33.8825, lng: -118.0273 }, // the county line
      { lat: 33.849, lng: -117.988 },
      { lat: 33.830, lng: -117.947 },
      { lat: 33.809, lng: -117.912 },
      { lat: 33.780, lng: -117.880 },
      { lat: 33.748, lng: -117.844 },
      { lat: 33.719, lng: -117.795 },
      { lat: 33.688, lng: -117.752 },
      { lat: 33.650, lng: -117.709 },
      { lat: 33.606, lng: -117.675 },
      { lat: 33.553, lng: -117.672 },
      { lat: 33.504, lng: -117.665 },
      { lat: 33.468, lng: -117.672 },
      { lat: 33.440, lng: -117.646 },
      { lat: 33.424, lng: -117.619 },
      { lat: 33.392, lng: -117.589 },
    ],
  },
  {
    id: "i-405",
    name: "Interstate 405",
    kind: "freeway",
    label: "I-405",
    color: "#fbbf24",
    points: [
      { lat: 33.776, lng: -118.094 },
      { lat: 33.760, lng: -118.048 },
      { lat: 33.742, lng: -118.005 },
      { lat: 33.726, lng: -117.971 },
      { lat: 33.694, lng: -117.934 },
      { lat: 33.682, lng: -117.890 },
      { lat: 33.668, lng: -117.842 },
      { lat: 33.652, lng: -117.775 },
      { lat: 33.650, lng: -117.709 },
    ],
  },
  {
    id: "sr-55",
    name: "State Route 55",
    kind: "freeway",
    label: "SR-55",
    color: "#f97316",
    points: [
      { lat: 33.854, lng: -117.795 },
      { lat: 33.822, lng: -117.818 },
      { lat: 33.784, lng: -117.835 },
      { lat: 33.744, lng: -117.840 },
      { lat: 33.702, lng: -117.868 },
      { lat: 33.664, lng: -117.895 },
      { lat: 33.635, lng: -117.916 },
    ],
  },
  {
    id: "sr-91",
    name: "State Route 91",
    kind: "freeway",
    label: "SR-91",
    color: "#fb923c",
    points: [
      { lat: 33.8599, lng: -118.0410 }, // the county line
      { lat: 33.858, lng: -117.992 },
      { lat: 33.856, lng: -117.926 },
      { lat: 33.853, lng: -117.856 },
      { lat: 33.854, lng: -117.795 },
      { lat: 33.866, lng: -117.734 },
      { lat: 33.8714, lng: -117.6713 }, // the county line
    ],
  },
  {
    id: "sr-22",
    name: "State Route 22",
    kind: "freeway",
    label: "SR-22",
    color: "#fdba74",
    points: [
      { lat: 33.7718, lng: -118.082 }, // on the 405
      { lat: 33.772, lng: -118.034 },
      { lat: 33.773, lng: -117.982 },
      { lat: 33.775, lng: -117.920 },
      { lat: 33.778, lng: -117.880 },
      { lat: 33.784, lng: -117.835 },
    ],
  },
  {
    id: "sr-57",
    name: "State Route 57",
    kind: "freeway",
    label: "SR-57",
    color: "#fcd34d",
    points: [
      { lat: 33.944, lng: -117.888 },
      { lat: 33.908, lng: -117.890 },
      { lat: 33.876, lng: -117.888 },
      { lat: 33.840, lng: -117.880 },
      { lat: 33.798, lng: -117.878 },
      { lat: 33.778, lng: -117.880 }, // the I-5 / SR-22 junction
    ],
  },
  {
    id: "sr-73",
    name: "State Route 73",
    kind: "freeway",
    label: "SR-73",
    color: "#eab308",
    points: [
      { lat: 33.682, lng: -117.890 }, // on the 405
      { lat: 33.658, lng: -117.868 },
      { lat: 33.635, lng: -117.832 },
      { lat: 33.606, lng: -117.785 },
      { lat: 33.575, lng: -117.734 },
      { lat: 33.542, lng: -117.690 },
      { lat: 33.509, lng: -117.6657 }, // on the I-5
    ],
  },
  {
    id: "sr-241",
    name: "State Route 241",
    kind: "freeway",
    label: "SR-241",
    color: "#facc15",
    points: [
      { lat: 33.8665, lng: -117.728 }, // on the 91
      { lat: 33.822, lng: -117.738 },
      { lat: 33.776, lng: -117.744 },
      { lat: 33.732, lng: -117.724 },
      { lat: 33.694, lng: -117.688 },
      { lat: 33.656, lng: -117.646 },
      { lat: 33.610, lng: -117.624 },
      { lat: 33.576, lng: -117.612 },
    ],
  },
  {
    id: "sr-133",
    name: "State Route 133",
    kind: "freeway",
    label: "SR-133",
    color: "#fdba74",
    points: [
      { lat: 33.544, lng: -117.784 }, // on PCH, Laguna Beach
      { lat: 33.577, lng: -117.763 },
      { lat: 33.612, lng: -117.757 },
      { lat: 33.6513, lng: -117.752 }, // the 405
      { lat: 33.674, lng: -117.7362 }, // the I-5
      { lat: 33.720, lng: -117.7126 }, // on SR-241
    ],
  },
  {
    id: "sr-261",
    name: "State Route 261",
    kind: "freeway",
    label: "SR-261",
    color: "#fcd34d",
    points: [
      { lat: 33.716, lng: -117.7908 }, // on the I-5
      { lat: 33.745, lng: -117.765 },
      { lat: 33.772, lng: -117.7422 }, // on SR-241
    ],
  },
  {
    id: "pch-sr1",
    name: "Pacific Coast Highway (SR-1)",
    kind: "freeway",
    label: "PCH",
    color: "#fde68a",
    easeKm: 0.4,
    points: [
      { lat: 33.743, lng: -118.106 },
      { lat: 33.720, lng: -118.069 },
      { lat: 33.686, lng: -118.031 },
      { lat: 33.658, lng: -118.001 },
      { lat: 33.628, lng: -117.951 },
      { lat: 33.6175, lng: -117.925 }, // north of Newport Harbor
      { lat: 33.6165, lng: -117.904 }, // the Back Bay bridge
      { lat: 33.610, lng: -117.888 },
      { lat: 33.600, lng: -117.873 },
      { lat: 33.575, lng: -117.837 },
      { lat: 33.544, lng: -117.784 },
      { lat: 33.530, lng: -117.766 }, // a little inland of the bluff's face
      { lat: 33.512, lng: -117.749 },
      { lat: 33.481, lng: -117.721 },
      { lat: 33.465, lng: -117.684 },
      { lat: 33.462, lng: -117.6664 }, // on the I-5
    ],
  },
];

/** Major Orange County rivers & watershed creeks for 3D map overlay. */
export const OC_RIVERS: OcPolylineFeature[] = [
  {
    id: "santa-ana-river",
    name: "Santa Ana River",
    kind: "river",
    label: "Santa Ana R.",
    color: "#38bdf8",
    points: [
      { lat: 33.875, lng: -117.665 },
      { lat: 33.868, lng: -117.716 },
      { lat: 33.854, lng: -117.772 },
      { lat: 33.834, lng: -117.836 },
      { lat: 33.800, lng: -117.876 },
      { lat: 33.758, lng: -117.902 },
      { lat: 33.715, lng: -117.918 },
      { lat: 33.668, lng: -117.942 },
      onShore(33.631, -117.959),
    ],
  },
  {
    id: "santiago-creek",
    name: "Santiago Creek",
    kind: "river",
    label: "Santiago Cr.",
    color: "#60a5fa",
    points: [
      { lat: 33.748, lng: -117.592 },
      { lat: 33.747, lng: -117.648 },
      { lat: 33.768, lng: -117.712 },
      { lat: 33.788, lng: -117.768 },
      { lat: 33.794, lng: -117.824 },
      { lat: 33.776, lng: -117.868 },
      { lat: 33.766, lng: -117.898 },
    ],
  },
  {
    id: "san-diego-creek",
    name: "San Diego Creek",
    kind: "river",
    label: "San Diego Cr.",
    color: "#0ea5e9",
    points: [
      { lat: 33.702, lng: -117.718 },
      { lat: 33.694, lng: -117.768 },
      { lat: 33.680, lng: -117.812 },
      { lat: 33.662, lng: -117.848 },
      { lat: 33.650, lng: -117.868 }, // into the Back Bay
    ],
  },
  {
    id: "aliso-creek",
    name: "Aliso Creek",
    kind: "river",
    label: "Aliso Cr.",
    color: "#38bdf8",
    points: [
      { lat: 33.658, lng: -117.646 },
      { lat: 33.628, lng: -117.678 },
      { lat: 33.592, lng: -117.702 },
      { lat: 33.552, lng: -117.719 },
      { lat: 33.524, lng: -117.735 },
      { lat: 33.510, lng: -117.752 },
    ],
  },
  {
    id: "san-juan-creek",
    name: "San Juan Creek",
    kind: "river",
    label: "San Juan Cr.",
    color: "#22d3ee",
    points: [
      { lat: 33.594, lng: -117.460 },
      { lat: 33.568, lng: -117.520 },
      { lat: 33.536, lng: -117.584 },
      { lat: 33.504, lng: -117.648 },
      { lat: 33.482, lng: -117.669 },
      onShore(33.462, -117.686),
    ],
  },
];

/** Said once on the page, by the terrain sources. */
export const OC_TERRAIN_NOTE =
  "Ground between the known heights is modelled, not surveyed. Creek and river lines are simplified, and the land beside them is shaped so the water runs downhill. Harbor and lake shapes are simplified too, and so are the two lakes' places and heights.";

/** Authoritative public sources grounding Orange County terrain, boundaries, and watersheds. */
export const OC_TERRAIN_SOURCES: SourceRef[] = [
  {
    label: "OpenStreetMap",
    org: "© OpenStreetMap contributors (ODbL)",
    url: "https://www.openstreetmap.org/copyright",
    note: "Freeways, streets and their names.",
  },
  {
    label: "USGS 3D Elevation Program (3DEP) & National Map",
    org: "U.S. Geological Survey",
    url: "https://apps.nationalmap.gov/3dep/",
    note: "Reference summit elevations for Santiago Peak (5,689 ft), Modjeska Peak (5,496 ft), Trabuco Peak (4,604 ft), Los Pinos Peak (4,510 ft), Pleasants Peak (4,007 ft), Sierra Peak (3,045 ft), and Signal Peak (1,164 ft).",
  },
  {
    label: "Cleveland National Forest — Trabuco Ranger District",
    org: "USDA Forest Service",
    url: "https://www.fs.usda.gov/cleveland",
    note: "Santa Ana Mountains crest topography, Silverado/Modjeska/Trabuco canyon alignments, and San Mateo Wilderness boundary.",
  },
  {
    label: "OC Watersheds & Flood Control Channels",
    org: "Orange County Public Works",
    url: "https://ocwatersheds.com/",
    note: "Drainage paths for Santa Ana River, Santiago Creek, San Diego Creek, Aliso Creek, and San Juan Creek.",
  },
  {
    label: "California Coastal Records & Shoreline Geometry",
    org: "California Coastal Commission",
    url: "https://www.coastal.ca.gov/",
    note: "Shoreline waypoints from Seal Beach and Bolsa Chica to Dana Point Headlands and San Mateo Point.",
  },
];
