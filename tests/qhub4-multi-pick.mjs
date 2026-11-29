// 💬 QHUB4 Part 2 (J, 29 Nov: "for questions never only give me two options, make it multi selectable of 4 just for
// proper variety and accuracy"): J can pick more than one option of a question (`multi`, on unless `multi: false`);
// the answer records every pick. No server. Run: node tests/qhub4-multi-pick.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { togglePick, picksAnswer } = await import("../src/features/agents/shownOption.ts");
assert.deepEqual(togglePick([], "a"), ["a"], "a press adds a pick");
assert.deepEqual(togglePick(["a"], "c"), ["a", "c"], "a second press adds another");
assert.deepEqual(togglePick(["a", "c"], "a"), ["c"], "pressing a picked one takes it off");
assert.equal(picksAnswer(["c", "a"], ["a", "b", "c", "d"]), "a, c", "the answer is every pick, in the options' order");
assert.equal(picksAnswer(["b"], ["a", "b"]), "b", "one pick stays a plain answer");

const lanes = readFileSync(new URL("../src/features/agents/lanes.ts", import.meta.url), "utf8");
assert.match(lanes, /multi: d\.multi !== false/, "the feed reads multi, on by default");
const am = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
assert.match(am, /data-manager-send-picks=/, "the question page sends every pick at once");
const card = readFileSync(new URL("../src/features/agents/coordpanel/QuestionInChat.tsx", import.meta.url), "utf8");
assert.match(card, /data-chat-question-picks=/, "the chat card holds more than one pick");
assert.match(card, /picksAnswer\(/, "and answers with all of them");
const swap = readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
assert.match(swap, /data-swap-send-picks=/, "the board's big view picks more than one too");
console.log("qhub4-multi-pick: all checks passed");
