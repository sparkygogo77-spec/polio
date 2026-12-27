/**
 * 💾 SCENEFILE (J, 2 Dec: "my megaladon from another interface is bleeding into my sandbox"; "im pretty sure my picks
 * arent saving"): a sandbox is ONE record, a scene, kept under its own key (`polio.scene.<id>`). Nothing about a sandbox
 * is global any more, so a creature from another sandbox cannot appear in this one. Import-free: Node tests run it.
 *
 * A scene holds what J made: its name, the world (seed, place, size), the creatures (file, size, where they stood,
 * which way they faced, their senses), the fight settings (tune, shake) and the camera. `migrate` folds the five old
 * browser keys into one scene the first time, so J's saved values are kept.
 */

export type Vec3 = [number, number, number];
export type SceneMember = { id: string; name: string; url: string };
export type SceneCreature = SceneMember & { size?: number; at?: Vec3; heading?: number; senses?: Record<string, number> };
export type SceneWorld = { seed: string; place: string | null; size?: number; water?: number | null };
export type SceneFight = { tune: Record<string, number>; shake: string };
export type SceneCamera = { at: Vec3; look: Vec3 } | null;
export type Scene = {
  v: 1;
  id: string;
  name: string;
  /** when it was last changed (ms) */
  at: number;
  /** the model the sandbox was opened on (its file's address) */
  main: string;
  mainName: string;
  /** the main model's own values (size, senses) */
  mainOwn?: Omit<SceneCreature, "id" | "name" | "url">;
  creatures: SceneCreature[];
  selected: string;
  world: SceneWorld;
  fight: SceneFight;
  /** J's own senses per creature, keyed as the stage keys them (a guest's id; "main:<name>" for the main model) */
  senses: Record<string, Record<string, number>>;
  camera: SceneCamera;
};

/** A map of what the stage knows about one creature (from `guestsState`, `whereIs`, the senses it was given). */
export type StageCreature = { id: string; at?: Vec3 | null; heading?: number | null; size?: number | null; senses?: Record<string, number> | null };
/** What `toScene` reads: the sandbox store plus what the stage knows now. */
export type StageState = {
  id: string; name: string; main: string; mainName?: string; guests: SceneMember[]; selected: string;
  seed?: string; place?: string | null; worldSize?: number; tune?: Record<string, number>; shake?: string;
  creatures?: StageCreature[]; senses?: Record<string, unknown>; camera?: SceneCamera; now?: number;
};

export const SCENE_PREFIX = "polio.scene.";
export const SCENE_INDEX = "polio.scene.index.v1";
/** Which sandbox each model view holds (view id → scene id). */
export const SCENE_VIEWS = "polio.scene.views.v1";
export const MIGRATED = "polio.scene.migrated.v1";
export const sceneKey = (id: string) => `${SCENE_PREFIX}${id}`;
export const DEFAULT_SEED = "18";
export const DEFAULT_SHAKE = "full";

/** The old global keys a sandbox was spread over before scenes. */
export const OLD_KEYS = {
  sandbox: "polio.sandbox.v1",
  sizes: "polio.sandbox.sizes.v1",
  senses: "polio.sandbox.senses.v1",
  tune: "polio.sandbox.tune.v1",
  seed: "polio.sandbox.seed.v1",
  shake: "polio.sandbox.shake.v1",
} as const;

const r2 = (v: number) => Math.round(v * 100) / 100;
const num = (v: unknown): v is number => typeof v === "number" && isFinite(v);
const vec = (v: unknown): Vec3 | undefined => (Array.isArray(v) && v.length === 3 && v.every(num) ? (v.map(r2) as Vec3) : undefined);
const nums = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (num(x)) out[k] = x;
  return out;
};

/** A fresh scene id: short, unique enough for one browser, safe as a file name. */
export function newSceneId(now = Date.now(), rnd = Math.random): string {
  return `s${now.toString(36)}${Math.floor(rnd() * 36 ** 4).toString(36).padStart(4, "0")}`;
}
export const validSceneId = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9-]{3,40}$/i.test(id);

/** A model's short name from its file ("creatures/spider/spider_r2_t1.glb" → "spider r2 t1"). */
export function fileName(url: string): string {
  const path = (() => { try { return new URL(url, "http://x").searchParams.get("path") ?? url; } catch { return url; } })();
  return decodeURIComponent(path.split(/[?#]/)[0]!.split("/").pop() ?? path).replace(/\.(glb|gltf|blend)$/i, "").replace(/_/g, " ");
}
/** The size key `sizes.ts` uses for a model (the file's name, lower case, no extension). */
export function sizeKeyOf(url: string): string {
  const path = (() => { try { return new URL(url, "http://x").searchParams.get("path") ?? url; } catch { return url; } })();
  return decodeURIComponent(path.split(/[?#]/)[0]!.split("/").pop() ?? path).replace(/\.(glb|gltf|blend)$/i, "").toLowerCase();
}

/**
 * 🏷 C117: a model's name without "sandbox" on its end. A kept sandbox ("DSR-50 sandbox") opened again as a model gave its
 * whole name to the next one, so the title grew by one "sandbox" each visit. Older saved names may also end halfway
 * through another copy (they were cut at 60 or 80 letters); C128: a cut "s" was then written as an option letter, "· S".
 * Any other short ending ("· B") is the model's own and stays.
 */
export function plainName(name: string): string {
  return name.trim().replace(/(?:\s+sandbox(?:\s+\(kept\))?)+(?:\s+(?:·\s*)?(?:s|sa|san|sand|sandb|sandbo))?(\s+·\s*[a-z0-9]{1,3})?(?:\s+\(kept\))?$/i, (_all, end?: string) => end ?? "");
}
/** What a model's sandbox is called: the word once, whatever the name came in with. */
export const sandboxTitle = (name: string): string => oneSandbox(`${plainName(name.replace(/\s*\(kept\)\s*$/i, "")) || "My"} sandbox`);
/** A saved title read back: a run of "sandbox sandbox …" is one; a title J typed himself is left as it is. */
export const oneSandbox = (title: string): string =>
  title.trim().replace(/(^|\s)\s*(sandbox)(?:(?:\s+\(kept\))?\s+sandbox)+(?:\s+(?:·\s*)?(?:s|sa|san|sand|sandb|sandbo))?(\s+·\s*[a-z0-9]{1,3})?(\s+\(kept\))?$/i,
    (_all, gap: string, word: string, end?: string, kept?: string) => `${gap}${word}${end ?? ""}${kept ?? ""}`);

/** A new sandbox: only the model J opened, the default world and fight settings. */
export function emptyScene(id: string, main: string, mainName = fileName(main), now = Date.now()): Scene {
  return { v: 1, id, name: sandboxTitle(mainName), at: now, main, mainName: plainName(mainName), creatures: [], selected: "main", world: { seed: DEFAULT_SEED, place: null }, fight: { tune: {}, shake: DEFAULT_SHAKE }, senses: {}, camera: null };
}

/** The scene of a sandbox now: the store's members plus what the stage says about each one. */
export function toScene(s: StageState): Scene {
  const by = new Map((s.creatures ?? []).map((c) => [c.id, c]));
  const own = (id: string) => {
    const c = by.get(id);
    if (!c) return {};
    const o: Omit<SceneCreature, "id" | "name" | "url"> = {};
    if (num(c.size) && Math.abs(c.size - 1) > 1e-3) o.size = r2(c.size);
    const at = vec(c.at); if (at) o.at = at;
    if (num(c.heading)) o.heading = r2(c.heading);
    const sn = nums(c.senses); if (Object.keys(sn).length) o.senses = sn;
    return o;
  };
  const mainOwn = own("main");
  return {
    v: 1, id: s.id, name: oneSandbox(s.name), at: s.now ?? Date.now(), main: s.main, mainName: s.mainName ?? fileName(s.main),
    ...(Object.keys(mainOwn).length ? { mainOwn } : {}),
    creatures: s.guests.map((g) => ({ id: g.id, name: g.name, url: g.url, ...own(g.id) })),
    selected: s.selected === "main" || s.guests.some((g) => g.id === s.selected) ? s.selected : "main",
    world: { seed: s.seed || DEFAULT_SEED, place: s.place ?? null, ...(num(s.worldSize) ? { size: s.worldSize } : {}) },
    fight: { tune: nums(s.tune), shake: s.shake || DEFAULT_SHAKE },
    senses: sensesOf(s.senses, ["main", ...s.guests.map((g) => g.id)]),
    camera: s.camera && vec(s.camera.at) && vec(s.camera.look) ? { at: vec(s.camera.at)!, look: vec(s.camera.look)! } : null,
  };
}

/** The senses kept for the creatures of this scene only (a guest's id, or the main model's "main:" key). */
function sensesOf(v: unknown, ids: readonly string[]): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (!(k.startsWith("main:") ? ids.includes("main") : ids.includes(k))) continue;
    const n = nums(x); if (Object.keys(n).length) out[k] = n;
  }
  return out;
}

/** A scene read back (from a key, a file or the Helper): anything malformed is dropped, never thrown. */
export function readScene(v: unknown): Scene | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!validSceneId(o.id) || typeof o.main !== "string" || !o.main) return null;
  const world = (o.world ?? {}) as Record<string, unknown>, fight = (o.fight ?? {}) as Record<string, unknown>, cam = o.camera as Record<string, unknown> | null;
  const creatures: SceneCreature[] = [];
  for (const c of Array.isArray(o.creatures) ? o.creatures : []) {
    const x = (c ?? {}) as Record<string, unknown>;
    if (typeof x.id !== "string" || typeof x.url !== "string" || x.id === "main" || creatures.some((y) => y.id === x.id)) continue;
    const at = vec(x.at), sn = nums(x.senses);
    creatures.push({ id: x.id, name: typeof x.name === "string" ? x.name : fileName(x.url), url: x.url, ...(num(x.size) ? { size: x.size } : {}), ...(at ? { at } : {}), ...(num(x.heading) ? { heading: x.heading } : {}), ...(Object.keys(sn).length ? { senses: sn } : {}) });
  }
  const mo = (o.mainOwn ?? null) as Record<string, unknown> | null;
  const mainOwn: Scene["mainOwn"] = {};
  if (mo) { if (num(mo.size)) mainOwn.size = mo.size; const at = vec(mo.at); if (at) mainOwn.at = at; if (num(mo.heading)) mainOwn.heading = mo.heading; const sn = nums(mo.senses); if (Object.keys(sn).length) mainOwn.senses = sn; }
  const selected = typeof o.selected === "string" && (o.selected === "main" || creatures.some((c) => c.id === o.selected)) ? o.selected : "main";
  return {
    v: 1, id: o.id, name: typeof o.name === "string" && o.name.trim() ? oneSandbox(o.name).slice(0, 80) : sandboxTitle(fileName(o.main)), at: num(o.at) ? o.at : 0,
    main: o.main, mainName: typeof o.mainName === "string" ? plainName(o.mainName) : fileName(o.main), ...(Object.keys(mainOwn).length ? { mainOwn } : {}),
    creatures, selected,
    world: { seed: typeof world.seed === "string" && world.seed ? world.seed : DEFAULT_SEED, place: typeof world.place === "string" ? world.place : null, ...(num(world.size) ? { size: world.size } : {}) },
    fight: { tune: nums(fight.tune), shake: typeof fight.shake === "string" ? fight.shake : DEFAULT_SHAKE },
    senses: sensesOf(o.senses, ["main", ...creatures.map((c) => c.id)]),
    camera: cam && vec(cam.at) && vec(cam.look) ? { at: vec(cam.at)!, look: vec(cam.look)! } : null,
  };
}

/** What a sandbox store and stage are given back from a scene. */
export function fromScene(sc: Scene): { id: string; name: string; main: string; guests: SceneMember[]; selected: string; seed: string; place: string | null; tune: Record<string, number>; shake: string; senses: Record<string, Record<string, number>>; sizes: Record<string, number>; camera: SceneCamera } {
  const senses: Record<string, Record<string, number>> = {}, sizes: Record<string, number> = {};
  if (sc.mainOwn?.size) sizes[sizeKeyOf(sc.main)] = sc.mainOwn.size;
  for (const [k, v] of Object.entries(sc.senses)) senses[k] = { ...v };
  for (const c of sc.creatures) if (c.size) sizes[sizeKeyOf(c.url)] = c.size;
  return { id: sc.id, name: sc.name, main: sc.main, guests: sc.creatures.map((c) => ({ id: c.id, name: c.name, url: c.url })), selected: sc.selected, seed: sc.world.seed, place: sc.world.place, tune: { ...sc.fight.tune }, shake: sc.fight.shake, senses, sizes, camera: sc.camera };
}

/**
 * The old global keys folded into one scene (null: there was no old sandbox). Senses were kept by the stage's key (a
 * guest's id, "main:<name>"): the ones of this sandbox's creatures come along. Sizes were per model file: each creature
 * takes its own (and `sizes.ts` keeps them per file as before). Seed, tune and shake come as they were.
 */
export function migrate(old: Partial<Record<keyof typeof OLD_KEYS, string | null>>, id: string, now = Date.now()): Scene | null {
  const parse = (s: string | null | undefined): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
  const sb = parse(old.sandbox) as { main?: unknown; guests?: unknown; selected?: unknown } | null;
  if (!sb || typeof sb.main !== "string" || !sb.main) return null;
  const sizes = nums(parse(old.sizes));
  const sensesAll = (parse(old.senses) ?? {}) as Record<string, unknown>;
  const oldSenses: Record<string, Record<string, number>> = {};
  for (const [k, v] of Object.entries(sensesAll && typeof sensesAll === "object" ? sensesAll : {})) { const n = nums(v); if (Object.keys(n).length) oldSenses[k] = n; }
  const guests = (Array.isArray(sb.guests) ? sb.guests : []).map((g) => (g ?? {}) as Record<string, unknown>).filter((g) => typeof g.id === "string" && typeof g.url === "string") as SceneMember[];
  const sc = emptyScene(id, sb.main, fileName(sb.main), now);
  sc.creatures = guests.map((g) => { const size = sizes[sizeKeyOf(g.url)]; return { id: g.id, name: typeof g.name === "string" ? g.name : fileName(g.url), url: g.url, ...(num(size) ? { size } : {}) }; });
  const ms = sizes[sizeKeyOf(sb.main)];
  if (num(ms)) sc.mainOwn = { size: ms };
  sc.senses = sensesOf(oldSenses, ["main", ...guests.map((g) => g.id)]);
  sc.selected = typeof sb.selected === "string" && (sb.selected === "main" || guests.some((g) => g.id === sb.selected)) ? sb.selected : "main";
  sc.world.seed = typeof old.seed === "string" && old.seed.trim() ? old.seed.trim() : DEFAULT_SEED;
  sc.fight.tune = nums(parse(old.tune));
  sc.fight.shake = typeof old.shake === "string" && old.shake ? old.shake : DEFAULT_SHAKE;
  return sc;
}

/** The saved scenes' list, newest first. */
export type SceneEntry = { id: string; name: string; at: number; main: string };
export function indexWith(list: readonly SceneEntry[], sc: Pick<Scene, "id" | "name" | "at" | "main">): SceneEntry[] {
  return [{ id: sc.id, name: sc.name, at: sc.at, main: sc.main }, ...list.filter((e) => e.id !== sc.id)].sort((a, b) => b.at - a.at).slice(0, 200);
}
export function readIndex(v: unknown): SceneEntry[] {
  return (Array.isArray(v) ? v : []).map((e) => (e ?? {}) as Record<string, unknown>).filter((e) => validSceneId(e.id) && typeof e.main === "string")
    .map((e) => ({ id: e.id as string, name: typeof e.name === "string" ? oneSandbox(e.name) : String(e.id), at: num(e.at) ? e.at : 0, main: e.main as string })).sort((a, b) => b.at - a.at);
}

/** A storage like localStorage (a Map stands in for it in the tests). */
export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const getJSON = (kv: KV, k: string): unknown => { try { return JSON.parse(kv.getItem(k) ?? "null"); } catch { return null; } };

/** Saves a scene under its own key and in the list. */
export function putScene(kv: KV, sc: Scene) {
  kv.setItem(sceneKey(sc.id), JSON.stringify(sc));
  listScene(kv, sc);
}
/** Puts a scene in the saved scenes' list. */
export function listScene(kv: KV, sc: Scene) {
  kv.setItem(SCENE_INDEX, JSON.stringify(indexWith(readIndex(getJSON(kv, SCENE_INDEX)), sc)));
}
export function getScene(kv: KV, id: string): Scene | null { return readScene(getJSON(kv, sceneKey(id))); }
export function listScenes(kv: KV): SceneEntry[] { return readIndex(getJSON(kv, SCENE_INDEX)); }
export function viewScenes(kv: KV): Record<string, string> {
  const v = getJSON(kv, SCENE_VIEWS);
  const out: Record<string, string> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (validSceneId(x)) out[k] = x as string;
  return out;
}
export function bindView(kv: KV, view: string, id: string) { kv.setItem(SCENE_VIEWS, JSON.stringify({ ...viewScenes(kv), [view]: id })); }

/**
 * The scene a model view holds: its own (bound before), else the old sandbox folded in once (when it was opened on
 * this same model), else a new empty one. The view is bound to it, so a reload brings the same sandbox back and a
 * second view of any model starts with nothing in it but that model.
 */
export function sceneForView(kv: KV, view: string, url: string, name?: string, now = Date.now(), makeId = () => newSceneId(now)): Scene {
  const had = viewScenes(kv)[view];
  const sc = had ? getScene(kv, had) : null;
  if (sc) return sc;
  if (kv.getItem(MIGRATED) !== "1") {
    kv.setItem(MIGRATED, "1");
    const old: Partial<Record<keyof typeof OLD_KEYS, string | null>> = {};
    for (const [k, key] of Object.entries(OLD_KEYS)) old[k as keyof typeof OLD_KEYS] = kv.getItem(key);
    const m = migrate(old, makeId(), now);
    if (m) {
      const folded = m;
      folded.name = `${sandboxTitle(folded.mainName)} (kept)`;
      putScene(kv, folded);
      if (sameModel(folded.main, url)) { bindView(kv, view, folded.id); return folded; }
    }
  }
  const fresh = emptyScene(makeId(), url, name ?? fileName(url), now);
  putScene(kv, fresh);
  bindView(kv, view, fresh.id);
  return fresh;
}

/** Same model file, whatever the address around it. */
export function sameModel(a: string, b: string): boolean { return a === b || sizeKeyOf(a) === sizeKeyOf(b); }

/** The scene as a file J can send or keep (pretty JSON). */
export const sceneFile = (sc: Scene) => JSON.stringify(sc, null, 1);
/** The words a Send carries to the coordinator: J's words, then the scene file. */
export function sendText(sc: Scene, words: string): string {
  const who = [sc.mainName, ...sc.creatures.map((c) => c.name)].join(", ");
  return `${words.trim() ? `${words.trim()}\n\n` : ""}Sandbox scene "${sc.name}" (${sc.creatures.length + 1} creature${sc.creatures.length ? "s" : ""}: ${who}; seed ${sc.world.seed}${sc.world.place ? `, place ${sc.world.place}` : ""}). The scene file:\n${sceneFile(sc)}`;
}
