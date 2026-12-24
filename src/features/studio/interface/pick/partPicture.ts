"use client";
/**
 * 🎯 CROSSCHIP: a part's (or a boxed area's) sharp picture, the parts inside it, and the path that finds it again.
 * The picture is `snapshot.ts`'s (the live page copied, drawn at twice its size), kept as WebP.
 */
import type { PartBox } from "@/features/drawpad/sketch";
import { coveredUnder } from "./covered";
import { codeOf, loadHooks, nameOf, namingAttrs } from "./dissect";
import { COVERED, snapshot, type Crop } from "./snapshot";

const unique = (sel: string, el: Element) => { try { const all = document.querySelectorAll(sel); return all.length === 1 && all[0] === el; } catch { return false; } };

/** A path that finds `el` and only `el`: its own hook when that is unique, else its place under the nearest unique one. */
export function pathTo(el: Element, noise: RegExp): string {
  let tail = "";
  for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) {
    if (e === document.body) return `body${tail}`;
    const tries = [...(e.id ? [`#${CSS.escape(e.id)}`] : []), ...namingAttrs(e, noise).filter((a) => a.value.length < 80).flatMap((a) => (a.value ? [`[${a.name}="${CSS.escape(a.value)}"]`] : [`[${a.name}]`]))];
    for (const t of tries) if (unique(t, e)) return `${t}${tail}`;
    const at: number = e.parentElement ? [...e.parentElement.children].indexOf(e) + 1 : 1;
    tail = ` > ${e.tagName.toLowerCase()}:nth-child(${at})${tail}`;
  }
  return tail.replace(/^ > /, "");
}

/** The part on screen now, or null when it is not there. */
export function findPart(path: string): Element | null {
  try {
    const el = document.querySelector(path);
    const r = el?.getBoundingClientRect();
    return el && r && r.width > 0 && r.height > 0 ? el : null;
  } catch { return null; }
}

const MAX = 200;
/** The named parts inside `box` (screen pixels), each placed from the box's corner; with none named, the plain children. */
export async function partsIn(root: Element, box: Crop, whole: boolean): Promise<PartBox[]> {
  const idx = await loadHooks();
  const out: PartBox[] = [];
  const take = (e: Element): boolean => {
    const r = e.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || (e === root && whole)) return false;
    /* Only what is inside the picture whole can be moved on it. */
    if (r.left < box.x - 1 || r.top < box.y - 1 || r.right > box.x + box.w + 1 || r.bottom > box.y + box.h + 1) return false;
    const cs = getComputedStyle(e);
    if (cs.visibility === "hidden" || cs.opacity === "0") return false;
    const f = codeOf(e, idx).files[0];
    const b = { x: Math.round(r.left - box.x), y: Math.round(r.top - box.y), w: Math.round(r.width), h: Math.round(r.height) };
    if (out.some((p) => p.x === b.x && p.y === b.y && p.w === b.w && p.h === b.h)) return false;
    out.push({ name: nameOf(e, idx.noise), where: f ? `${f.file}${f.line ? `:${f.line}` : ""}` : "", ...b });
    return true;
  };
  const all = [...root.querySelectorAll("*")].filter((e) => !e.closest(`[data-dissect-ui], [data-markup-layer], [${COVERED}]`) && !e.parentElement?.closest("[data-part-atomic], svg"));
  for (const e of all) { if (out.length >= MAX) break; if (namingAttrs(e, idx.noise).length) take(e); }
  if (out.length < 2) for (const e of all) { if (out.length >= MAX) break; take(e); }
  return out;
}

/** The smallest element that holds the whole box (what an area is cut from). */
export function holderOf(box: Crop): Element {
  const under = document.elementsFromPoint(box.x + box.w / 2, box.y + box.h / 2).find((e) => !e.closest("[data-dissect-ui], [data-markup-layer], [data-markup-ui], [data-pastepic]"));
  for (let e: Element | null = under ?? null; e; e = e.parentElement) {
    const r = e.getBoundingClientRect();
    if (r.left <= box.x && r.top <= box.y && r.right >= box.x + box.w && r.bottom >= box.y + box.h) return e;
  }
  return document.body;
}

/** The longest side of a kept picture: past this a screen-wide panel is kept at less than twice its size. */
const MAX_SIDE = 2800;
async function asWebp(blob: Blob): Promise<Blob> {
  if (blob.type === "image/svg+xml") return blob;
  const bmp = await createImageBitmap(blob);
  let c: HTMLCanvasElement;
  try {
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext("2d");
    if (!g) return blob;
    g.imageSmoothingQuality = "high";
    g.drawImage(bmp, 0, 0, c.width, c.height);
  } finally { bmp.close(); }
  return (await new Promise<Blob | null>((ok) => c.toBlob((x) => ok(x), "image/webp", 0.92))) ?? blob;
}

/** The picture of `el` (or of `crop`, a box on screen cut out of it). */
export async function pictureOfPart(el: Element, crop?: Crop): Promise<Blob> {
  /* Mark up's sheet lies over everything while an area is boxed: it hides nothing. */
  const covered = coveredUnder(el, { skip: (e) => !!e.closest("[data-dissect-ui], [data-markup-layer], [data-markup-ui], [data-uichip-card], [data-uichip-there]") });
  covered.forEach((e) => e.setAttribute(COVERED, ""));
  let shot: ReturnType<typeof snapshot>;
  /* The copy is made before snapshot's first wait, so the marks come off at once. */
  try { shot = snapshot(el, { scale: 2, crop }); } finally { covered.forEach((e) => e.removeAttribute(COVERED)); }
  return asWebp((await shot).blob);
}
