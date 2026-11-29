/**
 * 🖍️ MARKUP4: A PART'S LOOK, AND EVERY LINE ON ITS EDGES (J, 17 Nov 2026: "elements on the page to copy thematically
 * or move as such"; "I also want to get close to the edges to see all of the lines or rims or barriers placed onto it
 * that I never got to dissect since it was generated").
 *
 * `lookOf` reads what ⧉ Copy look carries from part A to part B: its colours, border, corners, shadow, font and
 * spacing, as the page shows them (the computed style, never a guess). `linesOf` names every line drawn on one edge
 * of a part in plain words (border, outline, shadow, inner highlight, gradient rim, divider); `edgeAt` finds the part
 * edge under the pointer on the screen and adds the separate thin parts lying along it. The pure parts take a
 * style reader (`get`), so a check can run them without a page.
 */
import type { Box } from "./geometry";
/* The plain words for a look and a line live in `edits.ts` (EDGE_WORDS, lookWords, lineWords), so this file stays free of imports. */

/* ---------------------------------------------------------------- a part's look */

export const LOOK_KEYS = ["colours", "border", "corners", "shadow", "font", "spacing"] as const;
export type LookKey = (typeof LOOK_KEYS)[number];
export type Look = Record<LookKey, string>;
/** How a style is read: `getComputedStyle(el).getPropertyValue`, or a plain record in a check. */
export type Get = (prop: string) => string;
export const getOf = (s: Record<string, string>): Get => (p) => s[p] ?? "";

const clip = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const none = (v: string) => !v || v === "none" || v === "normal" || v === "auto";
const px = (v: string) => parseFloat(v) || 0;
const SIDES = ["top", "right", "bottom", "left"] as const;
export type Side = (typeof SIDES)[number];

/** One side's border, or "" when nothing is drawn there. */
function borderOf(get: Get, side: Side): string {
  const w = get(`border-${side}-width`), st = get(`border-${side}-style`), c = get(`border-${side}-color`);
  if (px(w) <= 0 || st === "none" || st === "hidden") return "";
  return `${w} ${st} ${c}`;
}

/** What ⧉ Copy look carries: every key always listed, "none" where the part has nothing of it. */
export function lookOf(get: Get): Look {
  const bg = get("background-color"), img = get("background-image");
  const colours = `${get("color") || "inherit"} on ${clear(bg) ? "no fill" : bg}${none(img) ? "" : `, ${clip(img, 160)}`}${none(get("opacity")) || get("opacity") === "1" ? "" : `, opacity ${get("opacity")}`}`;
  const sides = SIDES.map((s) => borderOf(get, s));
  const border = sides.every((s) => !s) ? "none" : sides.every((s) => s === sides[0]) ? sides[0]! : SIDES.map((s, i) => `${s} ${sides[i] || "none"}`).join(", ");
  const r = get("border-radius") || [get("border-top-left-radius"), get("border-top-right-radius"), get("border-bottom-right-radius"), get("border-bottom-left-radius")].filter(Boolean).join(" ");
  const corners = !r || /^0(px)?( 0(px)?)*$/.test(r.trim()) ? "square" : r;
  const shadow = none(get("box-shadow")) ? "none" : clip(get("box-shadow"), 200);
  const ls = get("letter-spacing");
  const family = (get("font-family").split(",")[0] ?? "").replace(/["']/g, "").trim();
  const font = `${get("font-weight") || "400"} ${get("font-size") || "?"}${none(get("line-height")) ? "" : `/${get("line-height")}`} ${family || "inherit"}${none(ls) ? "" : `, letters ${ls}`}${get("text-transform") && !none(get("text-transform")) ? `, ${get("text-transform")}` : ""}`;
  const pad = get("padding") || SIDES.map((s) => get(`padding-${s}`) || "0px").join(" ");
  const gap = get("gap") || get("row-gap");
  const spacing = `padding ${pad || "0px"}${none(gap) ? "" : `, gap ${gap}`}`;
  return { colours, border, corners, shadow, font, spacing };
}


/* ---------------------------------------------------------------- colours */

/** A CSS colour as [r, g, b, a] (rgb()/rgba() as the browser gives them, and #hex); null when it can't tell. */
export function rgbaOf(c: string): [number, number, number, number] | null {
  const m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/.exec(c);
  if (m) { const a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]); return [+m[1]!, +m[2]!, +m[3]!, a]; }
  const h = /^#([0-9a-f]{3,8})$/i.exec(c.trim());
  if (!h) return c.trim() === "transparent" ? [0, 0, 0, 0] : null;
  const s = h[1]!.length <= 4 ? [...h[1]!].map((x) => x + x).join("") : h[1]!;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), s.length >= 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1];
}
const clear = (c: string) => { const v = rgbaOf(c); return !!v && v[3] <= 0.01; };
const light = (c: string) => { const v = rgbaOf(c); return !!v && (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255 > 0.55; };

/* ---------------------------------------------------------------- the lines on an edge */

export type EdgeKind = "border" | "outline" | "shadow" | "inner highlight" | "inner shadow" | "gradient rim" | "picture rim" | "divider" | "thin part";
/** One line: what it is, which side (or all round), the CSS that draws it, and where it is on screen. */
export type Line = { kind: EdgeKind; side: Side | "all"; css: string; box: Box; layer?: "::before" | "::after" | "part" | "overlay" };

/** Box-shadow's list split at the commas between shadows (not those inside rgb()). */
export function splitShadows(v: string): string[] {
  if (none(v)) return [];
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of v) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
export type Shadow = { inset: boolean; x: number; y: number; blur: number; spread: number; colour: string };
export function parseShadow(s: string): Shadow {
  const colour = /(rgba?\([^)]*\)|#[0-9a-f]{3,8}\b|transparent)/i.exec(s)?.[1] ?? "currentcolor";
  const nums = s.replace(colour, "").replace(/inset/i, "").trim().split(/\s+/).filter(Boolean).map(px);
  return { inset: /\binset\b/i.test(s), x: nums[0] ?? 0, y: nums[1] ?? 0, blur: nums[2] ?? 0, spread: nums[3] ?? 0, colour };
}
/** Does a shadow show on this side? An offset toward it, or blur or spread all round. */
function shadowOn(sh: Shadow, side: Side): boolean {
  if (sh.spread > 0 || (sh.blur > 0 && sh.x === 0 && sh.y === 0)) return true;
  const sgn = sh.inset ? 1 : -1;
  const reach = side === "top" ? sgn * sh.y : side === "bottom" ? -sgn * sh.y : side === "left" ? sgn * sh.x : -sgn * sh.x;
  return reach > 0 || sh.blur > Math.abs(side === "top" || side === "bottom" ? sh.y : sh.x);
}

const strip = (r: Box, side: Side, w: number, out = 0): Box => {
  const t = Math.max(1, w);
  return side === "top" ? { x: r.x, y: r.y - out, w: r.w, h: t } : side === "bottom" ? { x: r.x, y: r.y + r.h - t + out, w: r.w, h: t }
    : side === "left" ? { x: r.x - out, y: r.y, w: t, h: r.h } : { x: r.x + r.w - t + out, y: r.y, w: t, h: r.h };
};
const grow = (r: Box, by: number): Box => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by });

/**
 * Every line drawn on one side of a part, from its style (`get`) and its box on screen (`r`). `layer` says the
 * lines come from its ::before or ::after layer, which the page draws over the part's own edge.
 */
export function linesOf(get: Get, r: Box, side: Side, layer?: Line["layer"]): Line[] {
  const out: Line[] = [];
  const at = (l: Omit<Line, "layer">) => out.push(layer ? { ...l, layer } : l);
  const img = get("background-image");
  const gradient = /gradient\(/.test(img);
  /* Borders: one side alone is a divider; a clear border over a gradient background is a gradient rim. */
  const drawn = SIDES.filter((s) => borderOf(get, s) && !clear(get(`border-${s}-color`)));
  const mine = borderOf(get, side);
  /* A picture drawn as the border (border-image): a picture rim, whatever the border's own colour. */
  const sprite = get("border-image-source");
  if (mine && !none(sprite)) at({ kind: "picture rim", side, css: `border-image: ${clip(sprite, 120)} (a picture drawn as a ${get(`border-${side}-width`)} border)`, box: strip(r, side, px(get(`border-${side}-width`))) });
  else if (mine && !clear(get(`border-${side}-color`))) at({ kind: drawn.length === 1 ? "divider" : "border", side, css: `border-${side}: ${mine}`, box: strip(r, side, px(get(`border-${side}-width`))) });
  else if (mine && gradient) at({ kind: "gradient rim", side, css: `background-image: ${clip(img, 140)} (through a clear ${get(`border-${side}-width`)} border)`, box: strip(r, side, px(get(`border-${side}-width`))) });
  /* A gradient painted under a thin padding, or cut to a ring by a mask: a gradient rim. */
  const pad = px(get(`padding-${side}`));
  const masked = !none(get("mask-image")) || !none(get("-webkit-mask-image"));
  if (gradient && !mine && ((pad > 0 && pad <= 4) || (layer && layer !== "part" && masked))) at({ kind: "gradient rim", side, css: `background-image: ${clip(img, 140)}${masked ? " (cut to a ring by a mask)" : ` (under a ${pad}px padding)`}`, box: strip(r, side, masked ? Math.max(1, pad || px(get(`border-${side}-width`)) || 1) : pad) });
  /* The outline, all round. */
  const ow = px(get("outline-width")), os = get("outline-style");
  if (ow > 0 && os && os !== "none" && !clear(get("outline-color"))) at({ kind: "outline", side: "all", css: `outline: ${get("outline-width")} ${os} ${get("outline-color")}${px(get("outline-offset")) ? `, offset ${get("outline-offset")}` : ""}`, box: grow(r, px(get("outline-offset")) + ow) });
  /* Each shadow that shows on this side. */
  for (const s of splitShadows(get("box-shadow"))) {
    const sh = parseShadow(s);
    if (clear(sh.colour) || !shadowOn(sh, side)) continue;
    const all = sh.spread > 0 && sh.x === 0 && sh.y === 0;
    const reach = Math.max(1, Math.abs(side === "top" || side === "bottom" ? sh.y : sh.x) + sh.spread + sh.blur);
    const kind: EdgeKind = sh.inset ? (light(sh.colour) ? "inner highlight" : "inner shadow") : "shadow";
    at({ kind, side: all ? "all" : side, css: `box-shadow: ${s}`, box: sh.inset ? strip(r, side, reach) : strip(r, side, reach, reach) });
  }
  return out;
}


/* ---------------------------------------------------------------- on the page */

const boxOfRect = (r: DOMRect): Box => ({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
const painted = (cs: CSSStyleDeclaration) => !clear(cs.backgroundColor) || !none(cs.backgroundImage) || SIDES.some((s) => px(cs.getPropertyValue(`border-${s}-width`)) > 0);

/** Thin parts (at most 3 px thick, at least 40% of the side long) lying along a side of a part, inside or just outside it. */
function thinAlong(el: Element, r: Box, side: Side, near: number): Line[] {
  const pool = new Set<Element>([...el.children, ...(el.parentElement?.children ?? [])]);
  for (const k of el.children) for (const g of k.children) pool.add(g);
  const out: Line[] = [];
  const across = side === "top" || side === "bottom";
  const edge = side === "top" ? r.y : side === "bottom" ? r.y + r.h : side === "left" ? r.x : r.x + r.w;
  for (const e of pool) {
    if (e === el) continue;
    const b = boxOfRect(e.getBoundingClientRect());
    const thick = across ? b.h : b.w, long = across ? b.w : b.h, sideLong = across ? r.w : r.h;
    if (thick <= 0 || thick > 3 || long < sideLong * 0.4) continue;
    const mid = across ? b.y + b.h / 2 : b.x + b.w / 2;
    if (Math.abs(mid - edge) > near) continue;
    const cs = getComputedStyle(e);
    if (!painted(cs) || cs.visibility === "hidden" || cs.display === "none") continue;
    const fill = !none(cs.backgroundImage) ? clip(cs.backgroundImage, 100) : cs.backgroundColor;
    out.push({ kind: "thin part", side, css: `a ${e.tagName.toLowerCase()} ${b.w}×${b.h}, ${fill}`, box: b, layer: "part" });
  }
  return out;
}

/** Every line on one side of an element: its own, its ::before and ::after layers', and thin parts along it. */
/** An element's own lines on a side, and its ::before and ::after layers' (as `layer`, or as an overlay's). */
function ownLines(el: Element, r: Box, side: Side, as?: "overlay"): Line[] {
  const cs = getComputedStyle(el);
  const lines = linesOf((p) => cs.getPropertyValue(p), r, side, as);
  for (const layer of ["::before", "::after"] as const) {
    const ps = getComputedStyle(el, layer);
    if (none(ps.content) || ps.display === "none") continue;
    /* A layer pinned over the part (inset 0, or its own size): its box is the part's, give or take its insets. */
    const lr: Box = ps.position === "absolute" || ps.position === "fixed"
      ? { x: r.x + px(ps.left), y: r.y + px(ps.top), w: r.w - px(ps.left) - px(ps.right), h: r.h - px(ps.top) - px(ps.bottom) } : r;
    lines.push(...linesOf((p) => ps.getPropertyValue(p), lr, side, as ?? layer));
  }
  return lines;
}
/**
 * Every line on one side of an element: its own, its ::before and ::after layers', the overlays laid over it (a child
 * pinned over its whole box that takes no presses, as a rim drawn on top often is), and thin parts along it.
 */
export function edgeLines(el: Element, side: Side, near = 8): Line[] {
  const r = boxOfRect(el.getBoundingClientRect());
  const lines = ownLines(el, r, side);
  for (const k of [...el.children].slice(0, 60)) {
    const ks = getComputedStyle(k);
    if (ks.position !== "absolute" && ks.position !== "fixed") continue;
    const b = boxOfRect(k.getBoundingClientRect());
    if (Math.abs(b.x - r.x) > 12 || Math.abs(b.y - r.y) > 12 || Math.abs(b.w - r.w) > 24 || Math.abs(b.h - r.h) > 24) continue;
    lines.push(...ownLines(k, b, side, "overlay"));
  }
  lines.push(...thinAlong(el, r, side, near));
  return lines;
}

/** The side of a box nearest a point, when the point is within `near` of it. */
export function sideNear(r: Box, x: number, y: number, near: number): Side | null {
  if (x < r.x - near || x > r.x + r.w + near || y < r.y - near || y > r.y + r.h + near) return null;
  const d: [Side, number][] = [["top", Math.abs(y - r.y)], ["bottom", Math.abs(y - (r.y + r.h))], ["left", Math.abs(x - r.x)], ["right", Math.abs(x - (r.x + r.w))]];
  const ok = d.filter(([s, v]) => v <= near && (s === "top" || s === "bottom" ? x >= r.x - near && x <= r.x + r.w + near : y >= r.y - near && y <= r.y + r.h + near));
  return ok.sort((a, b) => a[1] - b[1])[0]?.[0] ?? null;
}

export type EdgeFind = { el: Element; side: Side; box: Box; lines: Line[] };
/**
 * 🔍 Edges: the part edge nearest the pointer that has lines on it. The deepest element under (or just beside) the
 * pointer whose edge is within `near` px wins; a part with nothing drawn on that edge passes it to the one holding it.
 */
export function edgeAt(x: number, y: number, skip: (e: Element) => boolean, near = 8): EdgeFind | null {
  const seen = new Set<Element>();
  const order: Element[] = [];
  for (const [dx, dy] of [[0, 0], [0, -near], [0, near], [-near, 0], [near, 0]] as const) {
    for (const e of document.elementsFromPoint(x + dx, y + dy)) {
      if (skip(e) || seen.has(e) || e === document.documentElement || e === document.body) continue;
      seen.add(e); order.push(e);
    }
  }
  /* Deepest first: an element inside another comes before it. */
  const depth = (e: Element) => { let d = 0; for (let p = e.parentElement; p; p = p.parentElement) d++; return d; };
  const deep = new Map(order.map((e) => [e, depth(e)] as const));
  order.sort((a, b) => deep.get(b)! - deep.get(a)!);
  /* The edge nearest the pointer wins (a panel's own rim over an inner block's line a few px in); the deepest on a tie. */
  let best: (EdgeFind & { d: number }) | null = null;
  for (const el of order.slice(0, 40)) {
    const box = boxOfRect(el.getBoundingClientRect());
    if (box.w < 4 || box.h < 4) continue;
    const side = sideNear(box, x, y, near);
    if (!side) continue;
    const d = Math.round(side === "top" ? Math.abs(y - box.y) : side === "bottom" ? Math.abs(y - box.y - box.h) : side === "left" ? Math.abs(x - box.x) : Math.abs(x - box.x - box.w));
    if (best && d >= best.d) continue;
    const lines = edgeLines(el, side, near);
    if (lines.length) best = { el, side, box, lines, d };
  }
  if (!best) return null;
  const { d: _d, ...found } = best;
  return found;
}
