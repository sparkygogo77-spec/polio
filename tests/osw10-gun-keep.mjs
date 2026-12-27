/**
 * What J set on his guns and in Mod Hub in one tab stays when another tab changes something else, and a browser too full to
 * save loses nothing. Each store is the real one, twice, on one stand-in browser store; each tab hears the other's saves.
 *   1. a gun's fire settings   2. Mod Hub's settings   3. where the hand holds a gun   4. scrapped and asked-for camos
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw10-gun-keep.mjs
 *
 * Covers: src/features/play/ballistics.ts, src/features/play/modHubPresets.ts, src/features/models/held/place.ts,
 * src/features/models/anvil/camoScrap.ts, src/features/models/anvil/AnvilUi.tsx
 */
import { isDeepStrictEqual } from "node:util";

let bad = 0;
const js = (v) => JSON.stringify(v);
/* A check that throws is a failed check, so each one is seen on older code too. */
const check = (name, test, extra = () => "") => {
  let ok = false, why = "";
  try { ok = test(); why = ok === true ? "" : String(extra()); } catch (e) { why = `threw: ${e.message}`; }
  if (ok !== true) bad++;
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true ? "" : ` (${why.slice(0, 400)})`}`);
};
globalThis.fetch = async (url) => { throw new Error(`no network in this test: ${url}`); };

const disk = new Map();
/* late: the other tabs are not told yet. */
let tabs = [], full = false, late = false, waiting = [];
const tell = (tab, key, was) => tab.run(() => { for (const fn of [...tab.heard]) fn({ key, oldValue: was, newValue: disk.get(key) ?? null }); });
const changed = (from, key, was) => {
  if (was === (disk.get(key) ?? null)) return;
  for (const t of tabs) if (t !== from) { if (late) waiting.push([t, key, was]); else tell(t, key, was); }
};
const catchUp = () => { late = false; const list = waiting; waiting = []; for (const w of list) tell(...w); };
function newTab(name) {
  const tab = { name, heard: [], writes: 0, reads: 0 };
  const put = (k, v) => { const was = disk.get(k) ?? null; if (v === null) disk.delete(k); else disk.set(k, String(v)); changed(tab, k, was); };
  tab.window = {
    addEventListener: (type, fn) => { if (type === "storage") tab.heard.push(fn); },
    removeEventListener: (type, fn) => { tab.heard = tab.heard.filter((f) => f !== fn); },
    localStorage: {
      getItem: (k) => { tab.reads++; return disk.get(k) ?? null; },
      setItem: (k, v) => { if (full) throw new Error("full"); tab.writes++; put(k, v); },
      removeItem: (k) => { tab.writes++; put(k, null); },
    },
  };
  tab.run = (f) => { const was = globalThis.window; globalThis.window = tab.window; try { return f(tab.m); } finally { globalThis.window = was; } };
  tabs.push(tab);
  return tab;
}
Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => globalThis.window?.localStorage });
/** Tabs with their own copy of a module, on a browser that holds `had` already (text is put as it is). */
let round = 0;
async function open(path, had = {}, names = ["a", "b"]) {
  disk.clear(); tabs = []; full = false; late = false; waiting = []; round++;
  for (const [k, v] of Object.entries(had)) disk.set(k, typeof v === "string" ? v : js(v));
  const out = [];
  for (const name of names) {
    const tab = newTab(name), was = globalThis.window;
    globalThis.window = tab.window;
    try { tab.m = await import(new URL(`../src/${path}?tab=${name}${round}`, import.meta.url).href); } finally { globalThis.window = was; }
    out.push(tab);
  }
  return out;
}
const onDisk = (key) => JSON.parse(disk.get(key));

/* ------------------------------------------------------------------ 1. a gun's fire settings */
{
  const ID = "/models/x.glb", NAME = "1911", KEY = "polio.ballistics.v1." + ID, FILE = "features/play/ballistics.ts";
  const S = (t) => t.m.useBallistics.getState();
  const gun = (t) => S(t).guns[ID];
  const set = (t, patch) => t.run(() => S(t).update(ID, NAME, patch));
  const load = (...ts) => { for (const t of ts) t.run(() => S(t).load(ID, NAME)); };

  let [a, b] = await open(FILE);
  load(a, b);
  set(a, { rpm: 700 });
  check("gun: the other tab hears the new fire rate", () => gun(b).rpm === 700, () => gun(b).rpm);
  check("gun: hearing it writes nothing back", () => b.writes === 0);
  set(b, { kickScale: 2 });
  check("gun: fire rate from one tab stays when the other changes recoil", () => onDisk(KEY).rpm === 700 && onDisk(KEY).kickScale === 2, () => disk.get(KEY));
  check("gun: both tabs fire with both", () => [a, b].every((t) => gun(t).rpm === 700 && gun(t).kickScale === 2));
  late = true; set(a, { power: 3 }); set(b, { gapMs: 90 }); catchUp();
  check("gun: also before the other tab's message is here", () => onDisk(KEY).power === 3 && onDisk(KEY).gapMs === 90 && gun(a).gapMs === 90 && gun(b).power === 3, () => disk.get(KEY));
  a.reads = 0; set(a, { rpm: 710 });
  check("gun: a slider step reads the browser at most once", () => a.reads <= 1, () => a.reads);

  [a, b] = await open(FILE);
  load(a, b);
  b.run(() => S(b).override(ID, NAME, { rpm: 300, mode: "Auto" }));
  set(a, { rpm: 700, power: 3 });
  check("gun: a preset stays over what the other tab saved", () => gun(b).rpm === 300 && gun(b).mode === "Auto" && gun(b).power === 3, () => js(gun(b)));
  set(b, { kickScale: 2 });
  check("gun: a preset's numbers are never saved as his", () => onDisk(KEY).rpm === 700 && onDisk(KEY).mode === "Semi" && onDisk(KEY).kickScale === 2, () => disk.get(KEY));
  b.run(() => S(b).clearOverrides());
  check("gun: leaving the preset gives back his newest own numbers", () => gun(b).rpm === 700 && gun(b).mode === "Semi" && gun(b).kickScale === 2, () => js(gun(b)));

  /* The B23R's burst is put in the store by the gun itself, not by J (gun.ts). */
  [a, b] = await open(FILE);
  load(a, b);
  for (const t of [a, b]) t.m.useBallistics.setState((s) => ({ guns: { ...s.guns, [ID]: { ...s.guns[ID], mode: "Burst" } } }));
  set(a, { mode: "Semi" }); set(b, { power: 2 });
  check("gun: a mode the gun came with does not undo the one J chose in the other tab", () => onDisk(KEY).mode === "Semi" && gun(b).mode === "Semi", () => disk.get(KEY));

  [a, b] = await open(FILE);
  load(a, b);
  full = true; set(a, { rpm: 700 }); full = false;
  set(b, { power: 3 });
  check("gun: what a full browser refused stays in its tab", () => gun(a).rpm === 700 && gun(a).power === 3, () => js(gun(a)));
  set(a, { kickScale: 2 });
  check("gun: and goes with the next save", () => onDisk(KEY).rpm === 700 && onDisk(KEY).power === 3 && onDisk(KEY).kickScale === 2, () => disk.get(KEY));
  set(b, { rpm: 500 }); set(a, { gapMs: 90 });
  check("gun: once saved it is not put back over a newer change", () => onDisk(KEY).rpm === 500, () => disk.get(KEY));

  for (const [what, text] of [["broken", "{"], ["missing", null], ["not a record", "[1]"]]) {
    if (text === null) disk.delete(KEY); else disk.set(KEY, text);
    tell(a, KEY, null);
    check(`gun: a ${what} stored value changes nothing`, () => gun(a).rpm === 500 && gun(a).power === 3, () => js(gun(a)));
  }
  set(a, { bulletMm: 10 });
  check("gun: and the next save keeps this tab's numbers", () => onDisk(KEY).rpm === 500 && onDisk(KEY).bulletMm === 10, () => disk.get(KEY));
  tell(a, "polio.ballistics.v1.never-loaded", null); tell(a, null, null);
  check("gun: a gun this tab never loaded is left alone", () => Object.keys(S(a).guns).length === 1);
}

/* ------------------------------------------------------------------ 2. Mod Hub's settings */
{
  const KEY = "polio.modhub.v1", FILE = "features/play/modHubPresets.ts";
  const S = (t) => t.m.useModHub.getState();
  const patch = (t, p) => t.run(() => S(t).patchConfig(p));

  let [a, b] = await open(FILE);
  const live = js(S(b).config);
  patch(a, { lighting: { hour: 20 } });
  check("hub: the other tab's live world does not change", () => js(S(b).config) === live);
  patch(b, { mobs: { zombieStartRound: 7 } });
  check("hub: the hour from one tab stays when the other changes the mobs", () => onDisk(KEY).lighting.hour === 20 && onDisk(KEY).mobs.zombieStartRound === 7, () => disk.get(KEY));
  check("hub: nor when it saves", () => S(b).config.lighting.hour !== 20 && S(b).config.mobs.zombieStartRound === 7);
  patch(a, { mobs: { boss: { scale: 3 } } }); patch(b, { mobs: { boss: { wingman: true } }, lighting: { fogDensity: 0.05 } });
  check("hub: down to the single number", () => { const c = onDisk(KEY); return c.mobs.boss.scale === 3 && c.mobs.boss.wingman === true && c.lighting.hour === 20 && c.lighting.fogDensity === 0.05; }, () => disk.get(KEY));
  a.reads = 0; patch(a, { lighting: { hour: 21 } });
  check("hub: a slider step reads the browser once", () => a.reads === 1, () => a.reads);

  const moon = b.m.MOD_HUB_PRESETS.moon_crater_low_g.config;
  b.run(() => S(b).recordApplied("moon_crater_low_g", moon, ""));
  check("hub: a launched preset is stored whole", () => isDeepStrictEqual(onDisk(KEY), JSON.parse(js({ ...moon, activePresetId: "moon_crater_low_g" }))), () => disk.get(KEY));
  a.run(() => S(a).resetStore());
  check("hub: a reset clears what is stored", () => !disk.has(KEY));
  patch(b, { lighting: { hour: 5 } });
  check("hub: and stays a reset when the other tab changes one thing", () => isDeepStrictEqual(onDisk(KEY), JSON.parse(js(b.m.createModHubConfig({ lighting: { hour: 5 } })))), () => disk.get(KEY));

  [a, b] = await open(FILE);
  full = true; patch(a, { lighting: { hour: 20 } }); patch(a, { combat: { rpm: 700 } }); full = false;
  patch(b, { lighting: { fogDensity: 0.05 }, combat: { kickScale: 2 } });
  patch(a, { gravity: { jumpSpeed: 9 } });
  check("hub: what a full browser refused goes with the next save, over the other tab's", () => { const c = onDisk(KEY); return c.lighting.hour === 20 && c.combat.rpm === 700 && c.gravity.jumpSpeed === 9 && c.lighting.fogDensity === 0.05 && c.combat.kickScale === 2; }, () => disk.get(KEY));
  patch(b, { lighting: { hour: 3 } }); patch(a, { gravity: { jumpSpeed: 8 } });
  check("hub: once saved it is not put back over a newer change", () => onDisk(KEY).lighting.hour === 3);
  full = true; a.run(() => S(a).recordApplied("moon_crater_low_g", moon, "")); patch(a, { lighting: { hour: 6 } }); full = false;
  patch(a, { combat: { rpm: 650 } });
  check("hub: a launch a full browser refused is stored whole with the next save", () => isDeepStrictEqual(onDisk(KEY), JSON.parse(js(S(a).config))), () => disk.get(KEY));

  disk.set(KEY, "{"); patch(a, { lighting: { hour: 7 } });
  check("hub: over a broken stored value this tab's settings are saved", () => isDeepStrictEqual(onDisk(KEY), JSON.parse(js(S(a).config))), () => disk.get(KEY));

  /* One tab: what is stored is what is live, after every preset and after each kind of change. */
  const changes = [{ lighting: { hour: 20 } }, { physics: { gravityScale: 0.5 } }, { gravity: { gravityScale: 0.4 } }, { combat: { destructionPreset: "tactical" } },
    { combat: { sndMap: "hijacked", sndRules: { lockIn: true } } }, { terrain: { enclosure: null } }, { mobs: { nightEggs: [] } }, { loadout: { primarySlot: 1 } }, { pixelGore: { decayMinutes: 2 } }];
  [a] = await open(FILE, {}, ["a"]);
  const off = [];
  for (const id of a.m.MOD_HUB_PRESET_IDS) {
    a.run(() => S(a).recordApplied(id, a.m.MOD_HUB_PRESETS[id].config, ""));
    for (const p of changes) { patch(a, p); if (!isDeepStrictEqual(onDisk(KEY), JSON.parse(js(S(a).config)))) off.push(`${id} ${js(p)}`); }
  }
  check("hub: with one tab, the stored config is the live one as before", () => off.length === 0, () => off.join("; "));
}

/* ------------------------------------------------------------------ 3. where the hand holds a gun */
{
  const FILE = "features/models/held/place.ts", REST = "polio.hip.pose.v1";
  const pose = (t, mode) => t.run((m) => ({ ...m.poseFor(mode) }));
  /* As PoseControls does: the whole pose this tab shows, with one number moved. */
  const move = (t, mode, p) => t.run((m) => m.setPose(mode, { ...m.poseFor(mode), ...p }));
  let a, b;
  for (const mode of ["rest", "walk", "fly", "ads"]) {
    const key = mode === "rest" ? REST : `${REST}.${mode}`;
    [a, b] = await open(FILE);
    pose(a, mode); pose(b, mode);
    move(a, mode, { out: 9 }); move(b, mode, { down: 9 });
    check(`hand ${mode}: out from one tab stays when the other moves it down`, () => onDisk(key).out === 9 && onDisk(key).down === 9, () => disk.get(key));
    check(`hand ${mode}: the tab that saved holds it there too`, () => pose(b, mode).out === 9 && pose(b, mode).down === 9);
    check(`hand ${mode}: only its own key is written`, () => disk.size === 1, () => [...disk.keys()].join());

    full = true; move(a, mode, { yaw: 4 }); full = false;
    check(`hand ${mode}: what a full browser refused stays in its tab`, () => pose(a, mode).yaw === 4);
    move(b, mode, { roll: 6 }); move(a, mode, { pitch: 5 });
    check(`hand ${mode}: and goes with the next save, over the other tab's`, () => { const p = onDisk(key); return p.yaw === 4 && p.roll === 6 && p.pitch === 5 && p.out === 9 && p.down === 9; }, () => disk.get(key));
    move(b, mode, { yaw: 1 }); move(a, mode, { size: 2 });
    check(`hand ${mode}: once saved it is not put back over a newer change`, () => onDisk(key).yaw === 1, () => disk.get(key));

    disk.set(key, "{"); const was = pose(a, mode); move(a, mode, { size: 3 });
    check(`hand ${mode}: over a broken stored value this tab's pose is saved`, () => isDeepStrictEqual(onDisk(key), { ...was, size: 3 }), () => disk.get(key));

    move(b, mode, { out: 7 }); b.run((m) => m.setPose(mode));
    const own = mode === "ads" ? b.m.defaultAds : b.m.defaultHip;
    check(`hand ${mode}: reset stays a reset`, () => isDeepStrictEqual(pose(b, mode), own) && (mode === "rest" ? isDeepStrictEqual(onDisk(key), own) : !disk.has(key)), () => disk.get(key));
    move(a, mode, { down: 1 });
    check(`hand ${mode}: also when the other tab moves one number after it`, () => isDeepStrictEqual(onDisk(key), { ...own, down: 1 }), () => disk.get(key));
  }
  [a] = await open(FILE, { [`${REST}.fly`]: { out: 8 } }, ["a"]);
  check("hand: a stored pose is read", () => pose(a, "fly").out === 8);
  for (const mode of ["rest", "walk", "fly", "ads"]) pose(a, mode);
  a.reads = 0;
  for (let i = 0; i < 60; i++) for (const mode of ["rest", "walk", "fly", "ads"]) pose(a, mode);
  check("hand: a frame never reads the browser", () => a.reads === 0, () => a.reads);
  move(a, "rest", { out: 5 });
  check("hand: walking still follows rest until it has its own", () => pose(a, "walk").out === 5 && a.writes === 1);
}

/* ------------------------------------------------------------------ 4. scrapped and asked-for camos */
{
  const KEY = "anvil.camo:/models/x.glb", FILE = "features/models/anvil/camoScrap.ts";
  const show = (t) => t.run((m) => (t.camos = m.keptCamos(KEY)));
  const press = (t, ...p) => t.run(() => t.camos.press(...p));
  let a, b;
  const start = async (had) => { [a, b] = await open(FILE, had); try { show(a); show(b); } catch { /* older code: each check says so */ } };

  await start({ [KEY]: { scrapped: ["Desert"], pending: [] } });
  check("camo: opening the panel writes nothing", () => a.camos.now().scrapped[0] === "Desert" && a.writes + b.writes === 0);
  check("camo: what one tab scraps stays when the other asks for a new one", () => { press(a, "scrap", "Woodland"); press(b, "request", "a red one"); return isDeepStrictEqual(onDisk(KEY), { scrapped: ["Desert", "Woodland"], pending: ["a red one"] }); }, () => disk.get(KEY));
  check("camo: what one tab brings back stays back", () => { press(a, "restore", "Desert"); press(b, "sent", "a red one"); return isDeepStrictEqual(onDisk(KEY), { scrapped: ["Woodland"], pending: [] }) && isDeepStrictEqual(b.camos.now(), onDisk(KEY)); }, () => disk.get(KEY));
  check("camo: Original can never be scrapped", () => { const n = a.writes; press(a, "scrap", "Original"); return !disk.get(KEY).includes("Original") && a.writes === n; }, () => disk.get(KEY));
  check("camo: a press that changes nothing writes nothing", () => { const n = b.writes; press(b, "scrap", "Woodland"); return b.writes === n; });
  check("camo: what a full browser refused stays in its tab", () => { full = true; press(a, "scrap", "Arctic"); full = false; return a.camos.now().scrapped.includes("Arctic") && !disk.get(KEY).includes("Arctic"); });
  check("camo: and goes with the next press, over the other tab's", () => { press(b, "scrap", "Tiger"); press(a, "request", "blue"); return isDeepStrictEqual(onDisk(KEY), { scrapped: ["Woodland", "Tiger", "Arctic"], pending: ["blue"] }); }, () => disk.get(KEY));
  check("camo: once saved it is not scrapped again", () => { press(b, "restore", "Arctic"); press(a, "sent", "blue"); return !onDisk(KEY).scrapped.includes("Arctic"); }, () => disk.get(KEY));
  check("camo: over a broken stored value this tab's list is saved", () => { disk.set(KEY, "{"); press(a, "scrap", "Desert"); return isDeepStrictEqual(onDisk(KEY), { scrapped: ["Woodland", "Tiger", "Desert"], pending: [] }); }, () => disk.get(KEY));
  await start({ [KEY]: "{" });
  check("camo: a broken stored value opens empty and is left as it is", () => a.camos.now().scrapped.length === 0 && disk.get(KEY) === "{" && a.writes === 0);
}

/* ---- end ---- */
console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);
