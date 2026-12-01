/**
 * ✏️ MARKBOX Part 2 A (coordinator 37, 28 Nov 2026: "every stroke drawn over a 3D model reaches the chats as a bare
 * line on a blank background"): a WebGL canvas reads back blank once its frame is shown, so Mark up's pictures had the
 * line and nothing under it. Here a canvas is read while it still holds its drawing:
 *
 *   · a canvas whose owner gave a reader (a model's stage renders itself and hands back its picture) uses that;
 *   · any other canvas is read two animation frames on, just after its own loop has drawn into it;
 *   · a canvas that still reads blank (it draws only when something moves) gives null, named as missing by the caller.
 */
const readers = new Map<HTMLCanvasElement, () => string | null>();

/** The owner of a canvas says how to picture it now (a model stage: render and read in one go). */
export function registerCanvasReader(c: HTMLCanvasElement, read: () => string | null) {
  readers.set(c, read);
  return () => { if (readers.get(c) === read) readers.delete(c); };
}

const blankOf = new Map<string, string>();
function isBlank(c: HTMLCanvasElement, url: string) {
  const k = `${c.width}x${c.height}`;
  let b = blankOf.get(k);
  if (!b) { const e = document.createElement("canvas"); e.width = c.width; e.height = c.height; b = e.toDataURL("image/png"); blankOf.set(k, b); }
  return url === b;
}

/* three.js marks its canvas (`data-engine`); asking getContext of a canvas could make it a WebGL one, so it is never asked. */
const isGl = (c: HTMLCanvasElement) => c.hasAttribute("data-engine");
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Reads one canvas as a data URL (PNG), or null when it holds nothing that can be read. */
export async function readCanvas(c: HTMLCanvasElement): Promise<string | null> {
  const own = readers.get(c);
  if (own) { try { const u = own(); if (u) return u; } catch { /* fall back to reading the canvas */ } }
  const once = () => { try { const u = c.toDataURL("image/png"); return isBlank(c, u) ? null : u; } catch { return null; } };
  const now = once();
  if (now || !isGl(c)) return now;
  /* Two frames on, our read runs right after the page's own loop has drawn this frame. */
  await frame();
  return await new Promise<string | null>((r) => requestAnimationFrame(() => r(once())));
}

/** Mark up's own parts: never what a canvas is under. */
const OURS = "[data-markup-layer], [data-markup-slot], [data-markup-dock], [data-markup-ui], [data-markup-ghosts]";

/**
 * 📍 MARKTIME (J's Mark up of 1 Dec 20:24 came back as his strokes on a blank cloud background): a canvas the page
 * sits on (the board's cloud ground: decorative, `aria-hidden`, under everything) was drawn over the whole picture,
 * so the page under the strokes was lost. A canvas is drawn only where it is what J sees: the top thing at most of
 * its points in the area. One that takes no presses is drawn unless it is decoration.
 */
export function canvasShown(c: HTMLCanvasElement, r: DOMRect, area: { x: number; y: number; w: number; h: number }): boolean {
  const x0 = Math.max(r.left, area.x), x1 = Math.min(r.right, area.x + area.w);
  const y0 = Math.max(r.top, area.y), y1 = Math.min(r.bottom, area.y + area.h);
  let hit = 0, top = 0, under = 0;
  for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
    const px = x0 + (x1 - x0) * fx, py = y0 + (y1 - y0) * fy;
    const at = document.elementsFromPoint(px, py).filter((e) => !e.closest(OURS));
    const i = at.indexOf(c);
    if (i < 0) continue;
    hit++;
    /* What is over it there: its own parts' boxes (marks' words, keys) count as on it, a page's panel does not. */
    const above = at.slice(0, i).filter((e) => !c.parentElement?.parentElement?.contains(e));
    if (above.length) under++; else top++;
  }
  if (!hit) return !c.closest("[aria-hidden='true'], [aria-hidden='']");
  return top >= under;
}

/** Every canvas on screen that meets a box (client px), read. Mark up's own layer is left out, and so is one the page covers. */
export async function canvasesIn(area: { x: number; y: number; w: number; h: number }, skip?: (c: HTMLCanvasElement) => boolean) {
  const out: { rect: DOMRect; url: string }[] = [];
  for (const c of document.querySelectorAll("canvas")) {
    if (c.closest("[data-markup-layer]") || skip?.(c)) continue;
    const r = c.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right <= area.x || r.bottom <= area.y || r.left >= area.x + area.w || r.top >= area.y + area.h) continue;
    if (getComputedStyle(c).visibility === "hidden") continue;
    if (!canvasShown(c, r, area)) continue;
    const url = await readCanvas(c);
    if (url) out.push({ rect: r, url });
  }
  return out;
}

/* 📍 MARKTIME (tests/marktime.mjs): which canvases a picture of the screen takes, and which it leaves out. */
if (typeof window !== "undefined") {
  (window as unknown as { __canvasShots?: unknown }).__canvasShots = {
    taken: async () => {
      const area = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
      const all = [...document.querySelectorAll("canvas")].filter((c) => !c.closest("[data-markup-layer]"));
      return all.map((c) => { const r = c.getBoundingClientRect(); return { ground: !!c.closest("[data-workspace-ground], [data-space-ground]"), model: !!c.closest("[data-float-canvas]"), big: r.width > 4 && r.height > 4, shown: r.width > 4 && r.height > 4 && canvasShown(c, r, area) }; });
    },
  };
}
