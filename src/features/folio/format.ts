/**
 * 📄 FOLIO: one small paper file, read as a page, as slides, and as a 3D object.
 *
 * The file holds only meaning (blocks, which source a claim cites, how much it
 * weighs). No layout, mesh or fonts: every view is computed from it, so the 3D
 * model costs no extra bytes.
 *
 * Import-free at run time (types only), so `tests/folio-shape.mjs` runs it with
 * plain node.
 */
import type { ResearchDoc } from "../research/format.ts";

export type BlockKind = "heading" | "text" | "claim" | "quote" | "figure" | "source";
export type Block = { id: string; kind: BlockKind; text: string; refs?: string[]; weight?: number };
export type Folio = { v: 1; title: string; authors: string[]; date: string; abstract: string; blocks: Block[] };

const KINDS: BlockKind[] = ["heading", "text", "claim", "quote", "figure", "source"];
const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** A folio from JSON text or an object: bad blocks and refs to nothing are dropped. Null when it is no paper at all. */
export function parseFolio(json: unknown): Folio | null {
  let raw = json;
  if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch { return null; } }
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.blocks)) return null;
  const seen = new Set<string>();
  const blocks: Block[] = [];
  for (const b of o.blocks as Record<string, unknown>[]) {
    if (!b || typeof b !== "object") continue;
    const id = str(b.id);
    if (!id || seen.has(id) || !KINDS.includes(b.kind as BlockKind)) continue;
    seen.add(id);
    const out: Block = { id, kind: b.kind as BlockKind, text: str(b.text) };
    if (Array.isArray(b.refs)) out.refs = b.refs.filter((r): r is string => typeof r === "string");
    if (typeof b.weight === "number" && Number.isFinite(b.weight)) out.weight = b.weight;
    blocks.push(out);
  }
  const sources = new Set(blocks.filter((b) => b.kind === "source").map((b) => b.id));
  for (const b of blocks) if (b.refs) b.refs = [...new Set(b.refs.filter((r) => sources.has(r)))];
  return {
    v: 1, title: str(o.title) || "Untitled", date: str(o.date), abstract: str(o.abstract),
    authors: Array.isArray(o.authors) ? o.authors.filter((a): a is string => typeof a === "string") : [],
    blocks,
  };
}

/** A research report (or timeline) as a folio, in the order the report reads. */
export function toFolio(doc: ResearchDoc): Folio {
  const blocks: Block[] = [];
  const src = (list: string[]) => list.map((s) => `src-${s}`);
  const head = (id: string, text: string) => blocks.push({ id: `h-${id}`, kind: "heading", text });
  const body = (id: string, text: string) => { if (text) blocks.push({ id: `t-${id}`, kind: "text", text }); };
  for (const s of doc.sections) {
    head(s.id, s.heading);
    body(s.id, s.body);
    s.claims.forEach((c, i) => blocks.push({ id: `c-${s.id}-${i}`, kind: "claim", text: c.text, refs: src(c.sources) }));
  }
  for (const e of doc.events) {
    head(`e-${e.id}`, `${e.date || e.year} · ${e.title}`);
    if (e.body) blocks.push({ id: `c-e-${e.id}`, kind: "claim", text: e.body, refs: src(e.sources), weight: e.weight });
  }
  const { consensus, thesis } = doc.closing;
  if (consensus || thesis) {
    head("closing", "Closing");
    body("consensus", consensus);
    body("thesis", thesis);
  }
  for (const s of doc.sources) {
    blocks.push({ id: `src-${s.id}`, kind: "source", text: [s.title, s.publisher, s.date].filter(Boolean).join(" · ") });
  }
  return parseFolio({
    title: doc.title,
    authors: doc.by?.code ? [doc.by.code] : [],
    date: doc.startedAt ? new Date(doc.startedAt).toISOString().slice(0, 10) : "",
    abstract: doc.closing.summary || doc.question,
    blocks,
  })!;
}

/** `head` is missing only for blocks that come before the first heading. */
export type Section = { id: string; head?: Block; blocks: Block[] };

/** A heading and what follows it. Sources are not part of any section. */
export function sectionsOf(f: Folio): Section[] {
  const out: Section[] = [];
  for (const b of f.blocks) {
    if (b.kind === "source") continue;
    if (b.kind === "heading") out.push({ id: b.id, head: b, blocks: [] });
    else {
      if (!out.length) out.push({ id: "opening", blocks: [] });
      out[out.length - 1]!.blocks.push(b);
    }
  }
  return out;
}

export const sourcesOf = (f: Folio): Block[] => f.blocks.filter((b) => b.kind === "source");
export const bytesOf = (f: Folio): number => new TextEncoder().encode(JSON.stringify(f)).length;

/** The file with some blocks' words replaced. */
export function applyEdits(f: Folio, edits: Record<string, string>): Folio {
  return { ...f, blocks: f.blocks.map((b) => { const text = edits[b.id]; return typeof text === "string" ? { ...b, text } : b; }) };
}

export type V3 = [number, number, number];
export type Part = {
  id: string;
  kind: "sheet" | "tile" | "pin" | "link";
  /** The block a click opens. */
  block: string;
  /** What hover calls it. */
  name: string;
  /** Centre; a link's is its start. */
  pos: V3;
  /** Width, height, depth; a link's is the vector to its end. */
  size: V3;
  /** Turn about the upright axis, radians. */
  turn: number;
  /** Which section it belongs to (colour). */
  tone: number;
  /** Ids of the parts a link joins. */
  links: string[];
};

/** FNV-1a: the same file always seeds the same model. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const SPINE = 0.28;
const SHEET_W = 2;
const SHEET_H = 3;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const v = (x: number, y: number, z: number): V3 => [r3(x), r3(y), r3(z)];

/**
 * The model, computed from the structure alone: a standing fan of one thin sheet
 * per section (thicker with more words), claims as raised tiles on their sheet,
 * sources as pins along the spine, and a link from each claim to what it cites.
 */
export function shape(f: Folio): Part[] {
  const rand = seeded(hash(JSON.stringify(f)));
  const parts: Part[] = [];
  const sections = sectionsOf(f);
  const sources = sourcesOf(f);
  const spread = Math.min(Math.PI * 1.5, 0.8 * sections.length);

  const pinAt = new Map<string, V3>();
  sources.forEach((s, i) => {
    const pos = v(0, (SHEET_H * (i + 0.5)) / sources.length, 0);
    pinAt.set(s.id, pos);
    parts.push({ id: `pin:${s.id}`, kind: "pin", block: s.id, name: s.text, pos, size: v(0.14, 0.14, 0.14), turn: 0, tone: i, links: [] });
  });

  sections.forEach((sec, i) => {
    const at = sections.length > 1 ? i / (sections.length - 1) - 0.5 : 0;
    const a = at * spread + (rand() - 0.5) * 0.06;
    const count = words(sec.head?.text ?? "") + sec.blocks.reduce((n, b) => n + words(b.text), 0);
    const thick = Math.min(0.16, 0.025 + count * 0.0006);
    const h = SHEET_H * (0.94 + rand() * 0.06);
    // along the sheet, and out of its face
    const dir = [Math.sin(a), Math.cos(a)] as const;
    const nor = [Math.cos(a), -Math.sin(a)] as const;
    const turn = r3(a - Math.PI / 2);
    const point = (u: number, y: number, off: number): V3 => v(dir[0] * u + nor[0] * off, y, dir[1] * u + nor[1] * off);
    const name = sec.head?.text || "Opening";
    parts.push({ id: `sheet:${sec.id}`, kind: "sheet", block: sec.head?.id ?? sec.blocks[0]!.id, name, pos: point(SPINE + SHEET_W / 2, h / 2, 0), size: v(SHEET_W, h, thick), turn, tone: i, links: [] });

    const claims = sec.blocks.filter((b) => b.kind === "claim");
    const row = (h * 0.8) / Math.max(1, claims.length);
    claims.forEach((c, k) => {
      const th = Math.min(0.5, row * 0.72);
      const tw = Math.min(SHEET_W * 0.6, 0.45 + words(c.text) * 0.025 + ((c.weight ?? 1) - 1) * 0.15);
      // out at the free edge, so its lines cross the sheet to the spine
      const u = SPINE + SHEET_W - 0.1 - tw / 2;
      const y = h * 0.9 - row * (k + 0.5);
      // through the sheet, so it stands proud of both faces
      const deep = thick + 0.12;
      const id = `tile:${c.id}`;
      parts.push({ id, kind: "tile", block: c.id, name: c.text, pos: point(u, y, 0), size: v(tw, th, deep), turn, tone: i, links: [] });
      for (const ref of c.refs ?? []) {
        const end = pinAt.get(ref);
        if (!end) continue;
        const start = point(u - tw / 2, y, deep / 2);
        parts.push({ id: `link:${c.id}>${ref}`, kind: "link", block: c.id, name: c.text, pos: start, size: v(end[0] - start[0], end[1] - start[1], end[2] - start[2]), turn: 0, tone: i, links: [id, `pin:${ref}`] });
      }
    });
  });
  return parts;
}
