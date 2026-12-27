// Covers: src/features/verdict/verdictStore.ts, src/features/verdict/outbox.ts, src/features/models/deskstore.ts, src/features/agents/coordpanel/groupDraft.ts, src/features/agents/queue/QueueLine.tsx
/**
 * J's ratings are never lost or sent twice with two tabs open or a full browser. The real stores run here, one copy per
 * "tab", over one stand-in browser (small store, big store, locks, channel) and a stand-in Helper. No server, no browser.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as zustand from "zustand";

const only = process.argv[2] ?? "";
let bad = 0;
async function ok(name, fn) {
  if (!name.startsWith(only)) return;
  try { await fn(); console.log("ok    " + name); } catch (e) { bad++; console.log("FAIL  " + name + "\n      " + String(e?.message ?? e).split("\n").slice(0, 6).join("\n      ")); }
}
const src = (f) => new URL("../src/" + f, import.meta.url);
const outbox = await import(src("features/verdict/outbox.ts").href);
const rules = await import(src("features/verdict/verdictRules.ts").href);
const BOX = outbox.OUTBOX_KEY, SENT = outbox.SENT_KEY;
const code = new Map();
function compiled(file) {
  if (!code.has(file)) code.set(file, ts.transpileModule(readFileSync(src(file), "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText);
  return code.get(file);
}
function run(file, imports, globals) {
  const exports = {};
  new Function("exports", "require", ...Object.keys(globals), compiled(file))(exports, (id) => { if (!(id in imports)) throw Error("no stand-in for " + id); return imports[id]; }, ...Object.values(globals));
  return exports;
}
const rest = (ms = 0) => new Promise((r) => setTimeout(r, ms));

/** One browser: `full(key, text)` says which writes the small store refuses; `big` false when there is no big store. */
function browser({ full = () => false, big = true, locks = true } = {}) {
  const small = new Map(), kv = new Map(), tabs = [], posts = [];
  const b = { small, kv, tabs, posts, full, helper: async () => ({ status: 200 }), waits: [] };
  const later = (r, name, value) => { setTimeout(() => { r.result = value; r[name]?.(); }); return r; };
  const indexedDB = big ? { open: () => later({}, "onsuccess", { transaction: () => {
    const t = { objectStore: () => ({ get: (k) => later({}, "onsuccess", kv.get(k)), put: (v, k) => { kv.set(k, v); }, delete: (k) => { kv.delete(k); } }) };
    setTimeout(() => t.oncomplete?.());
    return t;
  } }) } : undefined;
  let held = false;
  const lockApi = { async request(name, o, fn) { await null; if (held) return fn(null); held = true; try { return await fn({ name }); } finally { held = false; } } };
  b.tab = () => {
    const me = { hears: {}, on: [] };
    tabs.push(me);
    const localStorage = {
      getItem: (k) => small.get(k) ?? null,
      setItem: (k, v) => { if (b.full(k, v)) throw Error("QuotaExceededError"); b.put(k, v, me); },
      removeItem: (k) => { small.delete(k); },
    };
    const window = { localStorage, addEventListener: (n, f) => { (me.hears[n] ??= []).push(f); } };
    class BroadcastChannel { constructor() { me.channel = this; } postMessage(data) { for (const t of tabs) if (t !== me) queueMicrotask(() => t.channel?.onmessage?.({ data })); } }
    const globals = {
      window, localStorage, indexedDB, BroadcastChannel, navigator: locks ? { locks: lockApi } : {}, setInterval: () => 0,
      setTimeout: (f, ms) => { if (ms >= 1000) { b.waits.push({ ms, f }); return 0; } return setTimeout(f, ms); }, clearTimeout: () => {},
      fetch: async (url, init) => { const body = JSON.parse(init.body); posts.push({ url, body }); const r = await b.helper(body, init); return { ok: r.status < 400, status: r.status, json: async () => ({ ok: r.status < 400 }) }; },
    };
    const keepSmall = run("core/keepSmall.ts", {}, globals);
    me.globals = { ...globals, keepSmall };
    me.store = run("features/verdict/verdictStore.ts", { zustand, "@/features/agents/context": { HELPER_ORIGIN: "http://helper.test" }, "@/core/keepSmall": keepSmall, "./verdictRules": rules, "./outbox": outbox }, globals);
    me.rate = (option, words = "", o = {}) => me.store.sendVerdict("q", option, "again", words, { answer: false, ...o });
    me.shows = () => me.store.useVerdictLog.getState().outbox.map((x) => x.option).sort().join();
    return me;
  };
  /** A write, heard by every other tab. */
  b.put = (k, v, from) => { const oldValue = small.get(k) ?? null; small.set(k, v); if (oldValue !== v) for (const t of tabs) if (t !== from) queueMicrotask(() => (t.hears.storage ?? []).forEach((f) => f({ key: k, oldValue, newValue: v }))); };
  b.stored = (k = BOX) => JSON.parse(small.get(k) ?? "[]");
  b.waiting = () => b.stored().map((x) => x.option).sort().join();
  b.pressed = () => b.posts.filter((p) => p.url.endsWith("/lanes/press")).map((p) => p.body.option).join();
  return b;
}
const off = async () => { throw Error("off"); }, on = async () => ({ status: 200 });
const row = (option, at = Date.now()) => outbox.outgoing("q", option, "again", "", [], false, at);

/* ---- 1. two tabs ---- */
await ok("1a. a rating waiting in one tab stays when the other tab rates", async () => {
  const b = browser(), one = b.tab(), two = b.tab();
  b.helper = off;
  await one.rate("a"); await two.rate("b"); await rest();
  assert.equal(b.waiting(), "a,b");
  assert.equal(one.shows(), "a,b"); assert.equal(two.shows(), "a,b");
});
await ok("1b. it stays after a delivery here, even before the other tab's change is heard", async () => {
  const b = browser(), one = b.tab();
  await rest();
  b.small.set(BOX, JSON.stringify([row("other")]));
  assert.equal(await one.rate("a"), "");
  assert.equal(b.waiting(), "other");
  assert.deepEqual(b.stored(SENT).map((x) => x.option), ["a"]);
});
await ok("1c. it stays after a take back here, and what was taken back does not return", async () => {
  const b = browser(), one = b.tab();
  b.helper = off;
  await one.rate("a");
  b.small.set(BOX, JSON.stringify([...b.stored(), row("other")]));
  one.store.dropOutbox([{ question: "q", option: "a" }]);
  assert.equal(b.waiting(), "other");
  await one.rate("c");
  assert.equal(b.waiting(), "c,other");
});
await ok("1d. a row delivered in the other tab does not come back", async () => {
  const b = browser(), one = b.tab(), two = b.tab();
  b.helper = off;
  await one.rate("a"); await rest();
  b.helper = on;
  await two.store.flushVerdicts(); await rest();
  assert.equal(one.shows(), "");
  b.helper = off;
  await one.rate("b"); await rest();
  assert.equal(b.waiting(), "b");
  assert.equal(b.posts.filter((p) => p.body.option === "a").length, 2, "one that failed, one that landed");
});
await ok("1e. a row taken back while it is on its way does not come back when it fails", async () => {
  const b = browser(), one = b.tab();
  let fail; b.helper = () => new Promise((_, no) => { fail = no; });
  const going = one.rate("a"); await rest();
  one.store.dropOutbox([{ question: "q", option: "a" }]);
  fail(Error("off")); await going;
  assert.equal(b.waiting(), ""); assert.equal(one.shows(), "");
});
await ok("1f. both tabs' records of what was sent stay", async () => {
  const b = browser(), one = b.tab(), two = b.tab();
  await one.rate("a"); await two.rate("b"); await rest();
  assert.deepEqual(b.stored(SENT).map((x) => x.option).sort(), ["a", "b"]);
  assert.equal(one.store.useVerdictLog.getState().sent.length, 2);
});
await ok("1g. unreadable text in the store does not crash, and the row on screen is written back", async () => {
  const b = browser(), one = b.tab();
  b.helper = off;
  await one.rate("a");
  b.put(BOX, "{not json", null); await rest();
  assert.equal(one.shows(), "a");
  await one.rate("b");
  assert.equal(b.waiting(), "a,b");
  for (const raw of ["null", "[null, 3, {}]", "{}", "[", ""]) { const c = browser(); c.small.set(BOX, raw); assert.equal(c.tab().shows(), ""); }
});
await ok("1h. hearing the other tab writes nothing back", async () => {
  const b = browser(), one = b.tab(); await rest();
  let writes = 0; b.full = () => { writes++; return false; };
  b.put(BOX, JSON.stringify([row("other")]), null); await rest();
  assert.equal(one.shows(), "other"); assert.equal(writes, 0);
});

/* ---- 2. a full browser ---- */
const isFull = (k) => k === BOX || k === SENT;
await ok("2a. with no room in the small store the rating is still there after a reload", async () => {
  const b = browser({ full: isFull }), one = b.tab();
  b.helper = off;
  assert.match(await one.rate("a"), /Kept here/);
  const again = b.tab(); await rest(20);
  assert.equal(again.shows(), "a");
});
await ok("2b. when it can be kept nowhere J is told, and it still goes while the page is open", async () => {
  const b = browser({ full: isFull, big: false }), one = b.tab();
  b.helper = off;
  const says = await one.rate("a");
  assert.doesNotMatch(says, /Kept here/); assert.match(says, /^Not sent yet: .*browser is full.*stays open/);
  assert.doesNotMatch(one.store.useVerdictLog.getState().outbox[0].last, /Kept here/);
  b.put(BOX, "[]", null); await rest();
  assert.equal(one.shows(), "a", "it survives a re-read");
  b.helper = on; await one.store.flushVerdicts();
  assert.equal(one.shows(), "");
});
await ok("2c. a late restore brings back neither a delivered row nor one taken back, and keeps the rows already here", async () => {
  const b = browser(), landed = row("landed", 1), taken = row("taken", 2), waits = row("waits", 3);
  b.kv.set(BOX, JSON.stringify([landed, taken, waits]));
  b.small.set(BOX, JSON.stringify([landed]));
  b.helper = async (body) => { if (body.option === "landed") return { status: 200 }; throw Error("off"); };
  const one = b.tab();
  const flush = one.store.flushVerdicts();
  one.store.dropOutbox([{ question: "q", option: "taken" }]);
  const mine = one.rate("new");
  await flush; await mine; await rest(30);
  assert.equal(one.shows(), "new,waits");
});
await ok("2d. a full small store does not keep a row that landed, for another tab to send again", async () => {
  const b = browser(), one = b.tab();
  b.helper = off; await one.rate("a");
  b.full = (k, v) => k === BOX && v.length > b.small.get(BOX).length;
  await one.rate("b");
  b.helper = on; await one.store.flushVerdicts(); await rest(20);
  assert.equal(b.waiting(), ""); assert.equal(b.kv.has(BOX), false);
});
await ok("2e. a row only the big store holds, taken back in one tab, is not sent by the other", async () => {
  const b = browser({ full: isFull }), one = b.tab();
  b.helper = off; await one.rate("a");
  const two = b.tab(); await rest(20);
  assert.equal(two.shows(), "a");
  one.store.dropOutbox([{ question: "q", option: "a" }]); await rest(20);
  b.posts.length = 0; b.helper = on; await two.store.flushVerdicts();
  assert.equal(b.posts.length, 0);
});

/* ---- 3. one tab sends at a time ---- */
await ok("3a. two tabs resend at once: one post", async () => {
  const b = browser(); b.small.set(BOX, JSON.stringify([row("a")]));
  const one = b.tab(), two = b.tab();
  b.helper = async () => { await rest(10); return { status: 200 }; };
  await Promise.all([one.store.flushVerdicts(), two.store.flushVerdicts()]);
  await two.store.flushVerdicts();
  assert.equal(b.pressed(), "a"); assert.equal(b.waiting(), "");
});
await ok("3b. a press while the other tab sends is not a failure, and that tab takes it", async () => {
  const b = browser(); b.small.set(BOX, JSON.stringify([row("a", 1)]));
  const one = b.tab(), two = b.tab();
  b.helper = async () => { await rest(20); return { status: 200 }; };
  const flush = one.store.flushVerdicts(); await rest(5);
  assert.equal(await two.rate("b"), "");
  await flush;
  assert.equal(b.pressed(), "a,b"); assert.equal(b.waiting(), "");
});
await ok("3c. a new press in the same tab goes at once, also right after the last one", async () => {
  const b = browser(), one = b.tab();
  let land; b.helper = (body) => (body.option === "slow" ? new Promise((r) => { land = () => r({ status: 200 }); }) : on());
  const slow = one.rate("slow"); await rest();
  await one.rate("b"); await one.rate("c");
  assert.equal(b.pressed(), "slow,b,c");
  land(); await slow; await one.rate("d");
  assert.equal(b.pressed(), "slow,b,c,d"); assert.equal(b.waiting(), "");
});
await ok("3d. without navigator.locks it sends as before", async () => {
  const b = browser({ locks: false }), one = b.tab();
  assert.equal(await one.rate("a"), "");
  assert.equal(b.pressed(), "a"); assert.equal(b.waiting(), "");
});

/* ---- 4. a slow Helper ---- */
await ok("4. a press waits 12 s for the Helper, and our own time-out says slow, not away", async () => {
  const b = browser(), one = b.tab(); b.waits.length = 0;
  b.helper = (_, init) => new Promise((_ok, no) => init.signal.addEventListener("abort", () => no(Error("aborted"))));
  const going = one.rate("a"); await rest();
  assert.deepEqual(b.waits.map((w) => w.ms), [12_000]);
  b.waits[0].f();
  const says = await going;
  assert.match(says, /slow/); assert.match(says, /Kept here/); assert.doesNotMatch(says, /isn't answering/);
  b.helper = off;
  assert.match(await one.rate("b"), /isn't answering/);
});

/* ---- 5. a suggestion pressed after another was sent ---- */
const keep = await import(src("features/agents/coordpanel/groupDraft.ts").href), ask = await import(src("features/agents/askRow.ts").href);
await ok("5. an answer that lands late clears its own suggestion only", () => {
  const pick = (id, key, box = ask.emptyBox()) => ask.fillBox(box, { id }, ask.suggestAnswer(id, key, "Words " + key));
  const sent = pick("q1", "a"), second = pick("q2", "b"), letter = pick("q1", "b");
  assert.equal(keep.landedLater(second, sent), second, "another question");
  assert.equal(keep.landedLater(letter, sent), letter, "another letter of the same question");
  assert.equal(keep.landedLater(pick("q1", "a"), sent).text, "", "the same one, as a new object");
  const plain = { ...ask.emptyBox(), text: "hello" }, after = keep.landedLater(pick("q2", "b", plain), plain);
  assert.equal(after.text, second.text); assert.equal(after.aside.length, 0, "the message that went is not offered again");
  const other = pick("q2", "b", { ...ask.emptyBox(), text: "newer" });
  assert.equal(keep.landedLater(other, plain), other);
});

/* ---- 6. the record of rounds sent ---- */
await ok("6. a round sent in the other tab stays recorded when this one sends", async () => {
  const b = browser(), KEY = "polio.rounddesk.sent";
  const desk = () => { const t = b.tab(); return run("features/models/deskstore.ts", { zustand, "@/features/agents/context": { HELPER_ORIGIN: "http://helper.test" }, "@/features/agents/feed": { readLanes: async () => {}, useLive: { getState: () => ({ lanes: { feed: null } }) } }, "@/features/agents/lanes": {}, "./roundmix": {} }, t.globals); };
  const one = desk(), two = desk();
  assert.equal(await one.submitRound("r1", "", "x"), ""); await rest();
  assert.equal(await two.submitRound("r2", "", "x"), ""); await rest();
  assert.deepEqual(Object.keys(b.stored(KEY)).sort(), ["r1", "r2"]);
  assert.deepEqual(Object.keys(one.useRoundDesk.getState().sent).sort(), ["r1", "r2"]);
});

if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log("\nall ok  osw8-ratings-safe");
process.exit(0);
