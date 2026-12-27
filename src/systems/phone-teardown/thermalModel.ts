/**
 * Live heat path: a small heat network (watts in, °C out) for each phone. Pure maths, no Three.js or DOM.
 *
 * Heat enters at the chip, screen, battery, camera and port, flows through the links below, and leaves
 * through the front, back and frame into the air. Watts, links and heat capacities are engineering
 * estimates picked to land in the range these phones reach in long tests; they are not lab measurements.
 */
import type { HardwareLayer, PhoneId } from "./specs";

export const THERMAL_NODES = ["soc", "spreader", "battery", "camera", "port", "frame", "back", "front"] as const;
export type ThermalNode = (typeof THERMAL_NODES)[number];
export type ThermalLoad = "idle" | "video4k" | "gaming" | "fastcharge";
export type ThermalTemps = Record<ThermalNode, number>;

export const THERMAL_LOADS: { id: ThermalLoad; label: string; note: string }[] = [
  { id: "idle", label: "Idle", note: "Screen on, light use" },
  { id: "video4k", label: "4K Video", note: "Camera sensor and encoder running" },
  { id: "gaming", label: "Gaming", note: "Long session, chip at its sustained limit" },
  { id: "fastcharge", label: "Fast Charge", note: "Charging losses heat the cell and charge chip" },
];

type Link = [ThermalNode, ThermalNode, number]; // conductance in W/K

export interface ThermalModel {
  spreaderName: string;
  pathLabels: [string, string, string, string];
  watts: Record<ThermalLoad, Partial<Record<ThermalNode, number>>>;
  links: Link[];
  /** Skin to air, W/K: roughly 11 W/m²K over each face (convection plus radiation). */
  toAir: Partial<Record<ThermalNode, number>>;
  /** Heat capacity in J/K. */
  capacity: Record<ThermalNode, number>;
  /** Back-glass hot spot: °C per watt of chip-side heat, and how wide it is (mm). */
  hotspot: { kPerW: number; sigmaMm: number };
}

export const THERMAL_MODELS: Record<PhoneId, ThermalModel> = {
  "galaxy-s24-plus": {
    spreaderName: "Vapor chamber",
    pathLabels: ["Snapdragon 8 Gen 3", "Vapor chamber", "Aluminum frame", "Glass and frame skin"],
    watts: {
      idle: { soc: 0.35, front: 0.4, battery: 0.05 },
      video4k: { soc: 2.6, camera: 1.0, front: 0.7, battery: 0.25 },
      gaming: { soc: 4.2, front: 0.9, battery: 0.35 },
      fastcharge: { soc: 1.0, battery: 1.7, port: 0.4, front: 0.1 },
    },
    links: [
      ["soc", "spreader", 0.26], ["soc", "back", 0.05],
      ["spreader", "frame", 0.5], ["spreader", "front", 0.3], ["spreader", "battery", 0.12],
      ["battery", "back", 0.3], ["battery", "frame", 0.12],
      ["camera", "frame", 0.1], ["camera", "back", 0.06], ["port", "frame", 0.12],
      ["frame", "back", 0.35], ["frame", "front", 0.35],
    ],
    toAir: { front: 0.125, back: 0.125, frame: 0.045 },
    capacity: { soc: 8, spreader: 12, battery: 62, camera: 8, port: 6, frame: 42, back: 26, front: 36 },
    hotspot: { kPerW: 1.1, sigmaMm: 34 },
  },
  "iphone-17": {
    spreaderName: "Graphite and aluminum plate",
    pathLabels: ["Apple A19", "Graphite sheets", "Aluminum frame", "Glass and frame skin"],
    watts: {
      idle: { soc: 0.3, front: 0.35, battery: 0.05 },
      video4k: { soc: 2.2, camera: 0.9, front: 0.6, battery: 0.2 },
      gaming: { soc: 3.6, front: 0.8, battery: 0.3 },
      fastcharge: { soc: 0.9, battery: 1.5, port: 0.35, front: 0.1 },
    },
    links: [
      ["soc", "spreader", 0.17], ["soc", "back", 0.05],
      ["spreader", "frame", 0.4], ["spreader", "front", 0.18], ["spreader", "battery", 0.09],
      ["battery", "back", 0.22], ["battery", "frame", 0.1],
      ["camera", "frame", 0.09], ["camera", "back", 0.05], ["port", "frame", 0.1],
      ["frame", "back", 0.35], ["frame", "front", 0.32],
    ],
    toAir: { front: 0.112, back: 0.112, frame: 0.042 },
    capacity: { soc: 7, spreader: 8, battery: 48, camera: 7, port: 6, frame: 38, back: 24, front: 32 },
    hotspot: { kPerW: 1.6, sigmaMm: 21 },
  },
};

export const AMBIENT_MIN = 0;
export const AMBIENT_MAX = 45;
export function clampAmbient(c: number): number {
  return Number.isFinite(c) ? Math.max(AMBIENT_MIN, Math.min(AMBIENT_MAX, c)) : 25;
}

export function ambientTemps(ambientC: number): ThermalTemps {
  const a = clampAmbient(ambientC);
  return Object.fromEntries(THERMAL_NODES.map((n) => [n, a])) as ThermalTemps;
}

export function loadWatts(phoneId: PhoneId, load: ThermalLoad): number {
  return Object.values(THERMAL_MODELS[phoneId].watts[load]).reduce((a, b) => a + b, 0);
}

/** Temperatures after the phone has run this load long enough to settle. */
export function steadyTemps(phoneId: PhoneId, load: ThermalLoad, ambientC: number): ThermalTemps {
  const m = THERMAL_MODELS[phoneId];
  const air = clampAmbient(ambientC);
  const n = THERMAL_NODES.length;
  // Solve G·T = Q directly. G is diagonally dominant, so no pivoting is needed.
  const a = THERMAL_NODES.map((node) => {
    const row = new Array<number>(n + 1).fill(0);
    const toAir = m.toAir[node] ?? 0;
    row[THERMAL_NODES.indexOf(node)] = toAir;
    row[n] = (m.watts[load][node] ?? 0) + toAir * air;
    return row;
  });
  for (const [from, to, g] of m.links) {
    const i = THERMAL_NODES.indexOf(from);
    const j = THERMAL_NODES.indexOf(to);
    a[i]![i]! += g;
    a[j]![j]! += g;
    a[i]![j]! -= g;
    a[j]![i]! -= g;
  }
  for (let p = 0; p < n; p++) {
    for (let r = p + 1; r < n; r++) {
      const f = a[r]![p]! / a[p]![p]!;
      for (let c = p; c <= n; c++) a[r]![c]! -= f * a[p]![c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = a[r]![n]!;
    for (let c = r + 1; c < n; c++) s -= a[r]![c]! * x[c]!;
    x[r] = s / a[r]![r]!;
  }
  return Object.fromEntries(THERMAL_NODES.map((node, i) => [node, x[i]!])) as ThermalTemps;
}

/** Advance the live temperatures by `seconds` of phone time. Bad inputs fall back to safe values. */
export function stepTemps(phoneId: PhoneId, temps: ThermalTemps, load: ThermalLoad, ambientC: number, seconds: number): ThermalTemps {
  const m = THERMAL_MODELS[phoneId];
  const air = clampAmbient(ambientC);
  const total = Number.isFinite(seconds) ? Math.max(0, Math.min(3600, seconds)) : 0;
  const t = { ...temps };
  for (const node of THERMAL_NODES) if (!Number.isFinite(t[node])) t[node] = air;
  const steps = Math.ceil(total / 1); // 1 s is well inside the stable limit of the smallest part
  const dt = steps ? total / steps : 0;
  for (let s = 0; s < steps; s++) {
    const q = Object.fromEntries(
      THERMAL_NODES.map((node) => [node, (m.watts[load][node] ?? 0) - (m.toAir[node] ?? 0) * (t[node] - air)]),
    ) as ThermalTemps;
    for (const [from, to, g] of m.links) {
      const flow = g * (t[from] - t[to]);
      q[from] -= flow;
      q[to] += flow;
    }
    for (const node of THERMAL_NODES) t[node] += (q[node] * dt) / m.capacity[node];
  }
  return t;
}

/** Watts moving along one link right now (positive = from → to). */
export function linkWatts(phoneId: PhoneId, temps: ThermalTemps, from: ThermalNode, to: ThermalNode): number {
  for (const [a, b, g] of THERMAL_MODELS[phoneId].links) {
    if (a === from && b === to) return g * (temps[a] - temps[b]);
    if (a === to && b === from) return g * (temps[b] - temps[a]);
  }
  return 0;
}

export const SKIN_COLS = 20;
export const SKIN_ROWS = 40;

export interface SkinField {
  /** Row-major °C, row 0 = bottom edge, column 0 = left edge seen from the front. */
  cells: Float32Array;
  minC: number;
  maxC: number;
}

/**
 * Back-glass temperature map. The average is the network's back temperature; the hot spot over the chip
 * adds to it and is balanced by cooler glass elsewhere, so the map never invents heat.
 */
export function skinField(phoneId: PhoneId, temps: ThermalTemps, sizeMm: [number, number], chipMm: [number, number]): SkinField {
  const { hotspot } = THERMAL_MODELS[phoneId];
  const chipW = Math.max(0, linkWatts(phoneId, temps, "soc", "spreader") + linkWatts(phoneId, temps, "soc", "back"));
  const cells = new Float32Array(SKIN_COLS * SKIN_ROWS);
  let mean = 0;
  for (let r = 0; r < SKIN_ROWS; r++) {
    for (let c = 0; c < SKIN_COLS; c++) {
      const x = ((c + 0.5) / SKIN_COLS - 0.5) * sizeMm[0];
      const y = ((r + 0.5) / SKIN_ROWS - 0.5) * sizeMm[1];
      const d2 = (x - chipMm[0]) ** 2 + (y - chipMm[1]) ** 2;
      const g = Math.exp(-d2 / (2 * hotspot.sigmaMm ** 2));
      cells[r * SKIN_COLS + c] = g;
      mean += g / cells.length;
    }
  }
  let minC = Infinity;
  let maxC = -Infinity;
  for (let i = 0; i < cells.length; i++) {
    cells[i] = temps.back + chipW * hotspot.kPerW * (cells[i]! - mean);
    const t = cells[i]!; // read back, so min and max match the stored 32-bit values
    if (t < minC) minC = t;
    if (t > maxC) maxC = t;
  }
  return { cells, minC, maxC };
}

/** Which network part drives each 3D layer's colour. */
export function nodeForLayer(layer: HardwareLayer): ThermalNode {
  switch (layer.category) {
    case "silicon": return "soc";
    case "thermal": return "spreader";
    case "chassis": return "frame";
    case "display": return "front";
    case "power": return "battery";
    case "optics": return "camera";
    case "io": return "port";
    default: return "back";
  }
}

/** Two colour scales, both shown in the panel: parts run much hotter than skin. */
export const PART_SCALE: [number, number] = [20, 75];
export const SKIN_SCALE: [number, number] = [24, 48];

const RAMP: [number, number, number][] = [
  [29, 78, 216], [6, 182, 212], [250, 204, 21], [249, 115, 22], [220, 38, 38],
];
export function heatRgb(tempC: number, [lo, hi]: [number, number]): [number, number, number] {
  const t = Number.isFinite(tempC) ? Math.max(0, Math.min(1, (tempC - lo) / (hi - lo))) : 0;
  const f = t * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(f));
  const a = RAMP[i]!;
  const b = RAMP[i + 1]!;
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * (f - i))) as [number, number, number];
}
export const HEAT_RAMP_CSS = `linear-gradient(90deg, ${RAMP.map((c) => `rgb(${c.join(",")})`).join(", ")})`;
