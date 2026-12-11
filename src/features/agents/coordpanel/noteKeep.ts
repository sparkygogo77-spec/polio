"use client";
/**
 * 📝 NOTES4 (J, 11 Dec 08:01: "all my notes are gone and idk if they saved … the image doesnt expand on hover anymore"):
 * the browser's small store (localStorage, ~5 MB) also holds the line's pasted pictures whole, so once it is full a
 * sent note's save failed without a word and a reload lost the notes. Here, in the browser's big store (IndexedDB):
 *
 * - a second copy of the sent notes, read back when the small store has none or fewer (`backupNotes`, `readBackup`);
 * - each sent note's pictures, shrunk, by `<note id>:<picture number>` (`useNotePics`), so a picture in a note stays a
 *   picture: hover shows it big, a click takes it out of the note.
 */
import { create } from "zustand";

const DB = "polio-notes";
const STORE = "kv";
const PICS = "pics";
const NOTES = "notes";
/** How many note pictures are kept (the oldest go first). */
export const PICS_MAX = 120;

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("no IndexedDB"));
  if (!dbp) dbp = new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { dbp = null; no(r.error); };
  });
  return dbp;
}
async function get<T>(key: string): Promise<T | undefined> {
  const d = await db();
  return new Promise((ok, no) => {
    const r = d.transaction(STORE, "readonly").objectStore(STORE).get(key);
    r.onsuccess = () => ok(r.result as T | undefined);
    r.onerror = () => no(r.error);
  });
}
/* Writes go one after another, so a slow one never lands over a newer one. */
let chain: Promise<void> = Promise.resolve();
function put(key: string, value: unknown) {
  chain = chain.then(() => db().then((d) => new Promise<void>((ok, no) => {
    const t = d.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(value, key);
    t.oncomplete = () => ok();
    t.onerror = () => no(t.error);
    t.onabort = () => no(t.error);
  }))).catch(() => { /* not kept this time; the next write tries again */ });
}

/** The sent notes' second copy. */
export const backupNotes = (list: unknown[]) => put(NOTES, list);
export const readBackup = async <T>(): Promise<T[] | null> => { try { const v = await get<T[]>(NOTES); return Array.isArray(v) ? v : null; } catch { return null; } };

/** The key of one picture in one note. */
export const picKey = (noteId: string, tag: number) => `${noteId}:${tag}`;

export const useNotePics = create<{ pics: Record<string, string>; loaded: boolean }>(() => ({ pics: {}, loaded: false }));

export function loadNotePics() {
  if (useNotePics.getState().loaded || typeof window === "undefined") return;
  useNotePics.setState({ loaded: true });
  void get<Record<string, string>>(PICS).then((v) => {
    if (v && typeof v === "object") useNotePics.setState((s) => ({ pics: { ...v, ...s.pics } }));
  }).catch(() => { /* none kept */ });
}

/** Keeps pictures of notes (`picKey` → a data URL), the oldest past PICS_MAX dropped. */
export function keepNotePics(add: Record<string, string>) {
  loadNotePics();
  const all = { ...useNotePics.getState().pics, ...add };
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - PICS_MAX))) delete all[k];
  useNotePics.setState({ pics: all });
  put(PICS, all);
}

/** Forgets one note's picture (J clicked it out of the note). */
export function dropNotePic(key: string) {
  const all = { ...useNotePics.getState().pics };
  if (!(key in all)) return;
  delete all[key];
  useNotePics.setState({ pics: all });
  put(PICS, all);
}
