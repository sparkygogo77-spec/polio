#!/usr/bin/env node
/**
 * ❓ QFIX2: the plain rules of the question boxes and the ONE answer store (src/features/hub/askState.ts), folded with
 * the Helper's own foldAnswers (helper/server/answered.ts). No server.
 *
 *   node tests/qfix2-rules.mjs
 */
import { ALL_JUDGED, MARKED, addHere, flipPick, herePresses, judgeOf, judgedOf, picksWords, readHere, scrapWords, SHOWN_OPTIONS, stackOrder } from "../src/features/hub/askState.ts";
import { foldAnswers } from "../helper/server/answered.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const now = Date.parse("2026-12-02T04:00:00Z");
const keys = ["A", "B", "C", "D"];

check("a press picks, a second press un-picks, order kept", flipPick(flipPick(flipPick([], "D", keys), "B", keys), "D", keys).join() === "B" && flipPick(["D"], "B", keys).join() === "B,D");
check("several picks send \"B, D\"", picksWords(["B", "D"]) === "B, D");
check("four options show", SHOWN_OPTIONS === 4);
check("scrap words, with and without a why", scrapWords("") === "none of these, try again" && scrapWords(" too dark ") === "none of these, try again: too dark");
const s = stackOrder([{ id: "a", at: 1, old: false }, { id: "b", at: 3, old: true }, { id: "c", at: 2, old: false }]);
check("newest first; old chats in their own group", s.live.map((x) => x.id).join() === "c,a" && s.old.map((x) => x.id).join() === "b");

const here = addHere(addHere([], { id: "r1", answer: "A", at: now - 1000 }), { id: "r1", answer: "B, D", at: now });
check("one kept answer a question, the newest", here.length === 1 && here[0].answer === "B, D");
check("kept answers older than 14 days drop", readHere(JSON.stringify([{ id: "x", answer: "A", at: now - 15 * 864e5 }, { id: "y", answer: "A", at: now }]), now).map((r) => r.id).join() === "y");
check("levels read from the store and from a row's words", ["pick", "Pick: fastest", "bad", "Bad attempt: slow", "again", "Try again"].map(judgeOf).join() === "pick,pick,bad,bad,again,again");

/* Item 8, J's example: webswing-7-swing judged in the model view (round + take keys), L1 Pick, L4 Pick, L3 Bad, L2 Try again. */
const L = ["L1", "L2", "L3", "L4"];
const v = { "webswing-7-swing": { L1: { level: "pick", words: "pick the fastest one" }, L4: { level: "pick" }, L3: { level: "bad", words: "too slow and realistic" }, L2: { level: "again" } }, part: { A: { level: "bad" }, C: { level: "pick" } } };
const ws = judgedOf("webswing-7-swing", L, v);
check("webswing: 4 of 4 judged, each its own mark, done, answer L1, L4", ws.judged === 4 && ws.of === 4 && ws.done && ws.answer === "L1, L4" && ws.marks.L2 === "again" && ws.marks.L3 === "bad", JSON.stringify(ws));
const part = judgedOf("part", keys, v);
check("part judged: 2 of 4, not done, still waiting", part.judged === 2 && !part.done && part.answer === "", JSON.stringify(part));
const row = judgedOf("webswing-7-swing", L, {}, [], { L1: "Pick: pick the fastest one", L4: "Pick", L3: "Bad attempt: too slow and realistic", L2: "Try again" });
check("the same read from a coordinator's row verdicts", row.done && row.answer === "L1, L4");
const bads = judgedOf("x", ["A", "B"], { x: { A: { level: "bad" }, B: { level: "again" } } });
check("every take judged, none picked: done as \"all judged\"", bads.done && bads.answer === ALL_JUDGED);
const marked = judgedOf("m", keys, {}, [{ id: "m", answer: MARKED, at: now }]);
check("Mark answered closes it with nothing judged", marked.done && marked.answer === MARKED && marked.judged === 0);
const sent = judgedOf("r1", keys, {}, here);
check("picks sent from a box count as Picks", sent.marks.B === "pick" && sent.marks.D === "pick" && sent.done);

const rounds = [{ id: "webswing-7-swing", options: L.map((k) => ({ key: k })) }, { id: "part", options: keys.map((k) => ({ key: k })) }, { id: "r1", options: keys.map((k) => ({ key: k })) }, { id: "done", chosen: "C", options: keys.map((k) => ({ key: k })) }];
const presses = herePresses(here, v, rounds);
const t = presses.map((p) => `${p.target}=${p.option}`).join(" | ");
check("presses: sent answers and fully judged rounds; a part-judged one is left", t === "r1=B, D | webswing-7-swing=L1, L4", t);
const f = foldAnswers({ iterations: rounds, decisions: [{ id: "q1", answer: "" }] }, [...presses, { kind: "choose", target: "q1", option: "none of these, try again" }, { kind: "choose", target: "done", option: "A" }]);
const by = Object.fromEntries(f.iterations.map((r) => [r.id, r.chosen ?? ""]));
check("folded: judged and answered rounds closed, part-judged open, a coordinator's answer wins", by.r1 === "B, D" && by["webswing-7-swing"] === "L1, L4" && by.part === "" && by.done === "C", JSON.stringify(by));
check("folded: a scrapped question carries the none answer", f.decisions[0].answer === "none of these, try again");

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
