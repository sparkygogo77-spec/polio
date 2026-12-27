/**
 * 🎞 VIEWER part 4 (J, 28 Nov 2026: "another button that instantly screenshots my camera angle of the model as a
 * reference"): the stills J takes of a model, each with the camera it was taken from, so a press goes back there.
 *
 * Kept in this browser per model (localStorage `polio.model-refs.v1`, the newest 12 of each of the newest 8 models),
 * small JPEGs. They go with the model's next Mark up send to the Helper once the Helper takes them (the Helper half is a
 * plan in Pleo/handovers/open/viewer.md); until then they stay here and "Save" downloads one.
 */
import { create } from "zustand";
import { hearOtherTabs, isPlain, parsed } from "@/core/otherTabs";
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

/** The ids of the stills J dropped, newest last. A still missing from the browser's list may only have been too much for it. */
const GONE = "polio.model-refs.gone.v1";
const MAX_GONE = 200;

type All = Record<string, { at: number; refs: ModelRef[] }>;
function readAll(): All {
  try {
    const v = parsed(localStorage.getItem(KEY));
    return isPlain(v) ? (Object.fromEntries(Object.entries(v).filter(([, m]) => isPlain(m) && Array.isArray(m.refs))) as All) : {};
  } catch { return {}; }
}
/** Dropped in this tab: known here even when the browser had no room to note it. */
const goneHere = new Set<string>();
function readGone(): string[] {
  try { const v = parsed(localStorage.getItem(GONE)); return Array.isArray(v) ? v.filter((id) => typeof id === "string") : []; } catch { return []; }
}
/** This tab's stills and the browser's, by model and still id, the newest of each model, without the ones J dropped. */
function joined(mine: All, saved: All): All {
  const gone = new Set([...readGone(), ...goneHere]), out: All = {};
  for (const model of new Set([...Object.keys(mine), ...Object.keys(saved)])) {
    const own = mine[model], theirs = saved[model];
    const byId = new Map([...(theirs?.refs ?? []), ...(own?.refs ?? [])].filter((r) => r && !gone.has(r.id)).map((r) => [r.id, r]));
    const refs = [...byId.values()].sort((x, y) => x.at - y.at).slice(-MAX_REFS);
    if (!refs.length) continue;
    /* Nothing new for this model: the same object, so nothing on screen is drawn again. */
    const as = own && own.refs.length === refs.length && refs.every((r, i) => r === own.refs[i]);
    out[model] = as && own.at >= (theirs?.at ?? 0) ? own : { at: Math.max(own?.at ?? 0, theirs?.at ?? 0), refs };
  }
  return out;
}
function writeAll(all: All) {
  const keys = Object.keys(all).sort((a, b) => all[b]!.at - all[a]!.at).slice(0, MAX_MODELS);
  /* Lists of its own: what does not fit leaves the browser's copy, not this tab's. */
  const kept: All = Object.fromEntries(keys.map((k) => [k, { ...all[k]!, refs: [...all[k]!.refs] }]));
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

export function addRef(model: string, ref: Omit<ModelRef, "id" | "at">): ModelRef {
  const r: ModelRef = { ...ref, id: Math.random().toString(36).slice(2, 10), at: Date.now() };
  const mine = useRefs.getState().all;
  const all = joined({ ...mine, [model]: { at: r.at, refs: [...(mine[model]?.refs ?? []), r] } }, readAll());
  useRefs.setState({ all });
  writeAll(all);
  return r;
}

export function removeRef(model: string, id: string) {
  if (!useRefs.getState().all[model]) return;
  goneHere.add(id);
  const all = joined(useRefs.getState().all, readAll());
  useRefs.setState({ all });
  writeAll(all);
  /* After the stills: taking one out is what makes the room. */
  try { localStorage.setItem(GONE, JSON.stringify([...readGone().filter((x) => x !== id), id].slice(-MAX_GONE))); } catch { /* this visit only */ }
}

/* Another tab took a still, or dropped one: shown here, nothing written back. */
for (const key of [KEY, GONE]) hearOtherTabs(key, () => useRefs.setState({ all: joined(useRefs.getState().all, readAll()) }));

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
