/**
 * 🗂 MODELFILES: where the folders are kept (one key per mod, in this browser) and how two tabs share them.
 *
 * A save changes only what this tab changed since the last copy it shared; the other tab's save is taken in and nothing is
 * written back. Folders join by id and field by field, `place` by model, `kinds` as a union. A folder deleted in either tab
 * stays deleted: what the other tab put in it meanwhile goes up to the nearest folder still there. Which folder is open is
 * each tab's own. (Apart from `ModelFolders.tsx` so a Node test runs the real store.)
 */
import { create } from "zustand";
import { hearOtherTabs, isPlain, parsed, rebase } from "@/core/otherTabs";
import { EMPTY, FIRST_KINDS, readFiles, seed, type Files, type Folder, type Thing } from "./folderRules";

const KEY = (mod: string) => `polio.modelfiles.${mod}`;

type S = { files: Record<string, Files>; open: Record<string, string | null> };
export const useModelFiles = create<S>(() => ({ files: {}, open: {} }));

/** What a tab knows of a mod's folders besides the folders themselves. */
interface Shared {
  /** The last copy this tab shared with the browser. */
  base: Files;
  /** Folders that are gone for good, and where what was in each goes: its parent, or the folder it became one with. */
  gone: Map<string, string | null>;
  /** The first-visit folders as this tab made them: a name J gave one in the other tab is a change, these are not. */
  made: Map<string, Folder>;
}
const shared = new Map<string, Shared>();

const byId = (list: readonly Folder[]) => new Map(list.map((f) => [f.id, f]));

/**
 * Of the folders that hold the same `auto`, all but one are gone and lead to that one: one neither tab deleted, then the
 * oldest, so every tab picks the same.
 */
function oneOfEach({ base, gone }: Shared, mine: Map<string, Folder>, theirs: Map<string, Folder>) {
  const was = byId(base.folders);
  const deleted = (id: string) => was.has(id) && !(mine.has(id) && theirs.has(id));
  const kinds = new Map<string, Folder[]>();
  for (const f of new Map([...mine, ...theirs]).values()) if (f.auto && !gone.has(f.id)) kinds.set(f.auto, [...(kinds.get(f.auto) ?? []), f]);
  for (const list of kinds.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => Number(deleted(a.id)) - Number(deleted(b.id)) || a.at - b.at || (a.id < b.id ? -1 : 1));
    for (const f of list.slice(1)) gone.set(f.id, list[0]!.id);
  }
}

/** No folder inside itself: this tab's move is taken back first, then the lowest id of the ring goes to the top. */
function unknot(all: Map<string, Folder>, before: (id: string) => string | null | undefined) {
  for (const start of [...all.keys()].sort()) {
    for (;;) {
      const ring: string[] = [];
      let at: string | null = start;
      while (at !== null && !ring.includes(at)) { ring.push(at); at = all.get(at)?.parent ?? null; }
      if (at === null) break;
      const loop = ring.slice(ring.indexOf(at)).sort();
      const moved = loop.filter((id) => { const p = before(id); return p !== undefined && p !== all.get(id)!.parent; });
      if (moved.length) for (const id of moved) all.set(id, { ...all.get(id)!, parent: before(id)! });
      else all.set(loop[0]!, { ...all.get(loop[0]!)!, parent: null });
    }
  }
}

/** This tab's changes since `s.base`, over what the browser holds. `mine` itself when that is the same. */
function join(s: Shared, mine: Files, theirs: Files): Files {
  const { base, gone, made } = s;
  const was = byId(base.folders), own = byId(mine.folders), saved = byId(theirs.folders);
  oneOfEach(s, own, saved);
  for (const [id, f] of was) if (!gone.has(id) && !(own.has(id) && saved.has(id))) gone.set(id, (own.get(id) ?? saved.get(id) ?? f).parent);

  const all = new Map<string, Folder>();
  for (const id of new Set([...own.keys(), ...saved.keys()])) {
    if (gone.has(id)) continue;
    const a = own.get(id), b = saved.get(id);
    all.set(id, a && b ? (rebase<unknown>({ ...(was.get(id) ?? made.get(id)) }, { ...a }, { ...b }) as unknown as Folder) : (a ?? b)!);
  }
  const nearest = (id: string | null): string | null => {
    for (const seen = new Set<string>(); id !== null && !all.has(id); id = gone.get(id) ?? null) { if (seen.has(id)) return null; seen.add(id); }
    return id;
  };
  for (const [id, f] of all) { const parent = nearest(f.parent); if (parent !== f.parent) all.set(id, { ...f, parent }); }
  unknot(all, (id) => (saved.has(id) ? nearest(saved.get(id)!.parent) : undefined));

  const place = rebase(base.place, mine.place, theirs.place);
  for (const [id, at] of Object.entries(place)) if (at !== null && gone.has(at)) place[id] = nearest(at);
  /* Files kept before `kinds` was written down had every first kind. */
  const kindsOf = (f: Files) => f.kinds ?? (f.seeded ? FIRST_KINDS : []);
  const next: Files = {
    v: 1, seeded: mine.seeded || theirs.seeded, folders: [...all.values()], place,
    ...(mine.kinds || theirs.kinds ? { kinds: [...new Set([...kindsOf(mine), ...kindsOf(theirs)])] } : {}),
  };
  return JSON.stringify(next) === JSON.stringify(mine) ? mine : next;
}

/** What the browser holds; undefined when there is none, or it is broken. */
function held(mod: string): Files | undefined {
  try {
    const raw = localStorage.getItem(KEY(mod)), v = parsed(raw);
    return isPlain(v) && v.v === 1 && Array.isArray(v.folders) ? readFiles(raw) : undefined;
  } catch { return undefined; }
}
const put = (mod: string, files: Files) => {
  if (useModelFiles.getState().files[mod] !== files) useModelFiles.setState((s) => ({ files: { ...s.files, [mod]: files } }));
};

/** What another tab saved, taken in; nothing is written. */
function takeIn(mod: string) {
  const s = shared.get(mod), mine = useModelFiles.getState().files[mod], theirs = held(mod);
  if (!s || !mine || !theirs) return;
  const next = join(s, mine, theirs);
  s.base = theirs;
  put(mod, next);
}

/** The mod's folders, read (and listened for) the first time they are asked for. */
export function filesOf(mod: string): Files {
  const had = useModelFiles.getState().files[mod];
  if (had) return had;
  if (!shared.has(mod)) hearOtherTabs(KEY(mod), () => takeIn(mod));
  const files = held(mod) ?? { ...EMPTY };
  shared.set(mod, { base: files, gone: new Map(), made: new Map() });
  put(mod, files);
  return files;
}
export function changeFiles(mod: string, fn: (f: Files) => Files) {
  const was = filesOf(mod);
  const mine = fn(was);
  if (mine === was) return;
  const s = shared.get(mod)!;
  /* Gone from here on, saved or not. */
  const left = new Set(mine.folders.map((f) => f.id));
  for (const f of was.folders) if (!left.has(f.id)) s.gone.set(f.id, f.parent);
  const theirs = held(mod) ?? s.base;
  const next = join(s, mine, theirs);
  s.base = theirs;
  put(mod, next);
  try { localStorage.setItem(KEY(mod), JSON.stringify(next)); s.base = next; } catch { /* too full: this visit, or the next save there is room for */ }
}
/** The first visit's folders, and a new kind's. Another tab may have made them a moment ago, or J deleted them there. */
export function seedFiles(mod: string, things: readonly Thing[]) {
  filesOf(mod);
  takeIn(mod);
  changeFiles(mod, (f) => {
    const next = seed(f, things), had = byId(f.folders), { made } = shared.get(mod)!;
    if (next !== f) for (const d of next.folders) if (!had.has(d.id)) made.set(d.id, d);
    return next;
  });
}
export const openFolder = (mod: string, id: string | null) => useModelFiles.setState((s) => ({ open: { ...s.open, [mod]: id } }));

/** For the check (tests/modelfiles.mjs): as if the mod was never opened. */
export function forgetFiles(mod: string) {
  try { localStorage.removeItem(KEY(mod)); } catch { /* none */ }
  useModelFiles.setState((s) => { const files = { ...s.files }; delete files[mod]; return { files, open: { ...s.open, [mod]: null } }; });
}
