/**
 * 📑 PROPERPAGES 2: when the board counts as what J is on, with no server.
 *   node tests/screensgate-rules.mjs
 * Covers: src/features/home/boardRule.ts
 */
import assert from "node:assert/strict";
import { isWorkspaceFree, newestSandbox, staysEmpty } from "../src/features/home/boardRule.ts";

const free = { home: false, who: null, columns: 0, pages: false };
assert.equal(isWorkspaceFree(free), true);
for (const x of [{ home: true }, { who: "round" }, { columns: 1 }, { pages: true }]) assert.equal(isWorkspaceFree({ ...free, ...x }), false);
const known = new Set(["a", "i"]);
assert.equal(staysEmpty("a", "site", known), true, "a website he opened is his to be on");
assert.equal(staysEmpty("i", "interface", known), false, "an old empty Interface is the Screens page he does not want");
assert.equal(staysEmpty("j", "interface", known), true, "one made just now is");
assert.equal(staysEmpty(null, "site", known), false);
assert.equal(newestSandbox([]), null);
assert.equal(newestSandbox([{ at: 1, main: "http://x/a.glb" }, { at: 5, main: "blob:gone" }, { at: 3, main: "http://x/b.glb" }]).main, "http://x/b.glb");
console.log("ok");
