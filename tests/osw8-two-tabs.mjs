/**
 * What J saved in one tab stays when the Builder is open in another and changes something there. Each store is the real one,
 * twice, on one stand-in browser store: the other tab saves, this tab hears the storage event a browser sends, this tab
 * makes one small change, and both are kept.
 *   1. settings   2. sounds   3. pasted pictures   4. papers   5. posts to X   6. concepts, variations, systems, the shelf
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw8-two-tabs.mjs
 *
 * Covers: src/core/otherTabs.ts, src/core/settings/store.ts, src/features/sound/store.ts,
 * src/features/pasteup/store.ts, src/features/folio/edits.ts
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

/* ------------------------------------------------------------------ 3. pasted pictures */
{
  /* The pictures' own store (IndexedDB), as much of it as the paste-up uses, and the object URLs it makes. */
  const shelf = new Map(), live = new Set();
  let urls = 0, hold = null;
  globalThis.indexedDB = { open: () => {
    const r = {};
    r.result = { objectStoreNames: { contains: () => true }, close() {}, transaction: () => {
      const t = {};
      const does = (f) => { const q = {}; void (async () => { await null; if (hold) await hold; q.result = f(); t.oncomplete?.(); })(); return q; };
      t.objectStore = () => ({ put: (v, k) => does(() => { shelf.set(k, v); return k; }), get: (k) => does(() => shelf.get(k)), delete: (k) => does(() => { shelf.delete(k); }) });
      return t;
    } };
    queueMicrotask(() => r.onsuccess());
    return r;
  } };
  const realMake = URL.createObjectURL, realDrop = URL.revokeObjectURL;
  URL.createObjectURL = () => { const u = `blob:${++urls}`; live.add(u); return u; };
  URL.revokeObjectURL = (u) => { live.delete(u); };
  const rest = () => new Promise((ok) => setTimeout(ok, 15));

  const [a, b] = await two("features/pasteup/store.ts");
  const KEY = "builder.pasteup.board";
  const S = (t) => t.m.usePasteup.getState();
  const L = (id, x = 0, z = 1) => ({ id, x, y: 0, w: 10, h: 10, nw: 10, nh: 10, type: "image/png", opacity: 1, z });
  const ids = (t) => S(t).layers.map((l) => l.id).join();
  const onDisk = () => JSON.parse(disk.get(KEY));
  /** A paste, without the browser's picture reader: the bytes, then the layer, as addPicture does. */
  const paste = (t, l) => t.wait(async (m) => { await m.putBlob(l.id, new Blob([l.id])); m.usePasteup.setState((s) => ({ layers: [...s.layers, l], urls: { ...s.urls, [l.id]: URL.createObjectURL() } })); m.keepLayers(); });

  await paste(a, L("early"));
  check("3 a tab that has not loaded its board takes nothing in", ids(b) === "");
  await a.wait((m) => m.loadBoard("board")); await b.wait((m) => m.loadBoard("board"));
  check("3 its load brings the pictures", ids(b) === "early" && !!S(b).urls.early, ids(b));
  const w = b.writes;
  await paste(a, L("second", 5, 2)); await rest();
  check("3 a picture pasted in the other tab shows here, with its bytes, unwritten", ids(b) === "early,second" && !!S(b).urls.second && b.writes === w, `${ids(b)}, ${js(S(b).urls)}`);
  b.run((m) => m.updateLayer("early", { x: 40 }));
  check("3 moving the first here keeps the second", onDisk().map((l) => `${l.id}@${l.x}`).join() === "early@40,second@5", js(onDisk()));
  check("3 and the move shows in the other tab", S(a).layers.find((l) => l.id === "early").x === 40);

  b.run((m) => { m.updateLayer("early", { x: 77 }, false); m.select("second"); });
  a.run((m) => m.updateLayer("second", { x: 9 }));
  check("3 a drag in progress is not disturbed; the other picture moves", S(b).layers.map((l) => l.x).join() === "77,9" && S(b).selected === "second", js(S(b).layers));
  b.run((m) => m.keepLayers());
  check("3 and lands where it was let go", onDisk().map((l) => l.x).join() === "77,9" && S(a).layers[0].x === 77, js(onDisk()));
  a.run((m) => m.updateLayer("early", { x: 78 }));
  check("3 once let go it follows the other tab again", S(b).layers[0].x === 78);

  const gone = S(b).urls.second;
  a.run((m) => m.removeLayer("second")); await rest();
  check("3 one deleted in the other tab goes here, with its object URL and the selection", ids(b) === "early" && !live.has(gone) && !S(b).urls.second && S(b).selected === null, ids(b));

  full = "b";
  await paste(b, L("mine", 1, 3));
  full = false;
  a.run((m) => m.updateLayer("early", { x: 1 }));
  check("3 a picture this tab could not save stays on its screen", ids(b) === "early,mine" && !!S(b).urls.mine, ids(b));
  b.run((m) => m.keepLayers());
  check("3 and is saved once there is room", onDisk().map((l) => l.id).join() === "early,mine", js(onDisk()));

  const was = js(S(b).layers), w2 = b.writes;
  for (const text of [null, "[{", "null", '{"a":1}']) save(b, KEY, text);
  check("3 a removed or broken list changes nothing", js(S(b).layers) === was && b.writes === w2);
  save(b, KEY, js([null, 7, { x: 3 }, L("early", 2)]));
  check("3 rows that are not pictures are left out", ids(b) === "early" && S(b).layers[0].x === 2, ids(b));
  save(b, "builder.pasteup.site-2", js([L("other")]));
  check("3 another board's list is not taken in", ids(b) === "early");

  /* A load under way, its pictures still being read, when the other tab pastes. */
  save(b, KEY, js([]));
  shelf.set("one", new Blob(["1"])); shelf.set("two", new Blob(["2"]));
  disk.set("builder.pasteup.site-2", js([L("one")]));
  let go; hold = new Promise((ok) => { go = ok; });
  const loading = b.wait((m) => m.loadBoard("site-2"));
  await rest();
  save(b, "builder.pasteup.site-2", js([L("one"), L("two", 3, 2)]));
  save(b, KEY, js([]));
  const during = ids(b);
  go(); hold = null; await loading; await rest();
  check("3 a load under way is finished, and the new picture is shown beside its own", during === "one,two" && ids(b) === "one,two" && !!S(b).urls.one && !!S(b).urls.two, `${during}; ${js(S(b).urls)}`);

  /* The bytes of a new picture arrive after this tab went to another board. */
  shelf.set("late", new Blob(["3"]));
  hold = new Promise((ok) => { go = ok; });
  save(b, "builder.pasteup.site-2", js([L("one"), L("two", 3, 2), L("late", 4, 3)]));
  b.run((m) => m.usePasteup.setState({ board: "site-3", layers: [], urls: {} }));
  const made = urls;
  go(); hold = null; await rest();
  check("3 bytes that arrive for a board no longer open make nothing", urls === made && js(S(b).urls) === "{}", js(S(b).urls));
  URL.createObjectURL = realMake; URL.revokeObjectURL = realDrop;
}

/* ------------------------------------------------------------------ 4. papers */
{
  const E = await import("../src/features/folio/edits.ts");
  disk.clear(); tabs = []; full = false;
  const a = newTab("a"), b = newTab("b"), sa = () => a.window.localStorage, sb = () => b.window.localStorage;
  const KEY = E.editsKey("p1");
  check("4 the key is the one his edits are under already", KEY === "folio:p1" && E.editsKey("") === "folio:sample");
  for (const text of ["null", "[]", '["x"]', "7", '"words"', "{", ""]) check(`4 ${text || "empty text"} reads as no edits`, js(E.editsIn(text)) === "{}", js(E.editsIn(text)));
  check("4 nothing kept reads as no edits", js(E.editsIn(null)) === "{}");
  check("4 an edit that is not text is left out, the others stay", js(E.editsIn('{"b1":"new","b2":7,"b3":null}')) === '{"b1":"new"}');
  let mineB = E.readEdits(sb, KEY);
  E.editBlock(sa, KEY, {}, "b1", "from a");
  mineB = E.editBlock(sb, KEY, mineB.unsaved, "b2", "from b");
  check("4 edits of two blocks in two tabs are both kept", disk.get(KEY) === js({ b1: "from a", b2: "from b" }) && mineB.edits.b1 === "from a" && js(mineB.unsaved) === "{}", disk.get(KEY));
  full = "b";
  mineB = E.editBlock(sb, KEY, mineB.unsaved, "b3", "no room");
  check("4 an edit a full browser refused shows, and is told apart from a saved one", mineB.edits.b3 === "no room" && mineB.unsaved.b3 === "no room" && !disk.get(KEY).includes("no room"), js(mineB));
  E.editBlock(sa, KEY, {}, "b1", "again");
  mineB = E.readEdits(sb, KEY, mineB.unsaved);
  check("4 it stays when the other tab saves", mineB.edits.b3 === "no room" && mineB.edits.b1 === "again", js(mineB));
  full = false;
  mineB = E.editBlock(sb, KEY, mineB.unsaved, "b2", "later");
  check("4 and is saved with the next edit there is room for", js(JSON.parse(disk.get(KEY))) === js({ b1: "again", b2: "later", b3: "no room" }) && js(mineB.unsaved) === "{}", disk.get(KEY));
  const shut = () => { throw new Error("shut"); };
  check("4 storage that is shut crashes nothing", js(E.readEdits(shut, KEY).edits) === "{}" && E.editBlock(shut, KEY, {}, "b1", "x").unsaved.b1 === "x");
  check("4 a reset takes the key away", js(E.clearEdits(sb, KEY)) === js({ edits: {}, unsaved: {} }) && !disk.has(KEY));
  const { hearOtherTabs } = await import("../src/core/otherTabs.ts");
  let heard = 0;
  const off = b.run(() => hearOtherTabs(KEY, () => { heard++; }));
  E.editBlock(sa, KEY, {}, "b1", "x"); E.editBlock(sa, "folio:p2", {}, "b1", "x"); E.clearEdits(sa, KEY);
  b.run(off); E.editBlock(sa, KEY, {}, "b1", "y");
  check("4 a paper hears its own key, its reset too, and stops when it closes", heard === 2 && b.heard.length === 0, String(heard));
}

/*NEXT*/
console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
