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
    await tab.wait(async () => { tab.m = await import(new URL(`../src/${path}?tab=${name}`, import.meta.url).href); });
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
//@@
console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);
