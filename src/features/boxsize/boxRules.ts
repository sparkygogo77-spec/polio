/**
 * 🔷 BOXEDIT (J, 8 Dec 2026 20:05: "allow me to resize EVERY box in interfaces and confirm immediately uploads it";
 * 17:44: "I also want fonts to be resized with boxes for simplicity instead of me having to cycle a number").
 *
 * The plain rules of the box sizer, free of imports so a node test reads them with no page:
 *
 *   · a BOX is any framed thing in the Builder (a border, a fill or a shadow), found under the pointer while Alt is held;
 *   · its EDGES (right, bottom) size the box alone; its CORNER sizes the box and everything in it together, words and
 *     icons too (the words follow the box: no number to cycle);
 *   · a size is kept at once, per box, by a CSS selector that finds only that box, and drawn as one style sheet, so it
 *     holds on every visit with nothing watching the page;
 *   · a double-click on a handle puts that box back as it was.
 */

export type Handle = "e" | "s" | "se";
/** One box's size: its width and height on screen (px) and how much its words and icons are scaled (1 = as built). */
export interface Sized { w: number; h: number; f: number; clip?: boolean }
export type Sizes = Record<string, Sized>;
export const SIZES_KEY = "polio.box-sizes.v1";

export const MIN_W = 40, MIN_H = 24, MIN_F = 0.5, MAX_F = 3;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Where a drag of `handle` by (dx, dy) leaves a box that started at `s`. */
export function dragTo(s: Sized, handle: Handle, dx: number, dy: number): Sized {
  if (handle === "e") return { ...s, w: Math.round(Math.max(MIN_W, s.w + dx)) };
  if (handle === "s") return { ...s, h: Math.round(Math.max(MIN_H, s.h + dy)), clip: true };
  /* The corner scales the whole box: the drag read along the box's own diagonal, words and all by the same amount. */
  let r = ((s.w + dx) * s.w + (s.h + dy) * s.h) / (s.w * s.w + s.h * s.h);
  r = clamp(r, Math.max(MIN_W / s.w, MIN_H / s.h, MIN_F / s.f), MAX_F / s.f);
  return { ...s, w: Math.round(s.w * r), h: Math.round(s.h * r), f: Math.round(s.f * r * 1000) / 1000 };
}

/** Reads what was kept, dropping anything that is not a size (an older or hand-edited save never breaks the page). */
export function readSizes(raw: string | null | undefined): Sizes {
  let v: unknown;
  try { v = raw ? JSON.parse(raw) : null; } catch { return {}; }
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Sizes = {};
  for (const [k, s] of Object.entries(v as Record<string, unknown>)) {
    if (!safeSelector(k) || !s || typeof s !== "object") continue;
    const { w, h, f, clip } = s as Record<string, unknown>;
    if (!num(w) || !num(h) || !num(f) || w < MIN_W || h < MIN_H || f < MIN_F || f > MAX_F) continue;
    out[k] = { w, h, f, ...(clip === true ? { clip: true } : {}) };
  }
  return out;
}

/** A selector the sheet may carry: no braces, no at-rules, no comments, short. */
export const safeSelector = (s: string) => typeof s === "string" && s.length > 0 && s.length <= 400 && !/[{}@;]|\/\*|<\//.test(s);

/** The one style sheet that draws every kept size. The box keeps its size on screen; its insides scale by `f` (zoom). */
export function sizesCss(sizes: Sizes): string {
  return Object.entries(sizes)
    .filter(([k]) => safeSelector(k))
    .map(([k, s]) => {
      const f = Math.round(s.f * 1000) / 1000;
      const w = Math.round((s.w / f) * 10) / 10, h = Math.round((s.h / f) * 10) / 10;
      return `${k}{width:${w}px!important;height:${h}px!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;flex:none!important;box-sizing:border-box!important;${f !== 1 ? `zoom:${f}!important;` : ""}${s.clip ? "overflow:auto!important;" : ""}}`;
    })
    .join("\n");
}

/** The words the sizer shows beside a box while it is held. */
export const sizeWords = (s: Sized) => `${Math.round(s.w)}×${Math.round(s.h)}${s.f !== 1 ? ` · words ${Math.round(s.f * 100)}%` : ""}`;

/* ---- finding the box and naming it -------------------------------------------------------------------------- */

/** Attribute names that change while the page runs (a press, a hover, a state): never a box's name. */
const MOVING = /(^|-)(state|hover|open|on|pressed|selected|active|doing|mood|tint|side|now|at|shows|variant|current|dead|lit|count|n|x|y|w|h)$/;
/** Which of an element's attributes can name it in a selector, best first: an empty data- mark, its id, a short data- value. */
export function namesOf(attrs: readonly { name: string; value: string }[]): string[] {
  const out: { s: string; rank: number }[] = [];
  for (const { name, value } of attrs) {
    if (name === "id" && /^[A-Za-z][\w-]{0,60}$/.test(value) && !/:r\w*:|radix|^r\d/.test(value)) out.push({ s: `#${value}`, rank: 1 });
    if (!name.startsWith("data-") || MOVING.test(name) || !/^data-[\w-]+$/.test(name)) continue;
    if (value === "") out.push({ s: `[${name}]`, rank: 0 });
    else if (value.length <= 48 && /^[\w .:/#-]+$/.test(value) && !/^\d+(\.\d+)?$/.test(value)) out.push({ s: `[${name}="${value}"]`, rank: 2 });
  }
  return out.sort((a, b) => a.rank - b.rank).map((x) => x.s);
}
