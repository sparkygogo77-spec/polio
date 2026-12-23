/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:23 on titanoboa_r1_t1: "size needs to be saved somehow and considered in its next iterations
 * because it affects the models detail and everything"; SIMVIEW2 ask 8): the size J gives a model in the sandbox,
 * kept per model file in this browser, so every sandbox shows it at that size. The pane's "Send size" button hands it
 * to the modelling lane as a press (`sizeLine`), the line the modelling lanes read for the next takes.
 */

/* 📏 SIZECHART: a mob J sized on the size chart stands at that size everywhere (the slider in a sandbox still wins for its own file). */
import { cameOf, chartScale, noteCame, savedChart, type Dims } from "../sizechart/chart.ts";
import { giantSpeciesId } from "./giant.ts";
import { realOf, realScale } from "./realSize.ts";

export const SIZES_KEY = "polio.sandbox.sizes.v1";
const KEY = SIZES_KEY;

/** A model's key: its file's name without the folder, the query or the extension (one take = one size). */
export function sizeKey(url: string): string {
  const path = (() => { try { return new URL(url, "http://x").searchParams.get("path") ?? url; } catch { return url; } })();
  return decodeURIComponent(path.split(/[?#]/)[0]!.split("/").pop() ?? path).replace(/\.(glb|gltf|blend)$/i, "").toLowerCase();
}

function read(): Record<string, number> {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>; return v && typeof v === "object" ? v : {}; } catch { return {}; }
}

/** The size saved for a model: this file's own slider, else 📏 the size chart's (null: never set, or set back to 1). `measure`: this file's own size, asked only when the chart needs it. */
export function savedSize(url: string, measure?: () => Dims | null): number | null {
  if (typeof localStorage === "undefined") return null;
  const own = ownSize(url);
  if (own) return own;
  const v = chartScale(url, measure) ?? lifeSize(url, measure);
  return v && Math.abs(v - 1) > 1e-3 ? v : null;
}
/** 🦖 C129FIGHT: a boss file the chart does not know (it lives outside creatures/): J's height for that boss, else its real size. */
function lifeSize(url: string, measure?: () => Dims | null): number | null {
  if (!realOf(url)) return null;
  let own = cameOf(url);
  if (!own && measure) { own = measure(); if (own) noteCame(url, own); }
  const id = giantSpeciesId("", url), tall = id ? savedChart().mobs[id]?.height : undefined;
  return own && tall ? tall / own.h : realScale(url, own);
}
/** Only what this file's own slider was set to. */
export function ownSize(url: string): number | null {
  const v = read()[sizeKey(url)];
  return typeof v === "number" && v > 0 && (Math.abs(v - 1) > 1e-3 || realOf(url)) ? v : null;
}

/** Keeps a model's size (1 forgets it). */
export function saveSize(url: string, size: number) {
  try {
    const all = read(), k = sizeKey(url);
    /* a boss set to 1× is meant: forgotten, it would jump back to its real size */
    if (Math.abs(size - 1) < 1e-3 && !realOf(url)) delete all[k]; else all[k] = Math.round(size * 100) / 100;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* this visit only */ }
}

/** 🦖 C129FIGHT: forgets the slider, so the model is its chart or real size again. */
export function forgetSize(url: string) {
  try { const all = read(); delete all[sizeKey(url)]; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* this visit only */ }
}

/**
 * 🌫 SANDREAL3 (J, 11 Dec: "my size and all these settings should autosave for me"): the rest of a model's sandbox
 * settings (pace, glow), kept the same way as its size, per model file, the moment they change; the sandbox puts them
 * all back when the model comes in (the size was only put back while its pane happened to be open).
 */
const SETTINGS = "polio.sandbox.settings.v1";
export type ModelSettings = { pace?: number; glow?: number };
export function savedSettings(url: string): ModelSettings {
  if (typeof localStorage === "undefined") return {};
  try { const v = (JSON.parse(localStorage.getItem(SETTINGS) ?? "{}") as Record<string, ModelSettings>)[sizeKey(url)]; return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function saveSetting(url: string, key: keyof ModelSettings, v: number) {
  try {
    const all = JSON.parse(localStorage.getItem(SETTINGS) ?? "{}") as Record<string, ModelSettings>, k = sizeKey(url);
    const one = { ...(all[k] ?? {}) };
    if (Math.abs(v - 1) < 1e-3) delete one[key]; else one[key] = Math.round(v * 100) / 100;
    if (Object.keys(one).length) all[k] = one; else delete all[k];
    localStorage.setItem(SETTINGS, JSON.stringify(all));
  } catch { /* this visit only */ }
}

/** The line the modelling lane reads for the next takes of this model. */
export function sizeLine(name: string, url: string, size: number): string {
  return `size: ${sizeKey(url)} ${size.toFixed(2)}× (J's size for "${name}" in the sandbox; build its next iterations at this size: detail, proportions and clips scaled to it)`;
}

/** How many times a size was put on a model since the page opened (tests: a slider drag applies a few, never one per step). */
let calls = 0;
export const sizeCalls = () => calls;
export const countSize = () => { calls++; };
