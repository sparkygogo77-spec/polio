/**
 * 🔫 GUNHAND: what a pointer meets on a blocky mesh, smallest first: the face, then the one box it belongs to. A model is many
 * boxes joined in one mesh; the corners a box's triangles share tell it from the box beside it (GUNBENCH's lesson). No imports:
 * a test runs it as it is.
 */
export type Tris = { /** x y z of every corner, three corners a triangle */ at: Float32Array; count: number };
const key = (a: Float32Array, i: number) => `${Math.round(a[i * 3]! * 20000)},${Math.round(a[i * 3 + 1]! * 20000)},${Math.round(a[i * 3 + 2]! * 20000)}`;

/** Which piece each triangle belongs to: the same number for triangles joined corner to corner. */
export function piecesOf(t: Tris): Int32Array {
  const up = new Int32Array(t.count).map((_, i) => i), seen = new Map<string, number>();
  const top = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; };
  for (let i = 0; i < t.count; i++) for (let c = 0; c < 3; c++) {
    const k = key(t.at, i * 3 + c), was = seen.get(k);
    if (was === undefined) seen.set(k, i); else { const a = top(was), b = top(i); if (a !== b) up[b] = a; }
  }
  for (let i = 0; i < t.count; i++) up[i] = top(i);
  return up;
}
/** A triangle's facing, length 1. */
export function facing(t: Tris, i: number): [number, number, number] {
  const a = t.at, o = i * 9, u = [a[o + 3]! - a[o]!, a[o + 4]! - a[o + 1]!, a[o + 5]! - a[o + 2]!], v = [a[o + 6]! - a[o]!, a[o + 7]! - a[o + 1]!, a[o + 8]! - a[o + 2]!];
  const n: [number, number, number] = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}
/** The triangles of triangle `i`'s piece that lie flat with it: its face. */
export function faceOf(t: Tris, piece: Int32Array, i: number): number[] {
  const n = facing(t, i), d = (j: number) => n[0] * t.at[j * 9]! + n[1] * t.at[j * 9 + 1]! + n[2] * t.at[j * 9 + 2]!, own = d(i), out: number[] = [];
  for (let j = 0; j < t.count; j++) { if (piece[j] !== piece[i]) continue; const m = facing(t, j); if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.995 && Math.abs(d(j) - own) < 4e-4) out.push(j); }
  return out;
}
export const pieceTris = (piece: Int32Array, i: number) => { const out: number[] = []; for (let j = 0; j < piece.length; j++) if (piece[j] === piece[i]) out.push(j); return out; };
/** A face's name on a gun lying along +x, its top +y: where it looks. */
export function sideWord(n: readonly number[]): string {
  const a = n.map(Math.abs), m = Math.max(...a);
  if (m < 0.8) return "sloped";
  return m === a[0] ? (n[0]! > 0 ? "front" : "back") : m === a[1] ? (n[1]! > 0 ? "top" : "bottom") : n[2]! < 0 ? "left" : "right";
}
