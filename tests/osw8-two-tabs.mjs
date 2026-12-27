/**
 * What J saved in one tab stays when the Builder is open in another and changes something there. Each store is the real one,
 * twice, on one stand-in browser store: the other tab saves, this tab hears the storage event a browser sends, this tab
 * makes one small change, and both are kept.
 *   1. settings   2. sounds   3. pasted pictures   4. papers   5. posts to X   6. concepts, variations, systems, the shelf
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw8-two-tabs.mjs
 *
 * Covers: src/core/otherTabs.ts, src/core/settings/store.ts, src/features/sound/store.ts
 */
let bad = 0;
const check = (name, ok, extra = "") => { if (ok !== true) bad++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true ? "" : ` (${extra})`}`); };
const js = (v) => JSON.stringify(v);

/* One browser store, and tabs on it. Nothing here reaches a network. */
globalThis.fetch = async (url) => { throw new Error(`no network in this test: ${url}`); };
const disk = new Map();
let tabs = [], full = false;
const tell = (tab, key, was) => tab.run(() => { for (const fn of [...tab.heard]) fn({ key, oldValue: was, newValue: disk.get(key) ?? null }); });
const changed = (from, key, was) => { if (was !== (disk.get(key) ?? null)) for (const t of tabs) if (t !== from) tell(t, key, was); };
function newTab(name) {
  const tab = { name, heard: [], writes: 0 };
  const put = (k, v) => { const was = disk.get(k) ?? null; if (v === null) disk.delete(k); else disk.set(k, String(v)); changed(tab, k, was); };
  tab.window = {
    addEventListener: (type, fn) => { if (type === "storage") tab.heard.push(fn); },
    removeEventListener: (type, fn) => { tab.heard = tab.heard.filter((f) => f !== fn); },
    localStorage: {
      getItem: (k) => disk.get(k) ?? null,
      setItem: (k, v) => { if (full === true || full === name) throw new Error("full"); tab.writes++; put(k, v); },
      removeItem: (k) => { tab.writes++; put(k, null); },
    },
  };
  const as = (f, done) => { const was = globalThis.window; globalThis.window = tab.window; let r; try { r = f(); } catch (e) { globalThis.window = was; throw e; } if (!done) globalThis.window = was; return done ? r.finally(() => { globalThis.window = was; }) : r; };
  tab.run = (f) => as(() => f(tab.m));
  tab.wait = (f) => as(() => f(tab.m), true);
  tabs.push(tab);
  return tab;
}
Object.defineProperty(globalThis, "localStorage", { configurable: true, get: () => globalThis.window?.localStorage });
/** Two tabs with their own copy of a module. */
async function two(path) {
  disk.clear(); tabs = []; full = false;
  const out = [];
  for (const name of ["a", "b"]) {
    const tab = newTab(name);
    await tab.wait(async () => { tab.m = await import(new URL(`../src/${path}?tab=${name}`, import.meta.url).href); });
    out.push(tab);
  }
  return out;
}
/** The other tab's save, by hand: any text, and the event. */
const save = (tab, key, text) => { const was = disk.get(key) ?? null; if (text === null) disk.delete(key); else disk.set(key, text); tell(tab, key, was); };
const kept = (key) => JSON.parse(disk.get(key)).state;

/* ------------------------------------------------------------------ 1. settings */
{
  const KEY = "builder.settings";
  const [a, b] = await two("core/settings/store.ts");
  const S = (t) => t.m.useSettings.getState();
  a.run((m) => m.setSetting("early", 1));
  const early = js(S(b).values);
  for (const t of [a, b]) t.run((m) => { void m.useSettings.persist.rehydrate(); S(t).markHydrated(); });
  check("1 before a tab has read its settings it takes nothing in; its first read brings them", early === "{}" && S(b).values.early === 1, `${early}, ${js(S(b).values)}`);
  const heard = [];
  b.run((m) => m.onSettingChange((id, value, prev) => heard.push([id, value, prev])));
  const w = b.writes;
  a.run((m) => m.setSetting("a", 1));
  check("1 a setting changed in the other tab shows here, and nothing is written back", S(b).values.a === 1 && b.writes === w, `${js(S(b).values)}, ${b.writes - w} written`);
  b.run((m) => m.setSetting("b", 2));
  check("1 both tabs' settings are kept", js(kept(KEY).values) === js({ early: 1, a: 1, b: 2 }) && S(a).values.b === 2, disk.get(KEY));
  check("1 the listeners heard each change once", js(heard) === js([["a", 1, undefined], ["b", 2, undefined]]), js(heard));
  heard.length = 0;
  a.run((m) => m.setSetting("list", [1, 2]));
  a.run((m) => m.setSetting("a", 3));
  for (let i = 0; i < 20; i++) tell(b, KEY, disk.get(KEY));
  check("1 a list that did not change is not told again", js(heard) === js([["list", [1, 2], undefined], ["a", 3, 1]]), js(heard));
  heard.length = 0;
  a.run(() => S(a).reset("a"));
  check("1 a reset in the other tab arrives", !("a" in S(b).values) && js(heard) === js([["a", undefined, 3]]) && S(b).values.b === 2, `${js(S(b).values)} ${js(heard)}`);
  a.run(() => S(a).setAdvanced(true));
  check("1 so does 'advanced', and 'hydrated' stays true", S(b).advanced === true && S(b).hydrated === true && b.run((m) => m.useSettings.persist.hasHydrated()) === true, js(S(b)));
  heard.length = 0;
  const was = js(S(b).values), before = b.writes;
  for (const [what, text] of [["removed", null], ["cut short", '{"state":{"val'], ["null", "null"], ["a list", "[]"], ["without values", '{"state":{},"version":0}'], ["with a list of values", '{"state":{"values":[1]},"version":0}'], ["of another version", '{"state":{"values":{"z":1}},"version":9}']]) {
    save(b, KEY, text);
    check(`1 settings ${what} change nothing here`, js(S(b).values) === was && !heard.length && b.writes === before && S(b).hydrated === true && b.run((m) => m.useSettings.persist.hasHydrated()), js(S(b).values));
  }
  /* This browser is too full for this tab's change; the other tab's small one fits. */
  b.run((m) => m.setSetting("b", 5));
  full = "b";
  b.run((m) => m.setSetting("held", 7));
  a.run((m) => m.setSetting("c", 4));
  full = false;
  b.run((m) => m.setSetting("d", 6));
  const v = kept(KEY).values;
  check("1 a change this tab could not save yet is not lost to the other tab's save", v.held === 7 && v.c === 4 && v.d === 6, js(v));
}

/* ------------------------------------------------------------------ 2. sounds */
{
  const KEY = "polio.sound-studio.v1";
  const [a, b] = await two("features/sound/store.ts");
  const S = (t) => t.m.useSounds.getState();
  const presets = S(b).sounds.length;
  const id = a.run(() => S(a).add("creeper"));
  check("2 a sound added in the other tab shows here, unwritten", S(b).sounds.some((s) => s.id === id) && b.writes === 0, `${S(b).sounds.length}, ${b.writes} written`);
  b.run(() => S(b).setInModels(false));
  check("2 and stays when this tab flips a switch", kept(KEY).sounds.some((s) => s.id === id) && kept(KEY).inModels === false && S(a).inModels === false, String(kept(KEY).sounds.length));
  const first = S(a).sounds[0].id;
  a.run(() => S(a).patch(first, { name: "Mine" }));
  check("2 a changed sound arrives once, the presets with it", S(b).sounds.filter((s) => s.id === first).map((s) => s.name).join() === "Mine" && S(b).sounds.length === presets + 1, String(S(b).sounds.length));
  const now = js(S(b).sounds), w = b.writes;
  for (const text of [null, '{"state":{"sounds":7},"version":0}', '{"state":{"sounds":[null]},"version":0}', "{"]) save(b, KEY, text);
  check("2 a removed or broken list changes no sound", js(S(b).sounds) === now && b.writes === w);
  save(b, KEY, js({ state: { sounds: [{ id: "x1", name: "X", creature: "c", action: "a", cues: [], layers: [] }] }, version: 0 }));
  check("2 a list from before a preset came still shows every preset", S(b).sounds.length === presets + 1 && S(b).sounds[0].id === "x1", String(S(b).sounds.length));
}

/*NEXT*/
console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
