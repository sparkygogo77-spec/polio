// Covers: src/features/verdict/autoSave.ts, src/features/models/float/RateDrawer.tsx, helper/server/lanes.ts
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import ts from "typescript";
import * as zustand from "zustand";
import * as draftRules from "../src/features/verdict/draftRules.ts";
import * as rules from "../src/features/verdict/verdictRules.ts";
import { pressLanes } from "../helper/server/lanes.ts";

// Run the actual store and drawer subscription with browser persistence and transport stubbed.
function load(name, imports) {
  const source = readFileSync(new URL(`../src/features/verdict/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", "require", "window", outputText)(exports, id => imports[id], { addEventListener() {} });
  return exports;
}

test("an open drawer recovers accidental clears but sends a rating only once", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const drafts = load("drafts", {
    zustand, "./draftRules": draftRules, "@/core/keepSmall": { restoreSmall() {}, saveSmall() {} },
  });
  const sent = [];
  const { recoverDraftOnClear, SAVE_AFTER_MS } = load("autoSave", {
    "./drafts": drafts, "./verdictRules": rules,
    "./verdictStore": {
      useTicked: { getState: () => ({ all: {} }) }, tickedOf: () => [],
      sendVerdict: async (q, o, level, words, opts) => sent.push(rules.verdictPress(q, o, level, words, opts.tags, opts.score)),
    },
  });
  let busy = false;
  t.after(recoverDraftOnClear("B23R", "A", () => busy));
  const current = () => drafts.useDrafts.getState().all.B23R?.A;
  const rating = { score: 9, words: "keep this", at: 123 };
  drafts.setDraft("B23R", "A", rating);
  drafts.setDraft("B23R", "A", null);
  assert.deepEqual(current(), rating);
  for (let i = 0; i < 8; i++) {
    t.mock.timers.tick(SAVE_AFTER_MS);
    await Promise.resolve();
    assert.equal(current(), undefined);
    assert.equal(sent.length, 1);
  }
  assert.deepEqual(sent[0], rules.verdictPress("B23R", "A", "again", rating.words, [], 9));
  drafts.setDraft("B23R", "A", { score: 10 });
  t.mock.timers.tick(SAVE_AFTER_MS);
  assert.equal(current().score, 10);
  busy = true;
  drafts.setDraft("B23R", "A", null);
  assert.equal(current(), undefined);
  assert.equal(sent.length, 1);
});

test("Helper acknowledges rapid retries once and keeps genuine edits", t => {
  const dir = mkdtempSync(join(tmpdir(), "verdict-loop-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "console-presses.json");
  const rating = rules.verdictPress("B23R", "A", "again", "", [], 9);
  function press(ms, body = rating) {
    const result = pressLanes(file, body, new Date(ms));
    assert.ok(result.ok, result.error);
    return result.at;
  }
  const first = press(0);
  press(500, { ...rating, option: "B" });
  assert.equal(press(1200), first);
  press(1300, rules.verdictPress("B23R", "A", "again", "", [], 8));
  press(1400);
  press(1500, { ...rating, text: rating.text + ": new note" });
  press(1600, { kind: "note", target: "B23R", text: "Took back: B23R" });
  press(1700, { ...rating, text: rating.text + ": new note" });
  press(8000, { ...rating, text: rating.text + ": new note" }); // 🧹 DUPEGUARD: inside 10 minutes it is the same press
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")).map(p => Date.parse(p.at)),
    [0, 500, 1300, 1400, 1500, 1600, 1700]);
});
