// 🏮 LANTERNWALL part 1: a deleted site stays deleted (J, 1 Dec 2026: "they're not disappearing, they come back").
// Runs in Node with no server: `node tests/lanternwall-gone.mjs`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { forgetSite, readGone, mergeGone, GONE_KEY } = await import("../src/features/account/gone.ts");

mem.set("builder.account.links", JSON.stringify({ a: { aid: "sAAA", etag: "1", edited: 1 }, b: { aid: "sBBB", etag: "2", edited: 2 } }));
forgetSite("a");
assert.deepEqual(readGone(), ["sAAA"], "the deleted site's account copy is marked gone");
assert.deepEqual(Object.keys(JSON.parse(mem.get("builder.account.links"))), ["b"], "its link is dropped, the others kept");
forgetSite("nope");
assert.deepEqual(readGone(), ["sAAA"], "a site never saved to the account adds nothing");
assert.deepEqual(mergeGone(["sB", "sA"], ["sC", 4, "sA"]), ["sA", "sB", "sC"], "union across browsers, junk dropped");
assert.equal(GONE_KEY, "builder.account.gone");

const store = readFileSync(new URL("../src/features/builds/store.ts", import.meta.url), "utf8");
assert.match(store, /void dropRecords\(id\);[^]{0,200}?forgetSite\(id\);/, "the builds store's delete marks the site gone");
const sync = readFileSync(new URL("../src/features/account/sync.ts", import.meta.url), "utf8");
assert.match(sync, /if \(gone\.has\(aid\)\) continue;/, "the account pull skips a deleted site");
assert.match(sync, /mergeGone\(readGone\(\), theirs\?\.gone\)/, "the list travels with the account's prefs");
console.log("lanternwall-gone: ok");
