/**
 * 🎭 DOOMSKIN: painting on a skin's pixels. Pure sums on a 64 x 64 x 4 buffer, so a Node test runs the same code the
 * editor does. A colour is "#rrggbb".
 */
import { dye } from "./dye.ts";
import { SIDES, SIZE, mirrorOf, parts, rectOf, spotAt, type Layer } from "./layout.ts";

export type Tool = "draw" | "rub" | "fill" | "pick" | "light" | "dark" | "speckle" | "dye";
export type Px = Uint8ClampedArray;
export interface Brush { tool: Tool; colour: string; size: number; both: boolean; slim: boolean; layer: Layer }

/** Bare skin layer colour: the game never shows a hole there, so rubbing out goes back to this. */
export const BARE: [number, number, number] = [150, 156, 170];
export const rgb = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const colourAt = (b: Px, x: number, y: number): string | null => { const i = (y * SIZE + x) * 4; return b[i + 3]! < 128 ? null : "#" + [b[i]!, b[i + 1]!, b[i + 2]!].map((v) => v.toString(16).padStart(2, "0")).join(""); };

export function blank(slim = false): Px {
  const b = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (const p of parts(slim)) for (const s of SIDES) { const r = rectOf(p, "base", s); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) b.set([...BARE, 255], ((r.y + y) * SIZE + r.x + x) * 4); }
  return b;
}

/** One dab at a pixel. Stays on the side and the layer it lands on; `both` does the wearer's other half too. Returns pixels changed. */
export function dab(b: Px, px: number, py: number, o: Brush, noise: () => number = Math.random): number {
  const at = spotAt(px, py, o.slim);
  if (!at || at.layer !== o.layer || o.tool === "pick") return 0;
  if (o.tool === "dye") { const from = colourAt(b, px, py); return from ? dye(b, from, o.colour) : 0; }
  let n = 0;
  const { rect } = at, done = new Set<number>();
  const one = (x: number, y: number) => {
    const key = y * SIZE + x; if (done.has(key)) return; done.add(key);
    const i = key * 4, was = [b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!];
    if (o.tool === "draw" || o.tool === "fill") b.set([...rgb(o.colour), 255], i);
    else if (o.tool === "rub") b.set(o.layer === "base" ? [...BARE, 255] : [0, 0, 0, 0], i);
    else {
      if (was[3]! < 128) return;
      const by = o.tool === "light" ? 14 : o.tool === "dark" ? -14 : Math.round((noise() - 0.5) * 30);
      for (let k = 0; k < 3; k++) b[i + k] = was[k]! + by;
    }
    if (was.some((v, k) => v !== b[i + k])) n++;
  };
  const put = (x: number, y: number) => { one(x, y); if (o.both) { const m = mirrorOf(x, y, o.slim); if (m) one(m[0], m[1]); } };
  if (o.tool === "fill") {
    const want = colourAt(b, px, py), todo: [number, number][] = [[px, py]], seen = new Set<number>(), hit: [number, number][] = [];
    while (todo.length) {
      const [x, y] = todo.pop()!, k = y * SIZE + x;
      if (x < rect.x || y < rect.y || x >= rect.x + rect.w || y >= rect.y + rect.h || seen.has(k) || colourAt(b, x, y) !== want) continue;
      seen.add(k); hit.push([x, y]); todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    for (const [x, y] of hit) put(x, y);
    return n;
  }
  const lo = Math.floor((o.size - 1) / 2);
  for (let dy = 0; dy < o.size; dy++) for (let dx = 0; dx < o.size; dx++) {
    const x = px - lo + dx, y = py - lo + dy;
    if (x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h) put(x, y);
  }
  return n;
}

/** Every pixel from one to the next, so a fast stroke has no gaps. */
export function line(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push([Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1))]);
  return out;
}

/** The colours a skin is made of, most used first. */
export function coloursOf(b: Px, most = 24): string[] {
  const n = new Map<string, number>();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const c = colourAt(b, x, y); if (c) n.set(c, (n.get(c) ?? 0) + 1); }
  return [...n].sort((p, q) => q[1] - p[1]).slice(0, most).map(([c]) => c);
}

/** Slim skins leave the last column of the right arm's front and back empty. */
export const looksSlim = (b: Px): boolean => { for (let y = 20; y < 32; y++) if (b[(y * SIZE + 54) * 4 + 3]! > 0 || b[(y * SIZE + 55) * 4 + 3]! > 0) return false; return true; };

/** Reads a picture's pixels as a skin. Old 64 x 32 files have one arm and one leg: the other side is their mirror. */
export function fromPicture(data: ArrayLike<number>, w: number, h: number): { px: Px; slim: boolean } | { wrong: string } {
  if (w !== SIZE || (h !== SIZE && h !== 32)) return { wrong: `That picture is ${w} by ${h}. A Minecraft skin is 64 by 64.` };
  const px = new Uint8ClampedArray(SIZE * SIZE * 4); px.set(Array.from(data).slice(0, w * h * 4));
  if (h === 32) {
    const all = parts(false), by = (id: string) => all.find((p) => p.id === id)!;
    for (const [from, to] of [["rightArm", "leftArm"], ["rightLeg", "leftLeg"]] as const) for (const s of SIDES) {
      const a = rectOf(by(from), "base", s), b = rectOf(by(to), "base", s === "left" ? "right" : s === "right" ? "left" : s);
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = ((a.y + y) * SIZE + a.x + x) * 4; px.set(px.subarray(i, i + 4), ((b.y + y) * SIZE + b.x + (b.w - 1 - x)) * 4); }
    }
    return { px, slim: false };
  }
  return { px, slim: looksSlim(px) };
}

/** What goes into the file: the game draws no holes in the bare layer, so none are saved; everything off the map is empty. */
export function toSave(b: Px, slim: boolean): Px {
  const out = new Uint8ClampedArray(b.length);
  for (const p of parts(slim)) for (const layer of ["base", "over"] as Layer[]) for (const s of SIDES) {
    const r = rectOf(p, layer, s);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const i = ((r.y + y) * SIZE + r.x + x) * 4, solid = b[i + 3]! >= 128;
      if (solid) out.set([b[i]!, b[i + 1]!, b[i + 2]!, 255], i); else if (layer === "base") out.set([...BARE, 255], i);
    }
  }
  return out;
}
