"use client";
/**
 * 🧩 PASTEUP (J, 27 Nov 2026: "i will start pasting images to use over the menus to start mix and matching images to
 * generate how I want my UIS to look"): the pictures J pastes over the Builder, kept per board.
 *
 * What a layer is: where it sits on the screen (screen pixels), its own picture's size, an optional crop (fractions of
 * the picture, as `CropPicker` gives), how see-through it is and its place in the stack. The list is small and lives
 * in localStorage under the site's id; the pictures themselves are kept whole (never shrunk) in this browser's
 * IndexedDB, so a big snip never crowds out the board.
 */
import { create } from "zustand";
import { fitSmall } from "@/core/keepSmall";
import { hearOtherTabs, isPlain, parsed } from "@/core/otherTabs";
import { useBuilds } from "@/features/builds/store";
import { carryOld, joinLayers, NO_SITE } from "./carry";

export type Crop = { x: number; y: number; w: number; h: number };
export interface Layer {
  id: string;
  /** Where it sits on the screen, in CSS pixels. */
  x: number; y: number; w: number; h: number;
  /** The picture's own size, in its pixels. */
  nw: number; nh: number;
  type: string;
  crop?: Crop;
  /** 0.1 to 1. */
  opacity: number;
  /** Higher sits in front. */
  z: number;
}

type State = {
  board: string;
  layers: Layer[];
  /** Object URLs of the kept pictures, by layer id. */
  urls: Record<string, string>;
  /** One switch: every pasted layer (and the chats' pictures over screens) shown or hidden. */
  shown: boolean;
  selected: string | null;
  /** One short sentence when something here could not be kept; the bar says it. */
  trouble: string;
};

export const usePasteup = create<State>(() => ({ board: "", layers: [], urls: {}, shown: true, selected: null, trouble: "" }));

const DB = "builder.pasteup";
const SHELF = "pictures";
const KEY = (board: string) => `builder.pasteup.${board || NO_SITE}`;
const SHOWN = "builder.pasteup.shown";

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(SHELF)) r.result.createObjectStore(SHELF); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function shelf<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T | undefined>((ok) => {
      const t = db.transaction(SHELF, mode);
      const q = act(t.objectStore(SHELF));
      /* Answered when it is really on the disk: a browser too full gives the write up after the request itself went well. */
      t.oncomplete = () => ok(q.result as T);
      t.onerror = t.onabort = () => ok(undefined);
    }).finally(() => db.close());
  } catch { return undefined; }
}
/** Nothing back means it could not be kept. */
export const putBlob = (id: string, blob: Blob) => shelf<IDBValidKey>("readwrite", (s) => s.put(blob, id));
export const getBlob = (id: string) => shelf<Blob>("readonly", (s) => s.get(id));
export const dropBlob = (id: string) => shelf<undefined>("readwrite", (s) => s.delete(id));

/** Pictures the browser had no room for: here until a reload, so not in the kept list (it would come back empty). */
const unkept = new Set<string>();
/** The open board's layers this browser's list has, as last read or written: one that leaves it was deleted in another tab. */
let listed = new Set<string>();
/** Moved or changed here and not saved yet: a drag in progress, or a save that did not fit. */
const moving = new Set<string>();
/** The old shared list is on screen but its move to this site has not been saved yet. */
let owed = false;
const write = (board: string, layers: readonly Layer[]) => { try { return fitSmall(localStorage, KEY(board), JSON.stringify(layers.filter((l) => !unkept.has(l.id)))); } catch { return false; } };
/** A row with no id is no picture; it used to stop the whole load. */
const isLayer = (v: unknown): v is Layer => isPlain(v) && typeof v.id === "string";
const readLayers = (board: string): Layer[] => { try { const v = JSON.parse(localStorage.getItem(KEY(board)) ?? "[]") as unknown; return Array.isArray(v) ? v.filter(isLayer) : []; } catch { return []; } };
function save() {
  const { board, layers } = usePasteup.getState();
  if (!write(board, layers)) { usePasteup.setState({ trouble: "Your pasted pictures could not be saved: this browser is full." }); return; }
  listed = new Set(layers.filter((l) => !unkept.has(l.id)).map((l) => l.id));
  moving.clear();
  if (owed) { owed = false; try { localStorage.removeItem(KEY(NO_SITE)); } catch { /* it joins again next time, by id */ } }
}

/** The board the layers belong to: the open site's id, so each site keeps its own. */
export const boardName = (): string => useBuilds.getState().activeId ?? NO_SITE;
/** The open site's name, for the words a chat reads. */
export const siteName = (): string | undefined => { const { projects, activeId } = useBuilds.getState(); return projects.find((p) => p.id === activeId)?.name || undefined; };

/** Counts the loads that really start, so an older one still reading its pictures knows it was overtaken. */
let loadSeq = 0;

/** Loads the board's layers and their pictures (after a reload, or when the board changes). */
export async function loadBoard(board = boardName()): Promise<void> {
  const st = usePasteup.getState();
  if (st.board === board && st.layers.length) return;
  /* Counted only past the line above: a call with nothing to do must not cancel the load still running. */
  const mySeq = ++loadSeq;
  for (const u of Object.values(st.urls)) URL.revokeObjectURL(u);
  /* Pictures from when every site shared one list go to the site that is open. */
  const had = carryOld(board, readLayers, write, () => localStorage.removeItem(KEY(NO_SITE)));
  const layers = had.layers;
  owed = had.owed;
  listed = new Set((owed ? readLayers(board) : layers).map((l) => l.id));
  moving.clear();
  let shown = true;
  try { shown = localStorage.getItem(SHOWN) !== "0"; } catch { /* default shown */ }
  usePasteup.setState({ board, layers, urls: {}, shown, selected: null });
  const urls: Record<string, string> = {};
  /** Overtaken by a newer load or another board: lets go of every picture made here. */
  const stale = () => {
    if (mySeq === loadSeq && usePasteup.getState().board === board) return false;
    for (const u of Object.values(urls)) URL.revokeObjectURL(u);
    return true;
  };
  for (const l of layers) {
    const b = await getBlob(l.id);
    if (stale()) return;
    if (b) urls[l.id] = URL.createObjectURL(b);
  }
  if (stale()) return;
  /* One pasted while these were read has its picture already; one deleted meanwhile needs none. */
  usePasteup.setState((s) => {
    const here = new Set(s.layers.map((l) => l.id)), next = { ...s.urls };
    for (const [id, u] of Object.entries(urls)) if (here.has(id) && !next[id]) next[id] = u; else URL.revokeObjectURL(u);
    return { urls: next };
  });
}

/** Another tab saved the open board's list: its new, moved and deleted pictures are taken in, and nothing is written. */
function takeStored(text: string | null) {
  const v = parsed(text);
  /* Removed (moved to a site) or not a list: what is on screen stays. */
  if (!Array.isArray(v)) return;
  const theirs = v.filter(isLayer), { board, layers: mine, urls: had } = usePasteup.getState();
  const here = new Map(mine.map((l) => [l.id, l] as const)), there = new Set(theirs.map((l) => l.id));
  const layers = [
    ...theirs.map((l) => (moving.has(l.id) ? here.get(l.id) ?? l : l)),
    ...mine.filter((l) => !there.has(l.id) && !listed.has(l.id)),
  ];
  listed = there;
  const stay = new Set(layers.map((l) => l.id)), urls = { ...had };
  for (const l of mine) if (!stay.has(l.id)) {
    moving.delete(l.id);
    if (urls[l.id]) URL.revokeObjectURL(urls[l.id]!);
    delete urls[l.id];
  }
  usePasteup.setState((s) => ({ layers, urls, selected: s.selected && stay.has(s.selected) ? s.selected : null }));
  for (const l of layers) if (!here.has(l.id)) void showNew(board, l.id);
}
/** The picture of a layer another tab pasted. A load under way reads only its own list, so this never crosses it. */
async function showNew(board: string, id: string) {
  const b = await getBlob(id), s = usePasteup.getState();
  /* Another board, deleted, or read already by a newer load. */
  if (!b || s.board !== board || s.urls[id] || !s.layers.some((l) => l.id === id)) return;
  usePasteup.setState({ urls: { ...s.urls, [id]: URL.createObjectURL(b) } });
}
/* The key goes with the board on screen; before the first load there is none, and that load reads it all. */
hearOtherTabs(() => { const { board } = usePasteup.getState(); return board ? KEY(board) : null; }, takeStored);

const sizeOf = (blob: Blob): Promise<{ w: number; h: number; url: string }> => new Promise((ok, no) => {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => ok({ w: img.naturalWidth, h: img.naturalHeight, url });
  img.onerror = () => { URL.revokeObjectURL(url); no(new Error("not a picture this browser can read")); };
  img.src = url;
});

/** A pasted or dropped picture becomes a layer at the pointer, at its real size (its pixels over the screen's pixel ratio). */
export async function addPicture(blob: Blob, at: { x: number; y: number }): Promise<Layer> {
  const { w: nw, h: nh, url } = await sizeOf(blob);
  const dpr = window.devicePixelRatio || 1;
  let w = nw / dpr, h = nh / dpr;
  /* Shown no bigger than the screen; the picture itself is kept whole. */
  const fit = Math.min(1, (window.innerWidth * 0.95) / w, (window.innerHeight * 0.95) / h);
  w *= fit; h *= fit;
  const x = Math.max(0, Math.min(window.innerWidth - w, at.x - w / 2));
  const y = Math.max(0, Math.min(window.innerHeight - h, at.y - h / 2));
  const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const board = usePasteup.getState().board;
  if ((await putBlob(id, blob)) === undefined) {
    unkept.add(id);
    usePasteup.setState({ trouble: "That picture could not be kept: this browser is full. It goes when you reload." });
  }
  const st = usePasteup.getState();
  const z = st.layers.reduce((m, l) => Math.max(m, l.z), 0) + 1;
  const layer: Layer = { id, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), nw, nh, type: blob.type || "image/png", opacity: 1, z };
  /* The site changed while it was being kept: it belongs to the one it was pasted on. */
  if (st.board !== board) { URL.revokeObjectURL(url); write(board, joinLayers(readLayers(board), [layer])); return layer; }
  usePasteup.setState({ layers: [...st.layers, layer], urls: { ...st.urls, [id]: url }, selected: id, shown: true });
  save();
  return layer;
}

export function updateLayer(id: string, patch: Partial<Layer>, keep = true) {
  moving.add(id);
  usePasteup.setState((s) => ({ layers: s.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  if (keep) save();
}
export const keepLayers = save;

export function removeLayer(id: string) {
  const s = usePasteup.getState();
  const u = s.urls[id];
  if (u) URL.revokeObjectURL(u);
  const urls = { ...s.urls }; delete urls[id];
  usePasteup.setState({ layers: s.layers.filter((l) => l.id !== id), urls, selected: s.selected === id ? null : s.selected });
  save();
  void dropBlob(id);
}

/** Forward (+1) or back (-1) one place in the stack. */
export function restack(id: string, by: 1 | -1) {
  const order = [...usePasteup.getState().layers].sort((a, b) => a.z - b.z);
  const i = order.findIndex((l) => l.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j]!, order[i]!];
  const zOf = new Map(order.map((l, k) => [l.id, k + 1] as const));
  usePasteup.setState((s) => ({ layers: s.layers.map((l) => ({ ...l, z: zOf.get(l.id) ?? l.z })) }));
  save();
}

export function setShown(shown: boolean) {
  usePasteup.setState({ shown, selected: shown ? usePasteup.getState().selected : null });
  try { localStorage.setItem(SHOWN, shown ? "1" : "0"); } catch { /* this visit only */ }
}
export const toggleShown = () => setShown(!usePasteup.getState().shown);
export const select = (id: string | null) => usePasteup.setState({ selected: id });
