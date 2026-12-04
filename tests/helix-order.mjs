// HELIX: order of the rungs, their neighbours, and which half the helix keeps.
import assert from "node:assert/strict";
import { orderSources, neighbours, splitSide } from "../src/features/helix/order.ts";

const src = (id, date) => ({ id, title: id, url: "", date });
const doc = {
  sources: [src("a", "2001"), src("b"), src("c", "1999-05-02"), src("d", "June 1817"), src("e", "not known")],
  sections: [{ claims: [{ text: "one", sources: ["a", "b"] }, { text: "two", sources: ["b", "b"] }] }],
  events: [{ title: "ev", sources: ["c", "b"] }],
};
const ids = (l) => l.map((r) => r.source.id);

const support = orderSources(doc, "support");
assert.deepEqual(ids(support), ["b", "a", "c", "d", "e"]);
assert.equal(support[0].uses, 3); // a source cited twice by one claim counts once
assert.deepEqual(support[0].claims, ["one", "two", "ev"]);
assert.deepEqual(ids(orderSources(doc, "date")), ["d", "c", "a", "b", "e"]); // oldest first, undated last

assert.deepEqual(neighbours(support, "a"), { prev: "b", next: "c" });
assert.deepEqual(neighbours(support, "b"), { prev: null, next: "a" });
assert.deepEqual(neighbours(support, "e"), { prev: "d", next: null });
assert.deepEqual(neighbours(support, "zzz"), { prev: null, next: null });

assert.equal(splitSide(null, 100, 1000), "left");
assert.equal(splitSide(null, 900, 1000), "right");
assert.equal(splitSide("left", 900, 1000), "left"); // already split: the helix stays put
assert.equal(splitSide("right", 10, 1000), "right");
console.log("helix-order ok");
