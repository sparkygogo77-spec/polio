/**
 * 🧺 SWEEPUP (NEONBOARD, audit 14c-8): the board's undo steps.
 *  - setShapeRelation and movePage save no empty step (a missing shape, the same relation, a move past either end);
 *  - updateSpace and setPlan save a step, through pushEdit (one per run of typing), and opening a space saves none.
 * Drives boardActions with a fake store in Node; no browser.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/sweepup-board.mjs
 */
import assert from "node:assert/strict";
import { boardActions } from "../src/features/studio/board/store/board.ts";

let state = {
  shapes: [{ id: "s1", relation: "flow" }],
  pages: [{ id: "p1" }, { id: "p2" }],
  spaces: [{ id: "sp1", label: "a" }],
  nodes: [{ id: "n1", plan: null }],
};
const set = (f) => { const patch = typeof f === "function" ? f(state) : f; state = { ...state, ...patch }; };
const get = () => state;
let pushes = 0; const edits = [];
const a = boardActions(set, get, () => { pushes++; }, (k) => { edits.push(k); });

a.setShapeRelation("nope", "data");
a.setShapeRelation("s1", "flow");
assert.equal(pushes, 0, "no step for a missing shape or the same relation");
a.setShapeRelation("s1", "data");
assert.equal(pushes, 1, "a real relation change is one step");

a.movePage("p1", -1); a.movePage("p2", 1); a.movePage("zz", 1);
assert.equal(pushes, 1, "no step for a move past either end");
a.movePage("p1", 1);
assert.equal(pushes, 2);
assert.deepEqual(state.pages.map((p) => p.id), ["p2", "p1"]);
console.log("ok  no empty undo steps");

a.updateSpace("sp1", { opened: 123 });
assert.equal(edits.length, 0, "opening a space is not an edit");
a.updateSpace("sp1", { label: "b" });
a.setPlan("n1", { steps: [] });
a.setPlan("missing", null);
assert.deepEqual(edits, ["space:sp1:label", "plan:n1"], "space edits and plans each ride an undo step");
assert.equal(state.spaces[0].label, "b");
console.log("ok  updateSpace and setPlan can be undone");
console.log("sweepup-board: green");
