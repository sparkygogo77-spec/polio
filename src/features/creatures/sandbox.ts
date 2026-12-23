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
 */
import { create } from "zustand";
import { memberId } from "./herd";
import { emptyScene, fileName, fromScene, getScene, listScenes, bindView, newSceneId, oneSandbox, plainName, putScene, readScene, sameModel, sceneForView, toScene, type Scene, type SceneCamera, type SceneEntry, type StageCreature } from "./scenefile";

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

/** The scene of the store now. */
function sceneOf(s: SandboxState): Scene | null {
  if (!s.sceneId || !s.main) return null;
  return toScene({ id: s.sceneId, name: s.name, main: s.main, guests: s.guests, selected: s.selected, seed: s.picks.seed, place: s.picks.place, worldSize: s.picks.worldSize, tune: s.picks.tune, shake: s.picks.shake, senses: s.picks.senses, camera: s.picks.camera, creatures: s.creatures });
}

/** 💾 Hands a saved scene to the Helper (handovers/scenes/<id>.json), quietly: no Helper, no harm. */
export function sceneToHelper(sc: Scene) {
  if (typeof window === "undefined") return;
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
  /** Changes the store and writes the scene under its own key. */
  const put = (s: Partial<SandboxState>) => {
    set(s);
    const store = kv(), sc = sceneOf(get());
    if (store && sc) try { putScene(store, sc); } catch { /* full or private: this visit only */ }
  };
  const load = (sc: Scene, view: string | null) => {
    const f = fromScene(sc);
    set({ sceneId: sc.id, view, name: oneSandbox(sc.name), main: sc.main, guests: f.guests, selected: f.selected, creatures: [],
      picks: { seed: f.seed, place: f.place, worldSize: sc.world.size, tune: f.tune, shake: f.shake, senses: f.senses, camera: f.camera }, rev: get().rev + 1 });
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
      if (!sameModel(sc.main, url)) sc = { ...sc, main: url, mainName: plainName(name ?? fileName(url)) };
      load(sc, view);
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
      put({ picks: { ...get().picks, ...picks }, ...(creatures ? { creatures } : {}) });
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
