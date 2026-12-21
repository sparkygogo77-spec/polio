// Pure Node. Covers: src/features/agents/park/voicePrompt.ts
import assert from "node:assert/strict";
import { measurePromptBudget, mergeTranscript, rankAtSuggestions } from "../src/features/agents/park/voicePrompt.ts";

for (const [chars, tier, tokens] of /** @type {const} */ ([
  [0, "lean", 0], [1, "lean", 1], [1200, "lean", 300],
  [1201, "optimal", 301], [4000, "optimal", 1000],
  [4001, "heavy", 1001], [10000, "heavy", 2500], [10001, "too_long", 2501],
])) {
  const budget = measurePromptBudget("x".repeat(chars));
  assert.equal(budget.chars, chars);
  assert.equal(budget.tier, tier);
  assert.equal(budget.tokens, tokens);
  if (chars <= 4000) assert.deepEqual(budget.hints, []);
  else assert.match(budget.hints.join(" "), /file path/i);
  if (chars > 10000) assert.match(budget.hints.join(" "), /split/i);
}
assert.equal(measurePromptBudget("  one\ttwo\nthree ").words, 3);
assert.equal(measurePromptBudget("   ").words, 0);

const rows = Object.freeze([
  { kind: "note", token: "[note 1]", label: "Doom", words: "Doom Gauntlets" },
  { kind: "log", id: "log", label: "Doom" },
  { kind: "model", id: "g", label: "Doom Gauntlets" },
  { kind: "mob", id: "z", label: "Zombies" },
  { kind: "scene", id: "s", label: "Red Doom gate" },
]);
const open = new Set(["g", "z", "s"]);
/** @param {string} q */
const rank = q => rankAtSuggestions(q, rows, open).map(row => row.id ?? row.token);
assert.deepEqual(rank("@"), ["g", "z", "s", "[note 1]", "log"]);
assert.deepEqual(rank(" @DOOM "), ["g", "s", "[note 1]", "log"]);
assert.deepEqual(rank("dgtl"), ["g", "[note 1]"]);
assert.deepEqual(rank("ombi"), ["z"]);
assert.deepEqual(rank("model"), ["g"]);
assert.deepEqual(rank("missing"), []);
assert.equal(rankAtSuggestions("", [...rows, { kind: "open", label: "Gun" }], [])[0]?.label, "Gun");

const draft = "Keep  my\nformatting";
assert.equal(mergeTranscript(draft, "partial", false), draft);
assert.equal(mergeTranscript(draft, "   ", true), draft);
assert.equal(mergeTranscript(draft, "  and   spacing ! ", true), draft + " and spacing!");
assert.equal(mergeTranscript("hello ", ", world .", true), "hello, world.");
assert.equal(mergeTranscript("next\n", "line", true), "next\nline");
assert.equal(mergeTranscript("", "  start", true), "start");
assert.equal(mergeTranscript("open (", "door )", true), "open (door)");
console.log("Passed prompt budget, workspace ranking and transcript checks.");
