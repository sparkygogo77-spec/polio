import assert from "node:assert/strict";
import {
  abSwipeAction,
  createBracket,
  detectPipeline,
  displayCandidateName,
  pickWinner,
  tallyPipelineWins,
} from "../src/features/mobile/abSwiper.ts";

// 1. Pipeline detection (single + multi-stage arrow pipelines)
assert.equal(detectPipeline("Helium XHigh -> Opus 5.6 Low B23R"), "Helium XHigh → Opus Low");
assert.equal(detectPipeline("Neon Medium double pass"), "Neon Med");
assert.equal(detectPipeline("Astra Max audit fix"), "Astra");
assert.equal(detectPipeline("Unknown custom model"), "Prototype");

// 2. King-of-the-hill bracket progression across 4 candidates
const candidates = [
  { key: "A", label: "Helium High 3-pass", pipeline: "Helium High" },
  { key: "B", label: "Neon Med 2-pass", pipeline: "Neon Med" },
  { key: "C", label: "Opus Low Final", pipeline: "Opus Low" },
  { key: "D", label: "Astra Niche", pipeline: "Astra" },
];
let b = createBracket(candidates.length);
assert.equal(b.aIndex, 0);
assert.equal(b.bIndex, 1);
assert.equal(b.championIndex, null);

// Pick A (Helium High beats Neon Med) -> C enters slot B
b = pickWinner(b, candidates, "A");
assert.equal(b.aIndex, 0);
assert.equal(b.bIndex, 2);
assert.equal(b.championIndex, null);

// Pick B (Opus Low beats Helium High) -> D enters slot A
b = pickWinner(b, candidates, "B");
assert.equal(b.aIndex, 3);
assert.equal(b.bIndex, 2);
assert.equal(b.championIndex, null);

// Pick B (Opus Low beats Astra) -> Opus Low is crowned champion!
b = pickWinner(b, candidates, "B");
assert.equal(b.championIndex, 2);
assert.equal(b.history.length, 3);

// 3. Swipe gesture thresholds
assert.equal(abSwipeAction(-70, 10), "A");
assert.equal(abSwipeAction(70, -15), "B");
assert.equal(abSwipeAction(30, 0), null); // too short
assert.equal(abSwipeAction(65, 60), null); // too vertical (scroll)

// 4. Blind mode masking
assert.equal(displayCandidateName(candidates[2], "B", true), "Candidate B");
assert.equal(displayCandidateName(candidates[2], "B", false), "C · Opus Low Final");

// 5. Pipeline win tally
const tally = tallyPipelineWins(b.history);
assert.equal(tally[0].pipeline, "Opus Low");
assert.equal(tally[0].wins, 2);
assert.equal(tally[0].losses, 0);
assert.equal(tally[1].pipeline, "Helium High");
assert.equal(tally[1].wins, 1);
assert.equal(tally[1].losses, 1);

console.log("PASS mobile-ab-swiper (5/5 assertions)");
