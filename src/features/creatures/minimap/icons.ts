"use client";
/**
 * 🗺 MAP2 (J, 6 Dec: "icons for each … none too small or in that awful round container"): a creature's map icon is its
 * silhouette, cut from the picture of its own model (`poseTile`) and trimmed to its edges, kept once per file. The map
 * fills the shape with the creature's status colour; there is no model and no canvas on the map itself.
 */
import { poseTile } from "@/features/models/poseTile";

export type Icon = { src: string; w: number; h: number };
const made = new Map<string, Promise<Icon | null>>();

/** The silhouette (white, see-through elsewhere) of a model file, trimmed; null when it cannot be drawn. */
export function silhouette(url: string): Promise<Icon | null> {
  let p = made.get(url);
  if (!p) { p = cut(url); made.set(url, p); }
  return p;
}

async function cut(url: string): Promise<Icon | null> {
  const src = await poseTile(url);
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { return null; }
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, W, H), d = px.data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, on = d[o + 3]! > 48;
    d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = on ? 255 : 0;
    if (on) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = document.createElement("canvas");
  out.width = w; out.height = h;
  const o = out.getContext("2d");
  if (!o) return null;
  g.putImageData(px, 0, 0);
  o.drawImage(c, x0, y0, w, h, 0, 0, w, h);
  return { src: out.toDataURL("image/png"), w, h };
}

/** Raw RGBA pixels as a picture (a data URL), made off the page: the world seen from above. */
export function pngOf(w: number, h: number, data: Uint8ClampedArray): string | null {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  g.putImageData(new ImageData(data as unknown as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c.toDataURL("image/png");
}
