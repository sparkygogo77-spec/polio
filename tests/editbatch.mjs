#!/usr/bin/env node
/**
 * 🧮 EDITBATCH: MANY MARK UP EDITS AT ONCE, IN THE ORDER THEY DEPEND ON EACH OTHER (J, 2026-11-16: "the most optimal
 * submission or prompt pathways for multiple edits even though some are contingent or will change after another").
 *
 *   1. (no page) an edit that builds on another sits under it; a row dragged goes where it was let go; the edits are
 *      played one after another, and the words say how the parts stand after each one;
 *   2. (the Builder) edits drawn with the mouse link themselves; the list is dragged in order, in and out; one Send
 *      carries them all in that order.
 *
 *   PW_DEV=3766 node --import ../shared/pw-args.mjs tests/editbatch.mjs http://localhost:3766
 *   node tests/editbatch.mjs            (part 1 only)
 *   TRIAL=<folder> node tests/editbatch.mjs   also writes the ten-edit trial in each way of sending
 *
 * Covers: src/features/editbatch/*, src/features/markup/edits.ts, kept.ts, moves.ts, MarkupLayer.tsx, NotePrompt.tsx
 */
import "./lib/node-ts.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = await import("../src/features/editbatch/batch.ts");
const E = await import("../src/features/markup/edits.ts");

/* ------------------------------------------------------------ 1. no page: a small shop, ten edits */
const ROWS = {
  page: ["Header", "Hero", "Plans", "Reviews", "Footer"],
  Header: ["Logo", "Shop", "About", "Search", "Cart"],
  Plans: ["Basic card", "Pro card", "Team card"],
  Footer: ["Footer links", "Newsletter", "Address", "Socials"],
};
const ref = (n) => n.toLowerCase().replace(/\W+/g, "-");
const rowOf = (h) => ({ in: h === "page" ? "page" : ref(h), inName: h === "page" ? "" : h, seats: ROWS[h].map((name) => ({ ref: ref(name), name })) });
const homeOf = (n) => Object.keys(ROWS).find((h) => ROWS[h].includes(n));
const box = (i) => ({ x: (i % 10) * 150, y: Math.floor(i / 10) * 100, w: 100, h: 40 });
const where = (n) => box(Object.values(ROWS).flat().indexOf(n));
const part = (n) => { const h = homeOf(n), i = ROWS[h].indexOf(n); return { how: "moved", nodeId: ref(n), name: n, tag: "div", box: where(n), place: E.placeWords(i, ROWS[h].length, h === "page" ? undefined : h, h === "Header"), row: rowOf(h) }; };
const base = (id, after = [], note = "") => ({ id, note, after });
const move = (id, n, relation, of, o = {}) => ({ ...base(id, o.after, o.note), kind: "move", target: part(n), from: where(n), drop: o.drop ?? { x: 1000 + id * 200, y: 700, w: 100, h: 40 }, landing: { relation, of: ref(of), ofName: of, words: E.landingWords(relation, of), ...(o.copy ? {} : { row: rowOf(homeOf(of)) }) } });
const swap = (id, a, b) => ({ ...base(id), kind: "swap", target: part(a), other: part(b), from: where(a), drop: where(b) });
const circle = (id, at, els, note) => ({ ...base(id, [], note), kind: "stroke", shape: "circle", points: [[at.x, at.y], [at.x + at.w, at.y], [at.x + at.w, at.y + at.h], [at.x, at.y + at.h], [at.x, at.y + 1]], elements: els.map(part), near: [] });

{
  const L = (id, after = []) => ({ id, after });
  const ids = (l) => l.map((e) => e.id).join();
  const shape = (l) => B.treeOf(l).map((p) => `${"-".repeat(p.depth)}${p.id}`).join(" ");
  check("an edit that waits for another sits under it, and the rest keep J's order", shape([L(1), L(2), L(3, [1]), L(4, [3])]) === "1 -3 --4 2");
  check("one waiting for two sits after both", (() => { const t = B.treeOf([L(1), L(2), L(3, [1]), L(4, [2, 3])]).map((p) => p.id); return t.indexOf(4) > t.indexOf(2) && t.indexOf(4) > t.indexOf(3); })(), shape([L(1), L(2), L(3, [1]), L(4, [2, 3])]));
  const l = [L(1), L(2), L(3), L(4)];
  check("dragged up: the order", ids(B.dragged(l, 4, 0, 0)) === "4,1,2,3");
  check("dragged to the right: it goes under the one above", shape(B.dragged(l, 3, 2, 1)) === "1 2 -3 4" && B.dragged(l, 3, 2, 1)[2].after.join() === "2");
  check("dragged to the left: it comes out again", shape(B.dragged([L(1), L(2, [1]), L(3)], 2, 1, -1)) === "1 2 3");
  check("what is under a row goes with it", shape(B.dragged([L(1), L(2, [1]), L(3)], 1, 1, 0)) === "3 1 -2");
  check("the first row cannot go under anything", shape(B.dragged(l, 1, 0, 3)) === "1 2 3 4");
  check("no row splits another from what is under it by accident: let go between them, it goes in with them", shape(B.dragged([L(1), L(2, [1]), L(3)], 3, 1, 0)) === "1 -3 -2");
}

/* Drawn in this order: the last three stand on something an earlier one did. */
const cartAt = { x: 20, y: 400, w: 100, h: 40 };
const drawn = [
  move(1, "Socials", "before", "Search"),
  swap(2, "Basic card", "Team card"),
  move(3, "Cart", "before", "Logo", { drop: cartAt }),
  move(4, "Pro card", "before", "Basic card"),
  { ...base(5), kind: "rename", target: part("Shop"), from: "Shop", to: "Store", box: where("Shop") },
  { ...base(6), kind: "remove", target: part("Reviews"), box: where("Reviews") },
  move(7, "Hero", "after", "Reviews"),
  { ...base(8), kind: "reshape", target: part("Shop"), box: where("Shop"), shape: "bigger" },
  move(9, "About", "after", "Socials", { copy: true, after: [1] }),
  circle(10, cartAt, ["Logo"], "make this red"),
];
let kept = [];
for (const e of drawn) kept = B.arranged([...kept, e], kept);
const tree = B.treeOf(kept).map((p) => `${"-".repeat(p.depth)}${p.id}`).join(" ");
check("drawn one by one, the ones that stand on another go under it by themselves", tree === "1 -9 2 3 -10 4 5 -8 6 7", tree);
check("a link J takes out stays out when the next edit is drawn", (() => { const out = kept.map((e) => (e.id === 8 ? { ...e, after: [] } : e)); return B.arranged([...out, move(11, "Address", "before", "Newsletter")], out).find((e) => e.id === 8).after.length === 0; })());

const words = E.summaryOf(kept), played = B.play(kept), has = (x) => words.includes(x);
check("after each edit: how the parts stand", has("Then \"Header\" reads: Logo · Shop · About · Socials · Search · Cart; \"Footer\" reads: Footer links · Newsletter · Address"));
check("beside a part's new place, when under the edit that moved it", has("Then \"Header\" reads: Logo · Shop · Socials · About · Search · Cart"));
check("beside a part's old place, when not: and the words say which place is meant", has("Then \"Plans\" reads: Pro card · Team card · Basic card") && has("(the place where \"Basic card\" stood before #3)"), words.split("\n").find((x) => x.includes("Pro card\" (")));
check("drawn on a copy: the words name the part the copy is of", has("Circle round \"Cart\": \"make this red\"") && has("(where #4 puts it)") && E.rowWords(kept.find((e) => e.id === 10)) === "Circle: \"Cart\"");
check("a renamed part wears its new name from then on", played.end.some((x) => x === "\"Header\" reads: Cart · Logo · Store · Socials · About · Search"), played.end.join(" | "));
check("the whole page at the end", has("the page reads: Header · Plans · Hero · Footer"));
check("a part an earlier edit shifted says its place by now, beside its own name", has("Move \"Cart\" (column 5 of 5 in \"Header\", by now 6 of 6 in \"Header\") to before \"Logo\""));
check("the numbers are the order to do them in", E.doOrder(kept).every((n, i) => n === i));
check("edits that have nothing to do with each other read as before", E.summaryOf([move(1, "Socials", "before", "Search"), swap(2, "Basic card", "Team card")]).endsWith("Order: as listed."));
check("forty edits stay under what the Helper keeps", (() => { const many = Array.from({ length: 40 }, (_, i) => ({ ...move(i + 1, ROWS.Header[i % 5], "after", ROWS.Header[(i + 2) % 5]), note: "x".repeat(60) })); return E.summaryOf(many).length < 12000; })());

if (process.env.TRIAL) {
  const dir = process.env.TRIAL, n = (id) => kept.findIndex((e) => e.id === id) + 1;
  const old = (list) => { const no = (id) => list.findIndex((e) => e.id === id) + 1; return [...list.map((e, i) => `${i + 1}. ${E.editWords(e, no, undefined, list)}`), `Order: ${E.doOrder(list).map((i) => i + 1).join(" → ")}.`].join("\n"); };
  /* A: as it was sent until now. The drop on the Socials copy read as what lies under it, marked "after" by hand. */
  const was = drawn.map((e) => (e.id === 9 ? { ...move(9, "About", "before", "Search", { after: [1] }) } : e));
  writeFileSync(join(dir, "way-a.txt"), old(was));
  writeFileSync(join(dir, "way-b.txt"), words);
  writeFileSync(join(dir, "way-c.txt"), words.split("\n").filter((x) => !/^\s*Then |^At the end/.test(x)).join("\n").replace(/ "Then" is .*$/m, ""));
  writeFileSync(join(dir, "way-d.txt"), [`Make the page come out like this: ${played.end.join("; ")}.`, ...kept.filter((e) => ["reshape", "stroke", "rename", "remove"].includes(e.kind)).map((e) => `- ${B.batchWords([e], (x) => E.editWords(x, n), n).split("\n")[1]}`)].join("\n"));
  console.log(words);
}

/* ------------------------------------------------------------ 2. the Builder */
const BASE = process.argv[2]?.replace(/\/$/, "");
if (BASE) await (await import("./lib/editbatch-page.mjs")).run(BASE, check);

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
