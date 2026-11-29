// 💬 QHUB4 Part 3 (J, 29 Nov ~06:55): a lane's question sits at the bottom of THAT chat's pane when it is open, not in
// the coordinator's typing box (only the coordinator's own questions stay there); Skip works on a Helper older than
// the skip field (J saw "Not sent: it is {id, answer}, both words."). No server. Run: node tests/qhub4-where.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { questionHome, oldHelperSkip } = await import("../src/features/agents/shownOption.ts");
const coord = "c45", lane = "ws7";
assert.equal(questionHome(coord, coord), "box", "the coordinator's own question stays in its box");
assert.equal(questionHome(undefined, coord), "box", "a question with no chat stays in the box");
assert.equal(questionHome(lane, coord), "pane", "a lane's question goes to that lane's pane");
assert.equal(oldHelperSkip("Not sent: it is {id, answer}, both words."), true, "the old Helper's refusal is known");
assert.equal(oldHelperSkip("Not sent: the helper isn't running."), false, "other refusals still show");

const am = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
/* 💬 QHUB5 Part 2 (J, 29 Nov: "i just want them in one place"): panes no longer draw a question; every one is in the
   coordinator's chat, under its newest message (tests/qhub5-one-place.mjs). questionHome stays for other callers. */
assert.match(am, /const QUESTIONS_IN_PANES = false/, "no question card in a pane");
const card = readFileSync(new URL("../src/features/agents/coordpanel/QuestionInChat.tsx", import.meta.url), "utf8");
assert.match(card, /oldHelperSkip\(/, "Skip still tells the coordinator on an old Helper");
console.log("qhub4-where: all checks passed");
