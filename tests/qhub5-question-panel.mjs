// 💬 QHUB5 (J, 29 Nov: "The cycling is useless since every question is from the individual chat. ... I want the bigger
// panel to be a question that on hover displays the options in the workspace with a console above or below explaining
// the exactly what the coordinator wants to know from me"). Red on base (cycler there, no console, no hover), green on
// the branch. Run: node tests/qhub5-question-panel.mjs (no server).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// 1. The pane's card: no cycler, every question of the chat stacked, a letter shows on hover, a press opens it big.
const card = src("src/features/agents/coordpanel/QuestionInChat.tsx");
for (const gone of ["data-chat-question-step", "data-chat-question-swap", "of {n}"]) assert.ok(!card.includes(gone), `card has no ${gone}`);
assert.ok(/slides\.map\(\(s, i\) => <OneQuestion/.test(card), "every question shows, one under the other");
/* ❓ QFIX (J, 2 Dec: "hovering these options takes me here"; claude/qfix): pointing no longer navigates, a press does. */
assert.ok(/data-chat-question-letter[^]{0,300}onClick=\{\(\) => \{ setSel\(o\.key\); letter\(k\); \}\}/.test(card), "a press on a letter shows it in the workspace");
assert.ok(!/data-chat-question-letter[^\n]*onMouseEnter/.test(card), "pointing at a letter moves nothing");
assert.ok(/closest\("button, a, input"\)\) onShow\(at, null\)/.test(card), "a press on the card opens it big");

// 2. The big view: a console over the picture, letters that show on hover, multi picks still send together.
const swap = src("src/features/agents/RoundSwap.tsx");
assert.ok(swap.includes("data-swap-console") && swap.includes("askLines("), "the big view has the console strip");
assert.ok(/data-swap-letter[^]{0,200}onMouseEnter=\{\(\) => \{ setHeld\(false\); go\(i\); (\/\*[^*]*\*\/ )?\}\}/.test(swap), "pointing at a letter swaps the option");
assert.ok(/top: consoleSize\.h \?/.test(swap), "the picture starts under the console");
assert.ok(swap.includes("data-swap-send-picks"), "Choose still sends several picks");

// 3. The console's words.
const { askLines } = await import("../src/features/agents/shownOption.ts");
const d = { who: "WEBSWING8", question: "How far should the rope carry you?", what: "The rope's length", why: "Long swings feel floaty", how: "Each option is a take" };
const none = askLines(d, null, true);
assert.equal(none[0], "WEBSWING8 wants to know: How far should the rope carry you?");
assert.deepEqual(none.slice(1, 4), ["What: The rope's length", "Why: Long swings feel floaty", "How: Each option is a take"]);
assert.equal(none[4], "Point at an option to see it here.");
assert.match(none[5], /Pick as many as you like/);
const l2 = askLines(d, { key: "l2", label: "Longer rope", desc: "17 blocks after letting go", model: true }, false);
assert.equal(l2[4], "L2 · Longer rope gives: 17 blocks after letting go (a model take: ▶ Model view opens it)");
assert.match(l2[5], /Choose sends the one in view/);
const round = askLines({ who: "", question: "Round 7", what: "Round 7" }, { key: "a", label: "a" }, null);
assert.deepEqual(round, ["A chat wants to know: Round 7", "A"], "a round: no repeated What, no Choose line");
console.log("qhub5-question-panel: ok");
