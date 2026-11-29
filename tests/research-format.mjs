// 📚 RESEARCH: the file research and timeline chats write, read safely; the replay that shows it compiling; the
// timeline's matrix; the helper serving these files (only from their own folder); and the samples, every claim and
// event tied to a source that is a real web page. No server: `node tests/research-format.mjs`. Red on base (no files).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const F = await import("../src/features/research/format.ts");
const S = await import("../src/features/research/sample.ts");
const L = await import("../helper/server/lanes.ts");
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("ok -", name); };

ok("a bad file is dropped, never thrown", () => {
  assert.equal(F.readDoc(null), null);
  assert.equal(F.readDoc({ id: "../etc" }), null);
  const d = F.readDoc({ id: "x", sources: [{ id: "a", title: "A", url: "javascript:alert(1)" }], matrix: { depth: 9 } });
  assert.equal(d.sources[0].url, "", "only http(s) links survive");
  assert.equal(d.matrix.depth, 3);
  assert.equal(d.kind, "report");
});

for (const raw of S.SAMPLES) {
  const d = F.readDoc(raw);
  ok(`sample ${raw.id}: every source a web page, every claim and event sourced`, () => {
    assert.ok(d && d.sources.length >= 10);
    for (const s of d.sources) assert.match(s.url, /^https:\/\//);
    const ids = new Set(d.sources.map((s) => s.id));
    for (const s of d.sections) for (const c of s.claims) { assert.ok(c.sources.length); c.sources.forEach((x) => assert.ok(ids.has(x), x)); }
    for (const e of d.events) { assert.ok(e.sources.length, e.id); e.sources.forEach((x) => assert.ok(ids.has(x), x)); }
    assert.ok(d.closing.summary && d.closing.consensus && d.closing.thesis);
  });
}

const rep = F.readDoc(S.SAMPLE_REPORT);
ok("the replay fills sections as thoughts arrive", () => {
  const early = F.docAt(rep, 3);
  assert.equal(early.status, "working");
  assert.deepEqual(early.sections.map((s) => [s.id, s.status]), [["origins", "writing"]]);
  const later = F.docAt(rep, 6);
  assert.equal(later.sections[0].status, "done");
  assert.equal(later.closing.summary, "");
  assert.equal(F.docAt(rep, rep.thinking.length), rep);
  assert.ok(F.progressOf(early) < F.progressOf(later));
});

const tl = F.readDoc(S.SAMPLE_TIMELINE);
ok("the matrix: depth hides the in-between, bands follow eras or themes", () => {
  const all = F.eventsFor(tl, { ...F.MATRIX_DEFAULT, depth: 3 }).length;
  const ev = F.eventsFor(tl, { ...F.MATRIX_DEFAULT, depth: 2 }).length;
  const turning = F.eventsFor(tl, { ...F.MATRIX_DEFAULT, depth: 1 });
  assert.ok(all > ev && ev > turning.length && turning.length >= 5);
  assert.ok(turning.every((e) => e.weight === 3));
  assert.deepEqual(F.bandsFor(tl, F.MATRIX_DEFAULT).map((b) => b.id), ["run", "pedal", "safety", "century", "now"]);
  assert.ok(F.bandsFor(tl, { ...F.MATRIX_DEFAULT, group: "theme" }).some((b) => b.name === "People"));
  assert.equal(F.bandsFor(tl, { ...F.MATRIX_DEFAULT, group: "none" }).length, 1);
});

ok("the helper serves a research file, and no other JSON", () => {
  const root = mkdtempSync(join(tmpdir(), "rs-"));
  mkdirSync(join(root, "open", "research"), { recursive: true });
  writeFileSync(join(root, "open", "research", "bike.json"), "{}");
  writeFileSync(join(root, "lanes.json"), "{}");
  assert.equal(L.lanesFileAt(root, "open/research/bike.json")?.type, "application/json; charset=utf-8");
  assert.equal(L.lanesFileAt(root, "lanes.json"), null);
  assert.equal(L.lanesFileAt(root, "open/research/../../lanes.json"), null);
});

const D = await import("../src/features/research/disk.ts");
ok("listResearch reads the samples written to a folder", () => {
  const dir = mkdtempSync(join(tmpdir(), "rs-"));
  writeFileSync(join(dir, "sample-bicycle-report.json"), JSON.stringify(S.SAMPLE_REPORT));
  writeFileSync(join(dir, "index.json"), "{}");
  writeFileSync(join(dir, "broken.json"), "{");
  const rows = D.listResearch(dir);
  assert.deepEqual(rows.map((r) => r.id), ["sample-bicycle-report"]);
  assert.equal(D.readResearch(dir, "../x"), null);
});
console.log(`${n} passed`);
