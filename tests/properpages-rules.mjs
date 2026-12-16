/**
 * 📑 PROPERPAGES: the rules of the panel's pages, with no server.
 *   node tests/properpages-rules.mjs
 * Covers: src/features/agents/cpages/pages.ts
 */
import assert from "node:assert/strict";
import { DEFAULT_LOOK, FRESH, PAGE_IDS, ago, back, hid, looked, opened, readState, shownPages, slices } from "../src/features/agents/cpages/pages.ts";

assert.deepEqual(readState("nonsense"), FRESH);
assert.equal(readState('{"look":"gone"}').look, DEFAULT_LOOK);
assert.equal(readState('{"look":"row"}').look, DEFAULT_LOOK); // 🏷 ICONS3: the old default, never chosen, moves on
assert.equal(readState('{"look":"row","picked":true}').look, "row"); // chosen by J: kept
assert.equal(readState('{"look":"flat"}').look, DEFAULT_LOOK); // 🏷 ICONS3b: the last default moves on too
assert.equal(shownPages(readState(JSON.stringify({ hidden: PAGE_IDS })).hidden).length, 1, "one page is always left");
assert.equal(readState('{"open":"notes","hidden":["notes"]}').open, "chats", "a hidden page is never the open one");
let s = opened(FRESH, "usage");
s = hid(s, "usage");
assert.equal(s.open, "chats");
assert.deepEqual(back(s, "usage").hidden, []);
assert.deepEqual(opened(s, "usage").hidden, [], "opened by another key, it comes back");
for (const p of PAGE_IDS) s = hid(s, p);
assert.equal(shownPages(s.hidden).length, 1, "the last one cannot be hidden");
assert.equal(looked(FRESH, "home").home, true);
assert.equal(opened(looked(FRESH, "home"), "notes").home, false);
assert.equal(ago(0, 1e12), "");
assert.equal(ago(1e12 - 3 * 3600_000, 1e12), "3h");
const now = 1e12;
assert.deepEqual(slices([{ steps: [{ at: now - 1000, tokens: 5 }, { at: now - 2 * 3600_000, tokens: 9 }] }], now, 4), [0, 0, 0, 5]);
console.log("ok");
