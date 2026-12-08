/**
 * 🔲 DRAWBOX: A DRAW-BOX PRESS (`kind: "drawbox"`), saved like a model mark-up: the boxes J drew where an icon or an
 * interface should live (place, size, roundness, nesting, look, prompt, attempts) go to one JSON file and the picture
 * beside it under handovers/open/markup/<date>/; the press row keeps where, one line per box and the paths.
 * The shape is in Pleo/handovers/open/drawbox.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MAX_PICTURE } from "./markup.ts";

export const DRAWBOX_KIND = "drawbox";
export const MAX_BOXES = 40;
const PIC_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
type Rec = Record<string, unknown>;
const obj = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const num = (v: unknown, d = 4): number | null => (typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(d)) : null);
const str = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim();
  return s ? s.slice(0, max) : undefined;
};
const rect = (v: unknown): Rec | null => {
  const b = obj(v), x = num(b.x), y = num(b.y), w = num(b.w), h = num(b.h);
  return x === null || y === null || w === null || h === null || w <= 0 || h <= 0 ? null : { x, y, w, h };
};

type Done = { ok: true; extra: Rec } | { ok: false; status: number; error: string };

export function drawboxRow(handovers: string, b: Rec, now: Date): Done {
  const day = now.toISOString().slice(0, 10);
  const stamp = now.toISOString().slice(11, 23).replace(/[:.]/g, "");
  const rel = `open/markup/${day}`;
  if (!Array.isArray(b.boxes) || !b.boxes.length) return { ok: false, status: 400, error: "a draw-box press has at least one box" };
  if (b.boxes.length > MAX_BOXES) return { ok: false, status: 400, error: `at most ${MAX_BOXES} boxes in one send` };
  const count = b.boxes.length;
  const boxes: Rec[] = [];
  for (const [i, raw] of (b.boxes as unknown[]).entries()) {
    const r = obj(raw), n = i + 1;
    const box = rect(r.box);
    if (!box) return { ok: false, status: 400, error: `box ${n} has no place and size` };
    const parent = r.parent === null || r.parent === undefined ? null : Number.isInteger(r.parent) && (r.parent as number) >= 1 && (r.parent as number) < n ? (r.parent as number) : -1;
    if (parent === -1) return { ok: false, status: 400, error: `box ${n}'s parent is a box before it` };
    const it = Number.isInteger(r.iterations) ? Math.max(1, Math.min(6, r.iterations as number)) : 1;
    const row: Rec = { n, parent, box, round: Math.max(0, Math.min(1, num(r.round, 3) ?? 0)), iterations: it };
    const ip = rect(r.inParent);
    if (ip) row.inParent = ip;
    for (const k of ["radius", "depth"]) { const v = num(r[k], 0); if (v !== null) row[k] = v; }
    const shape = str(r.shape, 20); if (shape) row.shape = shape;
    const prompt = str(r.prompt, 1000); if (prompt) row.prompt = prompt;
    const line = str(r.line, 1200); if (line) row.line = line;
    const look = obj(r.look), lk: Rec = {};
    for (const k of ["fill", "edge", "ink"]) { const v = str(look[k], 60); if (v) lk[k] = v; }
    if (Object.keys(lk).length) row.look = lk;
    if (r.customLook === true) row.customLook = true;
    if (Array.isArray(r.children)) row.children = (r.children as unknown[]).filter((c) => Number.isInteger(c) && (c as number) > n && (c as number) <= count).slice(0, MAX_BOXES);
    const u = obj(r.under), under: Rec = {};
    for (const k of ["tag", "name", "attr", "text"]) { const v = str(u[k], 120); if (v) under[k] = v; }
    if (Object.keys(under).length) row.under = under;
    boxes.push(row);
  }
  const w = obj(b.where), where: Rec = { surface: ["sandbox", "board", "builder"].includes(w.surface as string) ? w.surface : "builder" };
  for (const k of ["page", "workspace", "owner", "panel"]) { const v = str(w[k], 160); if (v) where[k] = v; }
  const v = obj(b.view), vw = num(v.w, 0), vh = num(v.h, 0);
  const view = vw !== null && vh !== null ? { w: vw, h: vh, ...(str(v.page, 160) ? { page: str(v.page, 160) } : {}) } : undefined;
  const attempts = boxes.reduce((m, x) => Math.max(m, x.iterations as number), 1);
  const note = str(b.note, 4000);

  const files: { name: string; data: Buffer | string }[] = [];
  const extra: Rec = { where, attempts };
  if (note) extra.note = note;
  if (view) extra.view = view;
  const p = b.picture as { mime?: unknown; data?: unknown } | undefined;
  if (p !== undefined && p !== null) {
    const ext = typeof p.mime === "string" ? PIC_TYPES[p.mime] : undefined;
    if (!ext || typeof p.data !== "string" || p.data.length > MAX_PICTURE || !/^[A-Za-z0-9+/]+=*$/.test(p.data)) return { ok: false, status: 400, error: "the picture is not one the helper takes" };
    const f = `${stamp}-drawbox.${ext}`; files.push({ name: f, data: Buffer.from(p.data, "base64") }); extra.picture = `${rel}/${f}`;
  }
  const dataName = `${stamp}-drawbox.json`;
  files.push({ name: dataName, data: `${JSON.stringify({ kind: DRAWBOX_KIND, at: now.toISOString(), where, view, note, attempts, boxes, ...(extra.picture ? { picture: extra.picture } : {}) }, null, 1)}\n` });
  extra.data = `${rel}/${dataName}`;
  extra.sentences = boxes.map((x) => (x.line as string | undefined) ?? `Box ${x.n}${x.prompt ? `: ${x.prompt as string}` : ""}`);
  try {
    const dir = join(handovers, ...rel.split("/"));
    mkdirSync(dir, { recursive: true });
    for (const f of files) writeFileSync(join(dir, f.name), f.data);
  } catch (e) { return { ok: false, status: 500, error: `couldn't write the boxes' files: ${(e as Error).message}` }; }
  return { ok: true, extra };
}
