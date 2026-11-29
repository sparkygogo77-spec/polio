// 💬 QHUB3 item 1 (J to C45, 29 Nov ~05:50): a question whose id a picture round shares (qhub-look-1 with a/b/c.png)
// shows those pictures, once, and a press on one opens it full screen on the board, where ‹ › swap the others.
// Red on base (text only, round shown twice), green on the branch. Run: node tests/qhub3-question-pictures.mjs (no server).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { readFeed } = await import("../src/features/agents/lanes.ts");
const { slidesOf } = await import("../src/features/agents/manager.ts");

const raw = {
  coordinators: [{ id: "c45", chats: [{ id: "local_x", name: "QHUB", code: "QHUB", lane: "qhub", state: "need" }] }],
  decisions: [{ id: "qhub-look-1", about: "qhub", lane: "qhub", question: "Which look?", asked: "2026-11-29T02:41:13Z", options: [{ key: "A", label: "A · List" }, { key: "B", label: "B · Strip" }, { key: "C", label: "C · Stacks" }] },
    { id: "plain", about: "qhub", question: "Words only?", options: [{ key: "yes", label: "Yes" }] }],
  iterations: [{ id: "qhub-look-1", lane: "qhub", title: "QHUB look", options: [{ key: "A", label: "A", picture: "handovers/open/qhub/round-1/a.png" }, { key: "B", label: "B", picture: "handovers/open/qhub/round-1/b.png" }, { key: "C", label: "C", picture: "handovers/open/qhub/round-1/c.png" }] }],
};
const feed = readFeed(raw);
const q = feed.questions.find((d) => d.id === "qhub-look-1");
assert.deepEqual(q.options.map((o) => o.picture), ["open/qhub/round-1/a.png", "open/qhub/round-1/b.png", "open/qhub/round-1/c.png"], "the question takes its round's pictures, key by key");
assert.deepEqual(feed.questions.find((d) => d.id === "plain").options.map((o) => o.picture), [""], "a question with no round stays words only");

const cols = [{ coord: null, panes: feed.coordinators[0].chats, foot: [], questions: feed.questions }];
const slides = slidesOf(feed, cols).filter((s) => s.id === "qhub-look-1");
assert.equal(slides.length, 1, "it shows once on the board, not as a question and a round");
assert.equal(slides[0].kind, "question", "as the question, so Choose answers it");

const am = src("src/features/agents/AgentsManager.tsx");
assert.ok(am.includes("data-manager-option-picture={o.key}") && am.includes("onSlides?.(o.key)"), "each option shows its picture; a press opens it on the board");
assert.ok(/base=\{base\} onSlides=\{slides\.some\(\(x\) => x\.id === q\.id\) \? \(key\) => showInChat\(/.test(am), "the coordinator's question page opens it full screen on that option");
console.log("qhub3-question-pictures: ok");
