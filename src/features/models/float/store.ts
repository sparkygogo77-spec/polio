"use client";
/**
 * 🪐 FLOATMODEL: Blender models floating alone on the Builder's board (J, 26 Nov 2026: "Lets then work on importing
 * blender models ALONE floating in the builder not over an imported background or nothing. floating iterations are
 * displayed in the builder for some models where we will make the markups").
 *
 *   · a .glb (or a .gltf with its files) dropped on the board floats on the nebula as itself: a clear canvas, no
 *     page, no ground, no grid behind it; a drop on the page lands beside the page, never over it;
 *   · files dropped together are one model's takes (its iterations), laid side by side in a row, numbered;
 *   · each floats in board units, so it pans and zooms with the board, and is moved by its head, sized by its
 *     corner, turned by a drag (`FloatModels.tsx`);
 *   · a stroke drawn with Mark up over one lands on that model's surface as a MARK3D correction (`landOnModels`,
 *     called by `markup/MarkupLayer.tsx`; the drawing is MARK3D's own, `markup/model/session.ts`).
 *
 * Not the board document: a floating model is not part of the site, so it is never published or exported. Where
 * they stand is kept in this browser (localStorage), the .glb bytes beside it (IndexedDB), so a reload keeps them.
 * No three.js in this file: the board and Mark up import it, and three.js loads only with a model (`FloatModels`).
 */
import { create } from "zustand";
import { plainName } from "@/features/creatures/scenefile";
import { simFor } from "@/features/hub/hubData";
import type { CarriedView } from "../viewer";

export type FloatModel = {
  id: string;
  /** The file's name without its ending, or what a chat called it. */
  name: string;
  /** The takes dropped together share a set; `take` is its number in the row (1, 2, 3 …). */
  set: string;
  take: number;
  takes: number;
  /** Board units, like a part's box, though it is on no page. */
  x: number; y: number; w: number; h: number;
  bytes: number;
  /** 🏮 MODELBOARD: where it came from, so the C-Panel lists it under its project as a Blender file and steps on. */
  url?: string;
  project?: ModelProjectTag;
  ext?: "blend" | "glb";
};

/** 🏮 MODELBOARD: the project a model belongs to (Lanterns …) with its colour, as the C-Panel's files name it. */
export type ModelProjectTag = { id: string; name: string; colour: string };
export type FloatSource = { name: string; url?: string; files?: File[]; project?: ModelProjectTag; ext?: "blend" | "glb" };

/**
 * 🏮 MODELBOARD 2 (J, 28 Nov 2026: "give me the option in the top right of the workspace to change the nebula
 * background to some other options black grey etc."): what stands behind a model in view, picked at the top right
 * and remembered in this browser. Every one has the faint red and green axes under the model, no grid lines.
 */
export const STAGE_BGS = [
  { id: "nebula", label: "Nebula", fill: null },
  { id: "black", label: "Black", fill: "#000000" },
  { id: "grey", label: "Grey", fill: "#3a3a3d" },
  { id: "midnight", label: "Midnight", fill: "#0b1533" },
  { id: "dusk", label: "Dusk", fill: "#2a1238" },
  { id: "light", label: "Light", fill: "#d9d9de" },
] as const;
export type StageBg = (typeof STAGE_BGS)[number]["id"];
export const STAGE_BG: StageBg = "nebula";
const BG_KEY = "polio.model-bg.v1";
const keptBg = (): StageBg => {
  try { const v = localStorage.getItem(BG_KEY); return STAGE_BGS.some((b) => b.id === v) ? (v as StageBg) : STAGE_BG; } catch { return STAGE_BG; }
};
export const bgFill = (b: StageBg) => STAGE_BGS.find((x) => x.id === b)?.fill ?? null;

const KEY = "polio.float-models.v1";
const DB = "polio-float-models";
const SIDE = 360;
const GAP = 40;
const AWAY = 64;

/** What three.js opens each model from: a blob URL in this tab (bytes kept in IndexedDB for .glb). */
const sources = new Map<string, string | File[]>();
export const sourceOf = (id: string) => sources.get(id) ?? null;

/**
 * 🔭 MODELFOCUS: what stands over the board, fixed, in columns side by side (J, 27 Nov 2026: "i want to be able to put
 * interfaces side by side"): a model (its live viewer) or an Interface's piece (a still of it). `sizes` are the
 * columns' shares of the width (they add to 1). `focused` is the first model among them, or null.
 */
export type Column = { kind: "model"; id: string } | { kind: "piece"; build: string; piece: string; name: string };
export const useFloatModels = create<{ models: FloatModel[]; selected: string | null; loaded: boolean; focused: string | null; columns: Column[]; sizes: number[]; bg: StageBg }>()(() => ({ models: [], selected: null, loaded: false, focused: null, columns: [], sizes: [], bg: STAGE_BG }));

/**
 * Two tabs share one stored list. `known` is each stored model as this tab last held it: a save starts from the list as
 * it stands and changes only what differs from that, so another tab's models, moves and removals are kept.
 */
let known = new Map<string, { json: string; url?: string }>();
const knownAs = (m: FloatModel) => ({ json: JSON.stringify(m), url: m.url });
/** The stored list; null when there is none (never saved, cleared or unreadable). */
function stored(): FloatModel[] | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown; return Array.isArray(v) ? (v as FloatModel[]) : null; } catch { return null; }
}
const save = () => {
  const mine = useFloatModels.getState().models, there = stored(), ids = new Set(there?.map((m) => m?.id));
  const list: FloatModel[] = [];
  for (const m of there ?? []) {
    const own = mine.find((x) => x.id === m?.id);
    if (own) list.push(known.get(own.id)?.json === JSON.stringify(own) ? m : own);
    else if (!known.has(m?.id)) list.push(m); // another tab's; one this tab knew and no longer has was removed here
  }
  for (const m of mine) {
    const was = known.get(m.id);
    /* stored once and gone now: removed in another tab, so it stays removed (unless another file was put in it since) */
    if (!ids.has(m.id) && (!there || !was || was.url !== m.url)) list.push(m);
  }
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { return; /* this visit only */ }
  known = new Map(mine.map((m) => [m.id, knownAs(m)]));
};

/* Each model open in this tab holds a browser lock (let go of when the tab closes), so another tab can tell it is open. */
const LOCK = "polio.float-models:";
const locks = () => (typeof navigator === "undefined" ? undefined : navigator.locks);
const holds = new Map<string, () => void>();
function hold(id: string) {
  if (holds.has(id) || !locks()) return;
  const until = new Promise<void>((ok) => { holds.set(id, ok); });
  void locks()!.request(LOCK + id, { mode: "shared" }, () => until).catch(() => {});
}
function letGo(id: string) { holds.get(id)?.(); holds.delete(id); }
/** The models open in any tab; null when this browser cannot say. */
async function openNow(): Promise<Set<string> | null> {
  try { const q = await locks()?.query(); return q ? new Set((q.held ?? []).map((l) => l.name ?? "").filter((n) => n.startsWith(LOCK)).map((n) => n.slice(LOCK.length))) : null; } catch { return null; }
}
/** Its bytes may still be on their way (a fetch has 30 seconds): added in the last minute, by the time in its id. */
const isFresh = (id: string) => Date.now() - parseInt(id.split("-")[1] ?? "", 36) < 60_000;

/* ------------------------------------------------------------------ the bytes, kept */
/* 🪟 SANDFACE2 (NEONMODELS): one connection for the visit, not a new one on every call. */
let opened: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return (opened ??= new Promise((ok) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("glb");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => { opened = null; ok(null); };
  }));
}
async function keep(id: string, blob: Blob) {
  const d = await db();
  if (!d) return;
  await new Promise<void>((ok) => { const t = d.transaction("glb", "readwrite"); t.objectStore("glb").put(blob, id); t.oncomplete = () => ok(); t.onerror = () => ok(); });
}
async function kept(id: string): Promise<Blob | null> {
  const d = await db();
  if (!d) return null;
  return new Promise((ok) => { const r = d.transaction("glb").objectStore("glb").get(id); r.onsuccess = () => ok((r.result as Blob | undefined) ?? null); r.onerror = () => ok(null); });
}
async function forget(id: string) {
  const d = await db();
  if (!d) return;
  d.transaction("glb", "readwrite").objectStore("glb").delete(id);
}

/** Once per tab: the models left floating last time, with their bytes. A model whose bytes are gone is dropped. */
export async function loadFloating() {
  if (useFloatModels.getState().loaded) return;
  useFloatModels.setState({ loaded: true, bg: keptBg() });
  const was = stored();
  if (!was?.length) { restoreView(); return; }
  const back: FloatModel[] = [];
  /* 🧊 ONESANDBOX: a sandbox left on the board last time goes; only the one that was in view comes back. */
  const inView = readView()?.id;
  const open = await openNow(), canKeep = !!(await db());
  for (const m of was) {
    if (!m || typeof m.id !== "string" || ![m.x, m.y, m.w, m.h].every(Number.isFinite)) continue;
    if (isSandbox(m) && (m.id !== inView || back.some(isSandbox))) {
      /* open in another tab (or no way to tell): it does not come back here, but its file is that tab's to keep */
      if (open && !open.has(m.id)) { void forget(m.id); known.set(m.id, knownAs(m)); }
      continue;
    }
    const blob = await kept(m.id);
    if (!blob) { if (canKeep && !isFresh(m.id)) known.set(m.id, knownAs(m)); continue; }
    sources.set(m.id, URL.createObjectURL(blob));
    back.push({ ...m, name: plainName(String(m.name ?? "")) || "Model" });
  }
  for (const m of back) { known.set(m.id, knownAs(m)); hold(m.id); }
  useFloatModels.setState((s) => ({ models: [...back, ...s.models.filter((m) => !back.some((b) => b.id === m.id))] }));
  restoreView();
}

/** Part 7: the model that was in view comes back into view, or one line says its file is gone. */
function restoreView() {
  const v = readView();
  if (!v) return;
  if (!useFloatModels.getState().models.some((m) => m.id === v.id)) {
    keepView(null);
    useLostView.setState({ name: v.name });
    return;
  }
  pendingView = v;
  restoring = true;
  try { focusFloating(v.id); } finally { restoring = false; }
}

/* ------------------------------------------------------------------ where they land */
type Box = { x: number; y: number; w: number; h: number };
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * A row of `n` takes centred on the drop. If any of it would stand over the page (`page`, board units), the row
 * starts just right of the page instead: a floating model is never over the site. It steps right past models
 * already floating there too.
 */
export function rowAt(n: number, at: { x: number; y: number }, page: Box | null, others: readonly Box[] = []): Box[] {
  const width = n * SIDE + (n - 1) * GAP;
  let x = Math.round(at.x - width / 2), y = Math.round(at.y - SIDE / 2);
  const row = () => Array.from({ length: n }, (_, i) => ({ x: x + i * (SIDE + GAP), y, w: SIDE, h: SIDE }));
  const whole = () => ({ x, y, w: width, h: SIDE });
  if (page && meets(whole(), page)) { x = page.x + page.w + AWAY; y = Math.max(page.y, y); }
  for (let i = 0; i < 50 && others.some((o) => meets(whole(), o)); i++) x = Math.max(...others.filter((o) => meets(whole(), o)).map((o) => o.x + o.w)) + GAP;
  return row();
}

const newId = () => `fm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const isModelFile = (f: { name: string }) => /\.(glb|gltf)$/i.test(f.name);

/** Dropped files as models: each .glb is a take; a .gltf takes the other files (its .bin, its pictures) with it. */
export function modelsIn(files: readonly File[]): FloatSource[] {
  const mains = files.filter(isModelFile);
  const rest = files.filter((f) => !isModelFile(f));
  return mains.map((f) => ({ name: f.name.replace(/\.(glb|gltf)$/i, ""), files: /\.gltf$/i.test(f.name) ? [f, ...rest] : [f] }));
}

/**
 * Float these models on the board as one model's takes, side by side, centred on `at` (board units). `page` is the
 * page's box, so nothing lands over it. Hands back the new ids.
 */
/**
 * 🧊 ONESANDBOX (J, 7 Dec 2026: "i dont like that multiple can be open at once fr, it should be one that is seperate
 * from this board i dont have an interest in putting a sandbox on a board ever maybe singular models yes"): a creature
 * that opens in its world is a sandbox. It never floats on the board: it stands in view, and only one is open (a
 * second replaces it; closing it takes it away, its scene stays under Open).
 */
export const isSandbox = (m: { url?: string }) => !!m.url && !!simFor(m.url);

export function addFloating(list: readonly FloatSource[], at: { x: number; y: number }, page: Box | null, stay = false): string[] {
  if (!list.length) return [];
  const st = useFloatModels.getState();
  const boxes = rowAt(list.length, at, page, st.models);
  const set = newId();
  const made: FloatModel[] = list.map((src, i) => {
    const id = newId() + i;
    const main = src.files?.find(isModelFile);
    let bytes = main?.size ?? 0;
    if (src.files) {
      if (main && /\.glb$/i.test(main.name)) { sources.set(id, URL.createObjectURL(main)); void keep(id, main); }
      else sources.set(id, src.files);
    } else if (src.url) {
      sources.set(id, src.url);
      /* 🪟 SANDFACE2 (NEONMODELS): a model taken out while its bytes come in leaves no orphan file behind. */
      void fetch(src.url, { signal: AbortSignal.timeout(30_000) }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => { bytes = b.size; if (!useFloatModels.getState().models.some((m) => m.id === id)) return; void keep(id, b); useFloatModels.setState((s) => ({ models: s.models.map((m) => (m.id === id ? { ...m, bytes: b.size } : m)) })); save(); }).catch(() => {});
    }
    return { id, name: plainName(src.name).slice(0, 60) || "Model", set, take: i + 1, takes: list.length, ...boxes[i]!, bytes, ...(src.url ? { url: src.url } : {}), ...(src.project ? { project: src.project } : {}), ...(src.ext ? { ext: src.ext } : {}) };
  });
  useFloatModels.setState((s) => ({ models: [...s.models, ...made], selected: made[0]!.id }));
  for (const m of made) hold(m.id);
  save();
  /* 🧊 ONESANDBOX: a sandbox put on the board opens in view instead, alone (`stay`: the caller places it itself). */
  const sb = stay ? undefined : made.find(isSandbox);
  if (sb) setColumns([{ kind: "model", id: sb.id }]);
  return made.map((m) => m.id);
}

export function moveFloating(id: string, box: Partial<Box>) {
  useFloatModels.setState((s) => ({ models: s.models.map((m) => (m.id === id ? { ...m, ...box } : m)) }));
}
export const settleFloating = save;

export function removeFloating(id: string) {
  const src = sources.get(id);
  if (typeof src === "string" && src.startsWith("blob:")) URL.revokeObjectURL(src);
  sources.delete(id);
  void forget(id);
  letGo(id);
  useFloatModels.setState((s) => ({ models: s.models.filter((m) => m.id !== id), selected: s.selected === id ? null : s.selected }));
  const at = useFloatModels.getState().columns.findIndex((c) => c.kind === "model" && c.id === id);
  if (at >= 0) closeColumn(at);
  save();
}
export const selectFloating = (id: string | null) => useFloatModels.setState({ selected: id });

/**
 * 🔭 MODELFOCUS (J, 27 Nov 2026: "i want to be able to single it out but where its unmovable and singularly focused on
 * my screen above the control panel"): one model alone, filling the board's pane above the console, no head to drag
 * and no corner to size. Its box on the board is kept as it was; null goes back to the board.
 */
export const focusFloating = (id: string | null) => {
  setColumns(id && useFloatModels.getState().models.some((m) => m.id === id) ? [{ kind: "model", id }] : []);
  if (id) selectFloating(id);
};

/**
 * 🏮 MODELBOARD (J: "it needs to be integrated into the workspace"): a model pressed in the C-Panel's files opens here,
 * alone in view over the nebula beside the C-Panel (no separate page). One already floating from the same file is
 * reused. Hands back its id.
 */
export function viewModel(src: FloatSource, page: Box | null, at?: { x: number; y: number }): string | null {
  const had = src.url ? useFloatModels.getState().models.find((m) => m.url === src.url) : undefined;
  const id = had?.id ?? addFloating([src], at ?? (page ? { x: page.x + page.w + 300, y: page.y + 260 } : { x: 300, y: 260 }), page)[0] ?? null;
  if (id) focusFloating(id);
  return id;
}

/**
 * 🏮 MODELBOARD: the model in view steps to `next` (the folder's next model, CPFILES' arrows): it opens in the same
 * column, and the one it steps from leaves the board (it was only being looked through).
 */
/** 🎥 KEEPZOOM: how the board reads a model's camera (FloatModels sets it), and the cameras waiting for the next file. */
let viewOf: ((id: string) => CarriedView | null) | null = null;
export const readCameraWith = (f: typeof viewOf) => { viewOf = f; };
const carried = new Map<string, CarriedView>();
/** The camera carried to this model from the file before it (once). */
export function takeCarried(id: string): CarriedView | null { const v = carried.get(id) ?? null; carried.delete(id); return v; }

/** Updates a floating view's active file in place (same id -> keeps the WebGL sandbox stage mounted, zero reload). */
export function replaceFloatingSource(id: string, next: { name: string; url: string }): boolean {
  const st = useFloatModels.getState();
  if (!st.models.some((m) => m.id === id)) return false;
  sources.set(id, next.url);
  useFloatModels.setState({ models: st.models.map((m) => (m.id === id ? { ...m, name: next.name, url: next.url } : m)) });
  return true;
}

/** A swapped-in file is the view's own now: its bytes are kept for a reload, and the one before is let go of. */
export function keepSource(id: string, url: string, before: string | File[] | null = null) {
  if (typeof before === "string" && before !== url && before.startsWith("blob:")) URL.revokeObjectURL(before);
  const still = () => useFloatModels.getState().models.some((m) => m.id === id && m.url === url);
  void fetch(url, { signal: AbortSignal.timeout(30_000) }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(async (b) => {
    if (!still()) return;
    await keep(id, b);
    if (!still()) return;
    useFloatModels.setState((s) => ({ models: s.models.map((m) => (m.id === id ? { ...m, bytes: b.size } : m)) }));
    save();
  }).catch(() => {});
}
/** A swap that failed: the view is called by the model still on its stage again. */
export function restoreFloating(was: FloatModel, source: string | File[] | null) {
  if (source) sources.set(was.id, source);
  useFloatModels.setState((s) => ({ models: s.models.map((m) => (m.id === was.id ? { ...m, name: was.name, url: was.url } : m)) }));
}

/** 💾 SCENEFILE: told when a view steps to another file under a new id (its sandbox goes with it). */
export const stepHooks: ((from: string, to: string) => void)[] = [];
export function stepModel(from: string, next: FloatSource, page: Box | null): string | null {
  const st = useFloatModels.getState();
  const view = viewOf?.(from) ?? null;
  const old = st.models.find((m) => m.id === from);
  const at = st.columns.findIndex((c) => c.kind === "model" && c.id === from);
  const had = next.url ? st.models.find((m) => m.url === next.url) : undefined;
  const id = had?.id ?? addFloating([next], old ? { x: old.x + old.w / 2, y: old.y + old.h / 2 } : { x: 300, y: 260 }, page, true)[0] ?? null;
  if (!id) return null;
  if (view && id !== from) carried.set(id, view);
  if (id !== from) for (const h of stepHooks) h(from, id);
  const cols = useFloatModels.getState().columns;
  if (at >= 0) setColumns(cols.map((c, i): Column => (i === at ? { kind: "model", id } : c)).filter((c, i, all) => all.findIndex((x) => sameColumn(x, c)) === i), useFloatModels.getState().sizes);
  else focusFloating(id);
  if (old && old.id !== id) removeFloating(old.id);
  selectFloating(id);
  return id;
}

export const setStageBg = (bg: StageBg) => { useFloatModels.setState({ bg }); try { localStorage.setItem(BG_KEY, bg); } catch { /* this visit only */ } };

/** At most this many columns side by side (J, 28 Nov 2026: "2 shouldnt be the limit"). */
export const MAX_COLUMNS = 12;
/** The narrowest a column may be dragged, as a share of the width: less as more stand side by side. */
export const MIN_SHARE = 0.12;
export const minShare = (n: number) => Math.min(MIN_SHARE, 0.5 / Math.max(1, n));
export const sameColumn = (a: Column, b: Column) => (a.kind === "model" ? b.kind === "model" && a.id === b.id : b.kind === "piece" && a.build === b.build && a.piece === b.piece);

/**
 * 🎥 TAKEVIEW (J, 29 Nov 2026: "maybe we really only need the center one in view in a way that works while the other two
 * just play a really good camera angle capturing the climax … with the center one also being the only one the console
 * works on and you have to swap to use the controls there"): three takes or more side by side (models only) have a
 * centre: the one live take (controls, console, Mark up). The others show their climax; a press swaps one to the centre.
 * -1 when the row is not like that (one or two models, or a piece among them).
 */
export const centreOf = (columns: Column[]): number => (columns.length >= 3 && columns.every((c) => c.kind === "model") ? Math.floor(columns.length / 2) : -1);
/**
 * 🪟 WORKSPACE5 (J, 1 Dec 2026: "I only want THREE on one screen max"): three columns or more of any kind stand as a ring
 * (`core/ui/focusRing.ts`): the middle one in focus takes most of the view, its two neighbours far back, the rest not drawn.
 * Every action is for the one in focus. -1 for one or two columns (they stand side by side as before).
 */
export const focusOf = (columns: Column[]): number => (columns.length >= 3 ? Math.floor(columns.length / 2) : -1);
/** 🪟 WORKSPACE5: turn the ring `by` steps (the order round the ring stays; the next one comes to the middle). */
export function cycleColumns(by: number) {
  const { columns, sizes } = useFloatModels.getState();
  const n = columns.length;
  if (focusOf(columns) < 0 || !by) return;
  const k = ((by % n) + n) % n;
  setColumns([...columns.slice(k), ...columns.slice(0, k)], sizes);
}
/** The centre is half the row; the others share the rest. */
const trioSizes = (n: number) => { const mid = Math.floor(n / 2); return Array.from({ length: n }, (_, i) => (i === mid ? 0.5 : 0.5 / (n - 1))); };
/** 🎥 TAKEVIEW: the take in column `i` goes to the centre and the centre one takes its place. */
export function bringToCentre(i: number) {
  const { columns } = useFloatModels.getState();
  const mid = focusOf(columns);
  if (mid < 0 || i === mid || i < 0 || i >= columns.length) return;
  /* 🪟 WORKSPACE5: the ring turns (it used to swap two), so the ones round it keep their order. */
  cycleColumns(i - mid);
}

export function setColumns(columns: Column[], sizes?: number[]) {
  /* 🧊 ONESANDBOX: one sandbox in view (the takes of one set count as one: the last one put there wins). */
  const models = useFloatModels.getState().models;
  const modelOf = (col: Column) => (col.kind === "model" ? models.find((m) => m.id === col.id) : undefined);
  const lastSand = [...columns].reverse().map(modelOf).find((m) => !!m && isSandbox(m));
  let c = columns.slice(0, MAX_COLUMNS);
  if (lastSand) {
    const n = c.length;
    c = c.filter((col) => { const m = modelOf(col); return !m || !isSandbox(m) || m.set === lastSand.set; });
    if (c.length !== n) sizes = undefined;
  }
  const mid = centreOf(c);
  const at = focusOf(c);
  const first = (at >= 0 && c[at]!.kind === "model" ? c[at] : c.find((x) => x.kind === "model")) as Extract<Column, { kind: "model" }> | undefined;
  const was = useFloatModels.getState().focused;
  useFloatModels.setState({ columns: c, sizes: sizes && sizes.length === c.length ? sizes : mid >= 0 ? trioSizes(c.length) : c.map(() => 1 / (c.length || 1)), focused: first?.id ?? null });
  /* 🏮 MODELBOARD part 7: what is in view is kept, so a reload brings it back. */
  if (!restoring) {
    /* Only a model really put away forgets it: a quiet "nothing in view" at start-up keeps it for the reload. */
    if (!first) { if (was) keepView(null); }
    else if (readView()?.id !== first.id) keepView({ id: first.id, name: useFloatModels.getState().models.find((m) => m.id === first.id)?.name ?? "the model" });
  }
  /* 🧊 ONESANDBOX: a sandbox out of view never drops back onto the board: it goes. */
  for (const m of useFloatModels.getState().models) if (isSandbox(m) && !c.some((col) => col.kind === "model" && col.id === m.id)) removeFloating(m.id);
}

/**
 * 🏮 MODELBOARD part 7 (J, 28 Nov 2026: "refresh kicked me out of the model i was viewing"): the model in view, its
 * frame, play state and camera are kept in this browser as they change, and a reload brings them back (the bytes are
 * already kept, `loadFloating`). If its file is gone, one line says so (`lost`).
 */
/** `markup`: 🎯 MARKVIEW, its Mark up panel was open (a reload opens it again). */
export type KeptView = { id: string; name: string; frame?: number; paused?: boolean; cam?: { p: [number, number, number]; t: [number, number, number] }; markup?: boolean };

/**
 * 🎯 MARKVIEW part 3 (J, 28 Nov 2026: "refresh removed me, problematic"): each model's unsent mark-up (its marks, their
 * added views, chips and words) is kept in this browser as it changes, so a reload lays it again. Sending or clearing
 * it empties the entry. Kept per model id, the newest few only.
 */
const MARKS_KEY = "polio.model-marks.v1";
const MARKS_MAX = 8;
type KeptMarks = { at: number; data: unknown };
function readAllMarks(): Record<string, KeptMarks> {
  try { const v = JSON.parse(localStorage.getItem(MARKS_KEY) ?? "{}") as Record<string, KeptMarks>; return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function readMarks<T>(id: string): T | null {
  return (readAllMarks()[id]?.data as T | undefined) ?? null;
}
export function keepMarks(id: string, data: unknown | null) {
  const all = readAllMarks();
  if (data) all[id] = { at: Date.now(), data };
  else if (all[id]) delete all[id];
  else return;
  const keep = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, MARKS_MAX);
  try { localStorage.setItem(MARKS_KEY, JSON.stringify(Object.fromEntries(keep))); } catch { /* this visit only */ }
}
const VIEW_KEY = "polio.model-view.v1";
let restoring = false;
/** 🏠 HOMEFIX: true while the kept model comes back by itself on load (not J opening it), so Home stays where it was. */
export const restoringView = () => restoring || quiet;
/** 🏠 C117 wave 5: brings a model into view behind Home (its kept sandbox), not as J opening one: Home and its tab stay. What is in view is still kept for the reload. */
let quiet = false;
export function quietly<T>(open: () => T): T {
  const was = quiet;
  quiet = true;
  try { return open(); } finally { quiet = was; }
}
export function readView(): KeptView | null {
  try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null") as KeptView | null; return v && typeof v.id === "string" ? v : null; } catch { return null; }
}
export function keepView(v: KeptView | null) {
  try { if (v) localStorage.setItem(VIEW_KEY, JSON.stringify(v)); else localStorage.removeItem(VIEW_KEY); } catch { /* this visit only */ }
}
/** The view kept for `id` when the page opened, handed once to its viewer (frame, play state, camera). */
let pendingView: KeptView | null = null;
export function takePendingView(id: string): KeptView | null {
  if (pendingView?.id !== id) return null;
  const v = pendingView;
  pendingView = null;
  return v;
}
export const useLostView = create<{ name: string | null }>()(() => ({ name: null }));

/**
 * One more column beside what stands (J: "put interfaces side by side"). With nothing standing, `seed` (what is in
 * view on the board) goes first, so the new one is beside it. Already there: nothing changes.
 */
export function besideFloating(col: Column, seed?: Column | null) {
  const now = useFloatModels.getState().columns;
  const base = now.length ? now : seed && !sameColumn(seed, col) ? [seed] : [];
  if (base.some((c) => sameColumn(c, col)) || base.length >= MAX_COLUMNS) return;
  setColumns([...base, col]);
}

/** One column's ×: it leaves the row, the rest share its width; the last one puts the board back. */
export function closeColumn(at: number) {
  const { columns, sizes } = useFloatModels.getState();
  if (at < 0 || at >= columns.length) return;
  const left = sizes.filter((_, i) => i !== at);
  const sum = left.reduce((a, b) => a + b, 0) || 1;
  setColumns(columns.filter((_, i) => i !== at), left.map((x) => x / sum));
}

/** The divider between column `at` and the next, moved by `share` of the width (each kept at MIN_SHARE or more). */
export function moveDivider(at: number, share: number, from: number[] = useFloatModels.getState().sizes) {
  if (at < 0 || at >= from.length - 1) return;
  const pair = from[at]! + from[at + 1]!;
  const least = minShare(from.length);
  const a = Math.min(pair - least, Math.max(least, from[at]! + share));
  const next = [...from];
  next[at] = a; next[at + 1] = pair - a;
  useFloatModels.setState({ sizes: next });
}

/* ------------------------------------------------------------------ Mark up's strokes, landed on a model */
type Sink = { id: string; el: HTMLElement; take: (points: [number, number][], tool: "draw" | "arrow") => boolean; /** 🔦 LABFIX: takes its last stroke back */ undo?: () => boolean };
const sinks = new Map<string, Sink>();
/** 🔦 LABFIX (J, 16 Dec: "i cant draw as easily"): Ctrl+Z in Mark up takes back the last stroke drawn on that model. */
export function undoOnModel(id: string): boolean { return sinks.get(id)?.undo?.() ?? false; }
export function registerSink(s: Sink) { sinks.set(s.id, s); return () => { if (sinks.get(s.id) === s) sinks.delete(s.id); }; }

/**
 * A Mark up stroke (client coordinates), handed to the floating model most of it lies over. Its points land on
 * that model's surface through MARK3D (a correction that turns with the model). Hands back the model's id, or
 * null when the stroke is over none.
 */
/** ✏️ MARKUP3: the consoles, bars, menus and boxes that sit over a model; ink over them is ink on them. */
export const CONSOLE = "[data-markup-pass], [data-model-bar], [data-model-board-markup], [data-mark3d-panel], button, input, textarea, select, [role=menu], [role=dialog], [role=toolbar]";
/** ✏️ MARKUP3: the model is the top thing at a point (under Mark up's own layer), not a pane over it. */
export function showsAt(el: Element, x: number, y: number): boolean {
  if (typeof document === "undefined" || !document.elementsFromPoint) return true;
  const top = document.elementsFromPoint(x, y).find((e) => !e.closest("[data-markup-layer]"));
  if (!top || top === el) return true;
  return el.contains(top) && !top.closest(CONSOLE);
}
export function landOnModels(points: readonly [number, number][], tool: "draw" | "arrow"): string | null {
  if (points.length < 2 || !sinks.size) return null;
  let best: Sink | null = null, most = 0;
  for (const s of sinks.values()) {
    const r = s.el.getBoundingClientRect();
    /* ✏️ MARKUP3 (J, 8 Dec 17:32: "tried drawing over the console hub with the markup tool and it goes into the sandbox
       whenever its under"): a point counts only where the model is what shows there, not a console or menu over it. */
    const n = points.filter(([x, y]) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && showsAt(s.el, x, y)).length;
    if (n > most) { most = n; best = s; }
  }
  if (!best || most < points.length / 2) return null;
  return best.take(points.map(([x, y]) => [x, y]), tool) ? best.id : null;
}
