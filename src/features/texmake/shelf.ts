/**
 * 🎨 TEXMAKE: the grounds J kept (Mine), and the last spectrum and texture he was making, so going to a plain colour and
 * back loses nothing. Kept in this browser. No React here, so the test reads it under Node.
 */
import { create } from "zustand";
import { paintOf, type Paint, type SpectrumPaint, type TexturePaint } from "./paint.ts";

export const SHELF_KEY = "polio.texmake.v1";
export const SHELF_MOST = 40;
export interface Shelf { mine: Paint[]; spectrum: SpectrumPaint | null; texture: TexturePaint | null; /** His 16 × 16 drawing, kept while he looks at other patterns. */ pad: string | null }
const EMPTY: Shelf = { mine: [], spectrum: null, texture: null, pad: null };

export function shelfOf(raw: unknown): Shelf {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Shelf, unknown>>;
  const s = paintOf(v.spectrum), t = paintOf(v.texture);
  return {
    mine: (Array.isArray(v.mine) ? v.mine : []).map(paintOf).filter((p): p is Paint => p !== null).slice(0, SHELF_MOST),
    spectrum: s?.kind === "spectrum" ? s : null,
    texture: t?.kind === "texture" ? t : null,
    pad: typeof v.pad === "string" && /^[0-5]{256}$/.test(v.pad) ? v.pad : null,
  };
}
export const samePaint = (a: Paint | null, b: Paint | null) => JSON.stringify(a) === JSON.stringify(b);

export const useShelf = create<Shelf & { loaded: boolean }>(() => ({ ...EMPTY, loaded: false }));
export function loadShelf() {
  if (useShelf.getState().loaded || typeof localStorage === "undefined") return;
  let s = EMPTY;
  try { s = shelfOf(JSON.parse(localStorage.getItem(SHELF_KEY) ?? "null")); } catch { /* an empty shelf */ }
  useShelf.setState({ ...s, loaded: true });
}
function put(change: Partial<Shelf>) {
  loadShelf();
  useShelf.setState(change);
  const { mine, spectrum, texture, pad } = useShelf.getState();
  try { localStorage.setItem(SHELF_KEY, JSON.stringify({ mine, spectrum, texture, pad })); } catch { /* this visit only */ }
}
/** The one being made now. */
export function remember(p: Paint) { put(p.kind === "spectrum" ? { spectrum: p } : { texture: p, ...(p.pattern === "draw" && p.draw ? { pad: p.draw } : {}) }); }
/** Keeps it, newest first; the same one is kept once. */
export function keep(p: Paint) { loadShelf(); put({ mine: [p, ...useShelf.getState().mine.filter((m) => !samePaint(m, p))].slice(0, SHELF_MOST) }); }
export function scrap(p: Paint) { loadShelf(); put({ mine: useShelf.getState().mine.filter((m) => !samePaint(m, p)) }); }
