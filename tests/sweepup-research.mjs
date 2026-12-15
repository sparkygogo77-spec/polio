/**
 * 🧺 SWEEPUP (NEONRESEARCH, audit 14c-7), the parts that run in Node:
 *  - docAt (the replay) shows only the events filled among the first n thoughts; it jumped ahead on base;
 *  - disk.ts parses a report again only when its file changed.
 *
 *   node tests/sweepup-research.mjs
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const F = await import("../src/features/research/format.ts");
const D = await import("../src/features/research/disk.ts");

const doc = F.readDoc({
  id: "t", kind: "timeline", title: "T", status: "done",
  events: [{ id: "e1", year: 1900, title: "A" }, { id: "e2", year: 1950, title: "B" }],
  thinking: [{ text: "first a thought" }, { text: "then e1", fills: "e1" }, { text: "then e2", fills: "e2" }, { text: "more" }],
});
assert.ok(doc, "the doc reads");
assert.equal(F.docAt(doc, 1).events.length, 0, "after one plain thought no event is shown (base showed e1)");
assert.equal(F.docAt(doc, 2).events.length, 1, "after the thought that fills e1, e1 is shown");
assert.equal(F.docAt(doc, 3).events.length, 2);
console.log("ok  replay shows the events filled so far, not ahead");

const dir = mkdtempSync(join(tmpdir(), "sweepup-research-"));
try {
  const file = join(dir, "r1.json");
  writeFileSync(file, JSON.stringify({ id: "r1", kind: "report", title: "One", status: "working" }));
  const a = D.readResearch(dir, "r1"), b = D.readResearch(dir, "r1");
  assert.equal(a?.title, "One");
  assert.equal(a, b, "an unchanged file gives the same parsed report (not parsed again)");
  writeFileSync(file, JSON.stringify({ id: "r1", kind: "report", title: "One, longer", status: "done" }));
  const t = new Date(Date.now() + 5000); utimesSync(file, t, t);
  assert.equal(D.readResearch(dir, "r1")?.title, "One, longer", "a changed file is read again");
  assert.equal(D.listResearch(dir).length, 1);
  console.log("ok  reports parsed once per change");
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log("sweepup-research: green");
