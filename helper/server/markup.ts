/**
 * MARK-UP AND SNAPSHOT PRESSES (✍️ MARKUP, J 2026-11-11: "id love to be able to mark for you whats missing with
 * something that you automatically register my drawn lines", and "where is my snapshot to edit button").
 *
 * The Builder sends what J drew, each stroke already registered (the elements it crossed or circled, its box),
 * with pictures as data. This keeps the words in the press row, which goes into handovers/console-presses.json
 * like every other press, and writes the pictures (and a snapshot's element map) as files under
 * handovers/open/markup/<date>/, named in the row by their path from handovers/. Nothing else is written.
 *
 * Everything is checked and cut to size here: the Builder page is not trusted to send a sane shape.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MARKUP_KINDS = ["markup", "snapshot"] as const;
export const MAX_STROKES = 40;
export const MAX_POINTS = 240;
export const MAX_ELEMENTS = 60;
export const MAX_MAP = 1500;
/** 🧩 PASTEUP: pasted pictures one look or snapshot carries. */
export const MAX_LAYERS = 12;
/** 🧲 SHIFT: a mark-up of numbered edits (moves, swaps, strokes, areas; handovers/open/markup3-format.md). */
export const MAX_EDITS = 40;
/** 💭 BUBBLE: and a rename ("Change 'X' to 'Y'", the page unchanged). */
/** 🔮 PLACE: and a place ("Put <feature> here, w×h": an unplaced feature's orb dropped and stretched; `group` is its id). */
/** 🖍️ MARKUP4: and a look copied, a part removed, a part reshaped, a line on a part's edge. */
export const EDIT_KINDS = ["move", "swap", "stroke", "area", "rename", "place", "look", "remove", "reshape", "edge"] as const;
export const LOOK_KEYS = ["colours", "border", "corners", "shadow", "font", "spacing"] as const;
export const RESHAPES = ["list", "table", "cards", "one row", "smaller", "bigger", "note"] as const;
export const EDGE_ACTIONS = ["remove", "soften", "note"] as const;
export const RELATIONS = ["before", "after", "inside"] as const;
/** A picture as base64, at most this long (about 1.5 MB of picture). */
export const MAX_PICTURE = 2_000_000;
/**
 * ✍️ WORDS (J, 18 Nov 2026: his notes reached the coordinator cut mid-word at about 200 characters): J's own words,
 * an edit's line, its note and the press's note, are kept whole. This is only a guard against a broken page, far past
 * anything J types; the body limit below is the real bound.
 */
export const MAX_WORDS = 100_000;
/** The body a mark-up press may be: its pictures are in it. The other presses keep the helper's 1 MB. */
export const MARKUP_MAX_BODY = 12 << 20;

const PIC_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

type Num = number;
const num = (v: unknown): Num | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
const str = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim();
  return s ? s.slice(0, max) : undefined;
};
const box = (v: unknown) => {
  const b = (v ?? {}) as Record<string, unknown>;
  const x = num(b.x), y = num(b.y), w = num(b.w), h = num(b.h);
  return x === null || y === null || w === null || h === null ? undefined : { x, y, w, h };
};

/** One registered element, as the Builder describes it: words and boxes only. */
function element(v: unknown) {
  const e = (v ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, max] of [["how", 12], ["nodeId", 120], ["name", 160], ["feature", 80], ["role", 60], ["tag", 20], ["text", 200], ["attr", 160], ["place", 120]] as const) {
    const s = str(e[k], max);
    if (s) out[k] = s;
  }
  const o = (e.owner ?? null) as Record<string, unknown> | null;
  if (o && typeof o === "object") { const attr = str(o.attr, 60), id = str(o.id, 120); if (attr && id) out.owner = { attr, id, ...(str(o.name, 120) ? { name: str(o.name, 120) } : {}) }; }
  const b = box(e.box), p = box(e.pageBox);
  if (b) out.box = b;
  if (p) out.pageBox = p;
  const hits = num(e.hits);
  if (hits !== null) out.hits = hits;
  return Object.keys(out).length ? out : null;
}

function picture(v: unknown): { ext: string; data: Buffer } | null | "bad" {
  if (v === undefined || v === null || v === "") return null;
  const p = v as { mime?: unknown; data?: unknown };
  if (typeof p !== "object" || typeof p.data !== "string" || typeof p.mime !== "string") return "bad";
  const ext = PIC_TYPES[p.mime];
  if (!ext || p.data.length > MAX_PICTURE || !/^[A-Za-z0-9+/]+=*$/.test(p.data)) return "bad";
  return { ext, data: Buffer.from(p.data, "base64") };
}

const points = (v: unknown) => (Array.isArray(v) ? (v as unknown[]).slice(0, MAX_POINTS).map((p) => (Array.isArray(p) ? [num(p[0]), num(p[1])] : null)).filter((p): p is [number, number] => !!p && p[0] !== null && p[1] !== null) : []);
const whole = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/**
 * 🧲 SHIFT: the numbered edits of a mark-up (format 3), checked and cut to size; the words and data go in the row,
 * each edit's picture beside it. A string back is why it was refused.
 */
function editsRow(b: Record<string, unknown>, stamp: string, rel: string, files: { name: string; data: Buffer | string }[]): Record<string, unknown> | string {
  const raw = b.edits as unknown[];
  if (!raw.length) return "a mark-up has at least one edit";
  if (raw.length > MAX_EDITS) return `at most ${MAX_EDITS} edits in one mark-up`;
  const count = raw.length;
  const edits: Record<string, unknown>[] = [];
  for (const [i, r] of raw.entries()) {
    const e = (r ?? {}) as Record<string, unknown>;
    const n = i + 1;
    const kind = (EDIT_KINDS as readonly string[]).includes(e.kind as string) ? (e.kind as string) : null;
    if (!kind) return `edit ${n} is a move, swap, stroke, area, rename, place, look, remove, reshape or edge`;
    const row: Record<string, unknown> = { n, kind };
    const words = str(e.words, MAX_WORDS);
    if (words) row.words = words;
    row.targets = Array.isArray(e.targets) ? (e.targets as unknown[]).slice(0, MAX_ELEMENTS).map(element).filter(Boolean) : [];
    const bx = box(e.box), pb = box(e.pageBox);
    if (bx) row.box = bx;
    if (pb) row.pageBox = pb;
    if (kind === "move") {
      const l = (e.landing ?? {}) as Record<string, unknown>;
      const relation = (RELATIONS as readonly string[]).includes(l.relation as string) ? (l.relation as string) : null;
      const of = str(l.of, 160);
      if (!relation || !of) return `edit ${n} is a move with a landing: before, after or inside a part`;
      row.landing = { relation, of, ...(str(l.ofName, 160) ? { ofName: str(l.ofName, 160) } : {}), ...(str(l.words, MAX_WORDS) ? { words: str(l.words, MAX_WORDS) } : {}) };
    }
    if (kind === "move" || kind === "swap") { const d = box(e.drop); if (d) row.drop = d; }
    if (kind === "swap" && (row.targets as unknown[]).length < 2) return `edit ${n} is a swap of two parts`;
    if (kind === "place") { const g = str(e.group, 60); if (!g || !row.box) return `edit ${n} is a place with its feature's group and a box`; row.group = g; }
    if (kind === "rename") {
      const from = str(e.from, 2000), to = str(e.to, 2000);
      if (!from || !to) return `edit ${n} is a rename from some words to others`;
      row.from = from; row.to = to;
    }
    /* 🖍️ MARKUP4: a look copied from part A (its colours, border, corners, shadow, font, spacing) to part B; a part to
       remove; a reshape (one of RESHAPES); a line on a part's edge, to remove, soften or note. */
    if (kind === "look") {
      const l = (e.look ?? {}) as Record<string, unknown>;
      const look: Record<string, string> = {};
      for (const k of LOOK_KEYS) { const v = str(l[k], 400); if (v) look[k] = v; }
      if ((row.targets as unknown[]).length < 2 || !Object.keys(look).length) return `edit ${n} is a look: the part to restyle, the part to copy, and the look`;
      row.look = look;
      const f = box(e.from); if (f) row.from = f;
    }
    if (kind === "remove" || kind === "reshape" || kind === "edge") { if (!(row.targets as unknown[]).length) return `edit ${n} is a ${kind} of a part`; }
    if (kind === "reshape") {
      if (!(RESHAPES as readonly string[]).includes(e.shape as string)) return `edit ${n} is a reshape: ${RESHAPES.join(", ")}`;
      row.shape = e.shape;
    }
    if (kind === "edge") {
      const l = (e.line ?? {}) as Record<string, unknown>;
      const lk = str(l.kind, 30), side = ["top", "right", "bottom", "left", "all"].includes(l.side as string) ? (l.side as string) : null;
      const action = (EDGE_ACTIONS as readonly string[]).includes(e.action as string) ? (e.action as string) : null;
      if (!lk || !side || !action) return `edit ${n} is an edge line (its kind and side) to remove, soften or note`;
      const lb = box(l.box), css = str(l.css, 600), layer = str(l.layer, 12);
      row.line = { kind: lk, side, ...(css ? { css } : {}), ...(lb ? { box: lb } : {}), ...(layer ? { layer } : {}) };
      row.action = action;
    }
    if (kind === "stroke") {
      const shape = ["line", "circle", "arrow"].includes(e.shape as string) ? (e.shape as string) : null;
      const pts = points(e.points);
      if (!shape || pts.length < 2) return `edit ${n} is a line, circle or arrow with at least two points`;
      row.shape = shape; row.points = pts;
      const inArea = whole(e.in, 1, count);
      if (inArea !== null && inArea !== n) row.in = inArea;
    }
    row.after = Array.isArray(e.after) ? [...new Set((e.after as unknown[]).map((a) => whole(a, 1, count)).filter((a): a is number => a !== null && a !== n))].sort((x, y) => x - y) : [];
    const note = str(e.note, MAX_WORDS);
    if (note) row.note = note;
    const sp = picture(e.picture);
    if (sp === "bad") return `edit ${n}'s picture is not one the helper takes`;
    if (sp) { const name = `${stamp}-e${n}.${sp.ext}`; files.push({ name, data: sp.data }); row.picture = `${rel}/${name}`; }
    edits.push(row);
  }
  const out: Record<string, unknown> = { format: 3, edits };
  const summary = str(b.summary, MAX_WORDS * 4);
  if (summary) out.summary = summary;
  const order = Array.isArray(b.order) ? (b.order as unknown[]).map((a) => whole(a, 1, count)).filter((a): a is number => a !== null) : [];
  out.order = order.length === count && new Set(order).size === count ? order : edits.map((_, i) => i + 1);
  return out;
}

export type MarkupDone = { ok: true; extra: Record<string, unknown> } | { ok: false; status: number; error: string };

/**
 * Checks a markup or snapshot press and writes its pictures; hands back what goes in the row.
 * `handovers` is the folder console-presses.json is in.
 */
export function markupRow(handovers: string, kind: (typeof MARKUP_KINDS)[number], b: Record<string, unknown>, now: Date): MarkupDone {
  const day = now.toISOString().slice(0, 10);
  const stamp = now.toISOString().slice(11, 23).replace(/[:.]/g, "");
  const rel = `open/markup/${day}`;
  const files: { name: string; data: Buffer | string }[] = [];
  const extra: Record<string, unknown> = {};
  const note = str(b.note, MAX_WORDS);
  if (note) extra.note = note;
  const view = (b.view ?? {}) as Record<string, unknown>;
  const vw = num(view.w), vh = num(view.h);
  if (vw !== null && vh !== null) extra.view = { w: vw, h: vh, ...(str(view.page, 160) ? { page: str(view.page, 160) } : {}), ...(str(view.site, 160) ? { site: str(view.site, 160) } : {}) };

  const pic = picture(b.picture);
  if (pic === "bad") return { ok: false, status: 400, error: "a picture is {mime: image/webp, png or jpeg, data: base64}, not too big" };
  if (pic) { const name = `${stamp}-${kind}.${pic.ext}`; files.push({ name, data: pic.data }); extra.picture = `${rel}/${name}`; }
  const missing = Array.isArray(b.missing) ? b.missing.map((m) => str(m, 120)).filter(Boolean).slice(0, 10) : [];
  if (missing.length) extra.missing = missing;

  if (kind === "markup" && Array.isArray(b.edits)) {
    const done = editsRow(b, stamp, rel, files);
    if (typeof done === "string") return { ok: false, status: 400, error: done };
    Object.assign(extra, done);
  } else if (kind === "markup") {
    if (!Array.isArray(b.strokes) || !b.strokes.length) return { ok: false, status: 400, error: "a mark-up has at least one stroke" };
    if (b.strokes.length > MAX_STROKES) return { ok: false, status: 400, error: `at most ${MAX_STROKES} strokes in one mark-up` };
    const strokes: Record<string, unknown>[] = [];
    for (const [i, raw] of (b.strokes as unknown[]).entries()) {
      const s = (raw ?? {}) as Record<string, unknown>;
      const shape = ["line", "circle", "arrow"].includes(s.shape as string) ? (s.shape as string) : null;
      const points = Array.isArray(s.points) ? (s.points as unknown[]).slice(0, MAX_POINTS).map((p) => (Array.isArray(p) ? [num(p[0]), num(p[1])] : null)).filter((p): p is [number, number] => !!p && p[0] !== null && p[1] !== null) : [];
      if (!shape || points.length < 2) return { ok: false, status: 400, error: `stroke ${i + 1} is a line, circle or arrow with at least two points` };
      const row: Record<string, unknown> = { n: i + 1, shape, points };
      const sb = box(s.box), pb = box(s.pageBox);
      if (sb) row.box = sb;
      if (pb) row.pageBox = pb;
      const sn = str(s.note, 1000);
      if (sn) row.note = sn;
      const els = Array.isArray(s.elements) ? (s.elements as unknown[]).slice(0, MAX_ELEMENTS).map(element).filter(Boolean) : [];
      row.elements = els;
      const near = Array.isArray(s.near) ? (s.near as unknown[]).slice(0, 6).map(element).filter(Boolean) : [];
      if (near.length) row.near = near;
      const sp = picture(s.picture);
      if (sp === "bad") return { ok: false, status: 400, error: `stroke ${i + 1}'s picture is not one the helper takes` };
      if (sp) { const name = `${stamp}-s${i + 1}.${sp.ext}`; files.push({ name, data: sp.data }); row.picture = `${rel}/${name}`; }
      strokes.push(row);
    }
    extra.strokes = strokes;
  } else {
    const map = Array.isArray(b.map) ? (b.map as unknown[]).slice(0, MAX_MAP).map(element).filter(Boolean) : [];
    if (!pic && !map.length) return { ok: false, status: 400, error: "a snapshot has a picture or an element map" };
    if (map.length) { const name = `${stamp}-snapshot-map.json`; files.push({ name, data: `${JSON.stringify(map, null, 1)}\n` }); extra.map = `${rel}/${name}`; extra.elements = map.length; }
    /* 🧩 PASTEUP: the pictures J pasted over the view, each with its own picture and what it sits over. */
    if (Array.isArray(b.layers) && b.layers.length) {
      const layers: Record<string, unknown>[] = [];
      for (const [i, raw] of (b.layers as unknown[]).slice(0, MAX_LAYERS).entries()) {
        const l = (raw ?? {}) as Record<string, unknown>;
        const row: Record<string, unknown> = { n: i + 1 };
        const lb = box(l.box), cr = box(l.crop), own = (l.own ?? {}) as Record<string, unknown>;
        if (lb) row.box = lb;
        if (cr) row.crop = cr;
        if (num(own.w) !== null && num(own.h) !== null) row.own = { w: num(own.w), h: num(own.h) };
        const op = num(l.opacity);
        if (op !== null) row.opacity = op;
        const ui = Array.isArray(l.ui) ? l.ui.map((u) => str(u, 200)).filter(Boolean).slice(0, 6) : [];
        if (ui.length) row.ui = ui;
        row.over = Array.isArray(l.over) ? (l.over as unknown[]).slice(0, 8).map(element).filter(Boolean) : [];
        const lp = picture(l.picture);
        if (lp === "bad") return { ok: false, status: 400, error: `pasted picture ${i + 1} is not one the helper takes` };
        if (lp) { const name = `${stamp}-layer${i + 1}.${lp.ext}`; files.push({ name, data: lp.data }); row.picture = `${rel}/${name}`; }
        layers.push(row);
      }
      extra.layers = layers;
      if (b.look === true) extra.look = true;
    }
  }

  try {
    const dir = join(handovers, ...rel.split("/"));
    mkdirSync(dir, { recursive: true });
    for (const f of files) writeFileSync(join(dir, f.name), f.data);
  } catch (e) { return { ok: false, status: 500, error: `couldn't write the mark-up's pictures: ${(e as Error).message}` }; }
  return { ok: true, extra };
}
