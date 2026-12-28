/**
 * Irvine Lake and Lake Mission Viejo: flat, calm water on level ground at its own height. Their places are from memory and their
 * shapes are simplified. No Three.js.
 */
import { KM_PER_DEG_LAT, KM_PER_DEG_LNG } from "./data/terrain.ts";
// harbors.ts reads this file too: each only calls the other from inside functions.
import { kmToHarbor, kmToListedShape, waterShapes, type Harbor, type HarborShape } from "./harbors.ts";
import type { OcLandmark } from "./types";

export const OC_LAKES: readonly Harbor[] = [
  {
    id: "irvine-lake",
    name: "Irvine Lake",
    line: [
      // Along the north side of Santiago Creek, clear of it, with one arm up the side canyon: out to its tip and back.
      { lat: 33.7692, lng: -117.7031, widthKm: 0.24 },
      { lat: 33.771, lng: -117.7081, widthKm: 0.44 },
      { lat: 33.7731, lng: -117.7141, widthKm: 0.58 },
      { lat: 33.7785, lng: -117.7113, widthKm: 0.16 },
      { lat: 33.7731, lng: -117.7141, widthKm: 0.58 },
      { lat: 33.7753, lng: -117.72, widthKm: 0.34 },
    ],
  },
  {
    id: "lake-mission-viejo",
    name: "Lake Mission Viejo",
    line: [
      { lat: 33.6473, lng: -117.6462, widthKm: 0.26 },
      { lat: 33.6438, lng: -117.6474, widthKm: 0.43 },
      { lat: 33.6406, lng: -117.6471, widthKm: 0.28 },
    ],
  },
];

/** Level this far past the water, over a land cell's 357 m diagonal, so no slope pokes through the edge; then the banks rise. */
const LEVEL_KM = 0.36;
const BANK_KM = 0.3;

type Ground = (lat: number, lng: number) => number;

interface Basin {
  lake: Harbor;
  levelFt: number;
  south: number;
  north: number;
  west: number;
  east: number;
}

let basins: Basin[] | null = null;

/** Each lake's own height: the lowest ground under it and its level shore, before it was levelled. Worked out once. */
function getBasins(ground: Ground): Basin[] {
  basins ??= OC_LAKES.map((lake) => {
    const km = LEVEL_KM + BANK_KM + Math.max(...lake.line.map((p) => p.widthKm)) / 2;
    const lats = lake.line.map((p) => p.lat);
    const lngs = lake.line.map((p) => p.lng);
    const box = {
      south: Math.min(...lats) - km / KM_PER_DEG_LAT,
      north: Math.max(...lats) + km / KM_PER_DEG_LAT,
      west: Math.min(...lngs) - km / KM_PER_DEG_LNG,
      east: Math.max(...lngs) + km / KM_PER_DEG_LNG,
    };
    let levelFt = Infinity;
    for (let lat = box.south; lat <= box.north; lat += 0.05 / KM_PER_DEG_LAT) {
      for (let lng = box.west; lng <= box.east; lng += 0.05 / KM_PER_DEG_LNG) {
        if (kmToListedShape(lake, lat, lng) <= LEVEL_KM) levelFt = Math.min(levelFt, ground(lat, lng));
      }
    }
    return { lake, levelFt: Math.floor(levelFt), ...box };
  });
  return basins;
}

/** The ground at a spot, `ft` high without the lakes, with a level basin for each. `ground` is that same land anywhere else. */
export function levelForLakesFt(lat: number, lng: number, ft: number, ground: Ground): number {
  for (const b of getBasins(ground)) {
    if (lat < b.south || lat > b.north || lng < b.west || lng > b.east) continue;
    const t = Math.min(1, Math.max(0, (kmToListedShape(b.lake, lat, lng) - LEVEL_KM) / BANK_KM));
    return Math.min(ft, b.levelFt + (ft - b.levelFt) * t * t * (3 - 2 * t));
  }
  return ft;
}

/** The lake whose water covers a spot. */
export function lakeAt(lat: number, lng: number): Harbor | null {
  return OC_LAKES.find((l) => kmToHarbor(l, lat, lng) < 0) ?? null;
}

export function lakeShapes(): HarborShape[] {
  return waterShapes(OC_LAKES, (lat, lng) => Math.min(...OC_LAKES.map((l) => kmToHarbor(l, lat, lng))));
}

/** A lake's card. Its height is the one it is drawn at, which `heightAt` gives. */
export function lakePlace(id: string, heightAt: Ground): OcLandmark | undefined {
  const lake = OC_LAKES.find((l) => l.id === id);
  if (!lake) return undefined;
  const { lat, lng } = lake.line[1]!;
  return {
    id,
    name: lake.name,
    kind: "valley",
    lat,
    lng,
    elevationFt: Math.round(heightAt(lat, lng)),
    microclimateZone: "south_foothills",
    description:
      id === "irvine-lake"
        ? "Reservoir on Santiago Creek in the foothills east of Orange. Its place, shape and water height here are simplified."
        : "Man-made lake among the homes of north Mission Viejo. Its place, shape and water height here are simplified.",
  };
}
