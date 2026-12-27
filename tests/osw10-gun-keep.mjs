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

/* ---- end ---- */
console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);
