/**
 * ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one").
 *
 * The drawing pad's marks, their history (undo, redo, clear) and how they are painted. Pure: no React, no DOM beyond a
 * 2D context handed in, so a plain Node test can run the history.
 */
export type Pt = [number, number];
export type Tool = "move" | "pen" | "eraser" | "line" | "arrow" | "rect" | "ellipse" | "text";
export type Mark =
  | { kind: "pen" | "eraser"; color: string; size: number; pts: Pt[] }
  | { kind: "line" | "arrow" | "rect" | "ellipse"; color: string; size: number; a: Pt; b: Pt }
  | { kind: "text"; color: string; size: number; at: Pt; text: string }
  /* 🎯 CROSSCHIP (J, 11 Dec 19:15: "allow me to draw and select and move things around and edit it like an interface"): a
     part or a boxed area of the picture picked up (ink on it goes too): set down at `to`, at `to`'s size, or gone (null). */
  | { kind: "move"; from: Box; to: Box | null; name: string; where?: string }
  | { kind: "clear" };
export interface Box { x: number; y: number; w: number; h: number }
/** A part of the interface a picture shows: where it is on it, what it is called, the file that draws it. */
export interface PartBox extends Box { name: string; where: string }

export const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: "move", label: "Move: drag a part, or box an area (Shift) and drag it", key: "v" },
  { id: "pen", label: "Pen", key: "p" },
  { id: "eraser", label: "Eraser", key: "e" },
  { id: "line", label: "Line", key: "l" },
  { id: "arrow", label: "Arrow", key: "a" },
  { id: "rect", label: "Box", key: "r" },
  { id: "ellipse", label: "Circle", key: "o" },
  { id: "text", label: "Text", key: "t" },
];
export const COLOURS = ["#ffffff", "#ff5c7a", "#ffb84d", "#ffe45c", "#3dffae", "#4dc3ff", "#a98bff", "#111318"];
export const SIZES = [2, 5, 10, 20];
/** The paper the pad draws on, and the picture it sends. */
export const PAPER = "#15171f";
export const fontPx = (size: number) => Math.round(12 + size * 1.6);

/** The pad's history: what is drawn, oldest first, and what Undo took back (for Redo). */
export interface History { marks: Mark[]; undone: Mark[] }
export const emptyHistory = (): History => ({ marks: [], undone: [] });
export const add = (h: History, m: Mark): History => ({ marks: [...h.marks, m], undone: [] });
export const undo = (h: History): History => (h.marks.length ? { marks: h.marks.slice(0, -1), undone: [...h.undone, h.marks[h.marks.length - 1]!] } : h);
export const redo = (h: History): History => (h.undone.length ? { marks: [...h.marks, h.undone[h.undone.length - 1]!], undone: h.undone.slice(0, -1) } : h);
/** Clear is a mark of its own, so Undo brings the drawing back. */
export const clear = (h: History): History => (shown(h.marks).length ? add(h, { kind: "clear" }) : h);
/** The marks still on the paper: everything after the last Clear. */
export function shown(marks: readonly Mark[]): Mark[] {
  let from = 0;
  marks.forEach((m, i) => { if (m.kind === "clear") from = i + 1; });
  return marks.slice(from);
}
export const blank = (marks: readonly Mark[]) => shown(marks).every((m) => m.kind === "eraser");

/** A drag too small to be a shape is no mark at all. */
export function worthKeeping(m: Mark): boolean {
  if ("pts" in m) return m.pts.length > 0;
  if (m.kind === "text") return m.text.trim().length > 0;
  if (m.kind === "clear") return true;
  if (m.kind === "move") return !m.to || Math.abs(m.to.x - m.from.x) + Math.abs(m.to.y - m.from.y) + Math.abs(m.to.w - m.from.w) + Math.abs(m.to.h - m.from.h) >= 2;
  return Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) >= 3;
}

/** Paint marks onto a see-through 2D context (the eraser cuts through what is under it). */
export function paint(g: CanvasRenderingContext2D, marks: readonly Mark[]) {
  for (const m of shown(marks)) paintOne(g, m);
}

export function paintOne(g: CanvasRenderingContext2D, m: Mark) {
  /* A move needs the picture under the ink: `compose` draws it. */
  if (m.kind === "clear" || m.kind === "move") return;
  g.save();
  g.lineCap = "round"; g.lineJoin = "round";
  g.strokeStyle = m.color; g.fillStyle = m.color; g.lineWidth = m.size;
  if (m.kind === "eraser") g.globalCompositeOperation = "destination-out";
  if (m.kind === "pen" || m.kind === "eraser") {
    const [p0, ...rest] = m.pts;
    if (p0 && !rest.length) { g.beginPath(); g.arc(p0[0], p0[1], m.size / 2, 0, Math.PI * 2); g.fill(); }
    else if (p0) {
      g.beginPath(); g.moveTo(p0[0], p0[1]);
      /* Smooth: through the middle of each pair of points. */
      for (let i = 0; i < rest.length - 1; i++) { const a = rest[i]!, b = rest[i + 1]!; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      const last = rest[rest.length - 1]!; g.lineTo(last[0], last[1]);
      g.stroke();
    }
  } else if (m.kind === "line" || m.kind === "arrow") {
    g.beginPath(); g.moveTo(m.a[0], m.a[1]); g.lineTo(m.b[0], m.b[1]); g.stroke();
    if (m.kind === "arrow") {
      const ang = Math.atan2(m.b[1] - m.a[1], m.b[0] - m.a[0]), len = Math.max(12, m.size * 3.5);
      g.beginPath();
      g.moveTo(m.b[0] - len * Math.cos(ang - 0.45), m.b[1] - len * Math.sin(ang - 0.45));
      g.lineTo(m.b[0], m.b[1]);
      g.lineTo(m.b[0] - len * Math.cos(ang + 0.45), m.b[1] - len * Math.sin(ang + 0.45));
      g.stroke();
    }
  } else if (m.kind === "rect") {
    g.strokeRect(Math.min(m.a[0], m.b[0]), Math.min(m.a[1], m.b[1]), Math.abs(m.b[0] - m.a[0]), Math.abs(m.b[1] - m.a[1]));
  } else if (m.kind === "ellipse") {
    g.beginPath();
    g.ellipse((m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2, Math.abs(m.b[0] - m.a[0]) / 2, Math.abs(m.b[1] - m.a[1]) / 2, 0, 0, Math.PI * 2);
    g.stroke();
  } else if (m.kind === "text") {
    g.font = `600 ${fontPx(m.size)}px 'Inter', 'Segoe UI', system-ui, sans-serif`;
    g.textBaseline = "top";
    m.text.split("\n").forEach((line, i) => g.fillText(line, m.at[0], m.at[1] + i * fontPx(m.size) * 1.25));
  }
  g.restore();
}

export const hasMoves = (marks: readonly Mark[]) => shown(marks).some((m) => m.kind === "move");

type Made = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D };
const sheet = (w: number, h: number): Made => { const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; return { canvas, g: canvas.getContext("2d", { willReadFrequently: true })! }; };
/** What the picture looks like just outside a box, for the hole a moved part leaves (the commonest colour round its edge). */
function around(g: CanvasRenderingContext2D, b: Box, w: number, h: number): string {
  const n = new Map<string, number>();
  try {
  for (let i = 0; i <= 12; i++) {
    const x = b.x + (b.w * i) / 12, y = b.y + (b.h * i) / 12;
    for (const [px, py] of [[x, b.y - 2], [x, b.y + b.h + 1], [b.x - 2, y], [b.x + b.w + 1, y]] as const) {
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const d = g.getImageData(Math.floor(px), Math.floor(py), 1, 1).data;
      const c = `rgba(${d[0]},${d[1]},${d[2]},${d[3]! / 255})`;
      n.set(c, (n.get(c) ?? 0) + 1);
    }
  }
  } catch { /* a picture whose pixels cannot be read: the hole stays clear */ }
  return [...n].sort((p, q) => q[1] - p[1])[0]?.[0] ?? "rgba(0,0,0,0)";
}
/** The picture with every mark done in order: ink over it, and moved parts (with the ink on them) where they were put. */
export function compose(img: CanvasImageSource, w: number, h: number, marks: readonly Mark[]): HTMLCanvasElement {
  const base = sheet(w, h), ink = sheet(w, h);
  base.g.drawImage(img, 0, 0, w, h);
  for (const m of shown(marks)) {
    if (m.kind !== "move") { paintOne(ink.g, m); continue; }
    const f = m.from;
    if (f.w < 1 || f.h < 1) continue;
    for (const s of [base, ink]) {
      const piece = sheet(Math.round(f.w), Math.round(f.h));
      piece.g.drawImage(s.canvas, f.x, f.y, f.w, f.h, 0, 0, piece.canvas.width, piece.canvas.height);
      const fill = s === base ? around(s.g, f, w, h) : "";
      s.g.clearRect(f.x, f.y, f.w, f.h);
      if (fill) { s.g.fillStyle = fill; s.g.fillRect(f.x, f.y, f.w, f.h); }
      if (m.to) { s.g.imageSmoothingQuality = "high"; s.g.drawImage(piece.canvas, m.to.x, m.to.y, m.to.w, m.to.h); }
    }
  }
  base.g.drawImage(ink.canvas, 0, 0);
  return base.canvas;
}

const inside = (a: Box, b: Box) => a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.w <= b.x + b.w + 2 && a.y + a.h <= b.y + b.h + 2;
/** Where each part is after the moves: what a moved box held went with it, at its new size; a removed one is gone. */
export function partsAfter(parts: readonly PartBox[], marks: readonly Mark[]): PartBox[] {
  let now = [...parts];
  for (const m of shown(marks)) {
    if (m.kind !== "move") continue;
    const { from: f, to: t } = m;
    if (!t) { now = now.filter((p) => !inside(p, f)); continue; }
    const kx = t.w / f.w, ky = t.h / f.h;
    now = now.map((p) => (inside(p, f) ? { ...p, x: t.x + (p.x - f.x) * kx, y: t.y + (p.y - f.y) * ky, w: p.w * kx, h: p.h * ky } : p));
  }
  return now;
}
/** The parts under a point, smallest first (a second press on the same spot takes the next one out). */
export const partsUnder = (parts: readonly PartBox[], [x, y]: Pt): PartBox[] => parts.filter((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h).sort((a, b) => a.w * a.h - b.w * b.h);

/** The moves in words, for the chat that builds it. `k`: picture pixels per screen pixel. */
export function moveWords(marks: readonly Mark[], k = 1): string {
  const px = (n: number) => Math.round(n / k);
  const said = shown(marks).flatMap((m) => {
    if (m.kind !== "move") return [];
    const what = `"${m.name}"${m.where ? ` (${m.where})` : ""}`;
    if (!m.to) return [`remove ${what}`];
    const dx = px(m.to.x - m.from.x), dy = px(m.to.y - m.from.y), out: string[] = [];
    if (dx || dy) out.push(`move ${what} ${[dx ? `${Math.abs(dx)} px ${dx > 0 ? "right" : "left"}` : "", dy ? `${Math.abs(dy)} px ${dy > 0 ? "down" : "up"}` : ""].filter(Boolean).join(" and ")}`);
    if (px(m.to.w) !== px(m.from.w) || px(m.to.h) !== px(m.from.h)) out.push(`resize ${what} from ${px(m.from.w)}×${px(m.from.h)} to ${px(m.to.w)}×${px(m.to.h)}`);
    return out;
  });
  return said.length ? `J's changes on its picture: ${said.join("; ")}` : "";
}

/** A saved drawing: its marks (so it opens again to carry on), its size and a small picture for the list. */
export interface Saved { id: string; at: string; w: number; h: number; marks: Mark[]; thumb: string }
export const SAVED_KEY = "polio.drawpad.saved";
export const DRAFT_KEY = "polio.drawpad.draft";
export const MAX_SAVED = 24;

export function readSaved(raw: string | null): Saved[] {
  try {
    const v = JSON.parse(raw ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((s): s is Saved => !!s && typeof s === "object" && typeof (s as Saved).id === "string" && Array.isArray((s as Saved).marks)).slice(0, MAX_SAVED) : [];
  } catch { return []; }
}

/** Put a drawing first in the list (replacing its older copy), keeping at most MAX_SAVED. */
export const keep = (list: readonly Saved[], s: Saved): Saved[] => [s, ...list.filter((x) => x.id !== s.id)].slice(0, MAX_SAVED);
