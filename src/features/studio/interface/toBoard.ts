"use client";
/**
 * AN INTERFACE BUILD ON THE REAL BOARD (J, 18 Nov 2026: "this seems like this
 * is just rebuilding what we already have for our boards, can we put our
 * interfaces into a board yet??").
 *
 * An Interface is a document like a site's, opened on the same board: each
 * screen is a picture part, and each of its sections a bare box part laid
 * over it, named, with the code file it maps to kept on the part (`source`,
 * the part panel's code link, and `hooks` as `data-code` / `data-sure`). So
 * select, move, rename, focus, zoom, Mark up and undo are the board's own.
 *
 * What J made on the old Interface page (`board.ts`, `builder.interface:<id>`)
 * is read once, the first time the build opens with no document of its own.
 */
import type { StudioNode } from "@/features/studio/board/store";
import { put, type Picture } from "@/features/studio/pictures/pictures";
import { type BuilderScreen, type Board, type FileRef, type Screen, type Sure, clampBox, loadBoard, pictureUrl } from "./board";

/** How wide a screen is laid on the page: the board's desktop frame. */
export const SCREEN_W = 1440;
/** The gap between one screen and the next, down the page. */
export const SCREEN_GAP = 80;
export const PAGE_ID = "page_home";

type Part = StudioNode & { hooks?: Record<string, string> | null; source?: unknown; inert?: boolean };

let seq = 0;
const partId = (p: string) => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Every field a new part has, and nothing else: a bare part that draws only what it is given. */
function bare(id: string, featureId: string, label: string, box: { x: number; y: number; w: number; h: number }, pageId: string): Part {
  return {
    id, pageId, featureId, label, prompt: "", content: "", data: "",
    x: Math.round(box.x), y: Math.round(box.y), w: Math.max(1, Math.round(box.w)), h: Math.max(1, Math.round(box.h)),
    groupId: null, options: {}, priority: "must", custom: false, glyph: null, hue: null, locked: false, link: null,
    colour: null, font: null, anim: null, animSpeed: 1, animDelay: 0, animEase: "smooth", shape: null, outline: null, kind: null,
    vector: null, role: null, cube: null, mesh: null, code: null, aura: null, auraSize: 1, auraStyle: "glow", texture: null, sketch: null,
    /* Where it is, it is meant to be: a screen's sections overlap as the screen's own boxes do, and the board's
       settling (`textFit.ts`, which re-flows only parts nobody placed) must not push one off its picture. */
    byHand: true,
  } as unknown as Part;
}

/** The words a section's note carries: where its code is, and how sure the map is. */
export function codeNote(files: FileRef[], sure: Sure): string {
  const where = files.map((f) => `${f.file}${f.line ? `:${f.line}` : ""}`).join(", ");
  if (sure === "DRAWN") return where ? `Code: ${where}` : "Drawn by hand: no code file linked yet.";
  return where ? `Code: ${where} (${sure === "MEASURED" ? "measured" : "guessed"})` : "The interface map found no file for it.";
}

/**
 * One screen's parts, laid at `top` on the page: its picture, then its
 * sections over it (after it, so on top of it and pressed first).
 */
export function screenParts(
  s: { name: string; w: number; h: number; mapId?: string; sections: { name: string; box: { x: number; y: number; w: number; h: number }; files: FileRef[]; sure: Sure; n?: string }[] },
  pic: Picture | null,
  top: number,
  pageId = PAGE_ID,
  /** How wide the screen is laid: the desktop frame for a whole screen; a picked part keeps its own size (`pick/`). */
  wide = SCREEN_W,
): Part[] {
  const k = wide / (s.w || wide);
  const shotId = partId("iscr");
  const shot = bare(shotId, "picture", s.name, { x: 0, y: top, w: wide, h: s.h * k }, pageId);
  shot.prompt = `A screen of this Interface${s.mapId ? ` (the Builder's ${s.mapId})` : ""}.`;
  if (pic) (shot as Part & { picture?: Picture }).picture = pic;
  shot.hooks = { "data-iface-screen": s.mapId ?? shotId };
  const parts: Part[] = [shot];
  /* Biggest first, so a section inside another (Side tabs in Side panel) is laid after it: on top, pressed and marked first. */
  for (const sec of [...s.sections].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h)) {
    /* Kept inside its screen: the map can read a box a few pixels past the picture, and a part off the page is re-placed by the board. */
    const b = clampBox(sec.box, s.w, s.h, 1);
    const p = bare(partId("isec"), "box", sec.name, { x: Math.floor(b.x * k), y: top + Math.floor(b.y * k), w: Math.floor(b.w * k), h: Math.floor(b.h * k) }, pageId);
    p.prompt = codeNote(sec.files, sec.sure);
    const first = sec.files[0];
    p.hooks = { "data-iface-section": sec.name, "data-sure": sec.sure, ...(sec.n != null ? { "data-flow-n": sec.n } : {}), ...(first ? { "data-code": `${first.file}${first.line ? `:${first.line}` : ""}` } : {}) };
    if (first) p.source = { file: first.file, ...(first.line ? { line: first.line } : {}), hook: null, was: { box: {}, words: {} } } as unknown as Part["source"];
    parts.push(p);
  }
  return parts;
}

/** A picture, from a served address or a `data:` one, into the board's own file storage. */
export async function keepPicture(src: string, alt: string): Promise<Picture | null> {
  try {
    const r = await fetch(src);
    if (!r.ok) return null;
    return await put(await r.blob(), { alt, name: alt });
  } catch {
    return null;
  }
}

/** Where the next screen goes: under the lowest part on the page. */
export const nextTop = (nodes: { pageId: string; y: number; h: number }[], pageId = PAGE_ID): number => {
  const foot = nodes.filter((n) => n.pageId === pageId).reduce((m, n) => Math.max(m, n.y + n.h), 0);
  return foot ? foot + SCREEN_GAP : 0;
};

/** The parts for a Builder screen or a screen J made on the old page, its picture kept on the board. */
export async function partsForScreen(s: Screen | BuilderScreen, top: number, pageId = PAGE_ID): Promise<Part[]> {
  const src = "from" in s ? await pictureUrl(s) : s.picture;
  const pic = src ? await keepPicture(src, s.name) : null;
  return screenParts({ name: s.name, w: s.w, h: s.h, mapId: "mapId" in s ? s.mapId : s.id, sections: s.sections }, pic, top, pageId);
}

/**
 * The document an Interface build opens with, as the board stores one: what
 * J made on the old page, moved over once; an empty page when there is none.
 * A portion becomes a part of its own over its screen, as a duplicated section is.
 */
export async function interfaceDoc(build: string, name: string, board: Board = loadBoard(build)): Promise<string> {
  const nodes: Part[] = [];
  let top = 0;
  for (const s of board.screens) {
    const parts = await partsForScreen(s, top);
    nodes.push(...parts);
    const k = SCREEN_W / (s.w || SCREEN_W);
    for (const p of board.portions.filter((x) => x.screenId === s.id)) {
      const [part] = screenParts({ name: s.name, w: s.w, h: s.h, sections: [{ name: p.name, box: p.box, files: p.files, sure: p.sure }] }, null, top).slice(1);
      if (part) nodes.push(part);
    }
    top += Math.round(s.h * k) + SCREEN_GAP;
  }
  const page = { id: PAGE_ID, name: "Screens", path: "/", prompt: "", scroll: "inherit" };
  const state = {
    pages: [page], activePageId: PAGE_ID, groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes,
    brief: { name, gimmick: "", master: "" },
  };
  return JSON.stringify({ state, version: 0 });
}
