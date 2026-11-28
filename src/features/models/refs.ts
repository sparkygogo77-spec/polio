/**
 * 🎞 VIEWER part 4 (J, 28 Nov 2026: "another button that instantly screenshots my camera angle of the model as a
 * reference"): the stills J takes of a model, each with the camera it was taken from, so a press goes back there.
 *
 * Kept in this browser per model (localStorage `polio.model-refs.v1`, the newest 12 of each of the newest 8 models),
 * small JPEGs. They go with the model's next Mark up send to the Helper once the Helper takes them (the Helper half is a
 * plan in Pleo/handovers/open/viewer.md); until then they stay here and "Save" downloads one.
 */
import { create } from "zustand";
import type { FollowCode } from "./viewer";

export interface ModelRef {
  id: string;
  /** When it was taken (ms). */
  at: number;
  /** The frame of the take it was taken on (1-based), and whether the take was paused. */
  frame: number | null;
  /** The take's time in seconds when it was taken (the exact moment; `frame` is what the bar showed). */
  time?: number | null;
  /** The camera: place and aim (three.js, Y up), lens, and the game camera it rode with, if any. */
  cam: { p: [number, number, number]; t: [number, number, number]; fov: number; follow: FollowCode | null };
  /** A small JPEG data URL of the view. */
  picture: string;
}

const KEY = "polio.model-refs.v1";
export const MAX_REFS = 12;
const MAX_MODELS = 8;

type All = Record<string, { at: number; refs: ModelRef[] }>;
function readAll(): All {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as All) : {}; } catch { return {}; }
}
function writeAll(all: All) {
  const keys = Object.keys(all).sort((a, b) => all[b]!.at - all[a]!.at).slice(0, MAX_MODELS);
  const kept: All = Object.fromEntries(keys.map((k) => [k, all[k]!]));
  /* Too big for the browser's store: drop the oldest stills until it fits. */
  for (let i = 0; i < 40; i++) {
    try { localStorage.setItem(KEY, JSON.stringify(kept)); return; } catch {
      const oldest = Object.keys(kept).sort((a, b) => kept[a]!.at - kept[b]!.at)[0];
      if (!oldest) return;
      kept[oldest]!.refs.shift();
      if (!kept[oldest]!.refs.length) delete kept[oldest];
    }
  }
}

export const useRefs = create<{ all: All }>()(() => ({ all: typeof window === "undefined" ? {} : readAll() }));
export const refsOf = (model: string): ModelRef[] => useRefs.getState().all[model]?.refs ?? [];

export function addRef(model: string, ref: Omit<ModelRef, "id" | "at">): ModelRef {
  const r: ModelRef = { ...ref, id: Math.random().toString(36).slice(2, 10), at: Date.now() };
  const all = { ...useRefs.getState().all };
  all[model] = { at: r.at, refs: [...(all[model]?.refs ?? []), r].slice(-MAX_REFS) };
  useRefs.setState({ all });
  writeAll(all);
  return r;
}

export function removeRef(model: string, id: string) {
  const all = { ...useRefs.getState().all };
  const had = all[model];
  if (!had) return;
  all[model] = { ...had, refs: had.refs.filter((r) => r.id !== id) };
  if (!all[model]!.refs.length) delete all[model];
  useRefs.setState({ all });
  writeAll(all);
}

/** A canvas picture made small: JPEG, at most `maxW` wide. */
export async function smallJpeg(dataUrl: string, maxW = 480): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const k = Math.min(1, maxW / Math.max(1, img.naturalWidth));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext("2d")!;
  /* A floating model's canvas is see-through: the still gets the viewer's dark ground behind it. */
  g.fillStyle = "#16121f";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
