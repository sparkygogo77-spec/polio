// 📋 QHUB2 (J, 29 Nov 05:27): an open question shows in the green coordinator's chat, naming and linking the chat
// that asked it, with A/B/C swap, Choose, Tweak, Skip and Previous / Next; a letter there swaps the board's option.
// Red on base (no card, no want store), green on the branch. Run: node tests/qhub2-chat-question.mjs (no server).
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// 1. The board's option follows a letter pressed in the chat (the store, and the swap view listening to it).
const { useWantOption, wantOption } = await import("../src/features/agents/shownOption.ts");
assert.equal(typeof wantOption, "function", "the chat card can ask the board for an option");
wantOption("r1", "b"); const a = useWantOption.getState().want;
wantOption("r1", "b"); const b = useWantOption.getState().want;
assert.deepEqual([a.id, a.key], ["r1", "b"]);
assert.ok(b.n > a.n, "pressing the same letter again still lands");
const swap = src("src/features/agents/RoundSwap.tsx");
assert.ok(swap.includes("useWantOption((x) => x.want)") && swap.includes("useWantOption.getState().want"), "swap view starts on and follows the asked option");

// 2. The card: asking chat linked, letters, Choose, Tweak, Skip, Previous / Next, count.
const p = "src/features/agents/coordpanel/QuestionInChat.tsx";
assert.ok(existsSync(new URL(`../${p}`, import.meta.url)), "the card exists");
const card = src(p);
/* 🎚 RATESEND (J, 13 Dec 2026) replaced the Choose key: a press marks the option, the question's Send answers with it. */
/* 💬 QHUB5 (J, 29 Nov: "The cycling is useless") took out the ‹ › and "1 of n": see tests/qhub5-question-panel.mjs. */
for (const k of ["data-chat-question-from", "openChatLink(chat.id)", "data-chat-question-letter", "<VerdictButtons question={rateKey(s,", "<SendRound {...sendOf(s, onChoose)}", "data-chat-question-tweak", "data-chat-question-skip"])
  assert.ok(card.includes(k), `card has ${k}`);

// 3. It sits in the current coordinator's chat, over its line, and drives the board.
const mv = src("src/features/agents/panel/MessageVoid.tsx");
/* 💬 QHUB4 moved the card inside the typing box (J, 29 Nov 05:42); fixed to base, see tests/qhub4-chat-answer.mjs. */
/* 💬 QHUB5 Part 2 (J, 29 Nov) moved it again: under the coordinator's newest message (tests/qhub5-one-place.mjs). */
assert.ok(/i === cardAfter && card/.test(mv), "the chat draws the card under the coordinator's newest message");
const am = src("src/features/agents/AgentsManager.tsx");
/* 💬 QHUB4 Part 3: the box keeps the coordinator's own questions; a lane's sits in its pane (tests/qhub4-where.mjs). */
/* 💬 COORDCHAT (J, 12 Dec: "take the questions out the coordinator panel"): docked, every question is a small row in the coordinator's chat, none in the panes. */
assert.ok(am.includes("card={col.current && !isDocked ? cardFor("), "only the current coordinator's chat holds it, off the docked panel");
assert.ok(/card=\{col\.current && !isDocked \? [^\n]*: isDocked \? <SmallQuestions slides=\{smallAsks\}/.test(am) && !am.includes("<PaneAsks "), "docked, the questions are small rows in the coordinator's chat only");
// QHUB6 Part 2: a question with model takes opens the model view first, so the picture path sits further down.
assert.ok(/const showInChat[\s\S]{0,1500}setSlideAt\(at\);[\s\S]{0,80}setFill\(true\); wantOption\(sl\.id, key\)/.test(am), "a letter opens the question on the board with that option big");
console.log("qhub2-chat-question: ok");
