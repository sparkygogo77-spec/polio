/** The freeways as they are drawn: OpenStreetMap's lines, with this map's own names, colours and smoothing. */
import { OC_OSM_FREEWAYS } from "./data/streets.ts";
import { OC_FREEWAYS } from "./data/terrain.ts";
import type { OcPolylineFeature } from "./types.ts";

/** One feature a stretch, the longest first: only that one carries the road's name. */
export const DRAWN_FREEWAYS: readonly OcPolylineFeature[] = OC_OSM_FREEWAYS.flatMap((road) => {
  const listed = OC_FREEWAYS.find((f) => f.id === road.id);
  const start = listed?.points[0];
  const fromStart = ([lat, lng]: readonly [number, number]) => (start ? Math.hypot(lat - start.lat, (lng - start.lng) * 0.83) : 0);
  // Each road runs the way this map lists it: I-5 from the north, SR-22 from the west.
  const ordered = road.segments.map((s) => (fromStart(s[0]!) > fromStart(s[s.length - 1]!) ? [...s].reverse() : s));
  return ordered.map((points) => ({
    id: road.id,
    name: listed?.name ?? road.name,
    kind: "freeway" as const,
    label: listed?.label ?? road.label ?? road.name,
    color: listed?.color ?? road.color ?? "#fbbf24",
    easeKm: listed?.easeKm,
    points: points.map(([lat, lng]) => ({ lat, lng })),
  }));
});
