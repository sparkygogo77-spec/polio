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

const SCREENS_TIMEOUT_MS = 10_000;
async function fetchBuilderScreens(): Promise<BuilderScreen[]> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), SCREENS_TIMEOUT_MS);
  try {
    const r = await fetch("/interface/screens.json", { signal: ac.signal });
    if (!r.ok) throw new Error(`screens.json answered ${r.status}`);
    const j = (await r.json()) as { screens?: BuilderScreen[] };
    return j.screens ?? [];
  } finally { clearTimeout(timer); }
}

let builderScreens: Promise<BuilderScreen[]> | null = null;
/** The Builder's own screens, from the interface map (outermost first: Builds, Builder, its tabs, Mark up, Agents, Models). A failed load gives [] and isn't kept, so the next call asks again. */
export function loadBuilderScreens(): Promise<BuilderScreen[]> {
  builderScreens ??= fetchBuilderScreens().catch(() => { builderScreens = null; return []; });
  return builderScreens;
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
