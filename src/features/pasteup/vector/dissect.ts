/**
 * 📐 PANECONTEXT item 3 (J, 7 Dec 2026: "when screenshotting or importing an image like this … try and vectorize the
 * image into an interface and then try and make it automatically dissect each individual option/box/list"): a first
 * "picture to interface" pass. Pure and import-free (Node tests it on a drawn picture).
 *
 * What it does: finds the picture's background, the lines of ink on it, the thin rules that split it into sections,
 * and in each line the small square at its left (an icon), the words, and anything set apart at the right (a value,
 * a toggle, "Save"). A section's first line with no icon is its heading; a thin coloured line is a bar.
 * What it cannot do yet: read the words (no text recognition: J types them), tell an icon's meaning, see nested
 * boxes, columns side by side, or anything that is not a top-to-bottom list.
 */

export interface Box { x: number; y: number; w: number; h: number }
export type RowKind = "heading" | "option" | "bar";
export interface Row { kind: RowKind; box: Box; icon: Box | null; text: Box; right: Box | null }
export interface Section { box: Box; rows: Row[] }
export interface Dissected { w: number; h: number; background: [number, number, number]; sections: Section[] }

const lum = (d: ArrayLike<number>, i: number) => 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;

/** The most common colour round the picture's edge, as its background. */
export function backgroundOf(d: ArrayLike<number>, w: number, h: number): [number, number, number] {
  const count = new Map<number, { n: number; c: [number, number, number] }>();
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4, c: [number, number, number] = [d[i]!, d[i + 1]!, d[i + 2]!];
    const k = ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3);
    const e = count.get(k); if (e) e.n++; else count.set(k, { n: 1, c });
  };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
  for (let y = 0; y < h; y++) { add(0, y); add(w - 1, y); }
  let best = { n: 0, c: [0, 0, 0] as [number, number, number] };
  for (const e of count.values()) if (e.n > best.n) best = e;
  return best.c;
}

/** Column clusters of ink in rows y0..y1, split where the gap is wider than `gap`. */
function clusters(ink: Uint8Array, w: number, y0: number, y1: number, gap: number): { x0: number; x1: number }[] {
  const col = new Uint8Array(w);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) col[x] = 1;
  const out: { x0: number; x1: number }[] = [];
  let start = -1, lastInk = -1;
  for (let x = 0; x < w; x++) {
    if (!col[x]) continue;
    if (start < 0) start = x;
    else if (x - lastInk > gap) { out.push({ x0: start, x1: lastInk }); start = x; }
    lastInk = x;
  }
  if (start >= 0) out.push({ x0: start, x1: lastInk });
  return out;
}

export function dissect(d: ArrayLike<number>, w: number, h: number, opts: { threshold?: number } = {}): Dissected {
  const bg = backgroundOf(d, w, h), bgL = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2];
  const thr = opts.threshold ?? 28;
  const ink = new Uint8Array(w * h), sat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const far = Math.abs(lum(d, i) - bgL) > thr || Math.abs(d[i]! - bg[0]) + Math.abs(d[i + 1]! - bg[1]) + Math.abs(d[i + 2]! - bg[2]) > thr * 2.2;
    if (far) ink[y * w + x] = 1;
    if (Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!) > 60) sat[y * w + x] = 1;
  }
  /* A tall unbroken run of ink down one column (taller than any line of words or icon) is a scrollbar, a border or a
     vertical rule: it is not part of any line. */
  const tallRun = Math.max(60, Math.round(h * 0.04));
  for (let x = 0; x < w; x++) {
    let y0 = -1;
    for (let y = 0; y <= h; y++) {
      const on = y < h && ink[y * w + x];
      if (on && y0 < 0) y0 = y;
      if (!on && y0 >= 0) { if (y - y0 > tallRun) for (let k = y0; k < y; k++) ink[k * w + x] = 0; y0 = -1; }
    }
  }
  /* Bands: runs of rows with ink, a gap of up to 2 rows inside a band. */
  const rowInk = new Int32Array(h);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += ink[y * w + x]!; rowInk[y] = s; }
  const bands: { y0: number; y1: number }[] = [];
  for (let y = 0; y < h; y++) {
    if (!rowInk[y]) continue;
    const prev = bands[bands.length - 1];
    if (prev && y - prev.y1 <= 2) prev.y1 = y; else bands.push({ y0: y, y1: y });
  }
  /* A band at most 2 rows tall reaching across most of the width is a rule: it splits sections. */
  type Line = { y0: number; y1: number; rule: boolean };
  const lines: Line[] = bands.map((b) => {
    const tall = b.y1 - b.y0 + 1;
    let wide = 0; for (let y = b.y0; y <= b.y1; y++) wide = Math.max(wide, rowInk[y]!);
    return { ...b, rule: tall <= 2 && wide > w * 0.55 };
  });
  const gaps = lines.slice(1).map((l, i) => l.y0 - lines[i]!.y1).sort((a, b) => a - b);
  const mid = gaps.length ? gaps[Math.floor(gaps.length / 2)]! : 0;
  const sections: Section[] = [];
  let cur: Row[] = [], prevEnd = -1;
  const close = () => {
    if (!cur.length) return;
    const y0 = Math.min(...cur.map((r) => r.box.y)), y1 = Math.max(...cur.map((r) => r.box.y + r.box.h));
    const x0 = Math.min(...cur.map((r) => r.box.x)), x1 = Math.max(...cur.map((r) => r.box.x + r.box.w));
    if (cur.length > 1 && cur[0]!.kind === "option" && !cur[0]!.icon && cur[1]!.kind !== "heading") cur[0]!.kind = "heading";
    sections.push({ box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, rows: cur });
    cur = [];
  };
  for (const l of lines) {
    if (l.rule) { close(); prevEnd = l.y1; continue; }
    if (prevEnd >= 0 && mid > 0 && l.y0 - prevEnd > Math.max(mid * 2.2, mid + 10)) close();
    prevEnd = l.y1;
    const tall = l.y1 - l.y0 + 1;
    const cl = clusters(ink, w, l.y0, l.y1, Math.max(4, Math.round(tall * 0.9)));
    if (!cl.length) continue;
    const box: Box = { x: cl[0]!.x0, y: l.y0, w: cl[cl.length - 1]!.x1 - cl[0]!.x0 + 1, h: tall };
    let colour = 0; for (let y = l.y0; y <= l.y1; y++) for (let x = box.x; x < box.x + box.w; x++) colour += sat[y * w + x]!;
    if (tall <= 8 && box.w > w * 0.4 && colour > box.w * 0.3) { cur.push({ kind: "bar", box, icon: null, text: box, right: null }); continue; }
    let parts = cl.slice();
    const first = parts[0]!;
    const icon = parts.length > 1 && first.x1 - first.x0 + 1 <= tall * 1.6 && parts[1]!.x0 - first.x1 >= Math.max(4, tall * 0.35)
      ? { x: first.x0, y: l.y0, w: first.x1 - first.x0 + 1, h: tall } : null;
    if (icon) parts = parts.slice(1);
    let right: Box | null = null;
    if (parts.length > 1) {
      /* The widest gap splits words from a value at the right, when it is wide (a quarter of the width or more). */
      let at = -1, widest = 0;
      for (let i = 1; i < parts.length; i++) { const g = parts[i]!.x0 - parts[i - 1]!.x1; if (g > widest) { widest = g; at = i; } }
      if (widest >= w * 0.18) {
        const r = parts.slice(at);
        right = { x: r[0]!.x0, y: l.y0, w: r[r.length - 1]!.x1 - r[0]!.x0 + 1, h: tall };
        parts = parts.slice(0, at);
      }
    }
    const text: Box = { x: parts[0]!.x0, y: l.y0, w: parts[parts.length - 1]!.x1 - parts[0]!.x0 + 1, h: tall };
    cur.push({ kind: "option", box, icon, text, right });
  }
  close();
  return { w, h, background: bg, sections };
}

/** The list J edits: one line per row, words empty until he types them. */
export interface EditRow { id: string; section: number; kind: RowKind; words: string; value: string; box: Box; icon: Box | null }
export function editRows(d: Dissected): EditRow[] {
  return d.sections.flatMap((s, si) => s.rows.map((r, ri) => ({ id: `${si}.${ri}`, section: si, kind: r.kind, words: "", value: "", box: r.box, icon: r.icon })));
}
