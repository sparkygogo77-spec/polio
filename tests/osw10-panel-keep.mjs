/**
 * What J sorted, rated or pressed in one tab stays when another tab changes something, and a browser too full to save
 * loses nothing he made. Each store is the real one, twice, on one stand-in browser store; each tab is handed the
 * storage event of the other's save.
 *   1. model folders   2. merge presses   3. reply ratings   4. Done ticks and hidden sets   5. the notes box look
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw10-panel-keep.mjs
 *
 * Covers: src/features/hub/folders/folderStore.ts, src/features/hub/folders/folderRules.ts,
 * src/features/hub/folders/ModelFolders.tsx, src/features/agents/panel/merge.ts,
 * src/features/agents/replies/replyRates.ts, src/features/agents/replies/RateReply.tsx, src/features/hub/modStore.ts,
 * src/features/hub/ModPage.tsx, src/features/agents/coordpanel/noteBox.ts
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

globalThis.fetch = async (url) => { throw new Error(`no network in this test: ${url}`); };
const disk = new Map();
/* full: true, or a tab's name. room: the most characters the store takes, all keys together. late: the other tabs are not told yet. */
let tabs = [], full = false, room = Infinity, late = false, waiting = [];
const tell = (tab, key, was) => tab.run(() => { for (const fn of [...tab.heard]) fn({ key, oldValue: was, newValue: disk.get(key) ?? null }); });
const changed = (from, key, was) => {
  if (was === (disk.get(key) ?? null)) return;
  for (const t of tabs) if (t !== from) { if (late) waiting.push([t, key, was]); else tell(t, key, was); }
};
const catchUp = () => { late = false; const list = waiting; waiting = []; for (const w of list) tell(...w); };
function newTab(name) {
  const tab = { name, heard: [], writes: 0 };
  const put = (k, v) => { const was = disk.get(k) ?? null; if (v === null) disk.delete(k); else disk.set(k, String(v)); changed(tab, k, was); };
  const size = (k, v) => [...disk].reduce((n, [key, text]) => n + (key === k ? 0 : text.length), v.length);
  tab.window = {
    addEventListener: (type, fn) => { if (type === "storage") tab.heard.push(fn); },
    removeEventListener: (type, fn) => { tab.heard = tab.heard.filter((f) => f !== fn); },
    localStorage: {
      getItem: (k) => disk.get(k) ?? null,
      setItem: (k, v) => { if (full === true || full === name || size(k, String(v)) > room) throw new Error("full"); tab.writes++; put(k, v); },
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
/** Two tabs with their own copy of a module (a new pair each time), on a browser that holds `had` already. */
let pair = 0;
async function two(path, had = {}) {
  pair++;
  disk.clear(); tabs = []; full = false; room = Infinity; late = false; waiting = [];
  for (const [k, v] of Object.entries(had)) disk.set(k, js(v));
  const out = [];
  for (const name of ["a", "b"]) {
    const tab = newTab(name);
    await tab.wait(async () => { tab.m = await import(new URL(`../src/${path}?tab=${name}&pair=${pair}`, import.meta.url).href); });
    out.push(tab);
  }
  return out;
}
const onDisk = (key) => JSON.parse(disk.get(key));

/* ------------------------------------------------------------------ 1. model folders */
{
  const R = await import("../src/features/hub/folders/folderRules.ts");
  const PATH = "features/hub/folders/folderStore.ts", KEY = "polio.modelfiles.m";
  const T = [
    { id: "item:red_lantern_p1a", name: "Red Lantern P1a" }, { id: "item:red_lantern_p1b", name: "Red Lantern P1b" },
    { id: "item:blast_drill", name: "Blast Drill" }, { id: "creature:spider", name: "Spider", kind: "Creature" },
  ];
  const dir = (id, parent = null, more = {}) => ({ id, name: id, parent, at: 1, ...more });
  const had = (folders, place = {}, more = {}) => ({ [KEY]: { v: 1, seeded: true, kinds: [], folders, place, ...more } });
  const of = (t) => t.run((m) => m.filesOf("m"));
  const go = (t, f) => t.run((m) => m.changeFiles("m", f));
  const open = async (h) => { const [a, b] = await two(PATH, h); of(a); of(b); return [a, b]; };
  const ids = (t) => of(t).folders.map((f) => f.id).sort().join();
  const up = (files, id) => files.folders.find((f) => f.id === id)?.parent;
  const all = (t, test) => test(of(t)) && test(onDisk(KEY));
  /* Every folder can be reached from the top. */
  const reached = (files) => files.folders.every((f) => { let at = f; for (let i = 0; at && i < 50; i++) { if (at.parent === null) return true; at = files.folders.find((x) => x.id === at.parent); } return false; });

  {
    const [a, b] = await open(had([dir("x")]));
    go(a, (f) => R.makeFolder(f, null, "Mine", "n1"));
    go(b, (f) => R.moveThings(f, [T[2].id], "x"));
    check("1a. a folder made in one tab stays when the other moves a model, and both tabs show both",
      () => all(b, (f) => f.folders.length === 2 && f.place[T[2].id] === "x") && ids(a) === "n1,x" && of(a).place[T[2].id] === "x", () => disk.get(KEY));
    check("1b. taking it in writes nothing back", () => a.writes === 1 && b.writes === 1 && ids(b) === "n1,x", () => `${a.writes}, ${b.writes}`);
  }
  {
    const [a, b] = await open(had([dir("x"), dir("y")]));
    late = true;
    go(a, (f) => R.renameFolder(f, "x", "Renamed"));
    go(b, (f) => R.moveFolder(f, "x", "y"));
    catchUp();
    check("1c. one folder renamed in one tab and moved in the other keeps both", () => all(b, (f) => up(f, "x") === "y" && f.folders.find((d) => d.id === "x").name === "Renamed") && of(a).folders.find((d) => d.id === "x").parent === "y", () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had([dir("top"), dir("mid", "top"), dir("low", "mid"), dir("free")]));
    late = true;
    go(a, (f) => R.deleteFolder(R.deleteFolder(f, "low", T), "mid", T));
    go(b, (f) => R.moveFolder(R.moveThings(f, [T[2].id], "low"), "free", "low"));
    catchUp();
    check("1d. a model and a folder moved into a folder the other tab deleted go up to the nearest one still there",
      () => all(b, (f) => f.place[T[2].id] === "top" && up(f, "free") === "top" && f.folders.length === 2) && of(a).place[T[2].id] === "top" && up(of(a), "free") === "top", () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had([dir("x")]));
    late = true;
    go(a, (f) => R.deleteFolder(f, "x", T));
    go(b, (f) => R.renameFolder(f, "x", "Still?"));
    catchUp();
    check("1e. a folder deleted in one tab does not come back with a rename in the other", () => ids(a) === "" && ids(b) === "" && onDisk(KEY).folders.length === 0, () => disk.get(KEY));
    go(b, (f) => R.makeFolder(f, null, "New", "n1"));
    check("1f. nor with the next save", () => ids(a) === "n1" && ids(b) === "n1" && onDisk(KEY).folders.length === 1, () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had([dir("x"), dir("y"), dir("z", "y")]));
    late = true;
    go(a, (f) => R.moveFolder(f, "x", "z"));
    go(b, (f) => R.moveFolder(f, "y", "x"));
    catchUp();
    check("1g. two moves in two tabs never leave a folder inside itself", () => [of(a), of(b), onDisk(KEY)].every((f) => f.folders.length === 3 && reached(f)) && js(of(a).folders.map((f) => [f.id, f.parent]).sort()) === js(of(b).folders.map((f) => [f.id, f.parent]).sort()), () => disk.get(KEY));
    go(b, (f) => R.makeFolder(f, "z", "In z", "n1"));
    check("1h. and the first of the two stands", () => all(b, (f) => up(f, "x") === "z" && up(f, "y") === null && reached(f)), () => disk.get(KEY));
  }
  {
    const [a, b] = await open({});
    late = true;
    a.run((m) => m.seedFiles("m", T)); b.run((m) => m.seedFiles("m", T));
    catchUp();
    const autos = (f) => f.folders.map((d) => d.auto);
    check("1i. two first visits at once make one Lanterns folder", () => all(a, (f) => new Set(autos(f)).size === autos(f).length && f.seeded && autos(f).includes("kind:lantern")) && ids(a) === ids(b));
    go(a, (f) => R.deleteFolder(f, "auto-lantern", T));
    b.run((m) => m.seedFiles("m", T));
    check("1j. a first-visit folder J deleted never comes back", () => !ids(a).includes("auto-lantern,") && !ids(b).split(",").includes("auto-lantern") && R.thingsUnder(of(b), null, T).length === T.length, () => ids(b));
  }
  {
    /* The same first-visit folder under two ids. */
    const [a, b] = await open(had([dir("p", null, { auto: "kind:lantern", at: 5 })], { [T[0].id]: "p" }));
    late = true;
    go(b, (f) => ({ ...f, folders: [...f.folders, dir("in-q", "q"), dir("q", null, { auto: "kind:lantern", at: 9 })], place: { ...f.place, [T[1].id]: "q" } }));
    go(a, (f) => R.makeFolder(f, null, "Mine", "n1"));
    catchUp();
    check("1k. two folders with the same first-visit value are one, and their models and folders follow",
      () => all(a, (f) => f.folders.filter((d) => d.auto).length === 1 && f.place[T[0].id] === "p" && f.place[T[1].id] === "p" && up(f, "in-q") === "p") && ids(a) === ids(b) && of(b).place[T[1].id] === "p", () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had([dir("x"), dir("y")]));
    full = "a";
    go(a, (f) => R.moveThings(R.deleteFolder(R.makeFolder(f, null, "Kept", "n1"), "y", T), [T[2].id], "n1"));
    go(b, (f) => R.renameFolder(f, "x", "From b"));
    check("1l. a browser too full: what this tab made and deleted stays so while the other saves",
      () => ids(a) === "n1,x" && of(a).place[T[2].id] === "n1" && of(a).folders.some((d) => d.name === "From b"), () => js(of(a)));
    full = false;
    go(a, (f) => R.makeFolder(f, null, "Next", "n2"));
    check("1m. and goes with its next save", () => onDisk(KEY).folders.map((d) => d.id).sort().join() === "n1,n2,x" && onDisk(KEY).place[T[2].id] === "n1" && ids(b) === "n1,n2,x", () => disk.get(KEY));
  }
  {
    /* A first visit that could not be saved, a folder deleted from it, then the other tab's first visit. */
    const [a, b] = await open({});
    full = "a";
    a.run((m) => m.seedFiles("m", T));
    go(a, (f) => R.deleteFolder(f, "auto-lantern-red", T));
    b.run((m) => m.seedFiles("m", T));
    go(b, (f) => R.renameFolder(f, "auto-lantern", "My lanterns"));
    full = false;
    go(a, (f) => R.makeFolder(f, null, "Next", "n1"));
    check("1n. a folder deleted before it could be saved stays deleted, and the other tab's name for one stays",
      () => [of(a), of(b), onDisk(KEY)].every((f) => !f.folders.some((d) => d.id === "auto-lantern-red") && f.folders.find((d) => d.id === "auto-lantern").name === "My lanterns"), () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had([dir("x")]));
    b.run((m) => m.openFolder("m", "x"));
    for (const bad of ["{broken", "[]", js({ v: 1, folders: "no" }), null]) b.run(() => (bad === null ? window.localStorage.removeItem(KEY) : window.localStorage.setItem(KEY, bad)));
    check("1o. a broken or removed value changes nothing here", () => ids(a) === "x" && a.writes === 0, () => ids(a));
    go(a, (f) => R.makeFolder(f, "x", "In", "n1"));
    check("1p. which folder is open stays each tab's own", () => ids(b) === "n1,x" && b.run((m) => m.useModelFiles.getState().open.m) === "x" && !a.run((m) => m.useModelFiles.getState().open.m) && !("open" in onDisk(KEY)));
  }
}

/* ------------------------------------------------------------------ 2. merge presses */
{
  const PATH = "features/agents/panel/merge.ts", KEY = "polio.agents.merge.v1";
  const st = (t) => t.run((m) => m.useMergePress.getState());
  const had = (more = {}) => ({ [KEY]: { pressed: {}, liveAt: {}, seen: {}, ...more } });
  const open = async (h) => { const [a, b] = await two(PATH, h); for (const t of [a, b]) t.run((m) => m.useMergePress.getState().load()); return [a, b]; };
  {
    const [a, b] = await open(had());
    a.run(() => st(a).press(5));
    b.run(() => st(b).see(4));
    b.run(() => st(b).went([3], 77));
    check("2a. a press stays when the other tab marks one seen and one live, and both tabs know all three",
      () => [onDisk(KEY), st(a), st(b)].every((k) => k.pressed[5] > 0 && k.seen[4] === true && k.liveAt[3] === 77), () => disk.get(KEY));
    check("2b. taking it in writes nothing back", () => a.writes === 1 && b.writes === 2, () => `${a.writes}, ${b.writes}`);
    const feed = { merges: [{ n: 5, title: "Five", state: "ready" }], coordinators: [] };
    check("2c. the other tab does not offer the pressed merge again", () => b.run((m) => m.mergeState(feed, m.useMergePress.getState(), Date.now()).look) === "sending");
    a.run(() => st(a).unpress(5));
    b.run(() => st(b).see(6));
    check("2d. a press taken back stays taken back", () => [onDisk(KEY), st(a), st(b)].every((k) => !(5 in k.pressed) && k.seen[6] === true), () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had());
    late = true;
    a.run(() => st(a).went([3], 10));
    b.run(() => st(b).went([3], 20));
    catchUp();
    check("2e. a merge both tabs saw go live keeps the first time", () => [onDisk(KEY), st(a), st(b)].every((k) => k.liveAt[3] === 10), () => disk.get(KEY));
  }
  {
    const [a, b] = await open(had({ pressed: { 1: 9 } }));
    full = "a";
    a.run(() => st(a).press(5)); a.run(() => st(a).unpress(1));
    b.run(() => st(b).see(4));
    check("2f. a browser too full: the press stays in this tab", () => st(a).pressed[5] > 0 && !(1 in st(a).pressed) && st(a).seen[4] === true, () => js(st(a)));
    a.run(() => st(a).load());
    check("2g. and through the panel opening again", () => st(a).pressed[5] > 0 && !(1 in st(a).pressed), () => js(st(a)));
    full = false;
    a.run(() => st(a).see(7));
    check("2h. and goes with the next save", () => onDisk(KEY).pressed[5] > 0 && !(1 in onDisk(KEY).pressed) && onDisk(KEY).seen[4] && st(b).pressed[5] > 0, () => disk.get(KEY));
    for (const bad of ["{broken", "[]", "7"]) b.run(() => window.localStorage.setItem(KEY, bad));
    b.run(() => window.localStorage.removeItem(KEY));
    check("2i. a broken or removed value changes nothing here", () => st(a).pressed[5] > 0 && st(a).seen[7] === true);
  }
  {
    const [a] = await two(PATH, had({ pressed: { 2: 9 } }));
    a.run(() => st(a).see(1));
    check("2j. a change before the panel has read what is kept wipes nothing", () => onDisk(KEY).pressed[2] === 9 && onDisk(KEY).seen[1] === true, () => disk.get(KEY));
  }
}

/* ------------------------------------------------------------------ 3. reply ratings */
{
  const PATH = "features/agents/replies/replyRates.ts", KEY = "polio.replyRates.v1";
  const rates = (t) => t.run((m) => m.useRates.getState().rates);
  const rate = (t, at, n) => t.run((m) => m.keep(at, n));
  const open = async (h) => { const [a, b] = await two(PATH, h === undefined ? {} : { [KEY]: h }); for (const t of [a, b]) t.run((m) => m.load()); return [a, b]; };
  const many = (n, from = 0) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${from + i}`, 5]));
  {
    const [a, b] = await open({ r1: 3 });
    rate(a, "x", 9); rate(b, "y", 2);
    check("3a. a score given in one tab stays with the next score in the other", () => [onDisk(KEY), rates(a), rates(b)].every((r) => js(r) === js({ r1: 3, x: 9, y: 2 })), () => disk.get(KEY));
    check("3b. taking it in writes nothing back and sends nothing", () => a.writes === 1 && b.writes === 1, () => `${a.writes}, ${b.writes}`);
    rate(b, "x", 4);
    check("3c. a score changed in the other tab is the one both show", () => rates(a).x === 4 && onDisk(KEY).x === 4);
  }
  {
    const [a, b] = await open(many(200));
    late = true;
    rate(a, "new", 8);
    rate(b, "r0", 1);
    catchUp();
    check("3d. the newest 200 stay, and a new score on a reply the other tab trimmed off is not lost",
      () => [onDisk(KEY), rates(a), rates(b)].every((r) => Object.keys(r).length === 200 && r.new === 8 && r.r0 === 1 && !("r1" in r)), () => `${Object.keys(onDisk(KEY)).length} ${onDisk(KEY).new} ${onDisk(KEY).r0}`);
  }
  {
    const [a, b] = await open({ r1: 3 });
    full = "a";
    rate(a, "x", 9); rate(b, "y", 2);
    check("3e. a browser too full: the score stays in this tab", () => rates(a).x === 9 && rates(a).y === 2, () => js(rates(a)));
    full = false;
    rate(a, "z", 7);
    check("3f. and goes with the next save", () => js(Object.keys(onDisk(KEY)).sort()) === js(["r1", "x", "y", "z"]) && rates(b).x === 9, () => disk.get(KEY));
    for (const bad of ["{broken", "[1]", "null"]) b.run(() => window.localStorage.setItem(KEY, bad));
    b.run(() => window.localStorage.removeItem(KEY));
    check("3g. a broken or removed value changes nothing here", () => rates(a).x === 9 && Object.keys(rates(a)).length === 4);
  }
}

/* ------------------------------------------------------------------ 4. Done ticks and the sets J hid */
for (const [n, what, KEY, list, flip] of [
  ["4", "a Done tick", "polio.hub.done", (m) => m.useMod.getState().done, (m, id) => m.toggleDone(id)],
  ["4", "a set hidden by hand", "polio.animgroup.hidden", (m) => m.useHiddenSets.getState().ids, (m, id) => m.toggleHidden(id)],
]) {
  const [a, b] = await two("features/hub/modStore.ts", { [KEY]: ["one"] });
  const has = (t) => t.run((m) => [...list(m)]).sort().join(), press1 = (t, id) => t.run((m) => flip(m, id));
  const kept = () => onDisk(KEY).sort().join();
  press1(a, "two"); press1(b, "three");
  check(`${n}a. ${what} stays when the other tab makes one`, () => [has(a), has(b), kept()].every((x) => x === "one,three,two"), () => disk.get(KEY));
  check(`${n}b. ${what}: taking it in writes nothing back`, () => a.writes === 1 && b.writes === 1);
  late = true;
  press1(a, "one"); press1(b, "four");
  catchUp();
  check(`${n}c. ${what} taken off stays off`, () => [has(a), has(b), kept()].every((x) => x === "four,three,two"), () => disk.get(KEY));
  full = "a";
  press1(a, "five"); press1(a, "two"); press1(b, "six");
  check(`${n}d. ${what} in a browser too full stays in this tab`, () => has(a) === "five,four,six,three", () => has(a));
  full = false;
  press1(a, "seven");
  check(`${n}e. ${what}: and goes with the next save`, () => [has(a), has(b), kept()].every((x) => x === "five,four,seven,six,three"), () => disk.get(KEY));
  for (const bad of ["[broken", "{}", "3"]) b.run(() => window.localStorage.setItem(KEY, bad));
  check(`${n}f. ${what}: a broken value changes nothing here`, () => has(a) === "five,four,seven,six,three");
  const [c] = await two("features/hub/modStore.ts", { [KEY]: { not: "a list" } });
  check(`${n}g. ${what}: a broken value at the start is none, and never throws`, () => { flip && press1(c, "x"); return kept() === "x"; });
}

/* ------------------------------------------------------------------ 5. the notes box look */
{
  const PATH = "features/agents/coordpanel/noteBox.ts", KEY = "polio.noteBox.v2";
  const box = (t) => t.run((m) => m.useNoteBox.getState().box), set = (t, c) => t.run((m) => m.setNoteBox(c));
  const open = async (h) => { const [a, b] = await two(PATH, h ? { [KEY]: h } : {}); for (const t of [a, b]) t.run((m) => m.loadNoteBox()); return [a, b]; };
  const D = (await import("../src/features/agents/coordpanel/noteBox.ts")).BOX_DEFAULT;
  {
    const [a, b] = await open();
    set(a, { size: 16 }); set(b, { lead: 40 });
    check("5a. the words' size set in one tab stays when the other sets the lead", () => [onDisk(KEY), box(a), box(b)].every((x) => x.size === 16 && x.lead === 40 && x.ground === D.ground), () => disk.get(KEY));
    check("5b. taking it in writes nothing back", () => a.writes === 1 && b.writes === 1);
    late = true;
    set(a, { solid: 0.4 }); set(b, null);
    catchUp();
    check("5c. the reset button still resets all of them", () => [onDisk(KEY), box(a), box(b)].every((x) => js(x) === js(D)), () => disk.get(KEY));
  }
  {
    const [a, b] = await open({ ...D, size: 14 });
    full = "a";
    set(a, { size: 17 }); set(b, { lead: 9 });
    check("5d. a browser too full: the pick stays in this tab", () => box(a).size === 17 && box(a).lead === 9, () => js(box(a)));
    full = false;
    set(a, { solid: 0.5 });
    check("5e. and goes with the next save", () => [onDisk(KEY), box(b)].every((x) => x.size === 17 && x.lead === 9 && x.solid === 0.5), () => disk.get(KEY));
    for (const bad of ["{broken", "[]", "4"]) b.run(() => window.localStorage.setItem(KEY, bad));
    b.run(() => window.localStorage.removeItem(KEY));
    check("5f. a broken or removed value changes nothing here", () => box(a).size === 17 && box(a).lead === 9);
  }
}

console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
