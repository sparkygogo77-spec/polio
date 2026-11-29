"use client";
/**
 * 🧩 PASTEUP part 4 (J, 27 Nov 2026: "i want the most natural one button press to queue a read of what I made"):
 * one press sends the look. The picture is the view as J sees it: the board as it is drawn, with every shown pasted
 * layer on it (cropped, faded and stacked as on screen). The list names each layer: its own picture, its size, where
 * it sits and which UI and part it sits over. No second screenshot needed.
 */
import { shootBoard } from "@/features/agents/shot";
import { boardFrame, describe, subjectOf, type Box, type Registered } from "@/features/markup/register";
import { usePasteup, type Layer } from "./store";

type Pic = { mime: string; data: string };
/** Same shape as Mark up's paint: screen point to picture point, and the scale. */
export type Paint = (g: CanvasRenderingContext2D, map: (p: [number, number]) => [number, number], k: number) => void;

/** Pasteup's own parts: never named as what a layer sits over. */
export const OWN = "[data-pasteup-layers], [data-pasteup-bar], [data-pasteup-grips]";

const toPic = (c: HTMLCanvasElement, q = 0.85): Pic => { const url = c.toDataURL("image/webp", q); return { mime: url.slice(5, url.indexOf(";")), data: url.slice(url.indexOf(",") + 1) }; };

/** The layers that are shown, back to front. */
export const shownLayers = (): Layer[] => { const s = usePasteup.getState(); return s.shown ? [...s.layers].sort((a, b) => a.z - b.z).filter((l) => s.urls[l.id]) : []; };

const loaded = (url: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });

/** Draws one layer as it is on screen: its crop stretched over its box, at its opacity. */
function drawLayer(g: CanvasRenderingContext2D, img: HTMLImageElement, l: Layer, map: (p: [number, number]) => [number, number], k: number) {
  const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const [x, y] = map([l.x, l.y]);
  g.save();
  g.globalAlpha = l.opacity;
  g.drawImage(img, c.x * img.naturalWidth, c.y * img.naturalHeight, c.w * img.naturalWidth, c.h * img.naturalHeight, x, y, l.w * k, l.h * k);
  g.restore();
}

/** Paint for Mark up's 📸 Snapshot: every shown layer drawn over its picture. */
export async function layerPaints(): Promise<Paint[]> {
  const urls = usePasteup.getState().urls;
  const out: Paint[] = [];
  for (const l of shownLayers()) {
    const img = await loaded(urls[l.id]!);
    if (img) out.push((g, map, k) => drawLayer(g, img, l, map, k));
  }
  return out;
}

/** What is under a point on screen, with the pasted layers (and Mark up's layer) left out. */
function under(x: number, y: number): Element | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest(OWN) || el.closest("[data-markup-layer]")) continue;
    return subjectOf(el);
  }
  return null;
}

/** The UI a part belongs to: the outermost board part it is in (a screen), a floating board, else the Builder panel round it. */
function uiOf(el: Element): string {
  let top: Element | null = null;
  for (let e: Element | null = el.closest("[data-node-id]"); e; e = e.parentElement?.closest("[data-node-id]") ?? null) top = e;
  if (top) { const d = describe(top, "under"); return `the board's ${d.name ? `"${d.name}"` : "part"}${d.nodeId ? ` (${d.nodeId})` : ""}`; }
  const own = el.closest("[data-own-board]");
  if (own) return `the floating board ${own.getAttribute("data-own-board")}`;
  const panel = el.closest("[aria-label], [data-panel-slot], [data-agents-docked], [data-studio-bar]");
  return panel ? `the Builder's ${panel.getAttribute("aria-label") ?? [...panel.attributes].find((a) => a.name.startsWith("data-"))?.name ?? "panel"}` : "the Builder";
}

export type LayerRow = { n: number; box: Box; own: { w: number; h: number }; crop?: Layer["crop"]; opacity: number; ui: string[]; over: Registered[]; picture?: Pic | null };

/** Every shown layer, front to back numbered from the back: where it is and what it sits over (its middle and four corners). */
export function layerRows(): LayerRow[] {
  return shownLayers().map((l, i) => {
    const pts: [number, number][] = [[l.x + l.w / 2, l.y + l.h / 2], [l.x + 4, l.y + 4], [l.x + l.w - 4, l.y + 4], [l.x + 4, l.y + l.h - 4], [l.x + l.w - 4, l.y + l.h - 4]];
    const seen = new Set<Element>(), over: Registered[] = [], ui = new Set<string>();
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
      const el = under(x, y);
      if (!el || seen.has(el)) continue;
      seen.add(el); over.push(describe(el, "under")); ui.add(uiOf(el));
    }
    return { n: i + 1, box: { x: Math.round(l.x), y: Math.round(l.y), w: Math.round(l.w), h: Math.round(l.h) }, own: { w: l.nw, h: l.nh }, ...(l.crop ? { crop: l.crop } : {}), opacity: l.opacity, ui: [...ui], over };
  });
}

/** A layer's own picture (its crop), long side no more than `side`. */
async function ownPicture(l: Layer, side = 1200): Promise<Pic | null> {
  const img = await loaded(usePasteup.getState().urls[l.id] ?? "");
  if (!img) return null;
  const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const sw = c.w * img.naturalWidth, sh = c.h * img.naturalHeight, k = Math.min(1, side / Math.max(sw, sh));
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(sw * k)); cv.height = Math.max(1, Math.round(sh * k));
  cv.getContext("2d")?.drawImage(img, c.x * img.naturalWidth, c.y * img.naturalHeight, sw, sh, 0, 0, cv.width, cv.height);
  return toPic(cv);
}

/** One line per layer, for the words the coordinator reads (and for a Helper that does not keep the list yet). */
export function rowWords(rows: LayerRow[]): string {
  return rows.map((r) => {
    const names = r.over.map((e) => e.name || e.text?.slice(0, 40) || e.attr || e.tag).filter(Boolean).slice(0, 3);
    return `Pasted picture ${r.n} (${r.own.w}×${r.own.h}${r.crop ? ", cropped" : ""}${r.opacity < 1 ? `, ${Math.round(r.opacity * 100)}% see-through` : ""}) at ${r.box.x},${r.box.y} ${r.box.w}×${r.box.h}, over ${r.ui.join(" and ") || "nothing named"}${names.length ? `: ${names.join(", ")}` : ""}`;
  }).join("\n");
}

/** The whole view with the layers on it: the board as drawn where it is, the layers over everything. */
export async function composeLook(missing: Set<string>, side = 1600): Promise<Pic | null> {
  const vw = window.innerWidth, vh = window.innerHeight, k = Math.min(1, side / Math.max(vw, vh));
  const c = document.createElement("canvas");
  c.width = Math.round(vw * k); c.height = Math.round(vh * k);
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#06050c"; g.fillRect(0, 0, c.width, c.height);
  const f = boardFrame();
  if (f) {
    const { rect, scale } = f;
    const sx = Math.max(0, rect.left), sy = Math.max(0, rect.top), ex = Math.min(vw, rect.right), ey = Math.min(vh, rect.bottom);
    if (ex > sx && ey > sy) {
      try {
        const crop = { x: Math.round((sx - rect.left) / scale), y: Math.round((sy - rect.top) / scale), w: Math.max(1, Math.round((ex - sx) / scale)), h: Math.max(1, Math.round((ey - sy) / scale)) };
        const shot = await shootBoard(crop, side);
        for (const m of shot.missing) missing.add(m);
        const img = await loaded(`data:${shot.mime};base64,${shot.data}`);
        if (img) g.drawImage(img, (rect.left + shot.crop.x * scale) * k, (rect.top + shot.crop.y * scale) * k, shot.crop.w * scale * k, shot.crop.h * scale * k);
      } catch { missing.add("the board could not be drawn: the picture is the pasted layers on the dark"); }
    }
  } else missing.add("no board on screen: the picture is the pasted layers on the dark");
  missing.add("the Builder's own bars and panels are named in the list, not drawn");
  for (const p of await layerPaints()) p(g, ([x, y]) => [x * k, y * k], k);
  return toPic(c);
}

/** Each layer's own picture, for the press. */
export async function rowsWithPictures(rows = layerRows()): Promise<LayerRow[]> {
  const shown = shownLayers();
  return Promise.all(rows.map(async (r, i) => ({ ...r, picture: shown[i] ? await ownPicture(shown[i]!) : null })));
}
