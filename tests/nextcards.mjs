// ⏭ NEXTCARDS: a pane's ⏭ task card (src/features/agents/queue/next/next.ts) and agents/queue/successor.mjs's second
// choice and assumption line, with no server. Run: node tests/nextcards.mjs   (Node 24 runs the import-free .ts directly)
// Fixture: the 21 `c73-assume-*` questions in J's handovers/lanes.json, read only; the script runs on copies in a temp
// folder (LANES_FILE), never J's files. Red on base: next.ts and successor.mjs's --alt / --assume do not exist there.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PLEO, lanesFiles } from "./lib/pleo.mjs";
import { RATINGS, assumeOf, assumeQuestion, cardLines, isAlt, linkWithNote, nextCards, pressWithNote, promptWithNote, ratedAs, ratingAnswer, readClosed, shownCards, wantsNext } from "../src/features/agents/queue/next/next.ts";

let n = 0; const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };

// The live file has let the answered questions go; an archived copy of it still has them.
const assumeIn = (file) => (JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")).decisions ?? []).filter((d) => /^c73-assume-/.test(d.id));
let assumeQs = [];
for (const file of lanesFiles()) if ((assumeQs = assumeIn(file)).length) break;
const C = "local_coord";
const feed = () => ({ questions: assumeQs.map((d) => ({ id: d.id, lane: d.lane, answer: d.answer ?? "", what: d.what })), coordinators: [{ id: C, chats: [
  { id: C, kind: "coordinator", state: "work", code: "C73" },
  { id: "local_n", code: "NEXTCARDS", emoji: "⏭", lane: "nextcards", kind: "lane", state: "work", runBy: C, assume: "I assume each unfinished pane should carry a small icon." },
  { id: "local_p", code: "PANEQ", emoji: "🧮", lane: "paneq", kind: "lane", state: "need", runBy: C },
  { id: "local_d", code: "OLDDONE", kind: "lane", state: "done", runBy: C },
  { id: "pending:NEXTCARDS2", code: "NEXTCARDS2", emoji: "⏭", lane: "nextcards2", title: "NEXTCARDS's jobs left: Helper routes, Start both", note: "Follow-on of NEXTCARDS: 2 jobs left (successor.mjs 2026-12-07).", kind: "lane", state: "work", after: "NEXTCARDS", runBy: C, assume: "I assume the Helper should open both chats." },
  { id: "pending:NEXTALT", code: "NEXTALT", emoji: "⏭", lane: "nextalt", title: "Only the card, no Helper", kind: "lane", state: "work", after: "NEXTCARDS", alt: "NEXTCARDS2", runBy: C },
] }] });

ok("fixture: the 21 c73-assume questions are there", () => assert.equal(assumeQs.length, 21));

// Line 1: an unfinished pane shows the icon; finished, coordinator and Helper panes do not (unless a follow-on waits).
ok("wantsNext: unfinished lanes only", () => {
  const [coord, nc, pq, dn] = feed().coordinators[0].chats;
  assert.deepEqual([coord, nc, pq, dn].map(wantsNext), [false, true, true, false]);
});
// Line 2: both choices on one card, the first before its alternative.
ok("nextCards: first choice, then its alternative", () => {
  const f = feed(); const me = f.coordinators[0].chats[1];
  const cards = nextCards(f, me);
  assert.deepEqual(cards.map((x) => x.code), ["NEXTCARDS2", "NEXTALT"]);
  assert.deepEqual(cards.map((x) => isAlt(x, cards)), [false, true]);
  assert.deepEqual(nextCards(f, f.coordinators[0].chats[2]), []);
});
ok("an alternative whose first is closed stands alone", () => {
  const f = feed(); const cards = shownCards(nextCards(f, f.coordinators[0].chats[1]), ["NEXTCARDS2"]);
  assert.deepEqual(cards.map((x) => x.code), ["NEXTALT"]);
  assert.equal(isAlt(cards[0], cards), false);
});
ok("cardLines: two short tailored lines", () => {
  const f = feed(); const [a] = nextCards(f, f.coordinators[0].chats[1]);
  const { what, why } = cardLines(a);
  assert.equal(what, "Finish Helper routes, Start both");
  assert.equal(why, "Follow-on of NEXTCARDS: 2 jobs left.");
  const long = cardLines({ id: "pending:X", code: "X", title: "word ".repeat(40), after: "Y" });
  assert.ok(long.what.length <= 80 && long.what.endsWith("…"), long.what);
  assert.equal(long.why, "Carries on from Y.");
});
// Line 1: Close forgets.
ok("Close: closed codes leave the card; bad storage reads as none", () => {
  const f = feed(); const all = nextCards(f, f.coordinators[0].chats[1]);
  assert.equal(shownCards(all, ["NEXTCARDS2", "NEXTALT"]).length, 0);
  assert.deepEqual(readClosed("not json"), []);
  assert.deepEqual(readClosed(JSON.stringify(["A", 3])), ["A"]);
});
// Line 3: the note travels with the start.
ok("note: in the start line, the app link and the phone's press", () => {
  const f = feed(); const [a] = nextCards(f, f.coordinators[0].chats[1]);
  assert.ok(promptWithNote(a, "  use the green ").endsWith("J's note for you, before anything else: use the green"));
  assert.ok(!promptWithNote(a, "  ").includes("J's note"));
  assert.ok(decodeURIComponent(linkWithNote(a, "use the green")).includes("use the green"));
  assert.ok(linkWithNote(a).startsWith("claude://code/new?q="));
  const p = pressWithNote(a, "use the green");
  assert.equal(p.target, "pending:NEXTCARDS2"); assert.ok(p.text.includes("J's note to pass on whole: use the green"), p.text);
});
// Line 4: the assumption and its rating, on the c73-assume questions.
ok("assumeQuestion: every c73-assume lane finds its own question", () => {
  const f = feed();
  for (const d of assumeQs) assert.equal(assumeQuestion(f, { id: "local_x", code: d.lane.toUpperCase(), lane: d.lane }).id, d.id);
  assert.equal(assumeQuestion(null, { id: "local_x", code: "NEWLANE" }).id, "c73-assume-newlane");
});
ok("assumeOf: the row's line, else the question's 'I assume …'", () => {
  const f = feed();
  assert.equal(assumeOf(f, f.coordinators[0].chats[1]), "I assume each unfinished pane should carry a small icon.");
  const pq = assumeOf(f, f.coordinators[0].chats[2]);
  assert.ok(pq.startsWith("I assume "), pq);
  assert.equal(assumeOf(f, { id: "local_z", code: "NOSUCH" }), "");
});
ok("rating: four ways, saved as the answer with the note", () => {
  assert.deepEqual(RATINGS.map((r) => r.label), ["Right", "Right but smaller", "Wrong reading", "Not worth it"]);
  const q = assumeQs.find((d) => d.lane === "nextcards");
  for (const r of RATINGS) assert.ok(q.options.some((o) => o.key === r.key && o.label.startsWith(r.words.slice(0, 9))), r.key);
  assert.deepEqual(ratingAnswer(q.id, "B"), { id: "c73-assume-nextcards", answer: "B · Right, but make it smaller" });
  assert.equal(ratingAnswer(q.id, "C", " meant the desktop card ").answer, "C · Wrong reading. J's note: meant the desktop card");
  assert.equal(ratedAs("C · Wrong reading. J's note: x"), "C");
  assert.equal(ratedAs(""), null);
  assert.equal(ratedAs("A, B, C, D"), "A");
});

// Line 2: successor.mjs --alt / --assume, on copies.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nextcards-"));
fs.mkdirSync(path.join(tmp, "open"));
const lanes = path.join(tmp, "lanes.json");
/* 🚀 STARTPAGE (J, 11 Dec): only a spent chat hands on; SPENT_TEST stands in for measuring this one. */
const SPENT = '{"context":600000,"tokens":12000000}';
const run = (args, j, spent = SPENT) => { if (j) fs.writeFileSync(lanes, JSON.stringify(j)); return spawnSync(process.execPath, [path.join(PLEO, "agents", "queue", "successor.mjs"), ...args], { env: { ...process.env, LANES_FILE: lanes, SPENT_TEST: spent }, encoding: "utf8", input: "" }); };
try {
  fs.writeFileSync(path.join(tmp, "open", "demo.md"), "# DEMO\n\n## Not done\n- **Helper routes**: start and stop.\n- Start both at once.\n\n## Lessons\n- x\n");
  fs.writeFileSync(path.join(tmp, "open", "demo-brief.md"), "Kit: builder-lane · Files: work-demo/src/** · Port: 3999 · Budget: 120\n\n# DEMO\n");
  const base = { coordinators: [{ id: C, chats: [{ id: "local_demo", code: "DEMO", emoji: "🧪", kind: "lane", state: "work", runBy: C, kit: "builder-lane", lane: "demo" }] }] };
  ok("successor.mjs --assume --alt writes both rows and both briefs", () => {
    const r = run(["DEMO", "DEMO2", "--assume", "I assume the routes come first.", "--alt", "DEMOB", "--alt-title", "Only Start both, no routes", "--alt-assume", "I assume Start both matters more."], base);
    assert.equal(r.status, 0, r.stderr);
    const j = JSON.parse(fs.readFileSync(lanes, "utf8"));
    const rows = j.coordinators[0].chats;
    const a = rows.find((x) => x.code === "DEMO2"), b = rows.find((x) => x.code === "DEMOB");
    assert.equal(a.assume, "I assume the routes come first."); assert.equal(a.after, "DEMO"); assert.equal(a.alt, undefined);
    assert.equal(b.id, "pending:DEMOB"); assert.equal(b.after, "DEMO"); assert.equal(b.alt, "DEMO2"); assert.equal(b.title, "Only Start both, no routes"); assert.equal(b.assume, "I assume Start both matters more.");
    const bb = fs.readFileSync(path.join(tmp, "open", "demob-brief.md"), "utf8");
    assert.ok(bb.includes("second choice to DEMO2") && bb.includes("work-demob/") && bb.includes("1. **Helper routes**"), bb);
    // and the card reads what the script wrote
    const cards = nextCards(j, rows[0]);
    assert.deepEqual(cards.map((x) => [x.code, isAlt(x, cards)]), [["DEMO2", false], ["DEMOB", true]]);
  });
  ok("a chat that is not spent gets no follow-on (exit 7), and nothing is written", () => {
    const r = run(["DEMO", "DEMO4"], base, '{"context":100000,"tokens":2000000}');
    assert.equal(r.status, 7, r.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(lanes, "utf8")), base);
  });
  ok("successor.mjs refuses --alt without a title or with the same code", () => {
    assert.equal(run(["DEMO", "DEMO3", "--alt", "DEMOC"], base).status, 1);
    assert.equal(run(["DEMO", "DEMO3", "--alt", "DEMO3", "--alt-title", "x"], base).status, 1);
  });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

console.log(`${n} passed`);
