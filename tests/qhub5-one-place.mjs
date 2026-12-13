// 💬 QHUB5 Part 2 (J, 29 Nov: "remove the question round controls that you put over everything i just want them in one
// place at the bottom of the most recent message of the coordinator right below its text"). Red on base (card in the
// box and in panes, the pane's in-place question page), green on the branch. Run: node tests/qhub5-one-place.mjs (no server).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// 1. Off the panes and the column: no pane card, no in-place question page, no card in or over the typing box.
const am = src("src/features/agents/AgentsManager.tsx");
assert.match(am, /const QUESTIONS_IN_PANES = false/);
/* ❓ PANEQ (7 Dec, claude/paneq): a pane now draws its question boxes first; the old in-place page stays off. */
assert.match(am, /\{boxes \? (boxes|null) : QUESTIONS_IN_PANES && q \? \(/, "the pane's in-place question page is off");
assert.match(am, /\{QUESTIONS_IN_PANES && full && questionCard \?/, "the pane's question card is off");
const mv = src("src/features/agents/panel/MessageVoid.tsx");
const form = mv.slice(mv.indexOf("<form data-void-input="), mv.indexOf("</form>"));
assert.doesNotMatch(form, /\{card\}|bare \? card/, "no card in the typing box");
assert.doesNotMatch(mv, /\{bare \? null : card\}/, "no card over the typing box");

// 2. One place: right under the coordinator's newest message, every open question there (word-only ones too).
assert.match(mv, /const cardAfter = React\.useMemo\(\(\) => lastFrom\(lines, "them"\)/);
assert.match(mv, /\{i === cardAfter && card \? <li data-void-card-under=/, "under the newest coordinator line");
assert.match(am, /card=\{col\.current && !isDocked \? cardFor\(askedAll, cc\.outer, true\) : isDocked \? <SmallQuestions slides=\{smallAsks\}/, "off the docked panel, every open question goes to that one card; docked (COORDCHAT, 12 Dec), to the small rows in the same place");
assert.ok(mv.includes("if (lines[i]!.who === who) return i; return -1;"), "the newest line by who");
const { withWordQuestions } = await import("../src/features/agents/shownOption.ts");
const all = withWordQuestions([{ id: "pic" }], [{ id: "pic", question: "P?", about: "X" }, { id: "w", question: "Which?", about: "WEBSWING7" }], (d) => (d.about === "WEBSWING7" ? { name: "webswing7" } : undefined));
assert.deepEqual(all.map((x) => x.id), ["pic", "w"], "a picture question once, then the word-only one");
assert.equal(all[1].kind, "question"); assert.equal(all[1].who, "webswing7"); assert.equal(all[1].title, "Which?");

// 3. The card answers without the board: a letter press picks it; J's own words answer.
const card = src("src/features/agents/coordpanel/QuestionInChat.tsx");
assert.match(card, /shown\.key : sel;/, "a pressed letter is the choice when nothing is on the board");
assert.match(card, /data-chat-question-own-words/, "type an answer in the card");
for (const gone of ["data-chat-question-step", "data-chat-question-swap", "of {n}"]) assert.ok(!card.includes(gone), `no ${gone}`);
console.log("qhub5-one-place: ok");
