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

/* 🎚 RATESEND (13 Dec 2026): one Send per question carries every pick; `several` is on unless the question says one only. */
const { picksOf } = await import("../src/features/verdict/draftRules.ts");
const drafts = [{ question: "q", option: "a", pick: true, at: 1 }, { question: "q", option: "c", pick: true, at: 2 }, { question: "q", option: "b", at: 3 }];
assert.deepEqual(picksOf(drafts, true), { q: ["a", "c"] }, "Send carries every pick");
assert.deepEqual(picksOf(drafts, false), { q: ["c"] }, "a one-only question sends the newest");

const lanes = readFileSync(new URL("../src/features/agents/lanes.ts", import.meta.url), "utf8");
assert.match(lanes, /multi: d\.multi !== false/, "the feed reads multi, on by default");
const am = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
assert.match(am, /<SendRound id=\{d\.id\}[^\n]*several=\{multi\} onPicks=[^\n]*Object\.values\(p\)\.flat\(\)\.join\(", "\)/, "the question page sends every pick at once");
const card = readFileSync(new URL("../src/features/agents/coordpanel/QuestionInChat.tsx", import.meta.url), "utf8");
assert.match(card, /<VerdictButtons question=\{rateKey\(s,/, "the chat card holds more than one pick");
assert.match(card, /<SendRound \{\.\.\.sendOf\(s, onChoose\)\}/, "and answers with all of them");
const swap = readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
assert.match(swap, /Object\.values\(picks\)\.flat\(\)[^]*several: s\.kind === "round" \|\| s\.d\.multi !== false/, "what Send takes: every pick, several unless the question says one");
assert.match(swap, /const sending = sendOf\(slide, onChoose, onAnswer\)[^]*<SendRound \{\.\.\.sending\}/, "the board's big view picks more than one too");
console.log("qhub4-multi-pick: all checks passed");
