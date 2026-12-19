import assert from "node:assert/strict";
import { verdictsOf } from "../helper/server/answered.ts";

// 1. Parses standard Rated N/10 verdict presses from local Builder into canonical synced map
const presses = [
  { at: "2026-12-19T10:32:51.050Z", kind: "verdict", target: "neon-sub7-redo-1", option: "C", level: "bad", text: "Rated 2/10 (Yuck)" },
  { at: "2026-12-19T10:33:00.224Z", kind: "verdict", target: "neon-sub7-redo-1", option: "B", level: "again", text: "Rated 6/10 (Okay)" },
  { at: "2026-12-19T10:34:09.220Z", kind: "verdict", target: "neon-sub7-redo-1", option: "A", level: "again", text: "Rated 6/10 (Okay): sleeker nose please" },
  { at: "2026-12-19T10:35:00.000Z", kind: "verdict", target: "neon-sub7-redo-1", option: "A", level: "again", text: "Rated 9/10 (Love it): nailed it" },
  { at: "2026-12-19T10:36:00.000Z", kind: "verdict", target: "temp-round", option: "A", level: "bad", text: "Rated 3/10 (Nope)" },
  { at: "2026-12-19T10:37:00.000Z", kind: "note", target: "temp-round", text: "Took back: temp-round" },
  { at: "2026-12-19T10:38:00.000Z", kind: "verdict", target: "pick-round", option: "A", level: "pick", score: 8, text: "Rated 8/10 (Great)" },
  { at: "2026-12-19T10:39:00.000Z", kind: "verdict", target: "pick-round", option: "B", level: "pick", text: "Rated 10/10 (Perfect)" },
];

const synced = verdictsOf(presses);
assert.equal(synced["neon-sub7-redo-1"]?.C?.score, 2);
assert.equal(synced["neon-sub7-redo-1"]?.C?.level, "bad");
assert.equal(synced["neon-sub7-redo-1"]?.C?.words, "");
assert.equal(synced["neon-sub7-redo-1"]?.B?.score, 6);
assert.equal(synced["neon-sub7-redo-1"]?.A?.score, 9, "newest verdict overwrites older score");
assert.equal(synced["neon-sub7-redo-1"]?.A?.words, "nailed it");
assert.equal(synced["temp-round"], undefined, "Took back clears target ratings");
assert.equal(synced["pick-round"]?.A?.level, "again", "superseded pick keeps score and demotes to again");
assert.equal(synced["pick-round"]?.A?.score, 8);
assert.equal(synced["pick-round"]?.B?.level, "pick");
assert.equal(synced["pick-round"]?.B?.score, 10);

console.log("ok  verdict-sync (all assertions passed)");
