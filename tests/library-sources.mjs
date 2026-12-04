// Needs no server. node tests/library-sources.mjs
import assert from "node:assert/strict";
import { readDoc } from "../src/features/research/format.ts";
import { sortSources, stanceInfo, shortDate, daysAgo, linkTerms } from "../src/features/research/library.ts";

const S = (id, o) => ({ id, title: id, url: `https://${id}.com/x`, ...o });
const list = [
  S("a", { published: "2026-11-30", publisher: "OpenAI", publisherKind: "lab", stance: "supports", reach: { level: 2, audiences: [] } }),
  S("b", { published: "2026-02-05", publisher: "arXiv", publisherKind: "preprint", stance: "contradicts", reach: { level: 5, audiences: [] } }),
  S("c", { published: "2026-06", publisher: "OpenAI", publisherKind: "lab" }),
  S("d", {}),
];
const ids = (groups) => groups.flatMap((g) => g.items.map((s) => s.id)).join("");
assert.equal(ids(sortSources(list, "newest")), "acbd");
assert.equal(ids(sortSources(list, "oldest")), "bcad");
assert.equal(ids(sortSources(list, "reach")), "bacd");
const pub = sortSources(list, "publisher");
assert.deepEqual(pub.map((g) => [g.name, g.items.length]), [["OpenAI", 2], ["arXiv", 1], ["Not recorded", 1]]);
assert.deepEqual(sortSources(list, "stance").map((g) => g.name), ["Supports", "Contradicts", "Not recorded"]);
assert.deepEqual(sortSources(list, "kind").map((g) => g.name), ["lab", "preprint", "Not recorded"]);

assert.deepEqual([stanceInfo("supports"), stanceInfo("contradicts"), stanceInfo("complicates"), stanceInfo("neutral"), stanceInfo(undefined)].map((s) => `${s.tone}:${s.word}`),
  ["green:Supports", "red:Contradicts", "amber:Complicates", "grey:Neutral", "grey:Not recorded"]);

assert.equal(shortDate({ published: "2026-11-30" }), "30 Nov 2026");
assert.equal(shortDate({ published: "2026-06", publishedGuess: true }), "about Jun 2026");
assert.equal(shortDate({ published: "2026" }), "2026");
assert.equal(shortDate({ date: "5 Feb 2026" }), "5 Feb 2026");
assert.equal(shortDate({}), "not recorded");
assert.equal(daysAgo("2026-11-30", Date.UTC(2026, 11, 4)), "4 days ago");
assert.equal(daysAgo("2026-06", Date.UTC(2026, 11, 4)), "");

const terms = [{ id: "h", term: "harness", aliases: ["harness engineering"], def: "x" }, { id: "e", term: "eval", aliases: [], def: "y" }];
const para = "Harness engineering beats a bare harness; evaluate the eval.\n\nThe harness again.";
const got = linkTerms(para, terms);
assert.equal(got.length, 2, "two paragraphs");
assert.deepEqual(got[0].filter((p) => p.term).map((p) => [p.text, p.term]), [["Harness engineering", "h"], ["eval", "e"]]);
assert.deepEqual(got[1].filter((p) => p.term).map((p) => p.text), ["harness"]);
assert.equal(got[0].map((p) => p.text).join(""), para.split("\n\n")[0], "no text lost, no nesting");

const old = readDoc({ version: 1, kind: "report", id: "old", sources: [S("a", { publisher: "P", date: "1 May" })] });
assert.deepEqual(Object.keys(old.sources[0]).filter((k) => old.sources[0][k] !== undefined).sort(), ["date", "id", "publisher", "title", "url"]);
for (const k of ["premises", "glossary", "models", "next"]) assert.deepEqual(old[k], []);
const v2 = readDoc({ id: "n", sources: [S("a", { stance: "nope", reach: { level: 9 }, excerpts: [{ id: "x", text: "t", where: "w", claims: ["c"] }] })] });
assert.equal(v2.sources[0].stance, undefined);
assert.equal(v2.sources[0].reach.level, 5);
assert.equal(v2.sources[0].excerpts[0].text, "t");
console.log("library-sources: ok");
