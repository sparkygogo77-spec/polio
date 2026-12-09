/**
 * ✏️ DRAWPAD (J, 9 Dec 2026: "i cant acess draw i need it accessable within my normal worksapce somewhere create one").
 *
 * The drawing pad's marks, their history (undo, redo, clear) and how they are painted. Pure: no React, no DOM beyond a
 * 2D context handed in, so a plain Node test can run the history.
 */
export type Pt = [number, number];
export type Tool = "pen" | "eraser" | "line" | "arrow" | "rect" | "ellipse" | "text";
export type Mark =
  | { kind: "pen" | "eraser"; color: string; size: number; pts: Pt[] }
  | { kind: "line" | "arrow" | "rect" | "ellipse"; color: string; size: number; a: Pt; b: Pt }
  | { kind: "text"; color: string; size: number; at: Pt; text: string }
  | { kind: "clear" };

export const TOOLS: { id: Tool; label: string; key: string }[] = [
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
  return Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) >= 3;
}

/** Paint marks onto a see-through 2D context (the eraser cuts through what is under it). */
export function paint(g: CanvasRenderingContext2D, marks: readonly Mark[]) {
  for (const m of shown(marks)) paintOne(g, m);
}

export function paintOne(g: CanvasRenderingContext2D, m: Mark) {
  if (m.kind === "clear") return;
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
