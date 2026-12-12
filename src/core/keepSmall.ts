/**
 * 📝 NOTEANSWER (J, 12 Dec 2026: "noticed the fonts arent saving on reload", "cant keep tag? also my whats new is
 * tripping"): the browser's small store (localStorage, ~5 million characters) fills up: the kept chat feed alone is 2.2
 * million and the saved boards take up to 4. Once full, every later save failed without a word, so a font, a tag and
 * What's new's "seen" were all back to the old state on a reload.
 *
 * `saveSmall` makes room by dropping copies that come back by themselves (CACHES), and when even that is not enough the
 * words go to the browser's big store, which `restoreSmall` reads back. Import-free: tests/noteanswer.mjs runs it in node.
 */

/** Keys that only save a wait: the next read from the Helper writes them again. */
export const CACHES = ["polio.lanes.last"];

const DB = "polio-keep", STORE = "kv";
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("no IndexedDB"));
  if (!dbp) dbp = new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { dbp = null; no(r.error); };
  });
  return dbp;
}
/* Writes go one after another, so an older one never lands over a newer one. */
let chain: Promise<void> = Promise.resolve();
function big(key: string, text: string | null) {
  chain = chain.then(() => db()).then((d) => new Promise<void>((ok, no) => {
    const t = d.transaction(STORE, "readwrite");
    if (text === null) t.objectStore(STORE).delete(key); else t.objectStore(STORE).put(text, key);
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => no(t.error);
  })).catch(() => { /* the small store's copy stands, or this page only */ });
}

type Small = Pick<Storage, "setItem" | "removeItem" | "getItem">;
/** Writes `text` under `key`, dropping CACHES one by one until it fits. False when it never did. */
export function fitSmall(store: Small, key: string, text: string, caches: readonly string[] = CACHES): boolean {
  try { store.setItem(key, text); return true; } catch { /* full: make room */ }
  for (const c of caches) {
    if (c === key || store.getItem(c) === null) continue;
    store.removeItem(c);
    try { store.setItem(key, text); return true; } catch { /* still full */ }
  }
  return false;
}

/** Keeps `text` under `key` for the next visit, whatever else fills the store. */
export function saveSmall(key: string, text: string): void {
  if (typeof window === "undefined") return;
  let fits = false;
  try { fits = fitSmall(window.localStorage, key, text); } catch { /* storage is shut */ }
  big(key, fits ? null : text);
}

/** Calls `take` with the words the small store had no room for, if any (they are newer than what it holds). */
export function restoreSmall(key: string, take: (text: string) => void): void {
  if (typeof window === "undefined") return;
  void db().then((d) => new Promise<unknown>((ok, no) => {
    const r = d.transaction(STORE, "readonly").objectStore(STORE).get(key);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  })).then((v) => { if (typeof v === "string") take(v); }).catch(() => { /* none kept */ });
}
