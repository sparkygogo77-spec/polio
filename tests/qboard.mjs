#!/usr/bin/env node
/**
 * 🔠 QBOARD: the Questions board's look (`src/features/agents/inbox/qboardLook.ts`) with plain Node, and the source
 * lines that split ? (written questions) from the cube (picture and model rounds) and slim the column's boxes.
 *   node tests/qboard.mjs
 * Red on base (no qboardLook.ts), green on the branch.
 */
import fs from "node:fs";
import { DEFAULT_LOOK, SIZE_MAX, SIZE_MIN, cleanLook, parseLook, sizesOf, stepSize, sizePercent } from "../src/features/agents/inbox/qboardLook.ts";

let bad = 0;
const check = (name, ok, got = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : ` — got ${got}`}`); };
const src = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/* The look. */
check("default text is bigger than before", DEFAULT_LOOK.size > 1, DEFAULT_LOOK.size);
check("default shows only the question", DEFAULT_LOOK.detail === "question", DEFAULT_LOOK.detail);
check("A+ steps up by a tenth", stepSize(1.2, 1) === 1.3, stepSize(1.2, 1));
check("A− steps down by a tenth", stepSize(1.2, -1) === 1.1, stepSize(1.2, -1));
check("A+ stops at the largest", stepSize(SIZE_MAX, 1) === SIZE_MAX, stepSize(SIZE_MAX, 1));
check("A− stops at the smallest", stepSize(SIZE_MIN, -1) === SIZE_MIN, stepSize(SIZE_MIN, -1));
check("size shown as a percent", sizePercent(1.3) === "130%", sizePercent(1.3));
check("a saved look reads back", JSON.stringify(parseLook(JSON.stringify({ size: 1.5, spacing: "loose", density: "compact", detail: "full", hideAnswered: false }))) === JSON.stringify({ size: 1.5, spacing: "loose", density: "compact", detail: "full", hideAnswered: false }));
check("nothing saved: the default", JSON.stringify(parseLook(null)) === JSON.stringify(DEFAULT_LOOK));
check("broken JSON: the default", JSON.stringify(parseLook("{oops")) === JSON.stringify(DEFAULT_LOOK));
const mixed = cleanLook({ size: 9, spacing: "huge", density: "compact", detail: 3 });
check("a wrong field falls back alone", mixed.size === SIZE_MAX && mixed.spacing === DEFAULT_LOOK.spacing && mixed.density === "compact" && mixed.detail === DEFAULT_LOOK.detail, JSON.stringify(mixed));
const small = sizesOf({ ...DEFAULT_LOOK, size: 1, spacing: "tight", density: "compact" }), big = sizesOf({ ...DEFAULT_LOOK, size: 1.5, spacing: "loose", density: "roomy" });
check("fs scales the text", small.fs(12) === 12 && big.fs(12) === 18, `${small.fs(12)} / ${big.fs(12)}`);
check("loose spacing is taller than tight", big.line > small.line);
check("roomy cards have more room than compact", big.gap > small.gap && big.rowH > small.rowH);

/* The board: ? holds written questions only, with the bar; What / Why / How fold behind "more". */
const shelf = src("src/features/agents/inbox/InboxShelf.tsx");
check("board shows the A− / A+ and Customise bar", /<BoardLookBar \/>/.test(shelf));
check("board no longer lists rounds", /const rounds: ReturnType<typeof openRounds> = \[\];/.test(shelf));
check("hide answered is honoured", /done\.length && !look\.hideAnswered/.test(shelf));
const card = src("src/features/agents/inbox/InboxCard.tsx");
check("card has a more fold", /data-qboard-more=/.test(card) && /full && \(d\.what \|\| d\.why \|\| d\.how\)/.test(card));
check("option desc only when full", /o\.desc && full \?/.test(card));
check("one thumbnail per option opens the workspace", /data-qboard-thumb=\{o\.key\}[^]{0,200}?onClick=\{onPicture\}/.test(card));
const bar = src("src/features/agents/inbox/BoardLookBar.tsx");
for (const k of ["data-qboard-smaller", "data-qboard-bigger", "data-qboard-customise", "\"spacing\"", "\"density\"", "\"detail\"", "data-qboard-hide-answered"]) check(`customise has ${k}`, bar.includes(k));

/* The head: ? counts questions only; the cube counts rounds only. */
const head = src("src/features/agents/inbox/HeadButtons.tsx");
check("? counts the written questions only", /const asks = questionsWaiting\(feed\);/.test(head));
const am = src("src/features/agents/AgentsManager.tsx");
check("cubes hold rounds only", /cubesOf\(feed, cols, "round"\)/.test(am));
const mgr = src("src/features/agents/manager.ts");
check("cubesOf takes an only filter", /filter\(\(a\) => !only \|\| a\.kind === only\)/.test(mgr));

/* The column: no slideshow, no live model, short lines with one thumbnail. */
const stack = src("src/features/agents/panel/QuestionStack.tsx");
check("no live model in the box", !/ModelStage|LiveTake/.test(stack));
check("no slideshow frame", !/data-qbox-frame/.test(stack));
check("each option is a line with one thumbnail", /data-qbox-lines=/.test(stack) && /data-qbox-thumb=\{x\.key\}/.test(stack));
check("a cube button opens it in the workspace", /data-qbox-open-cube=""[^]{0,300}?onClick=\{onOpen\}/.test(stack));

console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
