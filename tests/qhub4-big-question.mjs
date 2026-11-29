// 💬 QHUB4 item 1 (J, 29 Nov ~06:15: "questions still small?"): a question with pictures opens with ONE option big on
// the board (the pick, else A), no press first; its words are larger in the panel and in the chat's card.
// No server: the helper is run directly, the wiring is read from the source.
// Run: node tests/qhub4-big-question.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { bigOnOpen } = await import("../src/features/agents/shownOption.ts");
const pics = (pick) => ["a", "b", "c"].map((key) => ({ key, picture: `x/${key}.png`, pick: key === pick }));

assert.equal(bigOnOpen("question", pics(null)), "a", "a picture question opens big on A");
assert.equal(bigOnOpen("question", pics("b")), "b", "…or on the chat's pick");
assert.equal(bigOnOpen("question", [{ key: "a" }, { key: "b" }]), null, "no pictures: stays as it is");
assert.equal(bigOnOpen("round", pics(null)), null, "a round still opens as its grid");

const src = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
assert.match(src, /bigOnOpen\(/, "the manager calls bigOnOpen when a question opens on the board");
assert.match(src, /data-manager-question-words="" className="m-0 font-bold" style=\{\{ fontSize: 2\d/, "the panel's question words are 20px or more");
const card = readFileSync(new URL("../src/features/agents/coordpanel/QuestionInChat.tsx", import.meta.url), "utf8");
assert.match(card, /data-chat-question-title=""[^]{0,200}?fontSize: 1[5-9]/, "the chat card's question is 15px or more");
console.log("qhub4-big-question: all checks passed");
