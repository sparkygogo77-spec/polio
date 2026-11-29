#!/usr/bin/env node
/**
 * THE CHOICES LAB: NINE WAYS TO PICK, ON SIX FRUITS.
 *
 * `/choices-lab` shows nine working ways to see options and pick from them.
 * Their rules live in `src/features/choices/logic.ts` with no imports, so
 * this runs them in node as they are (no server):
 *
 *   1. six example options, each with a name, what it gives, a cost and a note;
 *   2. nine ways, each saying how you see all, look close, pick and change;
 *   3. a pick toggles in and out, and the answer reads as words;
 *   4. two at a time ends in a full order, in at most 11 presses, and the
 *      order is the one the presses asked for;
 *   5. a blend of two says how much of each, and the ends are the plain fruit;
 *   6. the board's columns go round, and its answer names Keep and Maybe;
 *   7. the lab is a route of its own module, and every way has a view;
 *   8. three looks for the whole questions list, on three example questions
 *      whose options are fruits; the reply names each pick by its key.
 *
 *   node tests/fruitpick.mjs
 *
 * Covers: src/features/choices/logic.ts, src/features/choices/index.ts, src/features/choices/ChoicesLab.tsx
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const L = await import(new URL("../src/features/choices/logic.ts", import.meta.url).href);
const read = (p) => readFileSync(path.join(root, p), "utf8");
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };

ok("six fruits, each a whole option", () => {
  assert.equal(L.FRUITS.length, 6);
  for (const f of L.FRUITS) { assert.ok(f.name && f.gives && f.note && f.mins > 0, f.id); assert.match(L.costLine(f), /^about \d+ min · (low|some|high) risk$/); }
  assert.equal(new Set(L.FRUITS.map((f) => f.hue)).size, 6, "each its own colour");
});

ok("nine ways, each with its four answers", () => {
  assert.equal(L.WAYS.length, 9);
  assert.deepEqual(L.WAYS.map((w) => w.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const w of L.WAYS) { assert.equal(w.how.length, 4, w.id); assert.ok(w.how.every((h) => h.length > 5) && w.idea.length > 20, w.id); }
});

ok("a pick toggles, the answer reads as words", () => {
  assert.deepEqual(L.toggle(["apple"], "mango"), ["apple", "mango"]);
  assert.deepEqual(L.toggle(["apple", "mango"], "apple"), ["mango"]);
  assert.equal(L.names([]), "");
  assert.equal(L.names(["apple"]), "Apple");
  assert.equal(L.names(["apple", "mango", "pear"]), "Apple, Mango and Pear");
});

ok("two at a time ends in the order the presses asked for", () => {
  const ids = L.FRUITS.map((f) => f.id);
  const want = ["mango", "cherry", "pear", "apple", "grape", "banana"];
  let d = L.duelStart(ids), presses = 0;
  for (let pair; (pair = L.duelPair(d)); presses++) {
    assert.ok(presses < 12, "ends");
    d = L.duelPress(d, want.indexOf(pair[0]) < want.indexOf(pair[1]) ? pair[0] : pair[1]);
  }
  assert.deepEqual(d.ranked, want);
  assert.ok(presses >= 8 && presses <= 11, `presses ${presses}`);
  assert.equal(L.duelText(d.ranked, 2), "1st Mango, 2nd Cherry");
  assert.equal(L.duelPress(d, "apple"), d, "a press after the end changes nothing");
});

ok("a blend says how much of each", () => {
  assert.equal(L.blend("mango", "pear", 30).text, "70% Mango with 30% Pear");
  assert.equal(L.blend("mango", "pear", 0).text, "Mango as it is");
  assert.equal(L.blend("mango", "pear", 100).text, "Pear as it is");
  assert.equal(L.blend("mango", undefined, 40).mins, 45);
  assert.equal(L.blend("mango", "pear", 50).mins, 35, "half of each, plus 5 to join them");
});

ok("the board goes round, its answer names Keep and Maybe", () => {
  let c = "new"; const seen = [];
  for (let i = 0; i < 4; i++) { c = L.nextColumn(c); seen.push(c); }
  assert.deepEqual(seen, ["keep", "maybe", "no", "new"]);
  assert.equal(L.boardText(["apple", "mango"], ["pear"]), "Keep Apple and Mango; maybe Pear");
  assert.equal(L.boardText([], []), "");
});

ok("the lab is a route, and every way has a view", () => {
  assert.match(read("src/features/index.ts"), /import \{ choices \} from "\.\/choices";[^]*modules: FeatureModule\[\] = \[[^\]]*\bchoices\b/);
  const idx = read("src/features/choices/index.ts");
  assert.match(idx, /path: "\/choices-lab"/); assert.match(idx, /path: "\/choices-lab\/:way"/);
  assert.match(idx, /dynamic<RouteProps>/, "the page loads with its route");
  const lab = read("src/features/choices/ChoicesLab.tsx");
  for (const w of L.WAYS) assert.match(lab, new RegExp(`\\b${w.id}: [A-Z]\\w+`), `view for ${w.id}`);
});

ok("three question looks, and the reply names picks by key", () => {
  assert.equal(L.LOOKS.length, 3);
  assert.deepEqual(L.LOOKS.map((w) => w.n), [10, 11, 12]);
  assert.deepEqual(L.QUESTIONS.map((q) => q.opts.map((o) => o.key).join(" ")), ["A B C D", "G1 G2 G3 G4 G5 G6", "L1 L2"]);
  const [home, picnic] = L.QUESTIONS;
  assert.equal(L.replyText(home, ["mango", "apple"]), "A Apple and D Mango", "in the question's order, not the order pressed");
  assert.equal(L.replyText(picnic, ["mango"]), "G5 Mango");
  assert.equal(L.replyText(home, []), "");
  assert.equal(picnic.opts.find((o) => o.id === picnic.mine)?.key, "G5", "the chat's own pick is one of the options");
  const lab = read("src/features/choices/ChoicesLab.tsx");
  for (const w of L.LOOKS) assert.match(lab, new RegExp(`"${w.id}": Q\\w+`), `view for ${w.id}`);
});

console.log(`\n${n} passed`);
