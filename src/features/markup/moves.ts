"use client";
/**
 * 🧲 SHIFT: WHAT J PICKS UP, AND WHERE HE WOULD DROP IT (J, 2026-11-16: "being able to drag and drop all the things
 * im drawing over is important").
 *
 * With ✥ Move, a press picks up the thing under it, a board part or a part of the Builder's own panels, the same
 * thing a stroke would register (`subjectOf`). Where it would land is read from what is under the pointer: the
 * first quarter of a part is "before" it, the last quarter "after" it, the middle "inside" a part that holds
 * parts, else a swap: `landingOf` in edits.ts.
 *
 * Only the layer changes: a see-through copy of the part is drawn in it. The board and the page are never touched.
 */
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { parentOf } from "@/features/studio/owner";
import { refOf, type Row } from "@/features/editbatch/batch";
import { landingOf, landingWords, nameOf, placeWords, type Landing, type Part, type Relation, type Spot } from "./edits";
import { describe, LAYER, nameable, subjectOf, type Box, type Registered } from "./register";

const inLayer = (el: Element) => !!el.closest(LAYER);
const boxOfEl = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };

/** The thing J presses on, under the layer. */
export function pickAt(x: number, y: number): Element | null {
  const top = document.elementsFromPoint(x, y).find((e) => !inLayer(e));
  /* 🎯 CROSSCHIP: the drawing inside a key is the key: taking out only its icon is never what was meant. */
  const key = top?.closest("svg")?.closest("button, a, [role=button]") ?? null;
  return key && !key.closest("[data-node-id]") ? key : subjectOf(top ?? null);
}

/*
 * The board is drawn flat: which part holds which is read from the parts' boxes in the store (`parentOf`, the
 * same rule the board's own moves use), worked out once for the parts as they are (Mark up never changes them).
 */
let held: { nodes: readonly StudioNode[]; parent: Map<string, string | null>; kids: Map<string, string[]> } | null = null;
function board() {
  const nodes = useStudio.getState().nodes;
  if (held?.nodes === nodes) return held;
  const parent = new Map<string, string | null>(), kids = new Map<string, string[]>();
  const byPage = new Map<string, StudioNode[]>();
  for (const n of nodes) byPage.set(n.pageId, [...(byPage.get(n.pageId) ?? []), n]);
  for (const n of nodes) {
    const p = parentOf(byPage.get(n.pageId) ?? [], n);
    const id = p && p.id !== n.id ? p.id : null;
    parent.set(n.id, id);
    if (id) kids.set(id, [...(kids.get(id) ?? []), n.id]);
  }
  held = { nodes, parent, kids };
  return held;
}
/** For the checks: which part holds which, by id. */
export const boardParents = (): Record<string, string | null> => Object.fromEntries(board().parent);
const partEl = (id: string | null | undefined) => (id ? document.querySelector(`[data-node-id="${CSS.escape(id)}"]`) : null);
const idOf = (el: Element) => el.getAttribute("data-node-id");

/** The thing a part sits in: for a board part, the part round it (none: the page itself); else the next thing up that can be named. */
export function holderOf(el: Element): Element | null {
  const id = idOf(el);
  if (!id) return subjectOf(el.parentElement);
  return partEl(board().parent.get(id));
}
/** Whether a part holds other parts. */
function holdsParts(el: Element): boolean {
  const id = idOf(el);
  if (id) return !!board().kids.get(id)?.length;
  return [...el.querySelectorAll("*")].slice(0, 400).filter((e) => nameable(e) && subjectOf(e) === e).length >= 2;
}
/** Whether `a` is `b` or sits somewhere inside it. */
function within(a: Element, b: Element): boolean {
  if (a === b || b.contains(a)) return true;
  const ia = idOf(a), ib = idOf(b);
  if (!ia || !ib) return false;
  const up = board().parent;
  for (let p = up.get(ia), i = 0; p && i < 50; p = up.get(p), i++) if (p === ib) return true;
  return false;
}

/** The parts beside this one (it included), in reading order, and whether they run across (a row) or down. */
export function besideOf(el: Element): { list: Element[]; across: boolean } {
  const holder = holderOf(el);
  const scope: ParentNode = holder ?? document.body;
  const id = idOf(el);
  const pool = id
    ? (() => { const b = board(), up = b.parent.get(id) ?? null, page = b.nodes.find((x) => x.id === id)?.pageId; return b.nodes.filter((n) => n.pageId === page && (b.parent.get(n.id) ?? null) === up).map((n) => partEl(n.id)).filter((e): e is Element => !!e); })()
    : [...scope.querySelectorAll("*")].slice(0, 2000).filter((e) => nameable(e) && subjectOf(e) === e && holderOf(e) === holder);
  const list = pool.filter((e) => !inLayer(e) && e.getBoundingClientRect().width > 0).slice(0, 400);
  if (!list.includes(el)) list.push(el);
  const r = el.getBoundingClientRect();
  const across = list.some((o) => {
    if (o === el) return false;
    const q = o.getBoundingClientRect(), overlap = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top);
    return overlap > 0.5 * Math.min(q.height, r.height) && (q.right <= r.left + 2 || q.left >= r.right - 2);
  });
  list.sort((a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return across ? p.left - q.left || p.top - q.top : p.top - q.top || p.left - q.left; });
  return { list, across };
}

/** 🧮 EDITBATCH: a holder's parts in order, as they stand: none on a long row, or with two parts that cannot be told apart. */
function rowOf(holder: Element | null, list: readonly Element[]): Row | undefined {
  if (!list.length || list.length > 24 || (!holder && !idOf(list[0]!))) return undefined;
  const seats = list.map((e) => { const p = describe(e, "near"); return { ref: refOf(p), name: nameOf(p) }; });
  if (new Set(seats.map((s) => s.ref)).size !== seats.length) return undefined;
  const h = holder ? describe(holder, "near") : null;
  return { in: h ? refOf(h) : "page", inName: h ? nameOf(h) : "", seats };
}

/** A part as the press names it, with where it sits among the parts beside it. */
export function partOf(el: Element, how: Registered["how"] = "moved"): Part {
  const d: Part = describe(el, how);
  const { list, across } = besideOf(el);
  const holder = holderOf(el);
  const row = rowOf(holder, list);
  if (row) d.row = row;
  if (list.length > 1 || holder) d.place = placeWords(list.indexOf(el), list.length, holder ? nameOf(describe(holder, "near")) : undefined, across);
  return d;
}

/** How a part is pointed at in a landing: its node id on the board, else its own attribute, else its words. */
export { refOf };

export type Over = { el: Element; part: Part; relation: Relation | "swap"; line: Box; words: string; spot?: Spot; mark?: Box; row?: Row };

/** The parts a part holds, as J sees them, without the one being moved. */
function kidsOf(el: Element, moving: Element): Element[] {
  const id = idOf(el);
  const pool = id
    ? (board().kids.get(id) ?? []).map((k) => partEl(k)).filter((e): e is Element => !!e)
    : [...el.querySelectorAll("*")].slice(0, 2000).filter((e) => nameable(e) && subjectOf(e) === e && holderOf(e) === el);
  return pool.filter((e) => { if (inLayer(e) || within(e, moving)) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).slice(0, 400);
}

/**
 * 🧰 MBAR: where inside a part a drop falls: beside the held part nearest the pointer, before it when the pointer
 * is on its near half (left of its middle in a row, above it in a column), after it otherwise.
 */
function spotIn(el: Element, x: number, y: number, moving: Element): { spot: Spot; mark: Box; row?: Row } | null {
  const kids = kidsOf(el, moving);
  if (!kids.length) return null;
  const far = (e: Element) => { const r = e.getBoundingClientRect(); return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); };
  const near = kids.reduce((a, b) => (far(b) < far(a) ? b : a));
  const r = near.getBoundingClientRect();
  /* Which way the held parts run, from the ones in line with the nearest. */
  const across = kids.some((o) => { if (o === near) return false; const q = o.getBoundingClientRect(); return Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 0.5 * Math.min(q.height, r.height) && (q.right <= r.left + 2 || q.left >= r.right - 2); })
    || (kids.length === 1 && r.width < el.getBoundingClientRect().width * 0.6);
  const relation = (across ? x < r.left + r.width / 2 : y < r.top + r.height / 2) ? "before" : "after";
  const order = [...kids].sort((a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return across ? p.top - q.top > Math.min(p.height, q.height) / 2 || q.top - p.top > Math.min(p.height, q.height) / 2 ? p.top - q.top : p.left - q.left : p.top - q.top || p.left - q.left; });
  const i = order.indexOf(near);
  const d = describe(near, "near");
  const b = boxOfEl(near), t = 3;
  const mark: Box = across ? { x: relation === "before" ? b.x - t : b.x + b.w, y: b.y, w: t, h: b.h } : { x: b.x, y: relation === "before" ? b.y - t : b.y + b.h, w: b.w, h: t };
  const row = rowOf(el, order);
  return { ...(row ? { row } : {}), spot: { relation, of: refOf(d), ofName: nameOf(d), ...(relation === "before" && i === 0 ? { edge: "start" as const } : relation === "after" && i === order.length - 1 ? { edge: "end" as const } : {}) }, mark };
}

/** Where the part `moving` would land if dropped at (x, y): what is under the pointer, other than the part itself and what is in it. */
export function landingAt(x: number, y: number, moving: Element): Over | null {
  let el: Element | null = null;
  for (const e of document.elementsFromPoint(x, y)) {
    if (inLayer(e)) continue;
    const s = subjectOf(e);
    if (s && !within(s, moving)) { el = s; break; }
  }
  if (!el || el === document.body) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const { across } = besideOf(el);
  const frac = across ? (x - r.left) / r.width : (y - r.top) / r.height;
  const sameParent = holderOf(el) === holderOf(moving);
  const relation = within(moving, el) ? (frac < 0.25 ? "before" : frac > 0.75 ? "after" : "inside") : landingOf(frac, { sameParent, holdsParts: holdsParts(el), movingHolds: holdsParts(moving) });
  const b = boxOfEl(el), t = 3;
  const line: Box = relation === "before" ? (across ? { x: b.x - t, y: b.y, w: t, h: b.h } : { x: b.x, y: b.y - t, w: b.w, h: t })
    : relation === "after" ? (across ? { x: b.x + b.w, y: b.y, w: t, h: b.h } : { x: b.x, y: b.y + b.h, w: b.w, h: t })
    : b;
  const part = partOf(el, "dropped-on");
  const where = relation === "inside" ? spotIn(el, x, y, moving) : null;
  const words = relation === "swap" ? `swap with "${nameOf(part)}"` : landingWords(relation, nameOf(part), where?.spot);
  return { el, part, relation, line, words, ...(where ?? {}) };
}

/** The landing a drop records. */
export const landingFrom = (o: Over): Landing => ({ relation: o.relation as Relation, of: refOf(o.part), ofName: nameOf(o.part), words: o.words, ...(o.spot ? { beside: o.spot } : {}), ...((r) => (r ? { row: r } : {}))(o.relation === "inside" ? o.row : o.part.row) });

/** A copy of a part for the layer: the same look, nothing in it that the page could mistake for the part itself. */
export function copyOf(el: Element): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  for (const e of [c, ...c.querySelectorAll("*")]) {
    e.removeAttribute("id");
    for (const a of [...e.attributes]) if (a.name.startsWith("data-") || a.name.startsWith("aria-")) e.removeAttribute(a.name);
    if (e instanceof HTMLVideoElement) { e.autoplay = false; e.removeAttribute("autoplay"); }
    if (e instanceof HTMLIFrameElement) e.removeAttribute("src");
  }
  const w = (el as HTMLElement).offsetWidth || el.getBoundingClientRect().width;
  const h = (el as HTMLElement).offsetHeight || el.getBoundingClientRect().height;
  Object.assign(c.style, { position: "absolute", left: "0px", top: "0px", right: "auto", bottom: "auto", margin: "0", width: `${w}px`, height: `${h}px`, transform: "none", pointerEvents: "none", transformOrigin: "0 0" });
  c.inert = true;
  return c;
}

/** The scale a copy is drawn at: the part's size on screen over its own size (the board is drawn scaled). */
export const scaleOf = (el: Element) => { const w = (el as HTMLElement).offsetWidth; return w ? el.getBoundingClientRect().width / w : 1; };

export { boxOfEl };
