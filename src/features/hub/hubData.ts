/**
 * 🏠 HUB round hub-1 (J, 30 Nov 2026: "Start with MY PROJECTS … Lanterns (a mod project) at the same tier/size as any
 * website he makes, plus the BUILDER INTERFACE, the CONSOLE HELPER INTERFACE and the HELPER TRAY ICON INTERFACE as
 * projects"; "A NEW option (decorate freely) -> a page to create … not limited to these"; "i feel like im missing some
 * options").
 *
 * Plain data (the shelf rule its only import), so `tests/hub-projects.mjs` loads it in Node. Every project is one tier: there is no size or
 * rank field, and the order is mods, then sites (newest first), then the three interfaces of Polio itself.
 */

import { SHELF_WORD, shelfOf, type Shelf } from "./polish/shelf.ts";

export type ProjectWhat = "Mod" | "Site" | "Interface";
/** `icon` names the picture `Projects.tsx` draws (one per project, J: "an icon per project"). */
export type HubProject = { id: string; name: string; what: ProjectWhat; icon: string; colour: string; count?: number; hint: string };

/** The three interfaces Polio itself is made of: J edits them like any other project. */
export const OWN_INTERFACES: readonly HubProject[] = [
  { id: "ui:builder", name: "Builder", what: "Interface", icon: "builder", colour: "#38d6ff", hint: "This Builder: its bars, panels and board" },
  { id: "ui:console", name: "Console helper", what: "Interface", icon: "console", colour: "#b28cff", hint: "The console beside the chats in the Claude app" },
  { id: "ui:tray", name: "Helper tray icon", what: "Interface", icon: "tray", colour: "#7dff8a", hint: "The Polio icon by the clock and its menu" },
  /* 📄 DOCOPEN (J, 12 Dec: "interfaces i open should be the official ones in the home under projects"): the editors a chat's document or picture opens in. */
  { id: "ui:docs", name: "Documents", what: "Interface", icon: "docs", colour: "#7fd3ff", hint: "Your document editor: what you opened, its font and its colours" },
  { id: "ui:draw", name: "Picture editor", what: "Interface", icon: "poster", colour: "#ff9fd6", hint: "Your picture editor, on blank paper: pen, colours, shapes and text" },
];

/*
 * 🔌 HELPERPROJ (J, 9 Dec 2026: "the lanterns mod shouldnt be there for every person that load s the builder it should
 * load through the helper your projects"): a mod is a project only when this browser's Helper lists it. With no Helper
 * there is no Lanterns card (HUB's built-in one went); My projects shows the Connect card instead (HelperConnect.tsx).
 */

/** 🏛 LIBRARY (J, 4 Dec: "just as easy as any of my other creations"): the reports, as a project of his. */
export const RESEARCH_PROJECT: HubProject = { id: "ui:research", name: "Research", what: "Interface", icon: "research", colour: "#ffd166", hint: "Your research reports, opened in the workspace" };

export function myProjects(
  mods: readonly { id: string; name: string; count: number }[] | null,
  sites: readonly { id: string; name: string; updatedAt: number }[],
  colour: (id: string) => string,
): HubProject[] {
  const out: HubProject[] = (mods ?? []).map((m) => ({ id: `mod:${m.id}`, name: m.name, what: "Mod", icon: m.id === "lanterns" ? "lantern" : "mod", colour: colour(`models:${m.id}`), count: m.count || undefined, hint: "Its models, animations, sounds, menus and settings" }));
  for (const s of [...sites].sort((a, b) => b.updatedAt - a.updatedAt)) out.push({ id: `site:${s.id}`, name: s.name, what: "Site", icon: "site", colour: colour(`build:${s.id}`), hint: "Open this website on the board" });
  out.push(RESEARCH_PROJECT, ...OWN_INTERFACES);
  return out;
}

/**
 * What the New page makes. `asked`: J named it (30 Nov); the rest are the options he felt he was missing. `start` is
 * what the terminal line is given when there is no studio for it yet (one place to type, taste rule 1).
 */
export type NewOption = { id: string; label: string; hint: string; icon: string; colour: string; asked: boolean; start: string };
export const NEW_OPTIONS: readonly NewOption[] = [
  /* 🧬 MOBMAKER (J, 1 Dec): "I'm going to want to generate a new mob, give me a console that lets me pick from a bunch of tags". */
  { id: "mob", label: "Mob", hint: "A new creature from tags: kind, behaviour, look, style, colours, pictures", icon: "mob", colour: "#7dff8a", asked: true, start: "" },
  { id: "model", label: "Blender model", hint: "A creature, item or block, one model per creature", icon: "model", colour: "#ffb454", asked: true, start: "Make me a Blender model: " },
  { id: "animation", label: "Animation", hint: "A move for a model you already have", icon: "animation", colour: "#7dff8a", asked: true, start: "Make me an animation for " },
  { id: "sound", label: "Sound effect", hint: "A creature or item sound, from the sound studio", icon: "sound", colour: "#31e3d2", asked: true, start: "Make me a sound effect: " },
  { id: "graphics", label: "Graphics & VFX", hint: "Particles, glows, effects drawn when a model is not enough", icon: "vfx", colour: "#ff5fd2", asked: true, start: "Make me a graphic effect: " },
  { id: "menu", label: "Menu or interface", hint: "A screen people press, edited like any interface", icon: "menu", colour: "#b28cff", asked: true, start: "Make me a menu: " },
  { id: "settings", label: "Mod settings", hint: "The behaviour settings that apply to your mod", icon: "settings", colour: "#9be342", asked: true, start: "Add a mod setting: " },
  { id: "site", label: "Website", hint: "A whole site, blank or brought in", icon: "site", colour: "#38d6ff", asked: true, start: "Make me a site: " },
  { id: "texture", label: "Texture", hint: "A skin or material for a model", icon: "texture", colour: "#ff9238", asked: false, start: "Make me a texture: " },
  { id: "music", label: "Music", hint: "A loop or theme, from the same sound studio", icon: "music", colour: "#6f7bff", asked: false, start: "Make me a music track: " },
  { id: "item", label: "Item", hint: "A thing to hold or use: model, icon and stats together", icon: "item", colour: "#ffcf3a", asked: false, start: "Make me an item: " },
  { id: "world", label: "World or map", hint: "A place: structures, terrain, where mobs spawn", icon: "world", colour: "#4ff08f", asked: false, start: "Make me a map: " },
  { id: "poster", label: "Poster & vector", hint: "A big picture made, then traced to vectors", icon: "poster", colour: "#ff5a5a", asked: false, start: "Make me a poster: " },
];

/** Round hub-1's four takes on how My projects sits on Home. */
export const PROJECT_TAKES = ["P1", "P2", "P3", "P4"] as const;
export type ProjectTake = (typeof PROJECT_TAKES)[number];

/* ---- Inside a mod project (brief item 2): one model per creature, every animation of it one press away ---- */

/** The Helper's files, in the shape `coordpanel/files/folders.ts` gives them (kept here so the check loads it in Node). */
export type LibFile = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type LibGroup = { name: string; models: LibFile[] };
/** A set of takes: a folder of one creature (its looks, its hill climb) or a move (webswing, super jump). `open` is the file a press opens. */
export type AnimSet = { id: string; name: string; count: number; at: number; open: LibFile | null; files: LibFile[] };
export type LibModel = { id: string; name: string; /** Creature: one living thing. Item: everything else (a folder of guns, rings, cities or try-outs says which in `shelf`). */ kind: "Creature" | "Item"; shelf?: Shelf; count: number; at: number; cover: LibFile | null; anims: AnimSet[]; /** 🏮 LANTERNWALL: the glow files folded into this model (Dark Lantern Glow is the Dark Lantern's). */ glow?: LibFile[] };

/** The word a card shows for a model: "Gun" for Gunrefine2, never "Creature". */
export const kindWord = (m: Pick<LibModel, "kind" | "shelf">): string => (m.shelf ? SHELF_WORD[m.shelf] : m.kind);
/** Can it go on the floor's bench? A city or a folder of try-outs is no one item. */
export const onBench = (m: Pick<LibModel, "kind" | "shelf">): boolean => m.kind === "Item" && m.shelf !== "place" && m.shelf !== "pack";

/** "dark_lantern_glow" → "dark_lantern": the model a glow file belongs to, or null when it is not a glow. */
export const glowOwner = (key: string): string | null => { const m = /^(.+?)[\s_-]*glow$/i.exec(key.trim()); return m ? m[1]!.toLowerCase() : null; };

/** J, 30 Nov: "Shark, mammoth and the spider still to finish as mobs, only the beginning": each a tile even before it has a file. */
/** J, 1 Dec: "I want a spidercrab next" (🦈 MOBS builds it): a tile waiting for it. */
export const WANTED_CREATURES = ["spider", "shark", "mammoth", "spidercrab"];
export const CREATURE_AREA = "creatures";
export const ITEM_AREAS = ["lanterns_drill", "models_glb", "red_battery_final", "kl_assets"];
export const MOVE_AREAS = ["movement", "combat"];

const words = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
/** The file a press opens: the newest .glb (ready to draw), else the newest .blend (the Helper makes a .glb of it). */
export function pickOpen(files: readonly LibFile[]): LibFile | null {
  const by = (ext: string) => files.filter((f) => f.ext === ext).sort((a, b) => b.at - a.at)[0] ?? null;
  return by("glb") ?? by("blend");
}
function setOf(id: string, name: string, files: LibFile[]): AnimSet {
  return { id, name, count: files.length, at: Math.max(0, ...files.map((f) => f.at)), open: pickOpen(files), files: [...files].sort((a, b) => b.at - a.at) };
}

/**
 * SHELF: not every folder in `creatures/` is alive (the model chats save guns, rings, cities and try-outs there); those
 * are kind "Item" with their shelf. Their ids stay `creature:<folder>`: the Trash, Finish and J's folders are kept by id.
 *
 * Models: each creature folder is ONE model (J: "the spider is ONE model with many animations"), its sub-folders its
 * animation sets; each item file is one model. Animations: the move folders, plus every creature's sets. Unfinished
 * models (not in `done`) come first, then the newest.
 */
export function modLibrary(groups: readonly LibGroup[], done: readonly string[] = []): { models: LibModel[]; animations: AnimSet[] } {
  const models: LibModel[] = [];
  const creatures = new Map<string, LibFile[]>();
  const folder = new Map<string, string>();
  for (const c of WANTED_CREATURES) creatures.set(c, []);
  for (const g of groups) {
    if (g.name.toLowerCase() !== CREATURE_AREA) continue;
    for (const f of g.models) {
      /* 📡 FEEDIN 2 (J, 1 Dec: two crab tiles): "spider_crab", "Spider Crab" and "spidercrab" are one creature. */
      const c = f.path.split("/")[1]?.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (c && f.path.split("/").length >= 3 && !/^env_/i.test(f.name)) (folder.has(c) || folder.set(c, f.path.split("/")[1]!), creatures.get(c) ?? creatures.set(c, []).get(c)!).push(f);
    }
  }
  for (const [c, files] of creatures) {
    const sets = new Map<string, LibFile[]>();
    for (const f of files) { const p = f.path.split("/"); const s = p.length >= 4 ? p[2]! : "takes"; (sets.get(s) ?? sets.set(s, []).get(s)!).push(f); }
    const shelf = shelfOf(folder.get(c) ?? c, files.map((f) => f.name));
    const anims = [...sets].map(([s, fs]) => setOf(`${c}/${s}`, words(s), fs)).sort((a, b) => b.at - a.at);
    models.push({ id: `creature:${c}`, name: CREATURE_NAMES[c] ?? words(c), ...(shelf === "mob" ? { kind: "Creature" as const } : { kind: "Item" as const, shelf }), count: files.length, at: Math.max(0, ...files.map((f) => f.at)), cover: pickOpen(files), anims });
  }
  const items = new Map<string, LibFile[]>();
  for (const g of groups) {
    if (!ITEM_AREAS.includes(g.name.toLowerCase())) continue;
    for (const f of g.models) { const k = f.name.toLowerCase(); (items.get(k) ?? items.set(k, []).get(k)!).push(f); }
  }
  /* 🏮 LANTERNWALL (J, 1 Dec: "Dark Lantern Glow and Dark Lantern … need to be together"): a glow is one card with its model. */
  const glows = new Map<string, LibFile[]>();
  for (const [k, files] of [...items]) { const owner = glowOwner(k); if (owner && items.has(owner)) { glows.set(owner, [...(glows.get(owner) ?? []), ...files]); items.delete(k); } }
  for (const [k, files] of items) {
    const glow = glows.get(k);
    const all = glow ? [...files, ...glow] : files;
    models.push({ id: `item:${k}`, name: words(files[0]!.name), kind: "Item", count: all.length, at: Math.max(...all.map((f) => f.at)), cover: pickOpen(files), anims: [], ...(glow ? { glow } : {}) });
  }
  const isDone = (m: LibModel) => done.includes(m.id);
  models.sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || Number(b.kind === "Creature") - Number(a.kind === "Creature") || b.at - a.at);

  const animations: AnimSet[] = [];
  for (const g of groups) {
    if (!MOVE_AREAS.includes(g.name.toLowerCase())) continue;
    const sets = new Map<string, LibFile[]>();
    for (const f of g.models) { const p = f.path.split("/"); const s = p.length >= 3 ? p[1]! : g.name; (sets.get(s) ?? sets.set(s, []).get(s)!).push(f); }
    for (const [s, fs] of sets) animations.push(setOf(`${g.name}/${s}`, words(s === g.name ? `${g.name} (loose)` : s), fs));
  }
  for (const m of models) for (const a of m.anims) animations.push({ ...a, name: `${m.name} · ${a.name}` });
  animations.sort((a, b) => b.at - a.at);
  return { models, animations };
}

/** The sections of a mod project, in J's order (30 Nov). `ready`: it has a view now; the others are slots to start from. */
export const MOD_SECTIONS = [
  { id: "models", label: "Models", ready: true, start: "" },
  { id: "animations", label: "Animations", ready: true, start: "" },
  { id: "questions", label: "Questions", ready: true, start: "" },
  /** 📡 FEEDIN (J, 1 Dec: "i expected this inside my builder"): rounds and questions with pictures, Pick and Save answer, on the PC and the laptop. */
  { id: "feed", label: "Feed", ready: true, start: "" },
  { id: "sounds", label: "Sounds", ready: false, start: "Make me a creature sound effect for Lanterns: " },
  { id: "behaviour", label: "Behaviour", ready: false, start: "Change a Lanterns mob's behaviour setting: " },
  { id: "menus", label: "Menus", ready: false, start: "Make me a Lanterns menu: " },
  { id: "website", label: "Website", ready: false, start: "Make me a website for Lanterns: " },
  { id: "graphics", label: "Graphics", ready: false, start: "Make me a Lanterns graphic or effect: " },
] as const;
export type ModSection = (typeof MOD_SECTIONS)[number]["id"];

/* ---- J, 1 Dec: states on the one model, a scene for every model, questions inside each project ---- */

/** One state of a mob (sleeping, attacking, travelling…): its animation sets are the ones whose folder names match `words`. */
export type MobState = { id: string; label: string; words: string[] };
const STATES: Record<string, MobState[]> = {
  spider: [
    { id: "sleep", label: "Sleeping", words: ["sleep", "hammock", "rest", "idle"] },
    { id: "attack", label: "Attacking", words: ["attack", "strike", "bite", "pounce", "combat", "fang"] },
    { id: "travel", label: "Travelling", words: ["walk", "run", "climb", "hill", "propel", "web", "jump", "grid", "move", "rappel"] },
    { id: "look", label: "Looks", words: ["look", "colour", "color", "skin"] },
  ],
  shark: [
    { id: "swim", label: "Swimming", words: ["swim", "cruise", "glide", "turn"] },
    { id: "attack", label: "Attacking", words: ["attack", "bite", "lunge", "breach"] },
    { id: "rest", label: "Resting", words: ["rest", "sleep", "idle"] },
  ],
  mammoth: [
    { id: "roam", label: "Roaming", words: ["walk", "roam", "run", "trot"] },
    { id: "swipe", label: "Tusk swipe", words: ["swipe", "tusk", "attack", "charge"] },
    { id: "sleep", label: "Sleeping", words: ["sleep", "rest", "idle"] },
  ],
  spidercrab: [
    { id: "dormant", label: "Dormant", words: ["dormant", "sleep", "rest", "idle"] },
    { id: "grab", label: "Grab and pinch", words: ["grab", "pinch", "squeeze", "claw", "attack"] },
    { id: "travel", label: "Crawling", words: ["walk", "crawl", "scuttle", "move"] },
    { id: "eat", label: "Eating", words: ["eat", "feed", "fish"] },
  ],
  /* 🧺 BUILDERBITS (🐙 MOBSTATES2, 7 Dec): the kraken's swim/ grab/ rest/ folders. */
  kraken: [
    { id: "swim", label: "Swimming", words: ["swim", "jet"] },
    { id: "grab", label: "Grab", words: ["grab", "hunt"] },
    { id: "rest", label: "Resting", words: ["rest", "hide", "den"] },
  ],
};
/** The states of a creature, each with the animation sets that show it (empty: not made yet). Every set lands somewhere: unmatched ones go under "Other". */
export function statesOf(m: LibModel): { state: MobState; sets: AnimSet[] }[] {
  const c = m.id.replace(/^creature:/, "");
  const list = STATES[c] ?? [];
  const out = list.map((state) => ({ state, sets: [] as AnimSet[] }));
  const other: AnimSet[] = [];
  for (const a of m.anims) {
    const key = a.id.split("/").slice(1).join("/").toLowerCase();
    const hit = out.find((o) => o.state.words.some((w) => key.includes(w)));
    (hit ? hit.sets : other).push(a);
  }
  if (other.length) out.push({ state: { id: "other", label: "Other", words: [] }, sets: other });
  return out;
}

/** The scene a model opens in, to judge its size and try it (J: "the simulated environment option for everything to gauge size"). `course` is a Creatures room course that exists now; `wanted` the scene J asked for when it is not built yet. */
/**
 * J, 1 Dec (coordinator 54): "I need my simulation box in one button now": a real-world scene from 🦈 MOBS (a patch of
 * his saved world "New World (5)", exported by `shark/ocean/reel.py`) with ONLY that creature in it. Coordinates are the
 * glTF ones (Y up): the ocean's sea surface is y 0 and the shark's clips start 7 blocks under it (`anchor_dz` -7); a land
 * scene's spot is y 0 and the creature stands on the ground found under it (`floor`). `person`: the 1.8-block person.
 */
export type SimWorld = { env: string; label: string; water: boolean; anchor: [number, number, number]; floor: boolean; person: [number, number, number]; look: string };
export type Scene = { course: "tunnel" | "gauntlet" | "room"; label: string; wanted: string; world: SimWorld | null };
const OCEAN = "creatures/shark/ocean/env_ocean_newworld5.glb";
const STEPPE = "creatures/mammoth/world/env_steppe_newworld5.glb";
export function sceneOf(id: string): Scene {
  const c = id.replace(/^creature:/, "");
  /* 🌊 SIMVIEW (J, 1 Dec: "I need my simulated environment for everything … that will be the standard view"; on the
     spider: "this floating spider stuff is making me mad, I need the simulation box"): every creature opens in a world.
     The spider keeps its cave in the Creatures room (`course`); in the model view it lives on the steppe's ground until
     a cave scene file exists. */
  if (c === "spider") return { course: "tunnel", label: "Steppe", wanted: "", world: { env: STEPPE, label: "Steppe", water: false, anchor: [0, 0, 0], floor: true, person: [3, 0, 3], look: "_root" } };
  if (c === "kraken") return { course: "room", label: "Ocean floor", wanted: "", world: { env: OCEAN, label: "Ocean floor", water: true, anchor: [0, 0, 0], floor: true, person: [6, 0, 8], look: "_root" } };
  if (c === "shark") return { course: "room", label: "Ocean", wanted: "", world: { env: OCEAN, label: "Ocean", water: true, anchor: [0, -7, 0], floor: false, person: [0, -9, -12], look: "_body" } };
  if (c === "spidercrab") return { course: "room", label: "Ocean floor", wanted: "", world: { env: OCEAN, label: "Ocean floor", water: true, anchor: [0, 0, 0], floor: true, person: [3, 0, 3], look: "_root" } };
  if (c === "mammoth") return { course: "gauntlet", label: "Steppe", wanted: "", world: { env: STEPPE, label: "Steppe", water: false, anchor: [0, 0, 0], floor: true, person: [4, 0, 4], look: "_root" } };
  /* 🌊 SIMVIEW: any other creature (tiger, grizzly, a new one) stands on the steppe, alive, never floating alone. */
  return { course: "room", label: "Steppe", wanted: "", world: { env: STEPPE, label: "Steppe", water: false, anchor: [0, 0, 0], floor: true, person: [4, 0, 4], look: "_root" } };
}

/** A question's words, enough to tell which project it is about. */
export type AskedQ = { id: string; about?: string; lane?: string; question?: string; why?: string; what?: string; project?: string; answer?: string; closed?: boolean };
const MOD_WORDS = /\b(lanterns?|mod|mobs?|creatures?|spider|shark|mammoth|crab|webswing|super ?jump|moon|minecraft|blender|animation|model)/i;
/** The questions of one project: a `project` field names it outright; otherwise a mod's are those about its mobs, models and moves. Open ones first. */
export function questionsFor(projectId: string, list: readonly AskedQ[]): AskedQ[] {
  const mine = list.filter((q) => (q.project ? q.project === projectId : projectId.startsWith("mod:") && MOD_WORDS.test([q.about, q.lane, q.question, q.what, q.why].join(" "))));
  const open = (q: AskedQ) => !q.answer?.trim() && !q.closed;
  return mine.sort((a, b) => Number(open(b)) - Number(open(a)));
}

/** Creature names in plain words where the folder name runs together. */
export const CREATURE_NAMES: Record<string, string> = { spidercrab: "Spider crab" };

const CLIP_WORDS: Record<string, string> = {
  swim: "swimming", fast: "fast", turn: "turning", left: "left", right: "right", bite: "bite", lunge: "lunging", ambush: "from ambush",
  side: "side", snap: "snap", shake: "and shake", roll: "roll", tear: "and tear", thrash: "and thrash", breach: "leaps out of the water",
  hurt: "hurt", death: "dies", eat: "eats", crab: "a crab", walk: "walking", run: "running", charge: "charging", roam: "roaming",
  swipe: "tusk swipe", tusk: "tusk", idle: "standing still", sleep: "sleeping", dormant: "dormant", grab: "grabs", pinch: "pinches",
  squeeze: "squeezes", crawl: "crawling", scuttle: "scuttling", rear: "rears up", trumpet: "trumpets", graze: "grazing", fish: "a fish",
};
/** A clip's name in plain words: "mega_bite_ambush" → "Bite from ambush"; its creature prefix dropped. */
export function clipWords(name: string): string {
  const parts = name.toLowerCase().split(/[_\-.\s]+/).filter(Boolean);
  if (parts.length > 1 && /^(mega|megalodon|shark|mammoth|crab|spidercrab|spider|croc)$/.test(parts[0]!)) parts.shift();
  const s = parts.map((p) => CLIP_WORDS[p] ?? p).join(" ").replace(/\s+/g, " ").trim();
  return s ? s[0]!.toUpperCase() + s.slice(1) : name;
}
/** Which of the creature's states a clip shows (its label), or "" when none matches. */
export function clipState(creatureId: string, clip: string): string {
  const c = creatureId.replace(/^creature:/, "");
  const key = clip.toLowerCase();
  return (STATES[c] ?? []).find((s) => s.words.some((w) => key.includes(w)))?.label ?? "";
}
export type StageWorld = { envUrl: string; water: boolean; anchor: readonly [number, number, number]; floor: boolean; person: readonly [number, number, number]; look: string };
export type SimFor = { creature: string; id: string; name: string; label: string; world: StageWorld };

/** A Helper model address (`/projects/model?project=…&path=creatures/<name>/…`) → its creature and scene, or null. */
export function simFor(url: string): SimFor | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const bundled = /^\/range\/(spider_orb|mammoth_r3_t1|croc_r1_t1|titanoboa_r1_t1|crab2_spidercrab)\.glb$/.exec(u.pathname);
  const animal = bundled?.[1]?.split("_")[0]?.replace("crab2","spidercrab");
  const path = animal ? `creatures/${animal}/${bundled![1]}.glb` : u.searchParams.get("path") ?? "";
  const parts = path.split("/");
  if (parts[0]?.toLowerCase() !== "creatures" || parts.length < 3 || /^env_/i.test(parts.at(-1) ?? "")) return null;
  const creature = parts[1]!.toLowerCase();
  const w: SimWorld | null = sceneOf(`creature:${creature}`).world;
  if (!w) return null;
  const env = new URL(u.toString());
  env.searchParams.set("path", w.env);
  const name = CREATURE_NAMES[creature] ?? creature.replace(/\b\w/g, (c) => c.toUpperCase());
  return { creature, id: `creature:${creature}`, name, label: w.label, world: { envUrl: bundled ? "" : env.toString(), water: w.water, anchor: w.anchor, floor: w.floor, person: w.person, look: w.look } };
}
