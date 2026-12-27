#!/usr/bin/env node
/**
 * The Builder keeps every note, mark, box and picture J makes: two tabs, a slow send, a full browser, another site.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/osw2-editor-keep.mjs
 *
 * No server and no browser: the real stores run in node on a small stand-in for the page's storage.
 *
 * Covers: src/features/docs/store.ts, src/features/docs/rules.ts, src/features/markup/boardEdits.ts, src/features/markup/edits.ts,
 * src/features/markup/kept.ts, src/features/markup/undo.ts, src/features/drawbox/store.ts, src/features/drawbox/boxes.ts,
 * src/features/pasteup/store.ts, src/features/pasteup/carry.ts, src/core/settings/heldStorage.ts, src/core/settings/store.ts,
 * src/features/markup/model/session.ts, src/features/markup/model/correction.ts
 */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") return next(new URL("../site.config.ts", import.meta.url).href, ctx);
    if (/^next\/[a-z-]+$/.test(spec)) return next(`${spec}.js`, ctx);
    return next(spec, ctx);
  },
});

/* ---------------------------------------------------------------- the stand-in page */
class Box {
  map = new Map(); full = () => false;
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { if (this.full(k)) throw new Error("QuotaExceededError"); this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
}
const local = new Box(), heard = {};
const tell = (type, e = {}) => { for (const f of heard[type] ?? []) f({ type, ...e }); };
globalThis.localStorage = local;
globalThis.window = {
  localStorage: local, innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, location: { origin: "http://test", pathname: "/builder", hostname: "test" },
  addEventListener: (t, f) => { (heard[t] ??= []).push(f); }, removeEventListener: () => {}, dispatchEvent: () => true,
  setTimeout: (...a) => setTimeout(...a), clearTimeout: (t) => clearTimeout(t),
};
globalThis.document = { visibilityState: "visible", addEventListener: () => {}, removeEventListener: () => {}, querySelector: () => null, querySelectorAll: () => [], documentElement: { style: {}, dataset: {} } };
/* The PC's Helper is off unless a check turns it on; no check reaches the network. */
let file = null;
globalThis.fetch = async () => { if (file === null) throw new Error("off"); return { ok: true, json: async () => ({ ok: true, text: file }) }; };
const rest = () => new Promise((r) => setTimeout(r, 0));

let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log(`ok - ${name}`); } catch (e) { fail++; console.log(`FAIL - ${name}\n${e.stack}`); } };
const stored = (k) => JSON.parse(local.getItem(k) ?? "null");

/* ---------------------------------------------------------------- 1 + 10: documents */
const { mergeDocs } = await import("../src/features/docs/rules.ts");
const D = await import("../src/features/docs/store.ts");
const doc = (text, edited, at, more = {}) => ({ file: "a.md", folder: "f", text, edited, at, ...more });

await ok("1. two stale lists with one edit each keep both, whichever saves last", () => {
  const a = { x: doc("x by A", true, 5), y: doc("", false, 1) }, b = { x: doc("", false, 1), y: doc("y by B", true, 6) };
  for (const m of [mergeDocs(a, b), mergeDocs(b, a)]) assert.deepEqual([m.x.text, m.y.text], ["x by A", "y by B"]);
});
await ok("1. an edited copy beats a newer read one; of two edits the newer stands", () => {
  assert.equal(mergeDocs({ x: doc("file", false, 99) }, { x: doc("mine", true, 5) }).x.text, "mine");
  for (const m of [mergeDocs({ x: doc("old", true, 5) }, { x: doc("new", true, 6) }), mergeDocs({ x: doc("new", true, 6) }, { x: doc("old", true, 5) })]) assert.equal(m.x.text, "new");
});
await ok("1. a document put back stays put back; an edit made after that stands, and the old edit still can't return", () => {
  const back = doc("file", false, 5, { back: 10 }), old = doc("old words", true, 5);
  for (const m of [mergeDocs({ x: back }, { x: old }), mergeDocs({ x: old }, { x: back })]) assert.equal(m.x.edited, false);
  const later = mergeDocs({ x: back }, { x: doc("typed again", true, 11) });
  assert.equal(later.x.text, "typed again");
  assert.equal(mergeDocs(later, { x: old }).x.text, "typed again");
});
await ok("1. a document only read keeps the words on screen when the stored one has none", () => {
  assert.equal(mergeDocs({ x: doc("on screen", false, 1) }, { x: doc("", false, 9) }).x.text, "on screen");
});
await ok("1. the store: saving keeps another tab's edit, and a tab hears the other one's", () => {
  const id = D.takeDoc({ file: "a.md", folder: "f" }, "first lines");
  D.typeDoc(id, "typed in this tab");
  local.setItem("polio.docs", JSON.stringify({ "f|b.md": { ...doc("typed in the other tab", true, Date.now()), file: "b.md" } }));
  tell("pagehide");
  assert.equal(stored("polio.docs")[id].text, "typed in this tab");
  assert.equal(stored("polio.docs")["f|b.md"].text, "typed in the other tab");
  const more = { ...stored("polio.docs"), "f|c.md": { ...doc("a third", true, Date.now()), file: "c.md" } };
  local.setItem("polio.docs", JSON.stringify(more));
  tell("storage", { key: "polio.docs", newValue: "x" });
  assert.equal(D.useDocs.getState().docs["f|c.md"].text, "a third");
});
await ok("1 + 10. Back to the file: with the Helper off his words stay; with the file read they go, and stay gone", async () => {
  const id = D.takeDoc({ file: "z.md", folder: "f" }, "first");
  await rest();
  D.typeDoc(id, "my words");
  D.backToFile(id);
  await rest();
  assert.deepEqual([D.useDocs.getState().docs[id].text, D.useDocs.getState().docs[id].edited], ["my words", true]);
  tell("pagehide");
  const stale = local.getItem("polio.docs");
  file = "the file"; D.backToFile(id);
  await rest(); await rest(); file = null;
  assert.deepEqual([D.useDocs.getState().docs[id].text, D.useDocs.getState().docs[id].edited], ["the file", false]);
  local.setItem("polio.docs", stale);
  tell("pagehide");
  assert.equal(stored("polio.docs")[id].edited, false);
});

/* ---------------------------------------------------------------- 2: board lines keep notes and pictures */
const K = await import("../src/features/markup/kept.ts");
const { useStudio } = await import("../src/features/studio/board/store/index.ts").catch(() => import("../src/features/studio/board/store.ts"));
const B = await import("../src/features/markup/boardEdits.ts");
const shot = (d) => ({ mime: "image/png", data: d });
const setKept = (edits, first = 1) => K.useKept.setState({ edits, pics: Object.fromEntries(edits.map((e) => [e.id, { sig: "", picture: null, chip: null, missing: [] }])), first, failed: "", view: null });
const area = (id, more = {}) => ({ id, kind: "area", note: "", after: [], box: { x: 0, y: 0, w: 20, h: 20 }, elements: [], ...more });

await ok("2. a board line said again, and lines folded by Save changes, keep every note and picture", async () => {
  K.loadKept(); setKept([]);
  const page = useStudio.getState().activePageId;
  const part = (id, x) => ({ id, pageId: page, x, y: 10, w: 50, h: 20, label: id, kind: "box", hooks: { "data-in": "k", "data-was": `${id === "p1" ? 10 : 100},10,50,20`, "data-name": id } });
  const pic = { id: "pic", pageId: page, x: 0, y: 0, w: 400, h: 300, label: "Piece", kind: "box", hooks: { "data-pick-key": "k" } };
  useStudio.setState({ nodes: [pic, part("p1", 40), part("p2", 160)] });
  assert.equal(B.syncBoardLines(), 2);
  K.setEdits((all) => all.map((e) => (e.boardOf === "p1" ? { ...e, note: "make it blue", shots: [shot("A")] } : { ...e, note: "and this\nround", shots: [shot("B"), shot("C")] })));
  useStudio.setState({ nodes: [pic, part("p1", 80), part("p2", 160)] });
  B.syncBoardLines();
  const line = K.useKept.getState().edits.find((e) => e.boardOf === "p1");
  assert.match(line.said, /70 px right/);
  assert.deepEqual([line.note, line.shots], ["make it blue", [shot("A")]]);
  assert.equal(await B.saveBoardChanges(), 2);
  const [one, ...others] = K.useKept.getState().edits;
  assert.equal(others.length, 0);
  assert.equal(one.board, "saved");
  assert.equal(one.note, "make it blue\nand this\nround");
  assert.deepEqual(one.shots, [shot("A"), shot("B"), shot("C")]);
});

/* ---------------------------------------------------------------- 3: a mark made while sending */
await ok("3. two sent, a third made meanwhile: the third stays, numbered on, with nothing left waiting on what went", () => {
  setKept([area(1), area(2)], 4);
  const sent = K.useKept.getState().edits;
  K.setEdits((all) => [...all, area(3, { after: [2] })]);
  K.setPics(3, { sig: "s", picture: shot("3"), chip: null, missing: [] });
  K.clearKept(sent);
  const s = K.useKept.getState();
  assert.deepEqual(s.edits.map((e) => [e.id, e.after]), [[3, []]]);
  assert.equal(K.shownN(0), 6);
  assert.deepEqual(Object.keys(s.pics), ["3"]);
});
await ok("3. a mark changed while sending stays; a copy read back from another tab still counts as sent; no list clears all", () => {
  setKept([area(1), area(2)]);
  const sent = K.useKept.getState().edits;
  K.useKept.setState({ edits: [structuredClone(sent[0]), { ...sent[1], note: "wait" }] });
  K.clearKept(sent);
  assert.deepEqual(K.useKept.getState().edits.map((e) => e.note), ["wait"]);
  assert.equal(K.useKept.getState().first, 2);
  K.clearKept();
  assert.equal(K.useKept.getState().edits.length, 0);
  assert.equal(K.useKept.getState().first, 3);
});

/* ---------------------------------------------------------------- 4 + 5: drawn boxes */
const X = await import("../src/features/drawbox/store.ts");
const box = (more = {}) => ({ parent: null, x: 0, y: 0, w: 80, h: 80, round: 0, prompt: "", iterations: 1, look: { fill: "", edge: "", ink: "" }, custom: false, ...more });
await ok("4. only the boxes that went leave; the tool stays on while one is left", () => {
  X.clearBoxes(); X.useDrawbox.setState({ on: true });
  const a = X.addBox(box()), b = X.addBox(box({ prompt: "b" }));
  const sent = X.useDrawbox.getState().boxes;
  X.patchBox(b, { prompt: "b, changed" });
  const c = X.addBox(box({ parent: a }));
  X.clearSent(sent);
  const s = X.useDrawbox.getState();
  assert.deepEqual(s.boxes.map((x) => [x.id, x.parent]), [[b, null], [c, null]]);
  assert.equal(s.on, true);
  assert.equal(s.selected, c);
  X.clearSent(s.boxes);
  assert.deepEqual([X.useDrawbox.getState().boxes.length, X.useDrawbox.getState().on], [0, false]);
});
await ok("5. a key the boxes use goes no further; one they don't use still reaches the board", () => {
  const press = (key, typing = null) => { const e = { key, target: { closest: () => typing }, stopped: false, prevented: false, stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } }; X.onBoxKey(e); return e.stopped && e.prevented; };
  X.clearBoxes(); X.useDrawbox.setState({ on: true });
  const a = X.addBox(box()); X.addBox(box({ parent: a })); X.select(a);
  assert.equal(press("Delete", { blur() {} }), false);
  assert.equal(X.useDrawbox.getState().boxes.length, 2);
  assert.equal(press("Backspace"), true);
  assert.equal(X.useDrawbox.getState().boxes.length, 0);
  assert.equal(press("Delete"), false);
  assert.equal(press("a"), false);
  let blurred = false;
  assert.equal(press("Escape", { blur() { blurred = true; } }), true);
  assert.deepEqual([blurred, X.useDrawbox.getState().on], [true, true]);
  assert.equal(press("Escape"), true);
  assert.equal(X.useDrawbox.getState().on, false);
});

/* ---------------------------------------------------------------- 6 + 8: pasted pictures */
const P = await import("../src/features/pasteup/store.ts");
const { useBuilds } = await import("../src/features/builds/store.ts");
/* A small IndexedDB: a request is done first, its transaction after it, and `breakPut` gives the transaction up. */
const blobs = new Map(); let breakPut = false, slow = null;
globalThis.indexedDB = { open: () => { const r = {}; queueMicrotask(() => { r.result = { objectStoreNames: { contains: () => true }, close() {}, transaction: () => {
  const t = {}; let bad = false;
  const run = (f) => { const q = {}; void (async () => { await rest(); if (slow) await slow; q.result = f(); q.onsuccess?.(); await rest(); if (bad) t.onabort?.(); else t.oncomplete?.(); })(); return q; };
  t.objectStore = () => ({ put: (v, k) => run(() => { if (breakPut) bad = true; else blobs.set(k, v); return k; }), get: (k) => run(() => blobs.get(k)), delete: (k) => run(() => void blobs.delete(k)) });
  return t; } }; r.onsuccess?.(); }); return r; } };
globalThis.Image = class { naturalWidth = 40; naturalHeight = 30; set src(_) { queueMicrotask(() => this.onload()); } };
const layer = (id, z = 1) => ({ id, x: 0, y: 0, w: 10, h: 10, nw: 10, nh: 10, type: "image/png", opacity: 1, z });
const site = (id) => useBuilds.setState({ activeId: id, projects: [{ id: "s1", name: "One", updatedAt: 1 }, { id: "s2", name: "Two", updatedAt: 1 }] });
const names = () => P.usePasteup.getState().layers.map((l) => l.id);
const put = () => P.addPicture(new Blob(["x"], { type: "image/png" }), { x: 100, y: 100 });
const key = (s) => `builder.pasteup.${s}`;

await ok("6. the old shared list moves to the open site once; if that can't be saved it is still there, and goes with the next save", async () => {
  local.setItem(key("board"), JSON.stringify([layer("old")]));
  local.setItem(key("s1"), JSON.stringify([layer("own")]));
  site("s1");
  local.full = (k) => k === key("s1");
  await P.loadBoard();
  assert.deepEqual(names(), ["own", "old"]);
  assert.deepEqual(stored(key("board")).map((l) => l.id), ["old"]);
  local.full = () => false;
  P.updateLayer("own", { x: 5 });
  assert.deepEqual(stored(key("s1")).map((l) => l.id), ["own", "old"]);
  assert.equal(local.getItem(key("board")), null);
  local.setItem(key("board"), JSON.stringify([layer("old2")]));
  site("s2"); await P.loadBoard();
  assert.deepEqual(names(), ["old2"]);
  assert.equal(local.getItem(key("board")), null);
  assert.deepEqual(stored(key("s2")).map((l) => l.id), ["old2"]);
});
await ok("6. two sites keep separate lists, a slow load of one never lands on the other, a paste stays on its own site", async () => {
  blobs.set("own", new Blob(["1"])); blobs.set("old2", new Blob(["2"]));
  let go; slow = new Promise((r) => { go = r; });
  site("s1"); const first = P.loadBoard();
  await rest();
  site("s2"); const second = P.loadBoard();
  go(); slow = null; await first; await second;
  assert.deepEqual([names(), Object.keys(P.usePasteup.getState().urls)], [["old2"], ["old2"]]);
  slow = new Promise((r) => { go = r; });
  const pasting = put();
  await rest();
  site("s1"); const third = P.loadBoard();
  go(); slow = null; const made = await pasting; await third;
  assert.ok(!names().includes(made.id));
  assert.ok(stored(key("s2")).some((l) => l.id === made.id));
  assert.equal(P.siteName(), "One");
});
await ok("8. a picture pasted while the others load keeps its picture", async () => {
  site("s2"); let go; slow = new Promise((r) => { go = r; });
  const loading = P.loadBoard();
  await rest(); slow = null;
  const made = await put();
  assert.ok(P.usePasteup.getState().urls[made.id]);
  go(); await loading;
  assert.ok(P.usePasteup.getState().urls[made.id] && P.usePasteup.getState().urls.old2);
});
await ok("8. a picture the browser could not keep is said, shown for now, and not listed for the next visit", async () => {
  breakPut = true; P.usePasteup.setState({ trouble: "" });
  const made = await put(); breakPut = false;
  assert.match(P.usePasteup.getState().trouble, /could not be kept/);
  assert.ok(names().includes(made.id));
  assert.ok(!stored(key("s2")).some((l) => l.id === made.id));
  local.full = () => true; P.usePasteup.setState({ trouble: "" });
  P.updateLayer("old2", { x: 9 }); local.full = () => false;
  assert.match(P.usePasteup.getState().trouble, /could not be saved/);
});

/* ---------------------------------------------------------------- 7: undo */
const { takeBack } = await import("../src/features/markup/undo.ts");
await ok("7. undo takes back the latest thing whichever kind it was", () => {
  const edits = [{ id: 1, kind: "stroke" }, { id: 2, kind: "move" }, { id: 3, kind: "create", ink: [[[0, 0]]] }];
  const list = ["e:1", "m:gun", "e:2", "e:3", "i:3"], on = (k) => k === "gun";
  assert.deepEqual(takeBack(list, edits, on), { does: "ink", id: 3 });
  edits[2].ink = [];
  assert.deepEqual(takeBack(list, edits, on), { does: "remove", id: 3 }); edits.pop();
  assert.deepEqual(takeBack(list, edits, on), { does: "remove", id: 2 }); edits.pop();
  assert.deepEqual(takeBack(list, edits, on), { does: "model" });
  assert.deepEqual(takeBack(["e:1", "e:9", "m:gone"], edits, on), { does: "remove", id: 1 });
  assert.deepEqual(takeBack([], edits, on), { does: "remove", id: 1 });
  assert.equal(takeBack([], [], on), null);
});

/* ---------------------------------------------------------------- 9: settings in a full browser */
const { heldStorage } = await import("../src/core/settings/heldStorage.ts");
await ok("9. a write that doesn't fit is held for this visit, and a later one that fits is stored", () => {
  const b = new Box(); b.map.set("k", "old"); b.full = () => true;
  const s = heldStorage(b);
  s.setItem("k", "new");
  assert.deepEqual([s.getItem("k"), b.getItem("k")], ["new", "old"]);
  b.full = () => false; s.setItem("k", "newer");
  assert.deepEqual([s.getItem("k"), b.getItem("k")], ["newer", "newer"]);
  b.full = () => true; s.setItem("k", "x"); s.removeItem("k");
  assert.equal(s.getItem("k"), null);
});
await ok("9. with the browser full a setting still tells its listeners and Reset all goes all the way", async () => {
  const S = await import("../src/core/settings/store.ts");
  S.registerSettingDefs([{ id: "t.a", default: 1 }, { id: "t.b", default: 1 }]);
  const said = []; S.onSettingChange((id, v) => said.push(`${id}=${v}`));
  local.full = () => true;
  S.setSetting("t.a", 2); S.setSetting("t.b", 2); S.useSettings.getState().resetAll();
  local.full = () => false;
  assert.deepEqual(said, ["t.a=2", "t.b=2", "t.a=1", "t.b=1"]);
});

/* ---------------------------------------------------------------- extra: a model's note changed while it is sent */
await ok("a note on a model given a picture or a colour while it is sent stays; an unchanged one goes", async () => {
  const { noteSig } = await import("../src/features/markup/model/correction.ts");
  const { Mark3d } = await import("../src/features/markup/model/session.ts");
  const note = (n) => ({ n, strokes: [], words: `note ${n}` });
  const m = new Mark3d({ overlay: { remove() {} } });
  m.corrections = [note(1), note(2), note(3)];
  const went = m.corrections.map((c) => ({ c, sig: noteSig(c) }));
  m.corrections[1].pics = [{ tag: 1, mime: "image/png", data: "abc" }];
  m.corrections[2] = { ...m.corrections[2], colour: "#ff0000" };
  m.sentOff(went, "");
  assert.deepEqual(m.corrections.map((c) => c.n), [2, 3]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
