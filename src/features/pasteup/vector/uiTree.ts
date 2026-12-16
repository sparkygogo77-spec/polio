/**
 * 🧩 UIEDITOR (J, 16 Dec 2026, from his Gemini pack's "Universal UI editor" plan): any interface as one tree of boxes.
 *
 * Three ways in, one shape out (`UiNode`):
 *   - VISION   a pasted picture read by Gemini (`geminiAsk` → `readGeminiTree`), or cut locally (`fromDissect`) when
 *              Gemini is not there;
 *   - DOM      a live element tree: a page's elements, or a Windows window's UI Automation tree (`fromUia`, from the
 *              Helper's POST /capture/window);
 *   - MEASURED a part tied to its code file and line (the Builder's own parts, `hooks.json`).
 * `boxesOf` flattens the tree into the boxes J drags: each keeps its parent, depth and where it came from.
 * Pure: no DOM, no React (node tests import it as it is).
 */

export type Source = "MEASURED" | "DOM" | "VISION";
export interface Box { x: number; y: number; w: number; h: number }
export interface UiNode {
  id: string;
  /** What kind of part it is (TopNav, Button, DataGrid…). */
  role: string;
  /** Its words, when it has any. */
  label: string;
  box: Box;
  source: Source;
  /** "file:line" for MEASURED, a selector or UI Automation id for DOM. */
  where?: string;
  states?: string[];
  children: UiNode[];
}
export interface Tokens { colours: Record<string, string>; spacing: number[]; fonts: string[]; radii: number[] }
export interface UiTree { w: number; h: number; root: UiNode[]; tokens: Tokens; notes: string[] }
/** A box J drags: flat, with its parent and depth kept. */
export interface UiBox extends Box { id: string; parent: string | null; depth: number; role: string; label: string; source: Source; where?: string }

export const EMPTY_TOKENS: Tokens = { colours: {}, spacing: [], fonts: [], radii: [] };
const MAX_NODES = 400;
const MAX_DEPTH = 8;

/** What Gemini is asked, with the picture beside it. The answer is JSON only, boxes in the picture's own pixels. */
export function geminiAsk(w: number, h: number): string {
  return [
    `This picture is a screenshot of a user interface, ${w}×${h} pixels.`,
    "Break it into its real components as a tree (navigation bars, toolbars, panels, cards, lists, rows, buttons, inputs, icons, labels, tables, status pills, modals).",
    "Answer with ONE json code block and nothing else, in exactly this shape:",
    '{"components":[{"role":"TopNav","label":"words on it","box":{"x":0,"y":0,"w":100,"h":40},"states":["active"],"children":[ …same shape… ]}],',
    ' "tokens":{"colours":{"background":"#hex","surface":"#hex","accent":"#hex","text":"#hex"},"spacing":[4,8,16],"fonts":["Inter 14 400"],"radii":[6]},',
    ' "notes":["overlapping controls, unreadable contrast or redundant panels worth cleaning up"]}',
    `Every box is in this picture's pixels (x from the left, y from the top, 0 to ${w} and 0 to ${h}); a child's box sits inside its parent's.`,
    "Use the words you can read for labels. At most 6 levels deep.",
  ].join("\n");
}

/** The JSON inside an answer: a ```json block, else the first balanced {...} or [...]. */
export function jsonIn(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const tries = fenced ? [fenced[1]!] : [];
  const ob = text.indexOf("{"), sb = text.indexOf("[");
  const start = ob < 0 ? sb : sb < 0 ? ob : Math.min(ob, sb);
  if (start >= 0) {
    const open = text[start]!, close = open === "{" ? "}" : "]";
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i]!;
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === open) depth++;
      else if (c === close && --depth === 0) { tries.push(text.slice(start, i + 1)); break; }
    }
  }
  for (const t of tries) { try { return JSON.parse(t.trim()); } catch { /* the next try */ } }
  return null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * A box as Gemini may give it: {x,y,w,h}, {x,y,width,height}, {left,top,right,bottom}, or its own `box_2d`
 * [ymin, xmin, ymax, xmax] on a 0-1000 scale. Clamped to the picture; null when it is not a box.
 */
export function readBox(v: unknown, w: number, h: number): Box | null {
  let b: Box | null = null;
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  if (Array.isArray(v) && v.length === 4 && v.every((n) => num(n) !== null)) {
    const [y0, x0, y1, x1] = v.map((n) => num(n)!) as [number, number, number, number];
    b = { x: (x0 / 1000) * w, y: (y0 / 1000) * h, w: ((x1 - x0) / 1000) * w, h: ((y1 - y0) / 1000) * h };
  } else if (num(o.x) !== null && num(o.y) !== null && (num(o.w) ?? num(o.width)) !== null && (num(o.h) ?? num(o.height)) !== null) {
    b = { x: num(o.x)!, y: num(o.y)!, w: (num(o.w) ?? num(o.width))!, h: (num(o.h) ?? num(o.height))! };
  } else if ([o.left, o.top, o.right, o.bottom].every((n) => num(n) !== null)) {
    b = { x: num(o.left)!, y: num(o.top)!, w: num(o.right)! - num(o.left)!, h: num(o.bottom)! - num(o.top)! };
  }
  if (!b || !(b.w > 0) || !(b.h > 0)) return null;
  const x = Math.max(0, Math.min(w, b.x)), y = Math.max(0, Math.min(h, b.y));
  const out = { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(w - x, b.w - (x - b.x))), h: Math.round(Math.min(h - y, b.h - (y - b.y))) };
  return out.w >= 2 && out.h >= 2 ? out : null;
}

function readTokens(v: unknown): Tokens {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const colours: Record<string, string> = {};
  const c = (o.colours ?? o.colors ?? o.palette) as unknown;
  if (c && typeof c === "object" && !Array.isArray(c)) for (const [k, x] of Object.entries(c)) { const s = str(x); if (/^#[0-9a-f]{3,8}$/i.test(s)) colours[k] = s.toLowerCase(); }
  else if (Array.isArray(c)) c.forEach((x, i) => { const s = str(x); if (/^#[0-9a-f]{3,8}$/i.test(s)) colours[`c${i + 1}`] = s.toLowerCase(); });
  const nums = (x: unknown) => (Array.isArray(x) ? x.map(num).filter((n): n is number => n !== null && n >= 0).slice(0, 12) : []);
  const fonts = Array.isArray(o.fonts ?? o.typography) ? ((o.fonts ?? o.typography) as unknown[]).map((f) => (typeof f === "string" ? f : f && typeof f === "object" ? Object.values(f).join(" ") : "")).filter(Boolean).slice(0, 8) : [];
  return { colours, spacing: nums(o.spacing), fonts, radii: nums(o.radii ?? o.radius) };
}

/** Gemini's answer (its words, with the JSON inside) as a tree; null when no components could be read. */
export function readGeminiTree(answer: string, w: number, h: number): UiTree | null {
  const j = jsonIn(answer) as Record<string, unknown> | unknown[] | null;
  if (!j) return null;
  const list = Array.isArray(j) ? j : ((j as Record<string, unknown>).components ?? (j as Record<string, unknown>).tree ?? (j as Record<string, unknown>).children);
  if (!Array.isArray(list)) return null;
  let n = 0;
  const walk = (items: unknown[], depth: number, inside: Box | null, path: string): UiNode[] => {
    const out: UiNode[] = [];
    items.forEach((it, i) => {
      if (n >= MAX_NODES || !it || typeof it !== "object") return;
      const o = it as Record<string, unknown>;
      let box = readBox(o.box ?? o.box_2d ?? o.bbox ?? o.bounds ?? o, w, h);
      if (!box) return;
      if (inside) box = clampInto(box, inside);
      n++;
      const id = `${path}${i}`;
      const kids = depth < MAX_DEPTH && Array.isArray(o.children) ? walk(o.children, depth + 1, box, `${id}.`) : [];
      const states = Array.isArray(o.states) ? o.states.map(str).filter(Boolean) : [];
      out.push({ id, role: str(o.role ?? o.type ?? o.kind) || "Part", label: str(o.label ?? o.text ?? o.name), box, source: "VISION", ...(states.length ? { states } : {}), children: kids });
    });
    return out;
  };
  const root = walk(list, 0, null, "v");
  if (!root.length) return null;
  const o = (Array.isArray(j) ? {} : j) as Record<string, unknown>;
  return { w, h, root, tokens: readTokens(o.tokens ?? o.designTokens), notes: Array.isArray(o.notes) ? o.notes.map(str).filter(Boolean).slice(0, 8) : [] };
}

function clampInto(b: Box, p: Box): Box {
  const x = Math.max(p.x, Math.min(p.x + p.w - 2, b.x)), y = Math.max(p.y, Math.min(p.y + p.h - 2, b.y));
  return { x, y, w: Math.max(2, Math.min(p.x + p.w - x, b.w)), h: Math.max(2, Math.min(p.y + p.h - y, b.h)) };
}

/** The local cut (`dissect.ts`'s sections and rows) as a tree, for when Gemini is not there. */
export function fromDissect(d: { w: number; h: number; sections: { box: Box; rows: { kind: string; box: Box; icon: Box | null }[] }[] }): UiTree {
  const root = d.sections.map((s, si): UiNode => ({
    id: `s${si}`, role: "Section", label: "", box: s.box, source: "VISION",
    children: s.rows.map((r, ri): UiNode => ({
      id: `s${si}.${ri}`, role: r.kind === "heading" ? "Heading" : r.kind === "bar" ? "Bar" : "Row", label: "", box: r.box, source: "VISION",
      children: r.icon ? [{ id: `s${si}.${ri}.i`, role: "Icon", label: "", box: r.icon, source: "VISION", children: [] }] : [],
    })),
  }));
  return { w: d.w, h: d.h, root, tokens: EMPTY_TOKENS, notes: [] };
}

/** One element of a window's UI Automation tree, as the Helper sends it (box in the window's own pixels). */
export interface UiaElement { i: number; parent: number; depth: number; type: string; name: string; id?: string; cls?: string; box: Box }
/** A window's UI Automation elements as a tree (DOM source: each tied to its automation id when it has one). */
export function fromUia(b: { w: number; h: number; elements: UiaElement[] }, scale = 1): UiTree {
  const nodes = new Map<number, UiNode>();
  const root: UiNode[] = [];
  for (const e of b.elements.slice(0, MAX_NODES)) {
    const box = readBox({ x: e.box.x * scale, y: e.box.y * scale, w: e.box.w * scale, h: e.box.h * scale }, b.w * scale, b.h * scale);
    if (!box) continue;
    const node: UiNode = { id: `u${e.i}`, role: e.type || "Part", label: e.name ?? "", box, source: "DOM", ...(e.id ? { where: `uia:${e.id}` } : e.cls ? { where: `uia.class:${e.cls}` } : {}), children: [] };
    nodes.set(e.i, node);
    const p = nodes.get(e.parent);
    (p ? p.children : root).push(node);
  }
  return { w: Math.round(b.w * scale), h: Math.round(b.h * scale), root, tokens: EMPTY_TOKENS, notes: [] };
}

/** The tree flattened into the boxes J drags, parents before their children. */
export function boxesOf(t: UiTree): UiBox[] {
  const out: UiBox[] = [];
  const walk = (ns: UiNode[], parent: string | null, depth: number) => {
    for (const n of ns) {
      out.push({ id: n.id, parent, depth, role: n.role, label: n.label, source: n.source, ...(n.where ? { where: n.where } : {}), ...n.box });
      walk(n.children, n.id, depth + 1);
    }
  };
  walk(t.root, null, 0);
  return out;
}

/** Every box inside `id` (its children, theirs, …): what moves with it. */
export function inside(boxes: readonly UiBox[], id: string): Set<string> {
  const out = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const b of boxes) if (b.parent && (b.parent === id || out.has(b.parent)) && !out.has(b.id)) { out.add(b.id); grew = true; }
  }
  return out;
}

/** Moves box `id` (and everything inside it) by dx, dy. */
export function moveBox(boxes: readonly UiBox[], id: string, dx: number, dy: number): UiBox[] {
  const kids = inside(boxes, id);
  return boxes.map((b) => (b.id === id || kids.has(b.id) ? { ...b, x: Math.round(b.x + dx), y: Math.round(b.y + dy) } : b));
}
/** Resizes box `id` from its bottom-right corner (never below 4 px). */
export function sizeBox(boxes: readonly UiBox[], id: string, w: number, h: number): UiBox[] {
  return boxes.map((b) => (b.id === id ? { ...b, w: Math.max(4, Math.round(w)), h: Math.max(4, Math.round(h)) } : b));
}
/** Takes box `id` away, with everything inside it. */
export function dropBox(boxes: readonly UiBox[], id: string): UiBox[] {
  const kids = inside(boxes, id);
  return boxes.filter((b) => b.id !== id && !kids.has(b.id));
}

/** The boxes inside an area of the picture (whole, not cut), lifted to the top of their own little tree. */
export function boxesInArea(boxes: readonly UiBox[], a: Box): UiBox[] {
  const ids = new Set(boxes.filter((b) => b.x >= a.x - 1 && b.y >= a.y - 1 && b.x + b.w <= a.x + a.w + 1 && b.y + b.h <= a.y + a.h + 1).map((b) => b.id));
  const kept = boxes.filter((b) => ids.has(b.id));
  const top = Math.min(...kept.map((b) => b.depth));
  return kept.map((b) => ({ ...b, parent: b.parent && ids.has(b.parent) ? b.parent : null, depth: b.depth - top }));
}

/** The tree at another scale (boxes and size times k). */
export function scaleTree(t: UiTree, k: number): UiTree {
  const s = (b: Box): Box => ({ x: Math.round(b.x * k), y: Math.round(b.y * k), w: Math.max(2, Math.round(b.w * k)), h: Math.max(2, Math.round(b.h * k)) });
  const walk = (ns: UiNode[]): UiNode[] => ns.map((n) => ({ ...n, box: s(n.box), children: walk(n.children) }));
  return { ...t, w: Math.round(t.w * k), h: Math.round(t.h * k), root: walk(t.root) };
}

/**
 * A live page's parts in an area (each a box in the area's pixels, with its name and code tie) as a tree: a part
 * sits under the smallest part that holds it whole. MEASURED when tied to file:line, else DOM.
 */
export function fromParts(w: number, h: number, parts: readonly { name: string; where: string; x: number; y: number; w: number; h: number }[]): UiTree {
  const holds = (a: Box, b: Box) => a !== b && b.x >= a.x - 1 && b.y >= a.y - 1 && b.x + b.w <= a.x + a.w + 1 && b.y + b.h <= a.y + a.h + 1 && a.w * a.h > b.w * b.h;
  const list = parts.slice(0, MAX_NODES).map((p, i) => ({ i, box: { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h) }, p }));
  const nodes = new Map<number, UiNode>(list.map(({ i, box, p }) => [i, { id: `m${i}`, role: p.name || "Part", label: "", box, source: /\.\w+:\d+/.test(p.where) ? "MEASURED" : "DOM", ...(p.where ? { where: p.where } : {}), children: [] } as UiNode]));
  const root: UiNode[] = [];
  for (const a of [...list].sort((x, y) => y.box.w * y.box.h - x.box.w * x.box.h)) {
    let best: (typeof list)[number] | null = null;
    for (const b of list) if (holds(b.box, a.box) && (!best || b.box.w * b.box.h < best.box.w * best.box.h)) best = b;
    (best ? nodes.get(best.i)!.children : root).push(nodes.get(a.i)!);
  }
  const order = (ns: UiNode[]) => { ns.sort((p, q) => p.box.y - q.box.y || p.box.x - q.box.x); ns.forEach((n) => order(n.children)); };
  order(root);
  return { w, h, root, tokens: EMPTY_TOKENS, notes: [] };
}
