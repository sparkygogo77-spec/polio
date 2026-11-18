"use client";
/**
 * AN INTERFACE BUILD'S BOARD (J, 17 Nov 2026): screens of an app, each cut
 * into named sections, and portions cropped out of them.
 *
 * Kept in this browser like a site's document: the board under
 * `builder.interface:<build id>` in localStorage, and a picture J dropped or
 * pasted in IndexedDB (`builder.interface.pic:<screen id>`), since a few
 * screenshots outgrow localStorage. The Builder's own screens are files the
 * app ships (`public/interface/`), so a board names them and stores nothing.
 */
import { idbGet, idbSet } from "@/features/studio/docStore";

export interface Box { x: number; y: number; w: number; h: number }
export interface FileRef { file: string; line: number | null }
/** MEASURED / GUESSED: what the interface map says of the section's file. DRAWN: J drew it, no file yet. */
export type Sure = "MEASURED" | "GUESSED" | "DRAWN";

export interface Section { id: string; name: string; box: Box; files: FileRef[]; sure: Sure }
export interface Screen {
  id: string;
  name: string;
  /** "builder": one of the Builder's own screens (`mapId`); "picture": dropped or pasted. */
  from: "builder" | "picture";
  mapId?: string;
  /** A served address (`/interface/builder.jpg`) or `idb:<key>`. */
  picture: string;
  w: number;
  h: number;
  sections: Section[];
}
/** A section cropped into its own part of the build: a box on one screen. */
export interface Portion { id: string; name: string; screenId: string; box: Box; files: FileRef[]; sure: Sure }
export interface Board { screens: Screen[]; portions: Portion[] }

/** One Builder screen as `public/interface/screens.json` gives it. */
export interface BuilderScreen { id: string; name: string; path: string; picture: string; w: number; h: number; parts: number; sections: { name: string; box: Box; files: FileRef[]; sure: Sure }[] }

export const boardKey = (build: string) => `builder.interface:${build}`;
export const pictureKey = (screen: string) => `builder.interface.pic:${screen}`;
export const emptyBoard = (): Board => ({ screens: [], portions: [] });
export const newId = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

export function loadBoard(build: string): Board {
  try {
    const raw = localStorage.getItem(boardKey(build));
    const b = raw ? (JSON.parse(raw) as Partial<Board>) : null;
    return { screens: Array.isArray(b?.screens) ? b.screens : [], portions: Array.isArray(b?.portions) ? b.portions : [] };
  } catch {
    return emptyBoard();
  }
}

/** False when the browser refused it (storage full or off). */
export function saveBoard(build: string, board: Board): boolean {
  try { localStorage.setItem(boardKey(build), JSON.stringify(board)); return true; } catch { return false; }
}

let builderScreens: Promise<BuilderScreen[]> | null = null;
/** The Builder's own screens, from the interface map (outermost first: Builds, Builder, its tabs, Mark up, Agents, Models). */
export function loadBuilderScreens(): Promise<BuilderScreen[]> {
  builderScreens ??= fetch("/interface/screens.json")
    .then((r) => (r.ok ? r.json() : { screens: [] }))
    .then((j: { screens?: BuilderScreen[] }) => j.screens ?? [])
    .catch(() => { builderScreens = null; return []; });
  return builderScreens;
}

/** A Builder screen as a screen of this board, its suggested sections as named boxes. */
export function screenFromBuilder(s: BuilderScreen): Screen {
  return {
    id: newId("scr"),
    name: s.name,
    from: "builder",
    mapId: s.id,
    picture: s.picture,
    w: s.w,
    h: s.h,
    sections: s.sections.map((x) => ({ id: newId("sec"), name: x.name, box: { ...x.box }, files: x.files, sure: x.sure })),
  };
}

/** A dropped or pasted picture as a screen with no sections yet; the picture goes to IndexedDB. */
export async function screenFromPicture(file: Blob, name: string): Promise<Screen> {
  const url = await new Promise<string>((done, no) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => no(r.error ?? new Error("That picture could not be read."));
    r.readAsDataURL(file);
  });
  const { w, h } = await new Promise<{ w: number; h: number }>((done, no) => {
    const img = new Image();
    img.onload = () => done({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => no(new Error("That is not a picture this browser can show."));
    img.src = url;
  });
  const id = newId("scr");
  const kept = await idbSet(pictureKey(id), url);
  return { id, name, from: "picture", picture: kept ? `idb:${pictureKey(id)}` : url, w, h, sections: [] };
}

/** Where to draw a screen's picture from. */
export async function pictureUrl(screen: Screen): Promise<string | null> {
  if (!screen.picture.startsWith("idb:")) return screen.picture;
  return idbGet(screen.picture.slice(4));
}

export async function dropPicture(screen: Screen): Promise<void> {
  if (screen.picture.startsWith("idb:")) await idbSet(screen.picture.slice(4), null);
}

/** A box kept inside its screen, never smaller than a few pixels. */
export function clampBox(b: Box, w: number, h: number, min = 8): Box {
  const bw = Math.max(min, Math.min(Math.round(b.w), w));
  const bh = Math.max(min, Math.min(Math.round(b.h), h));
  return { x: Math.max(0, Math.min(Math.round(b.x), w - bw)), y: Math.max(0, Math.min(Math.round(b.y), h - bh)), w: bw, h: bh };
}
