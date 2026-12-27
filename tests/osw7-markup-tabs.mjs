/**
 * Marks with the Builder open in two tabs, what a send that got no answer says, and the account's saved settings.
 *   1. a change to the sent marks in one tab shows in the other, with one listener and nothing written back;
 *   2. a send we stopped waiting for says the Helper is slow and to check first; a refused one keeps its words;
 *   3. account settings that arrive but cannot be read stop the sync and are never written over.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw7-markup-tabs.mjs
 *
 * Covers: src/features/markup/pending.ts, src/features/markup/MarkupLayer.tsx, src/features/account/sync.ts
 */
import { registerHooks } from "node:module";

let bad = 0;
const check = (name, ok, extra = "") => { if (ok !== true) bad++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${ok === true ? "" : ` (${extra})`}`); };

/* ------------------------------------------------------------------ 1. two tabs, one browser store */
{
  const KEY = "polio.markup.pending.v1";
  const disk = new Map(), tabs = [];
  /** A tab: its own window and its own copy of the module, on the one store. A changed value tells the other tabs, as a browser does. */
  const openTab = async (name) => {
    const tab = { name, heard: [], writes: 0 };
    tab.window = {
      addEventListener: (type, fn) => { if (type === "storage") tab.heard.push(fn); },
      localStorage: {
        getItem: (k) => disk.get(k) ?? null,
        setItem: (k, v) => { tab.writes++; const was = disk.get(k); disk.set(k, String(v)); if (was !== String(v)) for (const t of tabs) if (t !== tab) tell(t, k); },
      },
    };
    tabs.push(tab);
    tab.m = await import(new URL(`../src/features/markup/pending.ts?tab=${name}`, import.meta.url).href);
    tab.run = (f) => { const was = globalThis.window; globalThis.window = tab.window; try { return f(tab.m); } finally { globalThis.window = was; } };
    tab.state = () => tab.m.usePending.getState();
    return tab;
  };
  const tell = (tab, key = KEY) => tab.run(() => { for (const fn of [...tab.heard]) fn({ key }); });
  const area = (i) => ({ id: i, kind: "area", box: { x: i, y: 0, w: 10, h: 10 }, note: `note ${i}`, elements: [] });

  const a = await openTab("a"), b = await openTab("b");
  a.run((m) => m.loadPending()); b.run((m) => m.loadPending());
  for (let i = 1; i <= 10; i++) a.run((m) => m.keepSent([area(i)], `2026-12-27T00:00:${String(i).padStart(2, "0")}.000Z`));
  check("1 ten sends in one tab leave one listener in each", a.heard.length === 1 && b.heard.length === 1, `${a.heard.length} and ${b.heard.length}`);
  check("1 the marks sent in one tab show in the other", b.state().ghosts.length === 10 && b.state().ghosts[9].note === "note 10", String(b.state().ghosts.length));
  check("1 each send is written once, by the tab it was made in", a.writes === 10 && b.writes === 0, `${a.writes} and ${b.writes}`);

  a.run((m) => m.showGhosts(false));
  check("1 hidden in one tab is hidden in the other", b.state().shown === false && b.writes === 0, `shown ${b.state().shown}, ${b.writes} written`);
  b.run((m) => m.keepSent([area(11)], "2026-12-27T00:00:11.000Z"));
  check("1 and stays hidden through a send from the other tab", a.state().shown === false && a.state().ghosts.length === 11 && b.writes === 1, `${a.state().shown}, ${a.state().ghosts.length}, ${b.writes}`);

  const writes = b.writes;
  if (b.heard.length === 1) for (let i = 0; i < 50; i++) tell(b);
  check("1 fifty storage events leave one listener and write nothing back", b.heard.length === 1 && b.writes === writes, `${b.heard.length} listeners, ${b.writes - writes} written`);
  b.run((m) => m.showGhosts(true));
  check("1 a real change after them still writes, once", b.writes === writes + 1 && JSON.parse(disk.get(KEY)).shown === true && a.state().shown === true, `${b.writes - writes} written`);

  for (const [what, value] of [["removed", null], ["cut short", '{"ghosts":[{"pre'], ["not a list", '{"ghosts":7}'], ["with an empty row", '{"ghosts":[null]}']]) {
    if (value === null) disk.delete(KEY); else disk.set(KEY, value);
    let threw = "";
    const before = b.writes;
    try { tell(b); b.run((m) => m.settle(1)); } catch (e) { threw = String(e); }
    check(`1 a kept value ${what} does not crash and is not written over`, !threw && Array.isArray(b.state().ghosts) && b.writes === before, threw || `${b.writes - before} written`);
  }
}

/* ------------------------------------------------------------------ 2. what a send with no answer says */
{
  const { unansweredWords: words } = await import("../src/features/markup/pending.ts");
  const slow = words?.(true, true) ?? "";
  check("2 our own time limit: slow, check before sending again, nothing cleared", /slow to answer/.test(slow) && /check the chat before sending again/.test(slow) && /Nothing you marked is cleared/.test(slow) && !/Not saved|isn't running|press again/.test(slow), slow);
  check("2 the time limit says so on any Builder", words?.(true, false) === slow && !!slow);
  check("2 not running keeps its words", words?.(false, true) === "Not saved: the Helper isn't running, or is older than this Builder. Start it from the dock's Helper tab, then press again.");
  check("2 not the live Builder keeps its words", words?.(false, false) === "Not saved: the Helper takes presses from the live Builder only.");
}

/* ------------------------------------------------------------------ 3. the account's saved settings */
{
  /* Only what sync.ts uses of the Builder; the sync is the real one, and the account is a Map. */
  const stub = {
    "@vercel/blob/client": "export const upload = async () => { throw new Error('not here'); };",
    "@/features/builds/store": "const s = { projects: [], activeId: null }; export const useBuilds = { getState: () => s, setState() {}, persist: { rehydrate: async () => {} } };",
    "@/features/studio/backup": "export const readBackup = () => ({ ok: false }); export const loadBackup = async () => ({ ok: false }); export const makeBackup = async () => null;",
    "@/features/studio/docStore": "export const flushDocs = async () => {}; export const writeDocNow = async () => {};",
    "@/features/studio/pictures": "export const keepAll = async () => {};",
    "@/features/studio/captureRuns": "export const keepAllRuns = () => {}; export const mergeRemembered = (a) => a; export const readRuns = () => [];",
    "@/features/studio/shelf/ui": "export const learnedNow = () => ({}); export const useLearned = { getState: () => ({ take() {} }) };",
    "@/features/studio/system/store": "export const libraryList = () => []; export const mergeLibrary = () => {};",
  };
  registerHooks({ resolve: (s, c, next) => (stub[s] ? { url: `data:text/javascript,${encodeURIComponent(stub[s])}`, shortCircuit: true } : next(s, c)) });
  const PREFS = "data/prefs.json", TEXTURES = "builder.savedTextures";
  const mem = new Map(), account = new Map();
  let puts = 0, listed = null;
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const json = (v, status = 200) => new Response(JSON.stringify(v), { status });
  globalThis.fetch = async (url, init) => {
    const path = new URL(url, "http://x").searchParams.get("path");
    if (init?.method === "PUT") { puts++; account.set(path, await init.body.text()); return json({ etag: `e${puts}` }); }
    if (!path) return json({ items: (listed ?? [...account.keys()]).map((p) => ({ path: p, etag: "e", size: 1 })) });
    return account.has(path) ? new Response(account.get(path)) : json({}, 404);
  };
  const { syncAll, AccountError } = await import("../src/features/account/sync.ts");
  const MINE = JSON.stringify([{ key: "mine" }]);
  /** One sync of a browser with one saved texture, against an account whose settings file holds `text` (null: none). */
  const sync = async (text, list = null) => {
    mem.clear(); account.clear(); puts = 0; listed = list;
    mem.set(TEXTURES, MINE);
    if (text !== null) account.set(PREFS, text);
    try { await syncAll("k"); return null; } catch (e) { return e; }
  };
  for (const [what, text] of [["cut short", '{"kind":"polio-account-prefs","textures":[{"key":"th'], ["empty", ""], ["a web page", "<html>busy</html>"], ["null", "null"], ["a list", "[]"], ["a word", '"hello"']]) {
    const err = await sync(text);
    check(`3 settings that are ${what}: the sync stops in plain words, the account's file and this browser's stay`, err instanceof AccountError && /cannot be read/.test(err.message) && puts === 0 && account.get(PREFS) === text && mem.get(TEXTURES) === MINE, `${err?.message ?? "no error"}, ${puts} saved, now ${account.get(PREFS)}`);
  }
  const keysIn = () => JSON.parse(account.get(PREFS) ?? "{}").textures?.map((t) => t.key).join();
  let err = await sync(null);
  check("3 no settings file is still a first sync", !err && puts === 1 && keysIn() === "mine", `${err}, ${puts}`);
  err = await sync(null, [PREFS]);
  check("3 one that is gone by the time it is read is a first sync too", !err && puts === 1 && keysIn() === "mine", `${err}, ${puts}`);
  err = await sync(JSON.stringify({ kind: "polio-account-prefs", version: 1, textures: [{ key: "theirs" }] }));
  check("3 good settings are joined with this browser's, none lost", !err && puts === 1 && keysIn() === "mine,theirs" && JSON.parse(mem.get(TEXTURES)).length === 2, `${err}, ${keysIn()}`);
}

console.log(bad ? `\n${bad} failed` : "\nAll passed");
process.exit(bad ? 1 : 0);
