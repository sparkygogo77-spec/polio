#!/usr/bin/env node
/**
 * ❓ QFIX items 6 and 7, the plain parts (no server):
 *   node tests/qfix-answered.mjs [path/to/handovers]   (with a handovers folder it also reads the real files)
 * 7. J's answer presses (choose, Pick verdict, "Pick: X" note) close their round or question in the feed the Builder
 *    reads; a coordinator's own answer wins; Bad attempt / Try again do not answer; a deleted round leaves.
 * 6. A verdict that does not land stays in the outbox and goes again; a refused verdict press goes as a note; a landed
 *    one is in "Sent today".
 * Red on base: helper/server/answered.ts and src/features/verdict/outbox.ts do not exist.
 */
import fs from "node:fs";
import path from "node:path";
import { answerOfPress, foldAnswers } from "../helper/server/answered.ts";
import { outgoing, sendOne, sentToday, keepSent } from "../src/features/verdict/outbox.ts";

let bad = 0;
const check = (name, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  (${got})`}`); if (!ok) bad++; };
const opts = (...k) => k.map((key) => ({ key, label: key }));

const feed = {
  decisions: [
    { id: "waste-1", options: opts("A", "B"), answer: "" },
    { id: "graphics-1", options: opts("A", "B", "C"), answer: "B" },
    { id: "spiderlook-3-eyes", options: opts("A") },
  ],
  iterations: [
    { id: "workspace5-1", options: opts("A", "B") },
    { id: "crab4-1", options: opts("A", "B", "C", "D", "E", "F") },
    { id: "webswing-7-clickflip", options: opts("F3C", "F2") },
    { id: "hub-1", options: opts("P1", "P4"), chosen: "P1" },
    { id: "spiderhunt-1", options: opts("A") },
    { id: "sets-1", options: opts("a1", "b1"), chosen: {} },
    { id: "untouched-1", options: opts("A") },
  ],
};
const presses = [
  { kind: "choose", target: "workspace5-1", option: "A" },
  { kind: "note", target: "crab4-1", text: "Bad attempt: E. I meant a jelly fish" },
  { kind: "note", target: "crab4-1", text: "Pick: A\nTags (do these): Biome: reef" },
  { kind: "note", target: "crab4-1", text: "Pick: D. This one is clever" },
  { kind: "note", target: "crab4-1", text: "Try again: F" },
  { kind: "note", target: "crab4-1", text: "Pick: a. again" },
  { kind: "verdict", target: "webswing-7-clickflip", option: "f3c", level: "pick" },
  { kind: "verdict", target: "untouched-1", option: "A", level: "bad" },
  { kind: "note", target: "waste-1", text: "Pick: A" },
  { kind: "note", target: "graphics-1", text: "Pick: C" },
  { kind: "choose", target: "hub-1", option: "P4" },
  { kind: "delete", target: "spiderhunt-1" },
  { kind: "delete", target: "spiderlook-3-eyes" },
  { kind: "choose", target: "sets-1/legs", option: "b1" },
  { kind: "note", target: "workspace5-1", text: "Round workspace5-1 submitted: …" },
];
const out = foldAnswers(feed, presses);
const it = (id) => out.iterations.find((r) => r.id === id), dq = (id) => out.decisions.find((d) => d.id === id);
check("7a. a choose press closes its round", it("workspace5-1")?.chosen === "A", JSON.stringify(it("workspace5-1")));
check("7b. Pick notes close it with every pick in order, once each; Bad attempt and Try again are not answers", it("crab4-1")?.chosen === "A, D", it("crab4-1")?.chosen);
check("7c. a Pick verdict closes it, written as the option's own key", it("webswing-7-clickflip")?.chosen === "F3C", it("webswing-7-clickflip")?.chosen);
check("7d. a question with no answer takes J's pick", dq("waste-1")?.answer === "A", dq("waste-1")?.answer);
check("7e. what the coordinator wrote wins (round and question)", it("hub-1")?.chosen === "P1" && dq("graphics-1")?.answer === "B");
check("7f. a deleted round leaves the feed; a deleted question is closed", !it("spiderhunt-1") && dq("spiderlook-3-eyes")?.closed === true);
check("7g. a several-set round answered per set", JSON.stringify(it("sets-1")?.chosen) === JSON.stringify({ legs: "b1" }), JSON.stringify(it("sets-1")?.chosen));
check("7h. a round with only a Bad attempt still waits; the feed passed in is not changed", !it("untouched-1")?.chosen && !feed.iterations[0].chosen && feed.iterations.length === 7);
check("7i. what counts as an answer", answerOfPress({ kind: "note", text: "Round x submitted" }) === null && answerOfPress({ kind: "note", text: "Pick: T2. keep tusks" }) === "T2" && answerOfPress({ kind: "verdict", level: "again", option: "A" }) === null);

/* 6: the outbox */
const now = Date.now();
const vb = (o) => ({ kind: "verdict", target: o.question, option: o.option, level: o.level });
const nb = (o) => ({ kind: "note", target: o.question, text: `${o.level}: ${o.option}` });
const ab = (o) => ({ id: o.question, answer: o.option });
const off = async () => ({ ok: false, reached: false, says: "Not sent yet: the Helper isn't answering." });
const old = async (b) => (b.kind === "verdict" ? { ok: false, reached: true, says: "does not know the press" } : { ok: true });
const fine = async () => ({ ok: true });
const o1 = outgoing("crab4-1", "A", "again", "  more legs ", [], false, now);
const r1 = await sendOne(o1, off, ab, fine, vb, nb, now);
check("6a. Helper away: the verdict stays to go again, nothing counted as sent", !!r1.left && r1.left.tries === 1 && !r1.sent && /Not sent yet/.test(r1.says));
const r2 = await sendOne(r1.left, old, ab, fine, vb, nb, now + 1);
check("6b. sent again later; an older Helper refusing the verdict press gets the note", !r2.left && r2.sent?.how === "note" && r2.sent.words === "more legs");
const o3 = outgoing("waste-1", "A", "pick", "", [], true, now);
let answers = 0;
const flaky = async () => (++answers === 1 ? { ok: false, reached: false, says: "away" } : { ok: true });
const r3 = await sendOne(o3, fine, ab, flaky, vb, nb, now);
check("6c. a Pick whose answer did not land keeps only the answer to send", !!r3.left?.pressed && r3.sent?.how === "verdict");
const r4 = await sendOne(r3.left, async () => { throw new Error("pressed twice"); }, ab, flaky, vb, nb, now);
check("6d. …and the second go sends the answer only", !r4.left && answers === 2);
const rows = keepSent(keepSent([], r2.sent), { ...r3.sent, at: now - 3 * 86400_000, id: "old" });
check("6e. Sent today lists today's rows only", sentToday(rows, now).length === 1 && sentToday(rows, now)[0].question === "crab4-1");

/* the real files, when given: tonight's answers (brief item 7) no longer wait */
const dir = process.argv[2];
if (dir && fs.existsSync(path.join(dir, "lanes.json"))) {
  const lanes = JSON.parse(fs.readFileSync(path.join(dir, "lanes.json"), "utf8"));
  const real = JSON.parse(fs.readFileSync(path.join(dir, "console-presses.json"), "utf8"));
  const f = foldAnswers(lanes, real);
  const ids = ["workspace5-1", "cpanelperf-tiles-1", "soundstudio-1", "hub-1", "waste-1", "deskapp-1", "graphics-1", "webswing-7-clickflip", "webswing-7-swing", "crab4-1", "mammoth2-1", "spiderlegs-1"];
  const left = ids.filter((id) => { const r = f.iterations?.find((x) => x.id === id), d = f.decisions?.find((x) => x.id === id); return (r && !r.chosen) || (d && !d.answer && !d.closed); });
  check("7r. on the real files, tonight's twelve answers no longer wait", left.length === 0, left.join(", "));
}

console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
