/**
 * 🎭 DOOMPERFECT: dye a whole material at once. Every pixel of the same colour family as `from` (all his greens, all his
 * steel) goes to `to`'s colour and keeps its own light and dark, so the shading survives. Pure, on any RGBA buffer.
 */
type HSL = [number, number, number];
export function toHsl(r: number, g: number, b: number): HSL {
  r /= 255; g /= 255; b /= 255; const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l];
}
export function fromHsl([h, s, l]: HSL): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, k = Math.floor((((h % 360) + 360) % 360) / 60), t = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k]!;
  return t.map((v) => Math.round((v + m) * 255)) as [number, number, number];
}
const grey = ([, s, l]: HSL) => s < 0.2 || l > 0.97 || l < 0.015;
export const sameFamily = (a: HSL, b: HSL) => { if (grey(a) || grey(b)) return grey(a) && grey(b); const d = Math.abs(a[0] - b[0]); return Math.min(d, 360 - d) < 24 && Math.abs(a[1] - b[1]) < 0.5; };
const hexHsl = (c: string) => toHsl(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));

/** Returns how many pixels changed. */
export function dye(px: Uint8ClampedArray | Uint8Array, from: string, to: string): number {
  const F = hexHsl(from), T = hexHsl(to), hit: [number, HSL][] = []; let light = 0, sat = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) { if (px[i + 3]! < 128) continue; const c = toHsl(px[i]!, px[i + 1]!, px[i + 2]!); if (sameFamily(F, c)) { hit.push([i, c]); light += c[2]; sat += c[1]; } }
  if (!hit.length) return 0; light /= hit.length; sat /= hit.length;
  const up = Math.max(0.35, Math.min(2.4, (T[2] + 0.06) / (light + 0.06)));
  for (const [i, c] of hit) { const l = Math.min(0.97, c[2] * up), s = sat < 0.12 ? T[1] : Math.min(1, c[1] * (T[1] / sat)), v = fromHsl([T[0], s, l]); if (v[0] !== px[i] || v[1] !== px[i + 1] || v[2] !== px[i + 2]) n++; px[i] = v[0]; px[i + 1] = v[1]; px[i + 2] = v[2]; }
  return n;
}
