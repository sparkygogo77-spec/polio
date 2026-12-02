#!/usr/bin/env node
/**
 * ❓ QFIX2: the plain rules of the question boxes and the answers this browser keeps (src/features/hub/askState.ts),
 * folded with the Helper's own foldAnswers (helper/server/answered.ts). No server.
 *
 *   node tests/qfix2-rules.mjs
 */
import { addHere, flipPick, herePresses, picksWords, readHere, scrapWords, SETTLE_MS, SHOWN_OPTIONS, stackOrder } from "../src/features/hub/askState.ts";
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
check("broken store reads as none", readHere("{nope", now).length === 0);

const verdicts = { old: { B: { level: "pick", at: new Date(now - SETTLE_MS - 1).toISOString() } }, fresh: { C: { level: "pick", at: new Date(now - 60_000).toISOString() } }, bad: { A: { level: "bad", at: new Date(now - 864e5).toISOString() } } };
const sent = [{ question: "landed", option: "A", level: "pick", at: now - SETTLE_MS - 5 }];
const presses = herePresses(here, verdicts, sent, now);
const t = presses.map((p) => `${p.target}=${p.option}`).join();
check("presses: kept answers, settled Picks, landed Picks; not a fresh Pick or a Bad attempt", t === "r1=B, D,old=B,landed=A", t);

const feed = { iterations: [{ id: "r1", options: keys.map((k) => ({ key: k })) }, { id: "old", options: keys.map((k) => ({ key: k })) }, { id: "fresh", options: keys.map((k) => ({ key: k })) }, { id: "done", chosen: "C", options: [] }], decisions: [{ id: "q1", answer: "" }] };
const f = foldAnswers(feed, [...presses, { kind: "choose", target: "q1", option: "none of these, try again" }, { kind: "choose", target: "done", option: "A" }]);
const by = Object.fromEntries(f.iterations.map((r) => [r.id, r.chosen ?? ""]));
check("folded: answered rounds closed, a fresh Pick still open, a coordinator's answer wins", by.r1 === "B, D" && by.old === "B" && by.fresh === "" && by.done === "C", JSON.stringify(by));
check("folded: a scrapped question carries the none answer", f.decisions[0].answer === "none of these, try again");

const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
