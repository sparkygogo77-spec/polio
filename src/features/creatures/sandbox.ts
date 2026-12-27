"use client";
/**
 * 🌊 SIMVIEW2 step 0: the sandbox in the model view. `main` is the model the view opened (its file's address); the
 * `guests` stand in the same world beside it, each alive, each with its own behaviour pane; `selected` is the one the
 * pane shows ("main" or a guest's id). A round's "open all" fills it with every take; J adds any model from the pane.
 *
 * 💾 SCENEFILE (J, 2 Dec: "my megaladon from another interface is bleeding into my sandbox"; "im pretty sure my picks
 * arent saving"): the sandbox is a scene (`scenefile.ts`) kept under its own key, bound to the model view that holds
 * it (`view`). Nothing about it is global: another view starts with only its own model, a reload brings the same
 * scene back, and the picks (seed, place, senses, fight settings) live in the scene. Save as / Open / rename work on
 * whole scenes; each save is also handed to the Helper, so a browser reset does not lose it.
 *
 * Two tabs may hold the same scene. A save lays only what this tab changed over the stored scene (`joinScene`); what the
 * other tab changed is kept there and shows here at the next load, so the live view never jumps.
 */
import { create } from "zustand";
import { rebase } from "@/core/otherTabs";
import { memberId } from "./herd";
import { MC_TUNE } from "./senses";
import { emptyScene, fileName, fromScene, getScene, listScene, listScenes, bindView, newSceneId, oneSandbox, plainName, putScene, readScene, sameModel, sceneForView, sceneKey, toScene, type Scene, type SceneCamera, type SceneCreature, type SceneEntry, type StageCreature } from "./scenefile";

export type Member = { id: string; name: string; url: string };
/** What the stage holds for a scene (applied when a scene is bound, captured when J changes one). */
export type Picks = { seed: string; place: string | null; worldSize?: number; tune: Record<string, number>; shake: string; senses: Record<string, Record<string, number>>; camera: SceneCamera };
type SandboxState = {
  /** the scene in the view now, and the model view holding it */
  sceneId: string | null;
  view: string | null;
  name: string;
  main: string | null;
  guests: Member[];
  selected: string;
  picks: Picks;
  /** bumps when a scene is bound or opened: the view puts its picks on the stage */
  rev: number;
  /** what the stage said last (positions, sizes), kept for Save and Send */
  creatures: StageCreature[];
  bind: (view: string, url: string, name?: string) => void;
  open: (main: string, guests: { name: string; url: string }[]) => void;
  add: (m: { name: string; url: string }) => string | null;
  remove: (id: string) => void;
  swap: (id: string, to: { name: string; url: string }) => void;
  setMain: (url: string) => void;
  select: (id: string) => void;
  clear: () => void;
  /** 🧪 SANDBOXQ: every take of a round side by side in this sandbox (one row, same angle), for comparing. */
  compareTakes: (takes: { name: string; url: string }[]) => void;
  /** 🧪 SANDBOXQ: guests still being laser-traced in, by id, with the time they arrived. */
  arriving: Record<string, number>;
  markArrived: (id: string) => void;
  /** a view stepped to another file under a new id: its scene goes with it */
  carry: (from: string, to: string) => void;
  /** J changed a pick on the stage or in the pane (only what changed) */
  capture: (p: Partial<Picks> & { creatures?: StageCreature[] }) => void;
  rename: (name: string) => void;
  saveAs: (name: string) => Scene | null;
  openScene: (id: string) => boolean;
  scene: () => Scene | null;
  list: () => SceneEntry[];
};

const NO_PICKS: Picks = { seed: "18", place: null, tune: {}, shake: "full", senses: {}, camera: null };
const kv = () => (typeof localStorage === "undefined" ? null : localStorage);

/** A fresh id for a member: its file's, with a number when that file is in the sandbox already. */
function freshId(url: string, taken: readonly string[]): string {
  const base = memberId(url);
  let id = base, n = 2;
  while (taken.includes(id) || id === "main") id = `${base}-${n++}`;
  return id;
}

/** A round's "open all" arrives before its view does: kept here until that view binds. */
let pending: { main: string; guests: { name: string; url: string }[] } | null = null;

type Held = Pick<SandboxState, "sceneId" | "name" | "main" | "guests" | "selected" | "picks" | "creatures">;
/** What the store holds for a scene. */
function heldOf(sc: Scene): Held {
  const f = fromScene(sc);
  return { sceneId: sc.id, name: oneSandbox(sc.name), main: sc.main, guests: f.guests, selected: f.selected,
    /* where they stood and their sizes, so a later change is told from what was loaded */
    creatures: [...(sc.mainOwn ? [{ id: "main", ...sc.mainOwn }] : []), ...sc.creatures.map(({ id, at, heading, size, senses }) => ({ id, at, heading, size, senses }))],
    picks: { seed: f.seed, place: f.place, worldSize: sc.world.size, tune: f.tune, shake: f.shake, senses: f.senses, camera: f.camera } };
}

/** The scene of the store now. */
function sceneOf(s: Held): Scene | null {
  if (!s.sceneId || !s.main) return null;
  return toScene({ id: s.sceneId, name: s.name, main: s.main, guests: s.guests, selected: s.selected, seed: s.picks.seed, place: s.picks.place, worldSize: s.picks.worldSize, tune: s.picks.tune, shake: s.picks.shake, senses: s.picks.senses, camera: s.picks.camera, creatures: s.creatures });
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** This tab's value where it changed it since `base`, else the stored one. */
const pick = <T,>(base: T, mine: T, stored: T): T => (same(base, mine) ? stored : mine);
type Own = Omit<SceneCreature, "id" | "name" | "url">;
/** One creature's own values, each by whether this tab changed it. No place or heading here means not known, not taken away. */
const joinOwn = (base: Own | undefined, mine: Own | undefined, stored: Own | undefined): Own => ({
  size: pick(base?.size, mine?.size, stored?.size),
  at: mine?.at ? pick(base?.at, mine.at, stored?.at) : stored?.at,
  heading: mine?.heading !== undefined ? pick(base?.heading, mine.heading, stored?.heading) : stored?.heading,
  senses: rebase(base?.senses ?? {}, mine?.senses ?? {}, stored?.senses ?? {}),
});
/** A scene with its guests under the ids they are stored by. */
const withIds = (sc: Scene, ids: ReadonlyMap<string, string>): Scene => {
  const to = (id: string) => ids.get(id) ?? id;
  return ids.size ? { ...sc, creatures: sc.creatures.map((c) => ({ ...c, id: to(c.id) })), selected: to(sc.selected), senses: Object.fromEntries(Object.entries(sc.senses).map(([k, v]) => [to(k), v])) } : sc;
};
/**
 * This tab's guests whose id another file has in the stored scene (each tab picks ids by its own guests only), with the
 * next free id each is stored by. `had`: the ones given before.
 */
function storedIds(base: Scene, mine: Scene, stored: Scene, had: ReadonlyMap<string, string>): Map<string, string> {
  const known = new Set(base.creatures.map((c) => c.id)), out = new Map<string, string>();
  for (const c of mine.creatures) if (known.has(c.id) && had.has(c.id)) out.set(c.id, had.get(c.id)!);
  for (const c of mine.creatures) {
    if (known.has(c.id)) continue;
    const there = stored.creatures.find((x) => x.id === c.id), given = [...out.values()];
    if ((!there || there.url === c.url) && !given.includes(c.id)) continue;
    const taken = new Set([...stored.creatures, ...mine.creatures, ...base.creatures].map((x) => x.id).concat(given));
    let n = 2;
    while (taken.has(`${c.id}-${n}`)) n++;
    out.set(c.id, `${c.id}-${n}`);
  }
  return out;
}

/** What this tab changed since `base` (the scene as it last loaded or saved it), laid over the scene as stored now. */
export function joinScene(base: Scene, mine: Scene, stored: Scene): Scene {
  const was = new Map(base.creatures.map((c) => [c.id, c])), now = new Map(mine.creatures.map((c) => [c.id, c])), there = new Set(stored.creatures.map((c) => c.id));
  const swapped = (c: SceneCreature) => { const b = was.get(c.id); return !b || b.url !== c.url || b.name !== c.name; };
  const creatures: SceneCreature[] = [];
  for (const c of stored.creatures) {
    const m = now.get(c.id);
    /* Not here: taken out in this tab, or one this tab never had. */
    if (!m) { if (!was.has(c.id)) creatures.push(c); continue; }
    creatures.push({ ...(swapped(m) ? { id: m.id, name: m.name, url: m.url } : { id: c.id, name: c.name, url: c.url }), ...joinOwn(was.get(c.id), m, c) });
  }
  /* Only here: new in this tab, or put on another file since. One the same as before was taken out in the other tab. */
  for (const m of mine.creatures) if (!there.has(m.id) && swapped(m)) creatures.push(m);

  /* The stage hands over every fight number: one that is Minecraft's own and was not kept before is no change. */
  const mc = MC_TUNE as Readonly<Record<string, number>>, tune = { ...stored.fight.tune };
  for (const k of new Set([...Object.keys(base.fight.tune), ...Object.keys(mine.fight.tune)])) {
    const v = mine.fight.tune[k];
    if ((v ?? mc[k]) === (base.fight.tune[k] ?? mc[k])) continue;
    if (v === undefined) delete tune[k]; else tune[k] = v;
  }
  const senses: Scene["senses"] = {};
  for (const k of new Set([...Object.keys(stored.senses), ...Object.keys(mine.senses)])) senses[k] = rebase(base.senses[k] ?? {}, mine.senses[k] ?? {}, stored.senses[k] ?? {});
  const main = base.main === mine.main ? stored : mine;
  const all: Scene = {
    ...stored, at: mine.at, name: pick(base.name, mine.name, stored.name), main: main.main, mainName: main.mainName,
    mainOwn: joinOwn(base.mainOwn, mine.mainOwn, stored.mainOwn), creatures, selected: pick(base.selected, mine.selected, stored.selected),
    world: { seed: pick(base.world.seed, mine.world.seed, stored.world.seed), place: pick(base.world.place, mine.world.place, stored.world.place), size: pick(base.world.size, mine.world.size, stored.world.size) },
    fight: { tune, shake: pick(base.fight.shake, mine.fight.shake, stored.fight.shake) }, senses, camera: pick(base.camera, mine.camera, stored.camera),
  };
  /* Read back as any scene is: senses and a selection of a creature that is gone go with it. */
  return readScene(all) ?? mine;
}

/** The scene as last saved, the other tab's part too. */
let whole: Scene | null = null;

/** 💾 Hands a saved scene to the Helper (handovers/scenes/<id>.json), quietly: no Helper, no harm. */
export function sceneToHelper(scene: Scene) {
  if (typeof window === "undefined") return;
  const sc = whole?.id === scene.id ? whole : scene;
  void import("@/features/agents/context").then(({ HELPER_ORIGIN }) => fetch(`${HELPER_ORIGIN}/lanes/scene`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sc), cache: "no-store" })).catch(() => null);
}
/** The scenes the Helper keeps (for a browser that lost its own). */
export async function scenesFromHelper(): Promise<Scene[]> {
  try {
    const { HELPER_ORIGIN } = await import("@/features/agents/context");
    const r = await fetch(`${HELPER_ORIGIN}/lanes/scenes`, { cache: "no-store" });
    const j = (await r.json()) as { ok?: boolean; scenes?: unknown[] };
    return (j.ok && Array.isArray(j.scenes) ? j.scenes : []).map(readScene).filter((x): x is Scene => !!x);
  } catch { return []; }
}

export const useSandbox = create<SandboxState>((set, get) => {
  /** The scene as this tab last loaded or saved it: what differs from it is this tab's own change. */
  let base: Scene | null = null;
  /** Guests stored under another id than they have here (`storedIds`). */
  let ids: ReadonlyMap<string, string> = new Map();
  /** Writes this tab's changes over the stored scene. A browser too full keeps `base`, so they go with the next save. */
  const save = () => {
    const store = kv(), mine = sceneOf(get());
    if (!store || !mine) return;
    if (base?.id !== mine.id) { base = null; ids = new Map(); }
    try {
      const stored = getScene(store, mine.id), under = stored ?? base;
      const to = base && under ? storedIds(base, mine, under, ids) : ids;
      /* `ids` for the ones it had, `to` for the ones it has. */
      const next = base && under ? joinScene(withIds(base, ids), withIds(mine, to), under) : mine;
      whole = next;
      const news = !stored || !same({ ...next, at: 0 }, { ...stored, at: 0 });
      if (news) store.setItem(sceneKey(next.id), JSON.stringify(next));
      base = mine; ids = to;
      if (news) listScene(store, next);
    } catch { /* full or private: this visit, or the next save there is room for */ }
  };
  /** Changes the store and saves the scene. */
  const put = (s: Partial<SandboxState>) => { set(s); save(); };
  /** Takes a scene into the view. `stored`: the scene as the browser has it, when it opens on another model. */
  const load = (sc: Scene, view: string | null, stored = sc) => {
    base = sceneOf(heldOf(stored)); ids = new Map();
    set({ ...heldOf(sc), view, rev: get().rev + 1 });
  };
  return {
    sceneId: null, view: null, name: "", main: null, guests: [], selected: "main", picks: NO_PICKS, rev: 0, creatures: [], arriving: {},
    bind: (view, url, name) => {
      const s = get(), store = kv();
      if (s.view === view && s.sceneId) {
        /* the same view stepped to another take: the sandbox stays, only its first model changes */
        if (s.main !== url) put({ main: url });
        return;
      }
      if (!store) { load(emptyScene(newSceneId(), url, name), view); return; }
      let sc: Scene;
      try { sc = sceneForView(store, view, url, name); } catch { sc = emptyScene(newSceneId(), url, name); }
      const stored = sc;
      if (!sameModel(sc.main, url)) sc = { ...sc, main: url, mainName: plainName(name ?? fileName(url)) };
      load(sc, view, stored);
      const p = pending;
      if (p && sameModel(p.main, url)) {
        pending = null;
        const guests: Member[] = [];
        for (const g of p.guests) if (!sameModel(g.url, url)) guests.push({ id: freshId(g.url, guests.map((x) => x.id)), name: g.name, url: g.url });
        put({ guests, selected: "main" });
      } else put({});
    },
    open: (main, list) => {
      const s = get();
      if (s.view && s.main && sameModel(s.main, main)) {
        const guests: Member[] = [];
        for (const g of list) if (g.url !== main) guests.push({ id: freshId(g.url, guests.map((x) => x.id)), name: g.name, url: g.url });
        put({ main, guests, selected: "main" });
      } else pending = { main, guests: list };
    },
    add: (m) => {
      const s = get();
      if (!s.main) return null;
      const id = freshId(m.url, s.guests.map((x) => x.id));
      put({ guests: [...s.guests, { id, name: m.name, url: m.url }], selected: id });
      return id;
    },
    remove: (id) => { const s = get(); put({ guests: s.guests.filter((g) => g.id !== id), selected: s.selected === id ? "main" : s.selected }); },
    /* J (01:09: "keep the same sandbox and literally just swap the spiders out"): the guest's place stays; only its file changes. */
    swap: (id, to) => put({ guests: get().guests.map((g) => (g.id === id ? { ...g, name: to.name, url: to.url } : g)) }),
    setMain: (url) => put({ main: url }),
    select: (id) => put({ selected: id }),
    clear: () => put({ guests: [], selected: "main" }),
    compareTakes: (takes) => {
      const s = get();
      if (!s.main) return;
      const guests: Member[] = [...s.guests];
      const arriving = { ...s.arriving };
      for (const t of takes) {
        if (sameModel(t.url, s.main) || guests.some((g) => sameModel(g.url, t.url))) continue;
        const id = freshId(t.url, guests.map((x) => x.id));
        guests.push({ id, name: t.name, url: t.url });
        arriving[id] = Date.now();
      }
      put({ guests, arriving });
    },
    markArrived: (id) => { const { [id]: _gone, ...rest } = get().arriving; set({ arriving: rest }); },
    carry: (from, to) => {
      const s = get(), store = kv();
      if (s.view !== from || !s.sceneId) return;
      if (store) try { bindView(store, to, s.sceneId); } catch { /* this visit only */ }
      set({ view: to });
    },
    capture: (p) => {
      const { creatures, ...picks } = p;
      const s = get();
      /* one the stage did not speak of (still loading) keeps what is known */
      put({ picks: { ...s.picks, ...picks }, ...(creatures ? { creatures: [...creatures, ...s.creatures.filter((c) => !creatures.some((x) => x.id === c.id))] } : {}) });
    },
    rename: (name) => { const n = oneSandbox(name).slice(0, 80); if (n) put({ name: n }); },
    saveAs: (name) => {
      const s = get(), store = kv();
      if (!s.sceneId || !s.main) return null;
      const id = newSceneId();
      put({ sceneId: id, name: oneSandbox(name).slice(0, 80) || s.name });
      const sc = sceneOf(get());
      if (store && s.view) try { bindView(store, s.view, id); } catch { /* this visit only */ }
      if (sc) sceneToHelper(sc);
      return sc;
    },
    openScene: (id) => {
      const s = get(), store = kv();
      const sc = store ? getScene(store, id) : null;
      if (!sc) return false;
      load(sc, s.view);
      if (store && s.view) try { bindView(store, s.view, id); } catch { /* this visit only */ }
      return true;
    },
    scene: () => sceneOf(get()),
    list: () => { const store = kv(); try { return store ? listScenes(store) : []; } catch { return []; } },
  };
});

/** A scene from the Helper put back in this browser (Open shows it then). */
export function keepScene(sc: Scene) { const store = kv(); if (store) try { putScene(store, sc); } catch { /* full */ } }

export { sideBySide, laserProgress, laserPlane, cycle, grounded, arrive } from "@/features/models/takeLayout";
