/**
 * The map's colours, written as ordinary screen (sRGB) colours. The land, the towers and the legends all read them from
 * here, so they cannot drift apart. No Three.js import: the page's legends and Node tests load this directly.
 */
import type { MapShadingMode } from "./types";

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface ColorStop extends Rgb {
  t: number;
}

export const TOP_ELEVATION_FT = 5689;
/** Below 1, so the low basin and foothills get more of the ramp than their share of the height. */
export const ELEVATION_CURVE = 0.72;

/** Where a height sits on the elevation ramp, 0 to 1. */
export function elevationT(ft: number): number {
  return Math.pow(clamp01(ft / TOP_ELEVATION_FT), ELEVATION_CURVE);
}

export const ELEVATION_STOPS: readonly ColorStop[] = [
  // The low ground is a plain green: anything bluer reads as sea.
  { t: 0.0, r: 0.22, g: 0.46, b: 0.2 },
  { t: 0.03, r: 0.25, g: 0.49, b: 0.21 },
  { t: 0.08, r: 0.3, g: 0.535, b: 0.235 },
  { t: 0.17, r: 0.37, g: 0.59, b: 0.27 },
  { t: 0.29, r: 0.76, g: 0.68, b: 0.27 },
  { t: 0.45, r: 0.87, g: 0.55, b: 0.2 },
  { t: 0.63, r: 0.8, g: 0.39, b: 0.19 },
  { t: 0.8, r: 0.72, g: 0.52, b: 0.43 },
  { t: 0.92, r: 0.88, g: 0.85, b: 0.83 },
  { t: 1.0, r: 0.97, g: 0.98, b: 1.0 },
];

/** t is the elevation ramp's t, so the legend and the land share the height curve here too. */
const TOPO_STOPS: readonly ColorStop[] = [
  { t: 0, r: 0.27, g: 0.41, b: 0.28 },
  { t: elevationT(350), r: 0.36, g: 0.43, b: 0.28 },
  { t: elevationT(1500), r: 0.5, g: 0.44, b: 0.28 },
  { t: elevationT(3600), r: 0.44, g: 0.42, b: 0.37 },
  { t: 1, r: 0.8, g: 0.81, b: 0.84 },
];
const URBAN: Rgb = { r: 0.46, g: 0.47, b: 0.49 };

export const POP_HEAT_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.09, g: 0.11, b: 0.2 },
  { t: 0.18, r: 0.2, g: 0.15, b: 0.42 },
  { t: 0.42, r: 0.5, g: 0.17, b: 0.58 },
  { t: 0.68, r: 0.88, g: 0.36, b: 0.3 },
  { t: 0.88, r: 0.98, g: 0.7, b: 0.22 },
  { t: 1.0, r: 1.0, g: 0.95, b: 0.62 },
];

export const PILLAR_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.12, g: 0.76, b: 0.88 },
  { t: 0.35, r: 0.24, g: 0.52, b: 0.98 },
  { t: 0.65, r: 0.56, g: 0.36, b: 0.96 },
  { t: 0.85, r: 0.98, g: 0.56, b: 0.18 },
  { t: 1.0, r: 1.0, g: 0.88, b: 0.34 },
];

/** Rain rate in inches an hour, its colour, and how much of the land it covers. */
const RADAR_STOPS: ReadonlyArray<Rgb & { rate: number; a: number }> = [
  { rate: 0.012, r: 0.08, g: 0.68, b: 0.92, a: 0.45 },
  { rate: 0.08, r: 0.14, g: 0.86, b: 0.63, a: 0.78 },
  { rate: 0.2, r: 0.24, g: 0.9, b: 0.22, a: 0.88 },
  { rate: 0.38, r: 0.98, g: 0.84, b: 0.12, a: 0.94 },
  { rate: 0.62, r: 0.98, g: 0.36, b: 0.14, a: 0.98 },
  { rate: 1.07, r: 0.96, g: 0.18, b: 0.82, a: 1 },
];
const RADAR_COVER = 0.88;
const RADAR_LOW: Rgb = { r: 0.13, g: 0.17, b: 0.24 };
const RADAR_HIGH: Rgb = { r: 0.3, g: 0.36, b: 0.44 };
const RADAR_CLOUD: Rgb = { r: 0.62, g: 0.74, b: 0.88 };

/** Sea bed: bright shallows at the beach down to the dark basin. t is depth over DEEP_FT. */
export const DEEP_FT = 450;
export const DEPTH_STOPS: readonly ColorStop[] = [
  { t: 0.0, r: 0.42, g: 0.74, b: 0.72 },
  { t: 0.1, r: 0.16, g: 0.52, b: 0.6 },
  { t: 0.35, r: 0.06, g: 0.28, b: 0.43 },
  { t: 1.0, r: 0.025, g: 0.1, b: 0.21 },
];

/** Dry sand, along the whole shore in every colour mode. */
export const BEACH: Rgb = { r: 0.76, g: 0.68, b: 0.5 };

/** The dark navigation map, as #rrggbb screen colours. */
export const DARK_MAP = {
  land: "#132033",
  sea: "#081322",
  park: "#163338",
  mainStreet: "#42597f",
  smallStreet: "#2e4160",
  freeway: "#4c78a8",
  casing: "#0a1322",
  river: "#0a1730",
  border: "#8296b8",
  backdrop: "#081322",
} as const;

export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

const DARK_LAND = hexRgb(DARK_MAP.land);
const DARK_PARK = hexRgb(DARK_MAP.park);

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function set(out: Rgb, r: number, g: number, b: number): void {
  out.r = r;
  out.g = g;
  out.b = b;
}

export function mixInto(out: Rgb, to: Rgb, k: number): void {
  set(out, out.r + (to.r - out.r) * k, out.g + (to.g - out.g) * k, out.b + (to.b - out.b) * k);
}

export function sampleRamp(stops: readonly ColorStop[], t: number, out: Rgb): void {
  const at = clamp01(t);
  let i = 1;
  while (i < stops.length - 1 && at > stops[i]!.t) i++;
  const a = stops[i - 1]!;
  const b = stops[i]!;
  set(out, a.r, a.g, a.b);
  mixInto(out, b, clamp01((at - a.t) / (b.t - a.t)));
}

export function elevationColor(ft: number, out: Rgb): void {
  sampleRamp(ELEVATION_STOPS, elevationT(ft), out);
}

export function depthColor(depthFt: number, out: Rgb): void {
  sampleRamp(DEPTH_STOPS, depthFt / DEEP_FT, out);
}

/** Natural ground; `heat` (0 to 1) greys the low basin where people live close together. */
export function topoColor(ft: number, heat: number, out: Rgb): void {
  sampleRamp(TOPO_STOPS, elevationT(ft), out);
  mixInto(out, URBAN, clamp01(heat * 1.15) * clamp01((800 - ft) / 450));
}

/** Dark map: navy where people live and on the flats, teal-green on the open hills. */
export function darkMapColor(ft: number, heat: number, out: Rgb): void {
  set(out, DARK_LAND.r, DARK_LAND.g, DARK_LAND.b);
  mixInto(out, DARK_PARK, clamp01((ft - 350) / 450) * clamp01(1.5 - heat * 3));
}

export function populationColor(ft: number, heat: number, out: Rgb): void {
  sampleRamp(POP_HEAT_STOPS, heat, out);
  const lift = clamp01(ft / TOP_ELEVATION_FT) * 0.075;
  set(out, clamp01(out.r + lift), clamp01(out.g + lift), clamp01(out.b + lift));
}

export function radarColor(ft: number, rainInPerHr: number, cloudPct: number, out: Rgb): void {
  set(out, RADAR_LOW.r, RADAR_LOW.g, RADAR_LOW.b);
  mixInto(out, RADAR_HIGH, clamp01(ft / TOP_ELEVATION_FT));
  mixInto(out, RADAR_CLOUD, clamp01((cloudPct - 28) / 72) * 0.26);
  if (rainInPerHr <= RADAR_STOPS[0]!.rate) return;
  let i = 1;
  while (i < RADAR_STOPS.length - 1 && rainInPerHr > RADAR_STOPS[i]!.rate) i++;
  const a = RADAR_STOPS[i - 1]!;
  const b = RADAR_STOPS[i]!;
  const k = clamp01((rainInPerHr - a.rate) / (b.rate - a.rate));
  const rain = { r: a.r, g: a.g, b: a.b };
  mixInto(rain, b, k);
  mixInto(out, rain, (a.a + (b.a - a.a) * k) * RADAR_COVER);
}

/** Vertex colours skip Three.js colour management, so they must be handed over as linear light. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// ── Legends ─────────────────────────────────────────────────────────────────
export interface Legend {
  gradient: string;
  /** Text under the bar, `at` 0 (left end) to 1 (right end). */
  ticks: ReadonlyArray<{ at: number; text: string }>;
}

const css = (c: Rgb) => `rgb(${[c.r, c.g, c.b].map((v) => Math.round(v * 255)).join(", ")})`;

function gradientOf(color: (t: number, out: Rgb) => void, at: readonly number[]): string {
  const out = { r: 0, g: 0, b: 0 };
  const parts = at.map((t) => {
    color(t, out);
    return `${css(out)} ${(t * 100).toFixed(1)}%`;
  });
  return `linear-gradient(90deg, ${parts.join(", ")})`;
}

const HEIGHT_TICKS = [
  { at: 0, text: "0 ft" },
  { at: elevationT(500), text: "500" },
  { at: elevationT(2000), text: "2,000" },
  { at: 1, text: "5,689 ft" },
];
/** Rain bar: square-root spacing, so drizzle is not squeezed into the first few pixels. */
const TOP_RATE = RADAR_STOPS[RADAR_STOPS.length - 1]!.rate;
const rateAt = (rate: number) => Math.sqrt(rate / TOP_RATE);

export function legendFor(mode: MapShadingMode): Legend {
  switch (mode) {
    case "dark_map":
      return {
        gradient: `linear-gradient(90deg, ${DARK_MAP.sea} 0 33%, ${DARK_MAP.land} 33% 67%, ${DARK_MAP.park} 67% 100%)`,
        ticks: [
          { at: 0, text: "Sea" },
          { at: 0.5, text: "Land" },
          { at: 1, text: "Open hills" },
        ],
      };
    case "weather_radar":
      return {
        gradient: gradientOf((t, out) => radarColor(0, t * t * TOP_RATE, 0, out), [0, ...RADAR_STOPS.map((s) => rateAt(s.rate))]),
        ticks: [
          { at: 0, text: "Dry" },
          { at: rateAt(0.2), text: "0.2" },
          { at: 1, text: '1"/hr' },
        ],
      };
    case "population_density":
      return {
        gradient: gradientOf((t, out) => populationColor(0, t, out), POP_HEAT_STOPS.map((s) => s.t)),
        ticks: [
          { at: 0, text: "Few people" },
          { at: 1, text: "Dense core" },
        ],
      };
    case "topo_satellite":
      return { gradient: gradientOf((t, out) => sampleRamp(TOPO_STOPS, t, out), TOPO_STOPS.map((s) => s.t)), ticks: HEIGHT_TICKS };
    default:
      return { gradient: gradientOf((t, out) => sampleRamp(ELEVATION_STOPS, t, out), ELEVATION_STOPS.map((s) => s.t)), ticks: HEIGHT_TICKS };
  }
}
