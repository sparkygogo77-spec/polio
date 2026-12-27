/**
 * What J saved in one tab stays when another tab changes something, and a browser too full to save loses nothing he made.
 * Each store is the real one, twice, on one stand-in browser store; each tab is handed the storage event of the other's save.
 *   1. posts to X in a full browser   2. a round's marks, mixes and seeds   3. the sandbox's buttons and choices
 *   4. scrapped models   5. reference stills
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw9-two-tabs-land.mjs
 *
 * Covers: src/core/otherTabs.ts, src/features/tweets/store.ts, src/features/tweets/index.ts,
 * src/features/sandrounds/store.ts, src/features/hub/sandui/sandStore.ts, src/features/hub/scrap.ts,
 * src/features/models/refs.ts
 */
import { registerHooks } from "node:module";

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
/** Two tabs with their own copy of a module, on a browser that holds `had` already. */
async function two(path, had = {}) {
  disk.clear(); tabs = []; full = false; room = Infinity; late = false; waiting = [];
  for (const [k, v] of Object.entries(had)) disk.set(k, js(v));
  const out = [];
  for (const name of ["a", "b"]) {
    const tab = newTab(name);
    await tab.wait(async () => { tab.m = await import(new URL(`../src/${path}${path.includes("?") ? "&" : "?"}tab=${name}`, import.meta.url).href); });
    out.push(tab);
  }
  return out;
}
const onDisk = (key) => JSON.parse(disk.get(key));
/** A press that may throw on older code: the checks after it say what was lost. */
const press = (f) => { try { return f(); } catch { return undefined; } };

/* ------------------------------------------------------------------ 1. posts to X in a full browser */
{
  /* The queue is the real one; X is a counter. */
  const sent = [];
  let status = null;
  globalThis.askX = async (d) => { sent.push(d.posts[0].text); return { ok: true, ids: ["1"] }; };
  globalThis.askStatus = async () => { if (status) await status; return { configured: true, missing: [] }; };
  const SET = { "tweets.sendWindowMin": 180, "tweets.threadNumbering": "none", "tweets.retryAttempts": 5, "tweets.retryBackoffSec": 45 };
  const ctx = globalThis.tweetCtx = { getSetting: (id) => SET[id], publish() {}, play() {}, openPanel() {}, copy: async () => {} };
  const stub = {
    "./send": "export const sendDraft = (d) => globalThis.askX(d); export const apiStatus = () => globalThis.askStatus();",
    "./afterPublish": "export const startClipAfterPublish = () => {};",
    "@/core/actions": "export const getActions = () => globalThis.tweetCtx;",
  };
  registerHooks({ resolve: (s, c, next) => {
    const tab = /features\/tweets\/index\.ts\?tab=(\w+)/.exec(c.parentURL ?? "")?.[1];
    if (tab && s === "./store") return { url: new URL(`../src/features/tweets/store.ts?tab=${tab}`, import.meta.url).href, shortCircuit: true };
    return tab && stub[s] ? { url: `data:text/javascript,${encodeURIComponent(stub[s])}`, shortCircuit: true } : next(s, c);
  } });
  const [a, b] = await two("features/tweets/index.ts");
  for (const t of [a, b]) { t.q = t.m; t.m = await import(new URL(`../src/features/tweets/store.ts?tab=${t.name}`, import.meta.url).href); t.run((m) => void m.useTweets.persist.rehydrate()); }
  const S = (t) => t.m.useTweets.getState();
  const of = (t, id) => S(t).drafts.find((d) => d.id === id);
  const write = (t, text, more = {}) => press(() => t.run(() => S(t).newDraft({ posts: [{ text, media: [] }], ...more }))) ?? S(t).drafts.find((d) => d.posts[0].text === text)?.id;
  const send = (t, id) => t.wait(() => t.q.sendOne(id, true, ctx)).catch(() => {});
  const due = () => ({ status: "scheduled", scheduledAt: Date.now() - 1000 });

  full = true;
  let threw = false, id;
  try { id = a.run(() => S(a).newDraft({ posts: [{ text: "no room", media: [] }] })); } catch { threw = true; }
  check("1 a new draft in a full browser does not stop its button half way", () => !threw && id === S(a).drafts[0].id && S(a).log[0]?.title === "New draft");
  id ??= S(a).drafts[0].id;
  await Promise.all([send(a, id), send(a, id)]);
  check("1 it can still be sent, and two presses send it once", () => sent.join() === "no room" && of(a, id).status === "sent", () => `${sent.join()} ${of(a, id)?.status}`);

  full = "a"; sent.length = 0;
  const held = write(a, "held here");
  b.run(() => S(b).note({ draftId: null, level: "info", title: "a line" }));
  await send(a, held);
  check("1 also after the other tab saved something", () => sent.join() === "held here", () => sent.join());

  full = false; sent.length = 0;
  const gone = write(a, "deleted there");
  late = true;
  b.run(() => S(b).removeDraft(gone));
  await send(a, gone);
  check("1 one deleted in the other tab is not sent", () => !sent.length, () => sent.join());
  catchUp();
  await send(a, gone);
  check("1 nor once this tab has heard", () => !sent.length && !of(a, gone), () => sent.join());

  sent.length = 0;
  const edited = write(a, "old words");
  full = "a";
  press(() => a.run(() => S(a).updatePost(edited, 0, { text: "new words" })));
  b.run(() => S(b).updateDraft(edited, { title: "named there" }));
  check("1 an edit this tab could not save stays when the other tab saves, with the other tab's own", () => of(a, edited).posts[0].text === "new words" && of(a, edited).title === "named there", () => js(of(a, edited)));
  await send(a, edited);
  check("1 and the words J sees are the ones sent", () => sent.join() === "new words", () => sent.join());

  full = false; sent.length = 0;
  const twice = write(a, "sent there");
  full = "a";
  press(() => a.run(() => S(a).updatePost(twice, 0, { text: "changed here" })));
  late = true;
  b.run(() => { S(b).markSending(twice); S(b).markSent(twice, ["9"]); });
  const p = send(a, twice);
  await p;
  check("1 one the other tab sent meanwhile reads as sent here", () => of(a, twice).status === "sent" && of(a, twice).sentIds.join() === "9", () => js(of(a, twice)));
  catchUp();

  full = false; sent.length = 0;
  const q = write(a, "queued", due());
  full = "a";
  await a.wait(() => a.q.tick(false)).catch(() => {});
  b.run(() => S(b).note({ draftId: null, level: "info", title: "again" }));
  await a.wait(() => a.q.tick(false)).catch(() => {});
  check("1 a due post whose 'sent' could not be saved does not go out again from here", () => sent.join() === "queued" && of(a, q).status === "sent", () => `${sent.join()} ${of(a, q)?.status}`);

  full = false; sent.length = 0;
  const off = write(a, "taken off", due());
  full = "a";
  press(() => a.run(() => S(a).updatePost(off, 0, { text: "taken off, edited" })));
  late = true;
  b.run(() => S(b).unschedule(off));
  await a.wait(() => a.q.tick(false)).catch(() => {});
  check("1 one taken off the queue in the other tab stays off, an unsaved edit or not", () => !sent.length && of(a, off).status === "draft", () => sent.join());
  catchUp();
  full = false;
  a.run(() => S(a).note({ draftId: null, level: "info", title: "room again" }));
  check("1 what could not be saved is saved once there is room", () => onDisk("builder.tweets").state.drafts.find((d) => d.id === off).posts[0].text === "taken off, edited" && onDisk("builder.tweets").state.drafts.some((d) => d.id === held));
}

/* ------------------------------------------------------------------ 2. a round's marks, mixes and seeds */
{
  const MARKS = "polio.sandrounds.marks.v1", MIX = "polio.sandrounds.mix.v1", SEEDS = "polio.sandrounds.seeds.v1";
  const M = (n) => ({ saved: { n }, n, turn: [0, 0, 0] });
  const [a, b] = await two("features/sandrounds/store.ts", { [MARKS]: { "r0/A": M(1), "r0/B": M(2) } });
  const marks = (t) => t.m.useSandRounds.getState().marks;
  a.run((m) => m.keepMarksOf("r1", "A", M(3)));
  const w = b.writes;
  check("2 marks drawn in the other tab show here, unwritten", () => marks(b)["r1/A"]?.n === 3 && b.writes === w && w === 0);
  b.run((m) => m.keepMarksOf("r2", "A", M(4)));
  check("2 marks from both tabs are kept", () => Object.keys(onDisk(MARKS)).sort().join() === "r0/A,r0/B,r1/A,r2/A", () => disk.get(MARKS));
  a.run((m) => m.keepMarksOf("r0", "A", null));
  b.run((m) => m.keepMarksOf("r2", "B", M(5)));
  check("2 marks taken off in one tab stay off", () => !("r0/A" in onDisk(MARKS)) && !("r0/A" in marks(b)) && !("r0/A" in marks(a)), () => disk.get(MARKS));
  late = true;
  a.run((m) => m.keepMarksOf("r3", "A", M(6))); b.run((m) => m.keepMarksOf("r3", "B", M(7)));
  check("2 also when this tab had not heard yet", () => !!onDisk(MARKS)["r3/A"] && !!onDisk(MARKS)["r3/B"], () => disk.get(MARKS));
  catchUp();
  full = "b"; b.run((m) => m.keepMarksOf("r4", "A", M(8))); b.run((m) => m.keepMarksOf("r0", "B", null)); full = false;
  a.run((m) => m.keepMarksOf("r5", "A", M(9)));
  check("2 marks a full browser refused stay in this tab, and one taken off here stays off", () => marks(b)["r4/A"]?.n === 8 && !!marks(b)["r5/A"] && !("r0/B" in marks(b)), () => js(marks(b)));
  a.run((m) => m.keepMarksOf("r5", "A", null));
  b.run((m) => m.keepMarksOf("r6", "A", M(1)));
  check("2 and are saved with the next ones there is room for", () => { const d = onDisk(MARKS); return !!d["r4/A"] && !!d["r6/A"] && !d["r0/B"] && !d["r5/A"]; }, () => disk.get(MARKS));
  const was = js(marks(b)), n = b.writes;
  for (const text of [null, "{", "[]", "7"]) { if (text === null) disk.delete(MARKS); else disk.set(MARKS, text); tell(b, MARKS, null); }
  check("2 a removed or broken list changes nothing here", () => js(marks(b)) === was && b.writes === n);

  a.run((m) => m.pressMix("r1", "shape", "A")); b.run((m) => m.pressMix("r2", "shape", "B"));
  check("2 mixes from both tabs are kept", () => js(onDisk(MIX)) === js({ r1: { shape: "A" }, r2: { shape: "B" } }), () => disk.get(MIX));
  late = true;
  a.run((m) => m.pressMix("r1", "feel", "B")); b.run((m) => m.pressMix("r1", "sound", "C"));
  check("2 two qualities of one round, mixed at once, too", () => js(onDisk(MIX).r1) === js({ shape: "A", feel: "B", sound: "C" }), () => disk.get(MIX));
  catchUp();
  a.run((m) => m.pressMix("r1", "shape", "A"));
  check("2 a mix taken off in one tab is off in the other", () => !b.m.useSandRounds.getState().mix.r1.shape && b.m.useSandRounds.getState().mix.r1.feel === "B");

  a.run((m) => m.newSeed("pond", 11)); b.run((m) => m.newSeed("cave", 22));
  check("2 seeds from both tabs are kept", () => js(onDisk(SEEDS)) === js({ pond: 11, cave: 22 }), () => disk.get(SEEDS));
  late = true;
  const seed = a.run((m) => m.placeSeed("hill"));
  check("2 a place first seen in both tabs is one place", () => b.run((m) => m.placeSeed("hill")) === seed && onDisk(SEEDS).hill === seed, () => disk.get(SEEDS));
  catchUp();
}
/* ------------------------------------------------------------------ 3. the sandbox's buttons and choices */
{
  const KEY = "polio.sandbox.ui.v1";
  const [a, b] = await two("features/hub/sandui/sandStore.ts");
  const S = (t) => t.m.useSandUi.getState();
  const place = (t, label) => t.run(() => S(t).place({ to: label, label, icon: "x", colour: "#fff", x: 0.2, y: 0.2 }));
  const labels = (s) => s.buttons.map((x) => x.label).sort().join();
  const win = (id) => ({ id, owner: "builder", w: 500, h: 400, x: 5, y: 6 });
  a.run(() => S(a).load()); b.run(() => S(b).load());
  b.run(() => S(b).open("mine", null));
  const one = place(a, "One"), w = b.writes;
  check("3 a button placed in the other tab shows here, unwritten", () => labels(S(b)) === "Doom,One" && b.writes === w, () => labels(S(b)));
  const two2 = place(b, "Two");
  check("3 buttons from both tabs are kept", () => labels(onDisk(KEY)) === "Doom,One,Two" && labels(S(a)) === "Doom,One,Two", () => labels(onDisk(KEY)));
  a.run(() => { S(a).pin(win("p1"), true); S(a).keepLayout("l1", "rows"); S(a).rateWindow(win("r1"), 7); S(a).show("h1", false); S(a).makeOwn("o1"); });
  b.run(() => { S(b).pin(win("p2"), true); S(b).keepLayout("l2", "cards"); S(b).rateWindow(win("r2"), 8); S(b).show("h2", false); S(b).makeOwn("o2"); });
  check("3 pins, layouts, ratings, hidden and own from both tabs are kept", () => { const d = onDisk(KEY); return [d.pins, d.layouts, d.ratings].every((r) => Object.keys(r).length === 2) && d.hidden.join() === "h1,h2" && d.own.join() === "o1,o2"; }, () => disk.get(KEY));
  a.run(() => { S(a).pin(win("p2"), false); S(a).keepLayout("l2", null); S(a).show("h2", true); S(a).giveBack("o2"); S(a).unplace(two2.id); S(a).setNewIn(false); });
  b.run(() => S(b).editButton(one.id, { colour: "#123" }));
  check("3 what one tab took off stays off", () => { const d = onDisk(KEY); return Object.keys(d.pins).length === 1 && Object.keys(d.layouts).join() === "l1" && d.hidden.join() === "h1" && d.own.join() === "o1" && labels(d) === "Doom,One" && d.newIn === false && S(a).buttons.find((x) => x.id === one.id).colour === "#123"; }, () => disk.get(KEY));

  a.run(() => { S(a).open("theirs", null, { x: 1, y: 2, w: 300, h: 300 }); });
  check("3 a window opened in the other tab does not open here, and this tab's stays", () => S(b).windows.map((x) => x.id).join() === "mine" && S(a).windows.map((x) => x.id).join() === "theirs", () => js(S(b).windows));
  b.run(() => S(b).move("mine", { x: 200 }));
  const mid = S(b).windows;
  a.run(() => { S(a).move("theirs", { x: 9 }); S(a).editButton(one.id, { label: "One!" }); S(a).close("theirs"); });
  check("3 a window being dragged here is not touched by the other tab's save", () => S(b).windows === mid && mid[0].x === 200 && S(b).buttons.some((x) => x.label === "One!"));
  const same = S(b).buttons.find((x) => x.id === "builtin-doom");
  a.run(() => S(a).editButton(one.id, { label: "One" }));
  check("3 a button that did not change is not drawn again", () => S(b).buttons.find((x) => x.id === "builtin-doom") === same);

  late = true;
  a.run(() => S(a).moveButton(one.id, 0.9, 0.9)); b.run(() => S(b).move("mine", { x: 210 }));
  check("3 a drag here does not undo a button the other tab just moved", () => onDisk(KEY).buttons.find((x) => x.id === one.id).x === 0.9, () => disk.get(KEY));
  catchUp();
  a.run(() => S(a).unplace("builtin-doom"));
  b.run(() => S(b).move("mine", { x: 220 }));
  check("3 Doom taken off in one tab stays off", () => onDisk(KEY).dismissedBuiltins.join() === "builtin-doom" && labels(onDisk(KEY)) === "One" && labels(S(b)) === "One", () => disk.get(KEY));

  full = "b"; place(b, "Held"); full = false;
  place(a, "Three");
  check("3 a button a full browser refused stays in this tab", () => labels(S(b)) === "Held,One,Three", () => labels(S(b)));
  b.run(() => S(b).setNewIn(true));
  check("3 and is saved once there is room", () => labels(onDisk(KEY)) === "Held,One,Three" && onDisk(KEY).newIn === true, () => labels(onDisk(KEY)));
  const was = js(S(b)), n = b.writes;
  for (const text of [null, "{", "[]"]) { if (text === null) disk.delete(KEY); else disk.set(KEY, text); tell(b, KEY, null); }
  check("3 a removed or broken text changes nothing here", () => js(S(b)) === was && b.writes === n);

  const [c] = await two("features/hub/sandui/sandStore.ts?new", { [KEY]: { buttons: [], windows: [win("kept")], ratings: { x: 5 } } });
  c.run(() => S(c).keepLayout("l", "rows"));
  check("3 a choice made before the first read keeps what was saved", () => onDisk(KEY).ratings.x === 5 && onDisk(KEY).windows[0].id === "kept" && onDisk(KEY).layouts.l === "rows", () => disk.get(KEY));
}
/* ------------------------------------------------------------------ 4. scrapped models */
{
  const KEY = "polio.hub.scrapped.v1";
  const [a, b] = await two("features/hub/scrap.ts", { [KEY]: [{ id: "old", name: "Old", at: 5 }] });
  const ids = (t) => t.m.useScrapped.getState().list.map((s) => s.id).join();
  a.run((m) => m.scrap("a1", "A"));
  const w = b.writes;
  check("4 a model scrapped in the other tab goes here, unwritten", () => ids(b) === "a1,old" && b.writes === w, () => ids(b));
  b.run((m) => m.scrap("b1", "B"));
  check("4 scraps from both tabs are kept, as the list it was", () => onDisk(KEY).map((s) => s.id).sort().join() === "a1,b1,old" && ids(a).endsWith("old"), () => disk.get(KEY));
  a.run((m) => m.unscrap("old")); b.run((m) => m.scrap("b2", "B2"));
  check("4 one brought back in either tab stays back", () => !onDisk(KEY).some((s) => s.id === "old") && !ids(b).includes("old"), () => disk.get(KEY));
  full = "b"; b.run((m) => m.scrap("b3", "B3")); full = false;
  a.run((m) => m.scrap("a2", "A2"));
  check("4 one a full browser refused stays scrapped in this tab", () => ids(b).includes("b3") && ids(b).includes("a2"), () => ids(b));
  b.run((m) => m.unscrap("a2"));
  check("4 and is saved once there is room", () => onDisk(KEY).some((s) => s.id === "b3") && !ids(a).includes("a2") && ids(a).includes("b3"), () => disk.get(KEY));
}
/* ------------------------------------------------------------------ 5. reference stills */
{
  const KEY = "polio.model-refs.v1";
  const [a, b] = await two("features/models/refs.ts");
  const real = Date.now; let clock = 1000; Date.now = () => ++clock;
  const still = (tag, size = 100) => ({ frame: 1, cam: { p: [0, 0, 0], t: [0, 0, 0], fov: 50, follow: null }, picture: tag + "x".repeat(size) });
  const add = (t, model, tag, size) => t.run((m) => m.addRef(model, still(tag, size)));
  const tags = (all, model) => (all[model]?.refs ?? []).map((r) => r.picture.replace(/x+$/, "")).join();
  const here = (t, model) => tags(t.m.useRefs.getState().all, model);
  const s1 = add(a, "cow", "1"), w = b.writes;
  check("5 a still taken in the other tab shows here, unwritten", () => here(b, "cow") === "1" && b.writes === w, () => here(b, "cow"));
  add(b, "cow", "2"); add(b, "pig", "3");
  check("5 stills from both tabs are kept", () => tags(onDisk(KEY), "cow") === "1,2" && here(a, "pig") === "3", () => tags(onDisk(KEY), "cow"));
  a.run((m) => m.removeRef("cow", s1.id));
  const heard = here(b, "cow");
  add(b, "cow", "4");
  check("5 one dropped in one tab stays dropped", () => heard === "2" && tags(onDisk(KEY), "cow") === "2,4" && here(a, "cow") === "2,4", () => `${heard}; ${tags(onDisk(KEY), "cow")}`);
  late = true;
  const s2 = b.m.useRefs.getState().all.pig.refs[0].id;
  a.run((m) => m.removeRef("pig", s2)); add(b, "cow", "5");
  check("5 also when this tab had not heard yet", () => !("pig" in onDisk(KEY)) && tags(onDisk(KEY), "cow") === "2,4,5", () => Object.keys(onDisk(KEY)).join());
  catchUp();
  check("5 and once it has", () => here(b, "pig") === "" && here(a, "cow") === "2,4,5", () => `${here(b, "pig")}; ${here(a, "cow")}`);

  /* Room for about three big stills: the oldest leave the browser's copy, nobody's screen. */
  room = 3600;
  add(a, "fox", "f1", 1000); add(a, "fox", "f2", 1000); add(a, "fox", "f3", 1000);
  check("5 a full browser drops the oldest stills from its own copy", () => tags(onDisk(KEY), "cow") === "" && tags(onDisk(KEY), "fox").endsWith("f3"), () => js(Object.keys(onDisk(KEY))));
  check("5 but not from the tab that holds them, nor from the other one", () => [a, b].every((t) => here(t, "cow") === "2,4,5" && here(t, "fox") === "f1,f2,f3"), () => [a, b].map((t) => here(t, "cow") + ";" + here(t, "fox")).join(" | "));
  const f3 = a.m.useRefs.getState().all.fox.refs[2].id;
  a.run((m) => m.removeRef("fox", f3));
  check("5 J's own drop still counts in both tabs", () => [a, b].every((t) => here(t, "fox") === "f1,f2") && tags(onDisk(KEY), "fox") === "f1,f2", () => [a, b].map((t) => here(t, "fox")).join(" | "));
  room = Infinity;
  add(b, "cow", "6");
  check("5 with room again they are all saved", () => tags(onDisk(KEY), "cow") === "2,4,5,6" && tags(onDisk(KEY), "fox") === "f1,f2", () => tags(onDisk(KEY), "cow"));
  for (let i = 0; i < 15; i++) add(i % 2 ? a : b, "hen", String(i));
  check("5 a model still keeps its newest 12", () => here(a, "hen") === "3,4,5,6,7,8,9,10,11,12,13,14" && here(b, "hen") === here(a, "hen") && tags(onDisk(KEY), "hen") === here(a, "hen"), () => here(a, "hen"));
  Date.now = real;
}

console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
