// Covers: src/features/agents/coordpanel/sentNotes.ts, src/features/verdict/roundSend.ts, src/features/verdict/verdictStore.ts
/**
 * The notes and rounds J sent stay when a second tab is open or the browser is full. The real stores run here, one copy
 * per "tab", over one stand-in browser (small store, big store, storage events, channels) and a stand-in Helper.
 * No server, no browser. `node ... osw9-ratings-land.mjs 1b` runs one check.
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
const draftRules = await import(src("features/verdict/draftRules.ts").href);
const NOTES = "polio.sentNotes.v1", ROUNDS = "polio.round.sent", BOX = outbox.OUTBOX_KEY;
const code = new Map();
function run(file, imports, globals) {
  if (!code.has(file)) code.set(file, ts.transpileModule(readFileSync(src(file), "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText);
  const exports = {};
  new Function("exports", "require", ...Object.keys(globals), code.get(file))(exports, (id) => { if (!(id in imports)) throw Error("no stand-in for " + id); return imports[id]; }, ...Object.values(globals));
  return exports;
}
const rest = (ms = 5) => new Promise((r) => setTimeout(r, ms));

/** One browser; `b.full(key, text, tab)` says which writes the small store refuses. */
function browser() {
  const small = new Map(), kv = new Map(), tabs = [], posts = [];
  const b = { small, kv, tabs, posts, full: () => false, helper: async () => 200, notesBackup: null };
  const later = (r, name, value) => { setTimeout(() => { r.result = value(); r[name]?.(); }); return r; };
  const indexedDB = { open: () => later({}, "onsuccess", () => ({ transaction: () => {
    const t = { objectStore: () => ({ get: (k) => later({}, "onsuccess", () => kv.get(k)), put: (v, k) => { kv.set(k, v); }, delete: (k) => { kv.delete(k); } }) };
    setTimeout(() => t.oncomplete?.());
    return t;
  } })) };
  const heard = (me, key, oldValue, newValue) => { for (const t of tabs) if (t !== me) queueMicrotask(() => (t.hears.storage ?? []).forEach((f) => f({ key, oldValue, newValue }))); };
  b.write = (k, v, me) => { const old = small.get(k) ?? null; small.set(k, v); if (old !== v) heard(me, k, old, v); };
  b.stored = (k) => JSON.parse(small.get(k) ?? "[]");
  b.tab = () => {
    const me = { hears: {}, channels: [], writes: 0 };
    tabs.push(me);
    const localStorage = {
      getItem: (k) => small.get(k) ?? null,
      setItem: (k, v) => { me.writes++; if (b.full(k, v, me)) throw Error("QuotaExceededError"); b.write(k, v, me); },
      removeItem: (k) => { small.delete(k); },
    };
    const window = { localStorage, addEventListener: (n, f) => { (me.hears[n] ??= []).push(f); }, dispatchEvent: () => true };
    class BroadcastChannel {
      constructor(name) { this.name = name; me.channels.push(this); }
      postMessage(m) { const data = structuredClone(m); for (const t of tabs) if (t !== me) for (const c of t.channels) if (c.name === this.name) queueMicrotask(() => c.onmessage?.({ data })); }
    }
    me.globals = {
      window, localStorage, indexedDB, BroadcastChannel, navigator: {}, setInterval: () => 0, clearTimeout: () => {},
      CustomEvent: class { constructor(type, o) { this.type = type; Object.assign(this, o); } },
      setTimeout: (f, ms) => (ms >= 1000 ? 0 : setTimeout(f, ms)),
      fetch: async (url, init) => { posts.push(JSON.parse(init.body)); const status = await b.helper(); return { ok: status < 400, status, json: async () => ({ ok: status < 400 }) }; },
    };
    return me;
  };
  b.close = (t) => { tabs.splice(tabs.indexOf(t), 1); };
  /** A tab with the sent notes; the big store's copy is `b.notesBackup`, as NoteStack.tsx keeps it. */
  b.notes = () => {
    const t = b.tab(), n = run("features/agents/coordpanel/sentNotes.ts", { zustand }, t.globals);
    n.onSentWrite((list) => { b.notesBackup = structuredClone(list); });
    n.loadSentNotes();
    return Object.assign(t, n, { shows: () => n.useSentNotes.getState().list.map((x) => x.text).join() });
  };
  /** A tab with the ratings store and, over it, the rounds. */
  b.rounds = () => {
    const t = b.tab(), keepSmall = run("core/keepSmall.ts", {}, t.globals), back = new Set();
    const store = run("features/verdict/verdictStore.ts", { zustand, "@/features/agents/context": { HELPER_ORIGIN: "http://helper.test" }, "@/core/keepSmall": keepSmall, "./verdictRules": rules, "./outbox": outbox }, t.globals);
    const useDrafts = zustand.create(() => ({ all: {} }));
    const drafts = {
      useDrafts, setTookBack: (id, on) => { if (on) back.add(id); else back.delete(id); },
      clearDrafts: (rows) => useDrafts.setState({ all: draftRules.dropRows(useDrafts.getState().all, rows) }), restoreDrafts: () => {},
    };
    const r = run("features/verdict/roundSend.ts", {
      zustand, "@/core/keepSmall": keepSmall, "@/features/agents/feed": { readLanes: async () => {}, unanswerHere: () => {} }, "@/features/rounds/rates": { scaleScore: () => undefined },
      "@/features/markup/model/noteWords": { noteSent: () => {} }, "./drafts": drafts, "./draftRules": draftRules, "./verdictRules": rules, "./verdictStore": store, "./outbox": outbox,
    }, t.globals);
    return Object.assign(t, {
      store, useSentRounds: r.useSentRounds, takeBack: r.takeBack, sendRound: r.sendRound,
      send: async (id) => { useDrafts.setState({ all: { [id]: { A: { score: 7, at: Date.now() } } } }); assert.equal(await r.sendRound({ id }), ""); await rest(); },
      shows: () => r.useSentRounds.getState().list.map((x) => x.id).join(),
      waits: () => store.useVerdictLog.getState().outbox.map((x) => x.option).sort().join(),
    });
  };
  return b;
}
const texts = (b) => b.stored(NOTES).map((n) => n.text).join();
const note = (id, at) => ({ id, text: id, at: new Date(at).toISOString() });
const sentRound = (id, at) => ({ id, title: id, at, said: "", rows: [] });

/* ---- 1. the notes J sent ---- */
await ok("1a. a note sent in one tab stays when the other tab sends", async () => {
  const b = browser(), one = b.notes(), two = b.notes();
  one.keepSentNotes("a"); two.keepSentNotes("b"); await rest();
  assert.equal(texts(b), "a,b"); assert.equal(one.shows(), "a,b"); assert.equal(two.shows(), "a,b");
  assert.equal(new Set(b.stored(NOTES).map((n) => n.id)).size, 2);
});
await ok("1b. the other tab's note shows here at once, without typing itself in or a write", async () => {
  const b = browser(), one = b.notes(), two = b.notes(); two.writes = 0;
  const [n] = one.keepSentNotes("a"); await rest();
  assert.equal(two.shows(), "a"); assert.equal(two.writes, 0);
  assert.equal(two.useSentNotes.getState().typing[n.id], undefined);
  assert.notEqual(one.useSentNotes.getState().typing[n.id], undefined);
});
await ok("1c. an edit here and a tag, a reply and a picture taken off there all stay", async () => {
  const b = browser(), one = b.notes(), two = b.notes();
  const [x, y, z, p] = one.keepSentNotes("x\ny\nz\np [pic 1]"); await rest();
  one.editSentNote(x.id, "x2"); two.tagNote(y.id, () => ["fix"]);
  one.keepLed(z.id, [{ code: "C1", words: "Done", state: "built" }], 4); two.dropNotePicture(p.id, 1); await rest();
  const at = Object.fromEntries(b.stored(NOTES).map((n) => [n.id, n]));
  assert.equal(at[x.id].text, "x2"); assert.deepEqual(at[y.id].tags, ["fix"]); assert.equal(at[z.id].replyNumber, 4); assert.equal(at[p.id].text, "p");
  assert.deepEqual(one.useSentNotes.getState().list, two.useSentNotes.getState().list);
});
await ok("1d. a dropped note stays dropped: after a send in the other tab, a late big-store copy, and a reload", async () => {
  const b = browser(), one = b.notes(), two = b.notes();
  const [a] = one.keepSentNotes("a\nb"); await rest();
  const old = structuredClone(b.notesBackup);
  one.dropSentNote(a.id); two.keepSentNotes("c"); await rest();
  assert.equal(texts(b), "b,c");
  two.adoptBackup(old); assert.equal(two.shows(), "b,c");
  const again = b.notes(); again.adoptBackup(old);
  assert.equal(again.shows(), "b,c"); assert.equal(texts(b), "b,c");
});
await ok("1e. unreadable or missing text changes nothing on screen, and the next note writes the list back", async () => {
  for (const raw of ["{not json", "{}", "null", ""]) {
    const b = browser(), one = b.notes();
    one.keepSentNotes("a"); b.write(NOTES, raw, null); await rest();
    assert.equal(one.shows(), "a", raw);
    one.keepSentNotes("b"); assert.equal(texts(b), "a,b", raw);
  }
});
await ok("1f. a full browser: a note that could not be stored stays in its tab and in the big store's copy", async () => {
  const b = browser(), one = b.notes(), two = b.notes();
  one.keepSentNotes("a"); await rest();
  b.full = (k, v, t) => t === one && v.length > b.small.get(NOTES).length;
  one.keepSentNotes("only here"); assert.equal(texts(b), "a"); await rest();
  two.keepSentNotes("c"); await rest();
  assert.equal(one.shows(), "a,only here,c");
  assert.deepEqual(b.notesBackup.map((n) => n.text), ["a", "only here", "c"]);
  b.full = () => false; one.keepSentNotes("d"); await rest();
  assert.equal(texts(b), "a,only here,c,d"); assert.equal(two.shows(), "a,only here,c,d");
});
await ok("1g. a full browser: an edit kept here joins the other tab's tag on the same note, and a drop still leaves the store", async () => {
  const b = browser(), one = b.notes(), two = b.notes();
  const [a, z] = one.keepSentNotes("a\nz"); await rest();
  b.full = (k, v, t) => t === one && k === NOTES && v.length > b.small.get(NOTES).length;
  one.editSentNote(a.id, "a much longer text than there is room for in the store");
  two.tagNote(a.id, () => ["fix"]); await rest();
  const mine = one.useSentNotes.getState().list[0];
  assert.match(mine.text, /^a much longer/); assert.deepEqual(mine.tags, ["fix"]);
  one.dropSentNote(z.id); await rest();
  assert.equal(b.stored(NOTES).some((n) => n.id === z.id), false); assert.equal(two.shows().includes("z"), false);
});
await ok("1h. the newest 80 stay, in the order of time", async () => {
  const b = browser(); b.small.set(NOTES, JSON.stringify(Array.from({ length: 80 }, (_, i) => note("n" + i, 1000 + i))));
  const one = b.notes(), two = b.notes();
  one.keepSentNotes("a"); two.keepSentNotes("b"); await rest();
  const list = b.stored(NOTES).map((n) => n.text);
  assert.equal(list.length, 80); assert.equal(list[0], "n2"); assert.deepEqual(list.slice(-2), ["a", "b"]);
});
await ok("1i. a change that changes nothing makes no new list (the ticks' effect would run for ever)", async () => {
  const b = browser(), one = b.notes(), [a] = one.keepSentNotes("a"), was = one.useSentNotes.getState().list;
  one.keepLed(a.id, []); one.keepLed("nobody", []);
  assert.equal(one.useSentNotes.getState().list, was);
});

/* ---- 2. the rounds J sent ---- */
await ok("2a. a round sent in one tab stays when the other sends, and either tab can take it back", async () => {
  const b = browser(), one = b.rounds(), two = b.rounds(); await rest();
  await one.send("r1"); await two.send("r2");
  assert.deepEqual(b.stored(ROUNDS).map((r) => r.id), ["r1", "r2"]); assert.equal(one.shows(), "r1,r2");
  b.posts.length = 0; assert.equal(await two.takeBack("r1"), ""); await rest();
  assert.equal(b.posts.filter((p) => p.kind === "note" && p.target === "r1").length, 1, "its chat is told");
  assert.equal(one.shows(), "r2");
  await one.send("r3");
  assert.deepEqual(b.stored(ROUNDS).map((r) => r.id), ["r2", "r3"]);
  await one.send("r1"); assert.equal(two.shows(), "r2,r3,r1", "sent again, it counts again");
});
await ok("2b. the big store's copy joins the list by round, and what was taken back does not return with it", async () => {
  const b = browser();
  b.small.set(ROUNDS, JSON.stringify([sentRound("small", 1), sentRound("taken", 2)]));
  b.kv.set(ROUNDS, JSON.stringify([sentRound("taken", 2), sentRound("big", 3)]));
  const one = b.rounds();
  await one.takeBack("taken"); await rest(30);
  assert.equal(one.shows(), "small,big");
});
await ok("2c. a full browser: a round only the big store has outlives the other tab's Send and a reload", async () => {
  const b = browser(), one = b.rounds(), two = b.rounds(); await rest();
  b.full = (k, v, t) => k === ROUNDS && t === one;
  await one.send("r1"); await rest(20);
  b.close(one);
  await two.send("r2"); await rest(20);
  const again = b.rounds(); await rest(30);
  assert.equal(again.shows(), "r1,r2");
});
await ok("2d. the newest 40 stay; bad text changes nothing; a round on screen stays the same object", async () => {
  const b = browser(); b.small.set(ROUNDS, JSON.stringify(Array.from({ length: 40 }, (_, i) => sentRound("n" + i, 1000 + i))));
  const one = b.rounds(), two = b.rounds(); await rest();
  await one.send("a");
  assert.equal(b.stored(ROUNDS).length, 40); assert.equal(b.stored(ROUNDS)[0].id, "n1"); assert.equal(two.useSentRounds.getState().list.at(-1).id, "a");
  const last = two.useSentRounds.getState().list.at(-1);
  await one.takeBack("n5"); await rest();
  assert.equal(two.useSentRounds.getState().list.at(-1), last, "the panels would take a new object for a new Send");
  b.write(ROUNDS, "{not json", null); await rest();
  assert.equal(two.useSentRounds.getState().list.length, 39);
});

/* ---- 3. a waiting rating only the big store has ---- */
await ok("3a. it outlives a save in the other tab that fits, and a reload", async () => {
  const b = browser(), one = b.rounds(), two = b.rounds(); await rest(20);
  b.helper = async () => { throw Error("off"); };
  const rate = (t, option) => t.store.sendVerdict("q", option, "again", "", { answer: false });
  b.full = (k, v, t) => k === BOX && t === one;
  await rate(one, "a"); await rest(20);
  assert.equal(b.small.has(BOX), false); assert.match(b.kv.get(BOX), /"option":"a"/, "only the big store has it");
  await rate(two, "b"); await rest(20);
  b.close(one);
  const again = b.rounds(); await rest(30);
  assert.equal(again.waits(), "a,b");
});
await ok("3b. taken back or delivered in the other tab, it does not return here", async () => {
  const b = browser(), one = b.rounds(), two = b.rounds(); await rest(20);
  b.helper = async () => { throw Error("off"); };
  b.full = (k, v, t) => k === BOX && t === one;
  await one.store.sendVerdict("q", "a", "again", "", { answer: false });
  await one.store.sendVerdict("q", "c", "again", "", { answer: false }); await rest(20);
  two.store.dropOutbox([{ question: "q", option: "a" }]); await rest(20);
  assert.equal(one.waits(), "c");
  b.helper = async () => 200; b.posts.length = 0;
  await two.store.flushVerdicts(); await rest(20); await one.store.flushVerdicts();
  assert.deepEqual(b.posts.map((p) => p.option), ["c"]); assert.equal(one.waits(), "");
});

if (bad) { console.log(`\n${bad} failed`); process.exit(1); }
console.log("\nall ok  osw9-ratings-land");
process.exit(0);
