// 🗳 ROUNDTIDY: an open round a newer take replaces goes away (no server). node tests/roundtidy-supersede.mjs [lanes.json]
import assert from "node:assert/strict";
import fs from "node:fs";
import { supersededRounds, dropSuperseded } from "../src/features/rounds/supersede.ts";

const at = (m) => `2026-12-09T21:${String(m).padStart(2, "0")}:00.000Z`;
const clips = (...c) => c.map((x, i) => ({ key: String.fromCharCode(65 + i), clip: x }));
const rows = [
  { id: "gz-1", lane: "godzilla3", at: at(1), options: [{ key: "A", clip: "gz_idle" }] },
  { id: "gz-1-anim", lane: "godzilla3", at: at(1), linked: "gz-1", options: clips("gz_idle", "gz_walk", "gz_swim", "gz_roar") },
  { id: "gz-2", lane: "godzilla3", at: at(2), linked: "gz-1", options: [{ key: "A", clip: "gz_idle" }] },
  { id: "gz-2-anim", lane: "godzilla3", at: at(2), linked: "gz-2", options: clips("gz_idle", "gz_walk", "gz_swim", "gz_roar") },
  { id: "gz-3", lane: "godzilla3", at: at(3), linked: "gz-2", options: [{ key: "A" }] },
  { id: "gz-3-anim", lane: "godzilla3", at: at(3), linked: "gz-3", options: clips("gz_idle", "gz_walk", "gz_swim", "gz_bite") },
  { id: "wasp-1", lane: "wasp", at: at(1), options: [{ key: "A" }, { key: "B" }] },
  { id: "wasp-1-stinger", lane: "wasp", at: at(1), linked: "wasp-1", options: [{ key: "A" }] },
  { id: "bat-1", lane: "nightbeasts", at: at(1), options: [{ key: "A" }] },
  { id: "bat-1-anim", lane: "nightbeasts", at: at(2), linked: "bat-1", options: clips("bm_hang", "bm_glide") },
  { id: "lz-1-anim", lane: "nightbeasts", at: at(2), options: clips("lz_idle", "lz_walk") },
  { id: "old-1", lane: "godzilla3", at: at(0), chosen: "A", options: clips("gz_idle", "gz_walk") },
];
const gone = supersededRounds(rows);
assert.deepEqual([...gone.keys()].sort(), ["gz-1", "gz-1-anim", "gz-2", "gz-2-anim"], "old takes of the same design and its animations go");
assert.equal(gone.get("gz-1"), "gz-3", "a chain points at the newest take");
assert.equal(gone.get("gz-1-anim"), "gz-3-anim");
assert.ok(!gone.has("wasp-1") && !gone.has("wasp-1-stinger"), "a different question about a design is not a new take");
assert.ok(!gone.has("bat-1") && !gone.has("bat-1-anim") && !gone.has("lz-1-anim"), "designs and animations stay apart; other creatures' clips stay");
assert.ok(!gone.has("old-1"), "an answered round is never touched");
const d = dropSuperseded(rows, [{ id: "q1", iteration: "gz-1" }, { id: "q2", iteration: "gz-1", answer: "A" }, { id: "gz-2-anim" }, { id: "q3", iteration: "gz-3" }]);
assert.deepEqual(d.decisions.map((x) => x.id), ["q2", "q3"], "open questions of a gone round go too; answered ones stay");
assert.equal(d.iterations.length, rows.length - 4);

// Emotes: one per motion, the same on every animal; anything unnamed is the default stroll.
const { emoteOf } = await import("../src/features/rounds/clipEmote.ts");
const em = (c, l = "") => emoteOf(c, l)?.id;
assert.equal(em("gz_walk", "B · Walk (heavy stomp)"), "walk");
assert.equal(emoteOf("gz_walk")?.emoji, "🚶");
assert.equal(em("mammoth_roam"), "walk");
assert.equal(em("lz_tail_sweep", "Tail sweep"), "tail");
assert.equal(em("mega_bite_ambush"), "bite");
assert.equal(em("crab_dormant"), "sleep");
assert.equal(em("bm_hang"), "hang");
assert.equal(em("gz_idle", "Idle: stands and breathes"), "idle");
assert.equal(em("gz_swim"), "swim");
assert.equal(em("lz_death"), "death");
assert.equal(emoteOf("zz_wobble", "Wobble")?.emoji, "🚶", "unnamed motions are the default stroll");
assert.equal(emoteOf("", "Idle"), null, "no clip, no emote");

// Auto send: every option judged or ticked.
const { autoAnswer, openTags, tagsOpenNow } = await import("../src/features/rounds/boxRules.ts");
assert.equal(autoAnswer(["A", "B"], ["A"], {}), "");
assert.equal(autoAnswer(["A", "B"], ["A", "B"], {}), "A, B");
assert.equal(autoAnswer(["A", "B"], [], { A: "bad", B: "again" }), "all judged");
assert.equal(autoAnswer(["A", "B"], [], { A: "pick", B: "bad" }), "A");
openTags("q1", "A"); openTags("q2", "B");
assert.deepEqual(tagsOpenNow(), { box: "q2", key: "B" }, "one set of tags open at once");
openTags("q2", "B");
assert.deepEqual(tagsOpenNow(), { box: "", key: "" }, "a second press puts them away");

// The real feed, when given: print what goes.
const file = process.argv[2];
if (file && fs.existsSync(file)) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  const g = supersededRounds(j.iterations);
  console.log(`real feed: ${g.size} open rounds replaced`);
  for (const [k, v] of g) console.log(`  ${k} → ${v}`);
}
console.log("roundtidy-supersede: ok");
