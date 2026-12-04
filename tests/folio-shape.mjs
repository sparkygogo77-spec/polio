/**
 * 📄 FOLIO: the paper file and the model computed from it. Plain node, no server.
 *   node tests/folio-shape.mjs
 */
import assert from "node:assert/strict";
import { applyEdits, bytesOf, parseFolio, sectionsOf, shape, sourcesOf, toFolio } from "../src/features/folio/format.ts";
import { SAMPLE } from "../src/features/folio/sample.ts";
import { readDoc } from "../src/features/research/format.ts";

const doc = readDoc({
  version: 1, kind: "report", id: "t", title: "T", question: "Q?",
  sections: [
    { id: "a", heading: "A", body: "one two", claims: [{ text: "x", sources: ["s1", "s2"] }] },
    { id: "b", heading: "B", body: "three", claims: [{ text: "y", sources: ["s1", "nope"] }] },
  ],
  sources: [{ id: "s1", title: "S1" }, { id: "s2", title: "S2" }],
});
const folio = toFolio(doc);
const order = ["h-a", "t-a", "c-a-0", "h-b", "t-b", "c-b-0", "src-s1", "src-s2"];
assert.deepEqual(folio.blocks.map((b) => b.id), order, "report order kept");
assert.deepEqual(parseFolio(JSON.stringify(folio)), folio, "there and back");
assert.equal(parseFolio("not json"), null);
assert.equal(parseFolio({}), null);

for (const f of [folio, SAMPLE]) {
  const parts = shape(f);
  const of = (k) => parts.filter((p) => p.kind === k);
  const refs = f.blocks.filter((b) => b.kind === "claim").reduce((n, b) => n + (b.refs?.length ?? 0), 0);
  assert.equal(of("sheet").length, sectionsOf(f).length, "one sheet per section");
  assert.equal(of("pin").length, sourcesOf(f).length, "one pin per source");
  assert.equal(of("link").length, refs, "one link per claim ref");
  assert.deepEqual(shape(f), parts, "same file, same model");
  assert.ok(parts.every((p) => [...p.pos, ...p.size, p.turn].every(Number.isFinite)));
  assert.equal(new Set(parts.map((p) => p.id)).size, parts.length, "part ids are unique");
}

const edited = applyEdits(folio, { "t-a": "one two and a good many more words than before" });
assert.notDeepEqual(shape(edited), shape(folio), "an edit changes the model");

assert.deepEqual(parseFolio(JSON.stringify(SAMPLE)), SAMPLE, "the sample is a clean folio");
assert.ok(bytesOf(SAMPLE) < 8192, `sample is ${bytesOf(SAMPLE)} bytes`);
assert.deepEqual(shape(parseFolio({ blocks: [] })), [], "an empty paper has no parts");

console.log(`folio-shape: ok (sample ${bytesOf(SAMPLE)} bytes, ${shape(SAMPLE).length} parts)`);
