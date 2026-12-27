/**
 * What J put in his sandbox stays when a second tab is open on the same one.
 *   1. the scene: guests, world, fight numbers, senses, name   2. the village building rules
 *   3. the size chart draws again when the browser gives its 3D picture back
 * Each store is the real one, twice, on one stand-in browser store; each tab is handed the storage event of the other's save.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw10-scene-keep.mjs
 *
 * Covers: src/features/creatures/sandbox.ts, src/features/creatures/scenefile.ts,
 * src/features/creatures/villageRules.ts, src/features/creatures/VillageSpawnControls.tsx, src/features/sizechart/lineup.ts
 */
let bad = 0;
const js = (v) => JSON.stringify(v);
/* A check that throws is a failed check, so each one is seen on older code too. */
const check = (name, test, extra = () => "") => {
  let ok = false, why = "";
  try { ok = test(); why = ok === true ? "" : String(extra()); } catch (e) { why = `threw: ${e.message}`; }
  if (ok !== true) bad++;
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true ? "" : ` (${why.slice(0, 400)})`}`);
};
const posted = [];
globalThis.fetch = async (url, o) => { posted.push(o?.body ? JSON.parse(o.body) : url); return { ok: true, json: async () => ({}) }; };

const disk = new Map();
let tabs = [], full = false;
function newTab(name) {
  const tab = { name, heard: [], writes: 0 };
  tab.window = {
    addEventListener: (type, fn) => { if (type === "storage") tab.heard.push(fn); },
    removeEventListener: (type, fn) => { tab.heard = tab.heard.filter((f) => f !== fn); },
    localStorage: {
      getItem: (k) => disk.get(k) ?? null,
      setItem: (k, v) => {
        if (full === true || full === name) throw new Error("full");
        tab.writes++;
        const was = disk.get(k) ?? null;
        disk.set(k, String(v));
        if (was !== String(v)) for (const t of tabs) if (t !== tab) t.run(() => { for (const fn of [...t.heard]) fn({ key: k, oldValue: was, newValue: disk.get(k) }); });
      },
      removeItem: (k) => { disk.delete(k); },
    },
  };
  tab.run = (f) => { const was = globalThis.window; globalThis.window = tab.window; try { return f(tab.m); } finally { globalThis.window = was; } };
  tab.wait = async (f) => { const was = globalThis.window; globalThis.window = tab.window; try { return await f(tab.m); } finally { globalThis.window = was; } };
  tabs.push(tab);
  return tab;
}
Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => globalThis.window?.localStorage });
let load = 0;
/** Two fresh tabs, each with its own copy of a module. */
async function two(path, had = {}) {
  disk.clear(); tabs = []; full = false; load++;
  for (const [k, v] of Object.entries(had)) disk.set(k, typeof v === "string" ? v : js(v));
  const out = [];
  for (const name of ["a", "b"]) {
    const tab = newTab(name);
    await tab.wait(async () => { tab.m = await import(new URL(`../src/${path}?tab=${name}${load}`, import.meta.url).href); });
    out.push(tab);
  }
  return out;
}

/* ------------------------------------------------------------------ 1. the scene */
const f = (n) => `/api/models/file?path=creatures/${n}.glb`;
const CRAB = f("crab"), SPIDER = f("spider"), SHARK = f("shark"), WOLF = f("wolf"), TREX = f("trex");
const ID = "s0scene", KEY = `polio.scene.${ID}`, sid = "creatures-spider-glb";
/* What the stage hands over on any fight setting: all seven numbers. */
const MC = { sight: 1, hearing: 1, heard: 1, shake: 1, reach: 1, knock: 1, damage: 1 };
const scene = (o = {}) => ({ v: 1, id: ID, name: "Crab sandbox", at: 5, main: CRAB, mainName: "Crab", creatures: [{ id: sid, name: "Spider", url: SPIDER, size: 2, at: [3, 0, 4], heading: 1 }], selected: "main", world: { seed: "18", place: "desert", size: 128 }, fight: { tune: {}, shake: "full" }, senses: { "main:crab": { see: 10, hear: 5 } }, camera: null, ...o });
const kept = () => JSON.parse(disk.get(KEY));
const files = (s = kept()) => s.creatures.map((c) => c.url);
const st = (t) => t.m.useSandbox.getState();
const act = (t, fn) => t.run(() => fn(st(t)));
const open = (t) => act(t, (s) => s.bind("v1", CRAB, "Crab"));
async function pair(o) {
  const [a, b] = await two("features/creatures/sandbox.ts", { [KEY]: scene(o), "polio.scene.views.v1": { v1: ID }, "polio.scene.index.v1": [{ id: ID, name: "Crab sandbox", at: 5, main: CRAB }], "polio.scene.migrated.v1": "1" });
  open(a); open(b);
  return [a, b];
}
{
  const [a, b] = await pair();
  check("opening a sandbox changes nothing in the stored scene", () => js(kept()) === js(scene()) && a.writes + b.writes === 0, () => js(kept()));
  act(a, (s) => s.capture({ seed: "77" })); act(b, (s) => s.capture({ shake: "soft" }));
  check("a seed set in one tab stays when the other changes the shake", () => kept().world.seed === "77" && kept().fight.shake === "soft", () => js(kept()));
  act(a, (s) => s.capture({ place: "cave", worldSize: 256 })); act(b, (s) => s.rename("My reef"));
  act(a, (s) => s.capture({ camera: { at: [1, 2, 3], look: [0, 0, 0] } }));
  check("the place, world size, name and camera each stay", () => { const k = kept(); return k.world.place === "cave" && k.world.size === 256 && k.name === "My reef" && k.camera.at[2] === 3; }, () => js(kept()));
  check("the scene list has the new name", () => JSON.parse(disk.get("polio.scene.index.v1"))[0].name === "My reef");
  check("where a guest stood and its size stay through all that", () => js(kept().creatures[0].at) === "[3,0,4]" && kept().creatures[0].size === 2, () => js(kept().creatures));
  check("the first model keeps its name", () => kept().mainName === "Crab", () => kept().mainName);
}
{
  const [a, b] = await pair();
  const rev = st(b).rev, before = st(b).guests;
  act(a, (s) => s.add({ name: "Shark", url: SHARK }));
  check("a guest added in the other tab does not touch this view", () => st(b).guests === before && st(b).rev === rev);
  act(b, (s) => s.add({ name: "Wolf", url: WOLF }));
  check("guests added in two tabs both stay", () => js(files()) === js([SPIDER, SHARK, WOLF]), () => js(files()));
  check("and this view still shows only its own", () => js(st(b).guests.map((g) => g.url)) === js([SPIDER, WOLF]) && st(b).rev === rev);
  act(b, (s) => s.capture({ creatures: [{ id: sid, at: [9, 0, 9], size: 1, heading: 0 }] }));
  check("its next save is no delete of the other tab's", () => js(files()) === js([SPIDER, SHARK, WOLF]) && kept().creatures[0].at[0] === 9 && kept().creatures[0].size === undefined, () => js(kept().creatures));
  act(a, (s) => s.remove(sid));
  act(b, (s) => s.capture({ creatures: [{ id: sid, at: [7, 0, 7], size: 3 }] }));
  check("a guest taken out in one tab stays out when the other one moves it", () => js(files()) === js([SHARK, WOLF]), () => js(files()));
  act(b, (s) => s.clear());
  check("clear takes what this tab had and leaves the other tab's guest", () => js(files()) === js([SHARK]), () => js(files()));
  act(a, (s) => s.openScene(ID));
  check("a load shows the stored scene", () => js(st(a).guests.map((g) => g.url)) === js([SHARK]));
}
{
  const [a, b] = await pair();
  act(a, (s) => s.swap(sid, { name: "Trex", url: TREX })); act(b, (s) => s.add({ name: "Wolf", url: WOLF }));
  check("a guest swapped in one tab stays swapped, in its place", () => js(files()) === js([TREX, WOLF]) && kept().creatures[0].id === sid && js(kept().creatures[0].at) === "[3,0,4]", () => js(kept().creatures));
}
{
  /* One id, two files: the same name on two servers. */
  const [a, b] = await pair({ creatures: [] });
  const one = `/x${"/y".repeat(60)}/fish.glb`, other = `/z${"/y".repeat(60)}/fish.glb`;
  const ia = act(a, (s) => s.add({ name: "Fish", url: one })), ib = act(b, (s) => s.add({ name: "Other fish", url: other }));
  act(b, (s) => s.capture({ senses: { [ib]: { see: 4 } } }));
  check("two files under one id both stay, one with the next free id", () => ia === ib && js(files()) === js([one, other]) && kept().creatures[1].id === `${ib}-2`, () => js(kept().creatures));
  check("senses go with the right one", () => js(kept().senses) === js({ [`${ib}-2`]: { see: 4 } }) , () => js(kept().senses));
  check("the view here keeps its id", () => st(b).guests[0].id === ib && st(b).selected === ib && kept().selected === `${ib}-2`, () => kept().selected);
  const again = act(b, (s) => s.add({ name: "Other fish", url: other }));
  check("the same file added again is one more", () => again === `${ib}-2` && js(files()) === js([one, other, other]) && new Set(kept().creatures.map((c) => c.id)).size === 3, () => js(kept().creatures));
  act(b, (s) => { s.remove(ib); s.remove(again); });
  check("taking this tab's out leaves the other tab's", () => js(files()) === js([one]), () => js(files()));
}
{
  const [a, b] = await pair();
  act(a, (s) => s.capture({ tune: { ...MC, reach: 2 } })); act(b, (s) => s.capture({ tune: { ...MC, sight: 3 } }));
  check("fight numbers set in two tabs both stay", () => kept().fight.tune.reach === 2 && kept().fight.tune.sight === 3, () => js(kept().fight.tune));
  act(b, (s) => s.capture({ tune: { ...MC } }));
  check("a number put back to Minecraft's goes back, the other tab's stays", () => (kept().fight.tune.sight ?? 1) === 1 && kept().fight.tune.reach === 2, () => js(kept().fight.tune));
  act(a, (s) => s.capture({ senses: { "main:crab": { see: 20, hear: 5 } } }));
  act(b, (s) => s.capture({ senses: { "main:crab": { see: 10, hear: 9 }, [sid]: { reach: 2 } } }));
  check("one creature's senses join number by number", () => js(kept().senses["main:crab"]) === js({ see: 20, hear: 9 }) && kept().senses[sid].reach === 2, () => js(kept().senses));
  act(a, (s) => s.capture({ senses: { "main:crab": { see: 20, hear: 5, width: 3 } } }));
  act(b, (s) => s.capture({ senses: { [sid]: { reach: 2 } } }));
  check("senses put back to the species' own go, a number only the other tab set stays", () => js(kept().senses["main:crab"]) === js({ width: 3 }), () => js(kept().senses));
}
{
  const [a, b] = await pair();
  full = "b";
  act(b, (s) => { s.add({ name: "Wolf", url: WOLF }); s.capture({ shake: "soft" }); s.remove(sid); });
  act(a, (s) => { s.capture({ seed: "77" }); s.add({ name: "Shark", url: SHARK }); });
  check("a full browser: this tab keeps what it made", () => js(st(b).guests.map((g) => g.url)) === js([WOLF]) && js(files()) === js([SPIDER, SHARK]));
  full = false;
  act(b, (s) => s.select("main"));
  check("and all of it goes with the next save there is room for", () => js(files()) === js([SHARK, WOLF]) && kept().fight.shake === "soft" && kept().world.seed === "77", () => js(kept()));
}
{
  const [a, b] = await pair();
  act(a, (s) => s.add({ name: "Shark", url: SHARK }));
  const old = disk.get(KEY), made = act(b, (s) => { const m = s.saveAs("Second"); s.add({ name: "Wolf", url: WOLF }); return m; });
  check("save as makes a new scene and leaves the old one as stored", () => disk.get(KEY) === old && js(files(JSON.parse(disk.get(`polio.scene.${made.id}`)))) === js([SPIDER, WOLF]));
  act(b, (s) => { s.openScene(ID); s.capture({ seed: "5" }); });
  check("a scene opened again starts from what is stored", () => js(files()) === js([SPIDER, SHARK]) && kept().world.seed === "5");
}
{
  const [, b] = await pair();
  disk.set(KEY, "{broken");
  act(b, (s) => s.capture({ seed: "9" }));
  check("a broken stored scene throws nothing and this tab's is kept", () => js(files()) === js([SPIDER]) && kept().world.seed === "9");
  disk.delete(KEY);
  act(b, (s) => s.capture({ seed: "10" }));
  check("a missing one too", () => js(files()) === js([SPIDER]) && kept().world.seed === "10");
}
{
  const [a, b] = await pair();
  act(b, (s) => s.setMain(WOLF)); act(a, (s) => s.capture({ seed: "77" }));
  check("the first model set in one tab stays", () => kept().main === WOLF && kept().world.seed === "77");
  act(b, (s) => s.rename("Wolves"));
  posted.length = 0;
  await b.wait(async (m) => { m.sceneToHelper(st(b).scene()); for (let i = 0; i < 200 && !posted.length; i++) await new Promise((r) => setTimeout(r, 10)); });
  check("the Helper's copy has the other tab's part too", () => posted[0]?.world?.seed === "77" && posted[0].name === "Wolves", () => js(posted[0]));
}

/* ------------------------------------------------------------------ 2. the village building rules */
{
  const VKEY = "polio.village.spawn.v1", rules = () => JSON.parse(disk.get(VKEY));
  const [a, b] = await two("features/creatures/villageRules.ts", { [VKEY]: { barn: { tier: "off", rate: 0, maxCount: 1 } } });
  const of = (t, id) => t.m.rulesFrom(t.m.useVillageRules.getState().kept).find((r) => r.id === id);
  check("a kept rule is read", () => of(a, "barn").tier === "off" && of(a, "well").rate === 65);
  a.run((m) => m.changeRule("cottage", { rate: 20 }));
  const writes = b.writes;
  check("another tab's rule is taken in and nothing is written back", () => of(b, "cottage").rate === 20 && b.writes === writes);
  b.run((m) => m.changeRule("well", { tier: "off" }));
  check("rules changed in two tabs both stay", () => rules().cottage.rate === 20 && rules().well.tier === "off" && rules().well.rate === 0 && rules().barn.tier === "off", () => js(rules()));
  check("a building J never touched is not saved", () => js(Object.keys(rules()).sort()) === js(["barn", "cottage", "well"]), () => js(rules()));
  full = "b"; b.run((m) => m.changeRule("bakery", { rate: 5 }));
  a.run((m) => m.changeRule("cottage", { rate: 30 })); full = false;
  b.run((m) => m.changeRule("watchtower", { rate: 500 }));
  check("a full browser loses no rule, and the limits hold", () => rules().bakery.rate === 5 && rules().cottage.rate === 30 && rules().watchtower.rate === 100, () => js(rules()));
  disk.set(VKEY, "nope"); b.run((m) => m.changeRule("well", { tier: "common" }));
  check("a broken stored value loses nothing", () => rules().bakery.rate === 5 && rules().well.tier === "common", () => js(rules()));
}

/* ------------------------------------------------------------------ 3. the size chart's 3D picture */
{
  /* A stand-in canvas and WebGL: every call answers something, enough for three.js to start and draw an empty scene. */
  const on = {}, frames = [];
  const gl = new Proxy({}, { get: (_t, k) => {
    if (typeof k !== "string") return undefined;
    if (/^[A-Z0-9_]+$/.test(k)) return k;
    return (...x) => k === "getParameter" ? (/VERSION/.test(x[0]) ? "WebGL 2.0" : /BOX|VIEWPORT/.test(x[0]) ? [0, 0, 1, 1] : 16)
      : k === "getContextAttributes" ? {} : k === "getExtension" ? null : k === "getShaderPrecisionFormat" ? { precision: 23, rangeMin: 1, rangeMax: 1 }
      : k === "isContextLost" ? false : /^create/.test(k) ? {} : k === "getSupportedExtensions" ? [] : undefined;
  } });
  const canvas = { width: 1, height: 1, style: {}, isConnected: true, getContext: () => gl, setAttribute() {},
    addEventListener: (t, fn) => { (on[t] ??= []).push(fn); }, removeEventListener: (t, fn) => { on[t] = (on[t] ?? []).filter((x) => x !== fn); } };
  const say = (t) => { for (const fn of [...(on[t] ?? [])]) fn({ preventDefault() {} }); };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);
  globalThis.cancelAnimationFrame = () => {};
  const run = () => { for (const fn of frames.splice(0)) fn(0); };
  const log = console.log; console.log = (...x) => { if (!/^THREE/.test(String(x[0]))) log(...x); };
  const { Lineup } = await import("../src/features/sizechart/lineup.ts");
  const l = new Lineup(canvas);
  l.draw(); run();
  const drawn = l.frames;
  say("webglcontextlost"); say("webglcontextrestored"); run();
  check("the size chart draws once more when its picture is given back", () => drawn === 1 && l.frames === 2, () => `${drawn} then ${l.frames}`);
  l.dispose();
  check("and lets go of its canvas when closed", () => !(on.webglcontextlost ?? []).length && !(on.webglcontextrestored ?? []).length, () => js(Object.fromEntries(Object.entries(on).map(([k, v]) => [k, v.length]))));
}

console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
