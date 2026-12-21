// Storage is passed in so blocked browser storage and Node use the same rules.
type Store = Pick<Storage, "getItem" | "setItem">;
export type RatingBox = "rating" | "models" | "customize";
const prefix = "polio.rate.float.";

export function boxOpen(store: Store, box: RatingBox) {
  let value;
  try { value = store.getItem(prefix + box); } catch {}
  return value === "1" || (value !== "0" && box !== "customize");
}

export function saveBox(store: Store, box: RatingBox, open: boolean) {
  try { store.setItem(prefix + box, open ? "1" : "0"); } catch {}
}

export function clampScale(value: number) {
  return Number.isFinite(value) ? Math.round(Math.max(0.4, Math.min(2.5, value)) * 20) / 20 : 1;
}

export function readScale(store: Store, model: string) {
  try {
    const raw = store.getItem(prefix + "scale." + model);
    if (raw?.trim()) return clampScale(Number(raw));
  } catch {}
  return 1;
}

export function saveScale(store: Store, model: string, value: number) {
  const scale = clampScale(value);
  try { store.setItem(prefix + "scale." + model, String(scale)); } catch {}
  return scale;
}

export function selectPart(parts: readonly string[], part: string | null) {
  return part && parts.includes(part) ? part : null;
}

export function notesAction(visible: boolean) {
  return visible ? { label: "Notes", action: "close" } as const
    : { label: "Restore Notes", action: "restore" } as const;
}

/*
 * 🌌 W23 VOID (J: "the floating neighborhood models should be in a void instead of this sandbox its not a mob or a
 * item"): a place (a neighbourhood, a city, a house, a map, terrain) opens alone in a clean void, never as a guest of
 * the sandbox or on the anvil. One press on the view's Void / Sandbox key swaps, and the choice is kept per model.
 */
export type Backdrop = "void" | "sandbox";
/** Words that make a file a place, matched anywhere in a word of its name or folders. */
const PLACE_IN = ["neighborhood", "neighbourhood", "citadel", "nuketown", "building", "terrain", "house", "skyline", "town"];
/** Short words that only count at the start of a word ("cityblock", "cruiseship"), never inside one ("capacity"). */
const PLACE_START = ["city", "cities", "cruise"];
/** Words that only count whole ("map", "maps"), so "mapleleaf" or "mammoth" stay creatures and items. */
const PLACE_WHOLE = ["map", "maps", "level", "arena"];

/** The words of a model's name and file path: lower case, split at every non-letter and every camelCase step. */
export function nameWords(...names: readonly (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const raw of names) {
    if (!raw) continue;
    let s = raw;
    try { s = decodeURIComponent(raw); } catch { /* keep it as it is */ }
    s = s.replace(/\.(glb|gltf|fbx|obj|blend|vox)\b/gi, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
    for (const w of s.toLowerCase().split(/[^a-z]+/)) if (w) out.push(w);
  }
  return out;
}

/** Whether this model is a place (architecture, a city, a map, terrain) rather than a mob or an item. */
export function isArchitectural(...names: readonly (string | null | undefined)[]): boolean {
  return nameWords(...names).some((w) => PLACE_IN.some((p) => w.includes(p)) || PLACE_START.some((p) => w.startsWith(p)) || PLACE_WHOLE.includes(w));
}

/** A place opens in the void; everything else keeps its sandbox (its anvil, its creature world). */
export function defaultBackdrop(...names: readonly (string | null | undefined)[]): Backdrop {
  return isArchitectural(...names) ? "void" : "sandbox";
}

export function readBackdrop(store: Store, model: string, ...names: readonly (string | null | undefined)[]): Backdrop {
  try {
    const v = store.getItem(prefix + "backdrop." + model);
    if (v === "void" || v === "sandbox") return v;
  } catch {}
  return defaultBackdrop(model, ...names);
}

export function saveBackdrop(store: Store, model: string, value: Backdrop) {
  try { store.setItem(prefix + "backdrop." + model, value); } catch {}
  return value;
}

/*
 * ✂️ W23 FRAGMENTS (J: "i need more fragmentation of the selectable parts for the customization"): every part name is
 * kept, and under it the finer pieces it is made of: a compound card name ("slide+frame", "grip / mag") is split into
 * its parts, and a long mesh name ("upper_receiver_rail") into its words, so each can be picked alone. Mesh leaves and
 * their parent groups both show, parents first.
 */
export interface PartChip { id: string; parent: string | null }
const COMPOUND = /\s*(?:\+|\/|,|&|\||;|\band\b)\s*/i;
/** Words that say nothing about which part it is. */
const GENERIC = new Set(["mesh", "part", "parts", "node", "geo", "geom", "geometry", "obj", "object", "lod", "group", "root", "scene", "primitive", "mat", "material", "the", "of", "left", "right", "l", "r"]);

/** The finer pieces of one part name (not the name itself); nothing when it has no finer pieces. */
export function fragmentsOf(id: string): string[] {
  const out: string[] = [];
  const add = (s: string) => { const t = s.trim(); if (t && t !== id && !out.includes(t)) out.push(t); };
  const pieces = id.split(COMPOUND).filter(Boolean);
  if (pieces.length > 1) pieces.forEach(add);
  for (const piece of pieces) {
    const words = piece.replace(/([a-z])([A-Z])/g, "$1 $2").split(/[\s_.\-:]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !GENERIC.has(w.toLowerCase()));
    if (words.length > 1) words.forEach(add);
  }
  return out;
}

/** Every selectable part: each name, then its finer pieces (each piece once, under the first name that has it). */
export function fragmentParts(ids: readonly string[], limit = 600): PartChip[] {
  const seen = new Set<string>();
  const out: PartChip[] = [];
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, parent: null });
    for (const f of fragmentsOf(id)) {
      if (seen.has(f)) continue;
      seen.add(f);
      out.push({ id: f, parent: id });
    }
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}

/*
 * ↶ W23 UNDO (J: "need an undo ctrl z for changes here"): one stack for the floating view's customization: a scale,
 * a part picked, a backdrop swapped. Each step is the way back; Ctrl+Z (Cmd+Z) takes the newest. A run of slider moves
 * on the same thing (`merge`) within `mergeMs` is one step, so one Ctrl+Z puts the whole drag back.
 */
export interface UndoStep { kind: string; label: string; back: () => void; at: number }
export class UndoStack {
  private steps: UndoStep[] = [];
  private limit: number;
  private mergeMs: number;
  constructor(limit = 50, mergeMs = 600) { this.limit = limit; this.mergeMs = mergeMs; }
  get size() { return this.steps.length; }
  peek(): UndoStep | null { return this.steps[this.steps.length - 1] ?? null; }
  /** Keep a way back. With `merge`, a step of the same kind right after the last keeps the older way back (the drag's start). */
  push(kind: string, label: string, back: () => void, merge = false, now = Date.now()): void {
    const last = this.peek();
    if (merge && last && last.kind === kind && now - last.at < this.mergeMs) { last.at = now; return; }
    this.steps.push({ kind, label, back, at: now });
    if (this.steps.length > this.limit) this.steps.splice(0, this.steps.length - this.limit);
  }
  /** Take the newest step back; its label, or null when there is nothing to undo. */
  undo(): string | null {
    const s = this.steps.pop();
    if (!s) return null;
    try { s.back(); } catch { /* the thing it changed is gone */ }
    return s.label;
  }
  clear(): void { this.steps = []; }
}

/** Whether a key press is the undo key (Ctrl+Z, or Cmd+Z on a Mac), not redo (Shift) and not typed into a field. */
export function isUndoKey(e: { key?: string; code?: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }, typing = false): boolean {
  return !typing && !!(e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.code === "KeyZ" || e.key?.toLowerCase() === "z");
}
