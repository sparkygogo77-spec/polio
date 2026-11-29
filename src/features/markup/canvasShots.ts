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

/** Every canvas on screen that meets a box (client px), read. Mark up's own layer is left out. */
export async function canvasesIn(area: { x: number; y: number; w: number; h: number }, skip?: (c: HTMLCanvasElement) => boolean) {
  const out: { rect: DOMRect; url: string }[] = [];
  for (const c of document.querySelectorAll("canvas")) {
    if (c.closest("[data-markup-layer]") || skip?.(c)) continue;
    const r = c.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right <= area.x || r.bottom <= area.y || r.left >= area.x + area.w || r.top >= area.y + area.h) continue;
    if (getComputedStyle(c).visibility === "hidden") continue;
    const url = await readCanvas(c);
    if (url) out.push({ rect: r, url });
  }
  return out;
}
