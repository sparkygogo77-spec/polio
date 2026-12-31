// Covers: helper/server/usage.ts, src/features/agents/cpages/modelUsage.ts
// Voice, notes and typed turns side by side: only numbers leave the PC, and a broken feed draws nothing.
import assert from "node:assert/strict";
import { talkFrom } from "../helper/server/usage.ts";
import { recentUsage, talkRows, usageFeedOf } from "../src/features/agents/cpages/modelUsage.ts";

const row = (turns, midTokens) => ({ chats: 1, turns, asks: turns, calls: turns * 3, tokens: turns * midTokens, cost: 1, midTokens, midCost: 0.5, midCalls: 3 });
const talk = talkFrom({ voice: { ...row(1, 800), words: "secret" }, notes: row(12, 400), typed: { turns: 0 }, other: row(2, 2) });
assert.deepEqual(Object.keys(talk), ["voice", "notes"]);
assert.ok(!JSON.stringify(talk).includes("secret"));
for (const bad of [undefined, null, 7, "x", [], { voice: null }, { voice: { turns: "3" } }]) assert.deepEqual(talkFrom(bad), {});

const rows = talkRows(talk);
assert.deepEqual(rows.map((r) => [r.via, r.share, r.few]), [["voice", 100, true], ["notes", 50, false]]);
for (const bad of [undefined, {}, { voice: {} }, { voice: { turns: 2, midTokens: NaN } }]) assert.deepEqual(talkRows(bad), []);
assert.equal(usageFeedOf({ talk: [] }).talk, undefined);
assert.deepEqual(recentUsage({ talk }, { chats: [] }, new Map(), 1).talk, talk);
console.log("talkcost: ok");
