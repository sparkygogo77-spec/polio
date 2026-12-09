// 💬 QHUB4 Part 4 item 1 (J's Builder send 2026-11-29T06:56:47Z: "should be able to delete questions here"): Delete on a
// question card in Questions & guides; it goes at once, Undo brings it back for a few seconds, then the delete press
// is sent. No server. Run: node tests/qhub4-delete.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./lib/node-ts.mjs"; // dismiss.ts imports "../context" with no extension

const { dismissQuestion, undoDismiss, useDismissed } = await import("../src/features/agents/inbox/dismiss.ts");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let sent = 0;
dismissQuestion("q1", () => { sent++; }, 40);
assert.equal(useDismissed.getState().hidden.q1, true, "the card goes at once");
assert.equal(useDismissed.getState().waiting.q1, true, "and waits for Undo");
assert.equal(undoDismiss("q1"), true, "Undo in time");
assert.equal(useDismissed.getState().hidden.q1, undefined, "brings it back");
await wait(80);
assert.equal(sent, 0, "and nothing is sent");

dismissQuestion("q2", () => { sent++; }, 40);
await wait(80);
assert.equal(sent, 1, "left alone, the delete press goes");
assert.equal(useDismissed.getState().hidden.q2, true, "and the card stays gone");
assert.equal(undoDismiss("q2"), false, "too late to undo");

const card = readFileSync(new URL("../src/features/agents/inbox/InboxCard.tsx", import.meta.url), "utf8");
assert.match(card, /data-inbox-delete=/, "the question card has Delete");
assert.match(card, /data-inbox-undo=/, "and Undo");
assert.match(card, /kind: "delete"/, "the press asks the coordinator to close it");
console.log("qhub4-delete: all checks passed");
