/**
 * The Builder open in two tabs. A kept list is read once and written whole on every change, so a tab that never hears
 * the other one's save writes over it with its next small change. Here a store hears its key and takes in what the other
 * tab saved, writing nothing back.
 */

/** Calls `take` when another tab changes the key: what the browser holds now (null: removed) and what it held before (undefined: not known). */
export function hearOtherTabs(key: string | (() => string | null), take: (text: string | null, was: string | null | undefined) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const hear = (e: StorageEvent) => {
    const mine = typeof key === "string" ? key : key();
    if (mine === null || e.key !== mine) return;
    let text: string | null;
    /* Read now, not from the event: this tab may have saved since the event was sent. */
    try { text = window.localStorage.getItem(mine); } catch { return; }
    take(text, e.oldValue);
  };
  window.addEventListener("storage", hear);
  return () => window.removeEventListener("storage", hear);
}

type Plain = Record<string, unknown>;
export const isPlain = (v: unknown): v is Plain => !!v && typeof v === "object" && !Array.isArray(v);
/** Text as JSON; undefined when it is none. */
export function parsed(text: string | null | undefined): unknown {
  try { return typeof text === "string" ? (JSON.parse(text) as unknown) : undefined; } catch { return undefined; }
}

/** The parts of a zustand store with `persist` used here. */
interface KeptStore<S> {
  getState: () => S;
  persist: {
    getOptions: () => { name?: string; version?: number; storage?: unknown; merge?: (kept: unknown, now: S) => S };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setOptions: (o: any) => void;
    rehydrate: () => Promise<void> | void;
    hasHydrated: () => boolean;
  };
}

/** The state in a persisted text, or undefined when it is not one this version of the store wrote. */
function stateIn(text: string | null | undefined, version: number): Plain | undefined {
  const v = parsed(text);
  return isPlain(v) && isPlain(v.state) && (typeof v.version !== "number" || v.version === version) ? v.state : undefined;
}
/** What the browser holds for a store now. */
export function storedState<S>(store: KeptStore<S>): Plain | undefined {
  const { name = "", version = 0 } = store.persist.getOptions();
  try { return stateIn(window.localStorage.getItem(name), version); } catch { return undefined; }
}

/** Puts `next` in the store without saving it. `rehydrate` is the one way in that does not write (zustand 5.0.15). */
export function putQuietly<S>(store: KeptStore<S>, next: S): void {
  if (next === store.getState()) return;
  const { storage, merge, version = 0 } = store.persist.getOptions();
  /* Only the read is stood in for: a listener that changes the store meanwhile still saves. */
  store.persist.setOptions({ storage: { ...(storage as object), getItem: () => ({ state: {}, version }) }, merge: () => next });
  try { void store.persist.rehydrate(); } finally { store.persist.setOptions({ storage, merge }); }
}

/**
 * A persisted store takes in what another tab saves. `join` makes the new state from what is saved now, this tab's state
 * and what was saved before (undefined: not known); null, or a throw, changes nothing. `after` runs once it is in.
 */
export function followOtherTabs<S>(store: KeptStore<S>, join: (saved: Plain, now: S, was: Plain | undefined) => S | null, after?: (now: S, before: S) => void): void {
  /* No storage at all (the server): there is no `persist`. */
  if (typeof window === "undefined" || !store.persist) return;
  const { name = "", version = 0 } = store.persist.getOptions();
  hearOtherTabs(name, (text, old) => {
    /* Before its first read there is nothing to add to; that read brings this too. */
    if (!store.persist.hasHydrated()) return;
    const saved = stateIn(text, version);
    if (!saved) return;
    const before = store.getState();
    let next: S | null = null;
    try { next = join(saved, before, old === null ? {} : stateIn(old, version)); } catch { /* not a shape we know */ }
    if (!next || next === before) return;
    putQuietly(store, next);
    after?.(next, before);
  });
}

/**
 * This tab's entries that the browser never held (it was too full to save them): not in what is saved now, nor in what was
 * saved before. One that was saved before and is not now was deleted in the other tab. Not known before: none.
 */
export function neverSaved<T>(mine: readonly T[], saved: readonly T[], was: unknown, idOf: (v: T) => string): T[] {
  if (!Array.isArray(was)) return [];
  const known = new Set([...saved, ...(was.filter(isPlain) as T[])].map(idOf));
  return mine.filter((v) => !known.has(idOf(v)));
}
/** The other tab's entries by id, with this tab's never-saved ones. `was`: the entries saved before, if known. */
export function joinById<T>(saved: Record<string, T>, mine: Record<string, T>, was: Plain | undefined): Record<string, T> {
  const out = { ...saved };
  if (was) for (const [id, v] of Object.entries(mine)) if (!(id in saved) && !(id in was)) out[id] = v;
  return out;
}
/** The entries under `key` of what was saved before: none when it had no such list yet, undefined when that is not known. */
export const wasUnder = (was: Plain | undefined, key: string): Plain | undefined => (was ? (isPlain(was[key]) ? (was[key] as Plain) : {}) : undefined);

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/**
 * What this tab changed since `base` (the last copy it shared with the browser), put over what the browser holds now: each
 * entry this tab added, changed or took out stands, every other one is as saved. An entry that is the same keeps this tab's object.
 */
export function rebase<T>(base: Readonly<Record<string, T>>, mine: Readonly<Record<string, T>>, saved: Readonly<Record<string, T>>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const id of new Set([...Object.keys(mine), ...Object.keys(saved)])) {
    const own = mine[id], theirs = saved[id];
    if (!same(own, base[id])) { if (id in mine) out[id] = own as T; }
    else if (id in saved) out[id] = (id in mine && same(own, theirs) ? own : theirs) as T;
  }
  return out;
}

/** How entries are kept under a key when that is not a plain record of them. `from`: undefined when it is none. */
interface Shape<T> { from: (kept: unknown) => Record<string, T> | undefined; to: (all: Record<string, T>) => unknown }
const asIs: Shape<never> = { from: (v) => (isPlain(v) ? (v as Record<string, never>) : undefined), to: (all) => all };
/**
 * Entries by id kept under one key and shared by the tabs. A save changes only what this tab changed; another tab's save is
 * taken in and nothing is written back. What a full browser refuses stays in this tab and goes with its next save.
 * `now` and `put` read and set the store's entries. A key removed or broken from outside changes nothing here.
 */
export function keptEntries<T>(key: string, now: () => Record<string, T>, put: (all: Record<string, T>) => void, shape: Shape<T> = asIs as unknown as Shape<T>) {
  const read = (): Record<string, T> | undefined => {
    try { return shape.from(parsed(window.localStorage.getItem(key))); } catch { return undefined; }
  };
  /** The last copy this tab shared with the browser. */
  let base: Record<string, T> = {};
  hearOtherTabs(key, () => {
    const saved = read();
    if (!saved) return;
    const next = rebase(base, now(), saved);
    base = saved;
    put(next);
  });
  return {
    /** What the browser holds, as the store opens. */
    load: (): Record<string, T> => (base = typeof window === "undefined" ? {} : read() ?? {}),
    /** The entries with another tab's latest, before its event is here. */
    latest: (): Record<string, T> => rebase(base, now(), read() ?? base),
    /** This tab's entries after a change: shown, and saved over what the browser holds. */
    save: (mine: Record<string, T>): void => {
      const saved = read() ?? base, next = rebase(base, mine, saved);
      base = saved;
      put(next);
      try { window.localStorage.setItem(key, JSON.stringify(shape.to(next))); base = next; } catch { /* too full: this visit, or the next save there is room for */ }
    },
  };
}
