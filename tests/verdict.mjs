#!/usr/bin/env node
/**
 * 👍 VERDICT (J, 1 Dec 2026: "I should be able to give prompts to everything with a button like pick, bad attempt, and
 * try again or 3 levels but each promptable of course and each option capable of a different selection but only one
 * pick at a time").
 *
 *   0. pure (verdictRules.ts): each option keeps its own verdict; one Pick a question (picking another moves it, the
 *      other marks stay); the press row and the note an older Helper gets; the answer a Pick writes;
 *   1. the Helper (lanes.ts): a `verdict` press lands in console-presses.json with option, level and words; a wrong
 *      level is refused;
 *   2. the Builder, Questions: every option has Pick, Bad attempt, Try again; a press opens a prompt line; Enter sends
 *      the words as a verdict row; Try again on another option of the same question keeps both; Pick sends its row,
 *      answers the question (so it leaves the list) and pressing it twice sends with no words;
 *   3. no page errors.
 *
 *   npx next dev -p 3292
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/verdict.mjs http://localhost:3292
 *
 * Covers: src/features/verdict/verdictRules.ts, src/features/verdict/verdictStore.ts, src/features/verdict/VerdictButtons.tsx,
 * src/features/agents/inbox/InboxCard.tsx, src/features/agents/RoundSwap.tsx, helper/server/lanes.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3292").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const V = await import("../src/features/verdict/verdictRules.ts");
let all = {};
all = V.giveVerdict(all, "q1", "a", "bad", " too dark ", "t1");
all = V.giveVerdict(all, "q1", "b", "again", "", "t2");
all = V.giveVerdict(all, "q1", "c", "pick", "the best one", "t3");
check("each option keeps its own verdict (A bad, B try again, C pick)", all.q1.a.level === "bad" && all.q1.a.words === "too dark" && all.q1.b.level === "again" && all.q1.c.level === "pick", JSON.stringify(all));
all = V.giveVerdict(all, "q1", "b", "pick", "", "t4");
check("only one Pick a question: picking B moves it off C, A's bad attempt stays", V.pickOf(all, "q1") === "b" && !all.q1.c && all.q1.a.level === "bad", JSON.stringify(all.q1));
all = V.giveVerdict(all, "q2", "a", "pick", "", "t5");
check("a Pick in another question leaves this one's alone", V.pickOf(all, "q1") === "b" && V.pickOf(all, "q2") === "a");
all = V.giveVerdict(all, "q2", "a", null);
check("a cleared option goes, and an empty question with it", !("q2" in all));
check("the press row: kind verdict, option, level, words", JSON.stringify(V.verdictPress("q1", "a", "bad", " too dark ")) === JSON.stringify({ kind: "verdict", target: "q1", option: "a", level: "bad", text: "too dark" }) && !("text" in V.verdictPress("q1", "a", "again", "  ")));
check("the note an older Helper gets says it in words", V.verdictNote("b", "again", "bigger eyes") === "Try again: B. bigger eyes" && V.verdictNote("c", "pick", "") === "Pick: C");
check("the answer a Pick writes: the key, then the words", V.pickAnswer("b", "") === "b" && V.pickAnswer("b", " warmer ") === "b: warmer");
check("tags: one seeded, \"life stages\", meaning the four stages", V.tagsOrSeed(null).length === 1 && V.tagsOrSeed(null)[0].name === "life stages" && /baby, young, adolescent and adult/.test(V.tagsOrSeed(null)[0].means) && V.tagsOrSeed([]).length === 0);
const T = V.addTag(V.tagsOrSeed(null), V.cleanTag("  four   legs ", "walks on four legs"));
check("a new tag goes first, one of the same name replaces it, an empty one is refused", T.map((t) => t.name).join() === "four legs,life stages" && V.addTag(T, { name: "Four Legs", means: "x" })[0].means === "x" && V.addTag(T, { name: "Four Legs", means: "x" }).length === 2 && V.cleanTag(" ", " ") === null);
/* NOTEANSWER (23a0a23b, J, 12 Dec: "cant keep new tags?"): words in the second box alone make the tag. */
check("a tag with no name is named by its words", JSON.stringify(V.cleanTag(" ", " x ")) === JSON.stringify({ name: "x", means: "x" }));
check("ticked tags ride on the press and in the older Helper's note", JSON.stringify(V.verdictPress("q", "a", "again", "", [T[0]]).tags) === JSON.stringify([{ name: "four legs", means: "walks on four legs" }]) && /Tags \(do these\): four legs = walks on four legs/.test(V.verdictNote("a", "again", "", [T[0]])));
check("three buttons, in this order, no other scale", V.LEVELS.join() === "pick,bad,again" && V.LEVELS.map((l) => V.LEVEL_WORDS[l]).join() === "Pick,Bad attempt,Try again");

/* ---- 0b. one card size (J, 1 Dec: "my questions need to all be the same size even if they don't have an image") ---- */
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const OC = src("src/features/verdict/OptionCard.tsx"), FV = src("src/features/feed/FeedView.tsx"), RS = src("src/features/agents/RoundSwap.tsx"), QS = src("src/features/agents/panel/QuestionStack.tsx");
check("one shared size: OPTION_ASPECT, and a grid whose rows are all as tall as the tallest", OC.includes('OPTION_ASPECT = "16 / 10"') && OC.includes('gridAutoRows: "1fr"'));
check("Feed: an option with no picture gets the plain panel, in the same-size grid", FV.includes(": <PlainOption optionKey={o.key} label={o.label}") && FV.includes("sameSizeGrid(210)") && FV.includes('aspectRatio: "16 / 10"'));
check("rounds and the swap view: a take with no picture shows its words in the picture's box", RS.split("plain={{ key: ").length === 3 && RS.includes("plain ? <PlainOption optionKey={plain.key} label={plain.label} desc={plain.desc} w={w} h={h}"));
/* QBOARD (c2423b52) took the picture cards out of the stack: an option there is a row with its letter, its label and its words. */
check("the question stack: an option with no picture is a row with its letter, label and words", !QS.includes("PlainOption") && !/no picture/i.test(QS) && QS.includes("<b data-qbox-letter={x.key}") && /<span data-qbox-label=\{x\.key\}[^\n]*>\{optionLabel\(x\.key, x\.label\)\}<\/span>/.test(QS) && /\{x\.desc \? <span data-qbox-desc=\{x\.key\}[^\n]*>\{x\.desc\}<\/span> : null\}/.test(QS));

/* ---- 1. the Helper ---- */
const root = mkdtempSync(join(tmpdir(), "verdict-"));
const handovers = join(root, "handovers");
mkdirSync(handovers, { recursive: true });
const PRESSES = join(handovers, "console-presses.json");
const presses = () => (existsSync(PRESSES) ? JSON.parse(readFileSync(PRESSES, "utf8")) : []);
const HL = await import("../helper/server/lanes.ts");
const p1 = HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "a", level: "bad", text: "too\r\ndark" }, new Date("2026-12-01T10:00:00Z"));
const row = JSON.parse(readFileSync(join(root, "p.json"), "utf8"))[0];
check("the Helper keeps a verdict press: option, level and words", p1.ok && row.kind === "verdict" && row.option === "a" && row.level === "bad" && row.text === "too\ndark" && row.from === "builder", JSON.stringify(row));
const p2 = HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "a", level: "great" });
check("…and refuses a level that is not pick, bad or again", !p2.ok && p2.status === 400);
HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "b", level: "again", tags: [{ name: "life stages", means: "baby, young, adolescent and adult" }] });
const row2 = JSON.parse(readFileSync(join(root, "p.json"), "utf8"))[1];
check("the Helper keeps ticked tags on the press", row2?.tags?.[0]?.name === "life stages" && /adolescent/.test(row2.tags[0].means), JSON.stringify(row2));
check("…and refuses a tag with no meaning", HL.pressLanes(join(root, "p.json"), { kind: "note", target: "q1", text: "x", tags: [{ name: "x", means: "" }] }).status === 400);

/* ---- 2. the Builder ---- */
/* 🎯 ROUNDS3 (J, 6 Dec 2026): a press now sends at once (no prompt line, no second press), so the old two-step browser run that
   lived here is replaced by tests/rounds3.mjs, which drives the real buttons the new way. */
const failed = results.filter((r) => !r).length;
console.log(failed ? `
${failed} of ${results.length} failed` : `
all ${results.length} passed`);
process.exit(failed ? 1 : 0);
