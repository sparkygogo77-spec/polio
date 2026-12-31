// 🧹 DUPEGUARD (J, 30 Dec 2026): one press saves one rating. The Helper's guard, and two tabs sharing one draft.
// node tests/press-dedupe.mjs
// Covers: helper/server/lanes.ts, src/features/verdict/autoSave.ts, src/features/verdict/drafts.ts
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import ts from "typescript";
import * as zustand from "zustand";
import { pressLanes } from "../helper/server/lanes.ts";
import * as draftRules from "../src/features/verdict/draftRules.ts";
import * as rules from "../src/features/verdict/verdictRules.ts";

const MIN = 60_000;
const rate = (score, words = "", option = "take") => rules.verdictPress("take:gun", option, "again", words, [], score);
function desk(t) {
  const dir = mkdtempSync(join(tmpdir(), "press-dedupe-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "console-presses.json");
  return {
    press(ms, body) { const r = pressLanes(file, body, new Date(ms)); assert.ok(r.ok, r.error); return Date.parse(r.at); },
    kept: () => JSON.parse(readFileSync(file, "utf8")).map((p) => Date.parse(p.at)),
  };
}

test("the same rating inside 10 minutes is answered OK and written once; 11 minutes later it is kept", (t) => {
  const d = desk(t);
  d.press(0, rate(9));
  assert.equal(d.press(9 * MIN, rate(9)), 0, "answered with the first press's time");
  d.press(11 * MIN, rate(9));
  assert.deepEqual(d.kept(), [0, 11 * MIN]);
});
test("a changed score, going back to it, new words and another option are all kept", (t) => {
  const d = desk(t);
  d.press(0, rate(9)); d.press(1, rate(8)); d.press(2, rate(9)); d.press(3, rate(9, "make it wider")); d.press(4, rate(9, "", "B"));
  assert.deepEqual(d.kept(), [0, 1, 2, 3, 4]);
});
test("a pick that moves A, B, A is three presses; A, A is one; said words are never dropped", (t) => {
  const d = desk(t), pick = (option) => ({ kind: "verdict", target: "round-1", option, level: "pick" });
  d.press(0, pick("A")); d.press(1, pick("A")); d.press(2, pick("B")); d.press(3, pick("A"));
  const say = { kind: "say", target: "chat", text: "yes" };
  d.press(4, say); d.press(5, say);
  assert.deepEqual(d.kept(), [0, 2, 3, 4, 5]);
});

test("two tabs with the same model open send one press once, and stay quiet", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const disk = new Map(), tabs = [], sent = [];
  const localStorage = { getItem: (k) => disk.get(k) ?? null };
  function tab(name) {
    const storage = [];
    const window = { addEventListener: (type, fn) => { if (type === "storage") storage.push(fn); } };
    const load = (file, imports) => {
      const { outputText } = ts.transpileModule(readFileSync(new URL(`../src/features/verdict/${file}.ts`, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
      const exports = {};
      new Function("exports", "require", "window", "localStorage", outputText)(exports, (id) => imports[id], window, localStorage);
      return exports;
    };
    const me = { storage };
    const saveSmall = (k, v) => { if (disk.get(k) === v) return; disk.set(k, v); for (const other of tabs) if (other !== me) queueMicrotask(() => other.storage.forEach((fn) => fn({ key: k }))); };
    me.drafts = load("drafts", { zustand, "./draftRules": draftRules, "@/core/keepSmall": { restoreSmall() {}, saveSmall } });
    const auto = load("autoSave", { "./drafts": me.drafts, "./verdictRules": rules, "./verdictStore": { useTicked: { getState: () => ({ all: {} }) }, tickedOf: () => [], sendVerdict: async (q, o) => { sent.push(`${name}:${q}:${o}`); } } });
    t.after(auto.recoverDraftOnClear("take:gun", "take", () => false)); // both have the rating drawer open
    me.wait = auto.SAVE_AFTER_MS;
    tabs.push(me);
    return me;
  }
  const a = tab("a"), b = tab("b");
  a.drafts.setDraft("take:gun", "take", { score: 9, at: 1 });
  await new Promise((r) => setImmediate(r));
  assert.equal(b.drafts.useDrafts.getState().all["take:gun"].take.score, 9, "the other tab shows it");
  /* Small steps, so what one tab stores reaches the other before its next timer, as in a real browser. */
  for (let i = 0; i < 150; i++) { t.mock.timers.tick(a.wait / 12); await new Promise((r) => setImmediate(r)); }
  assert.deepEqual(sent, ["a:take:gun:take"]);
});
