// 💬 QHUB4 item 2 (J, 29 Nov 05:42-05:44): the question sits INSIDE the coordinator's typing box; an Answer key over
// the + sends what J typed as THE answer; Skip writes `skipped`/`skippedAt` on the question so the coordinator sees it.
// No server. Run: node tests/qhub4-chat-answer.mjs
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { answerLanes } = await import("../helper/server/lanes.ts");
const dir = mkdtempSync(join(tmpdir(), "qhub4-"));
const file = join(dir, "lanes.json");
writeFileSync(file, JSON.stringify({ decisions: [{ id: "q1", question: "Which?", options: [] }] }, null, 2) + "\n");
const r = answerLanes(file, { id: "q1", skip: true }, new Date("2026-11-29T09:00:00Z"));
assert.equal(r.ok, true, "a skip is taken");
const q = JSON.parse(readFileSync(file, "utf8")).decisions[0];
assert.equal(q.skipped, true, "the question says J skipped it");
assert.equal(q.skippedAt, "2026-11-29T09:00:00.000Z", "and when");
assert.equal(q.answer, undefined, "a skip is not an answer");

const mv = readFileSync(new URL("../src/features/agents/panel/MessageVoid.tsx", import.meta.url), "utf8");
assert.ok(!/\{card\}\r?\n\s*<form data-void-input=/.test(mv), "the card is no longer its own box over the line");
const form = mv.slice(mv.indexOf("<form data-void-input="), mv.indexOf("</form>"));
/* 💬 QHUB5 Part 2 (J, 29 Nov): the card left the box for the coordinator's newest message (tests/qhub5-one-place.mjs). */
assert.doesNotMatch(form, /\{card\}|bare \? card/, "the card is not in the typing box any more");
assert.match(mv, /data-void-answer=/, "an Answer key over the +");
assert.match(mv, /answerTo/, "it answers the question on screen");
const card = readFileSync(new URL("../src/features/agents/coordpanel/QuestionInChat.tsx", import.meta.url), "utf8");
assert.match(card, /inLine/, "the card has an in-the-box look");
assert.match(card, /skip: true/, "Skip writes skipped on the question");
console.log("qhub4-chat-answer: all checks passed");
