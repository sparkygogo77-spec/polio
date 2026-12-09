#!/usr/bin/env node
/**
 * ❓ PANEQ2: the words a pane's question shows, no server (Node 24 runs the .ts directly).
 *   node tests/paneq2-words.mjs
 * Covers: src/features/agents/panel/paneQuestionText.ts
 */
import { Q_LOOKS, ageWords, bareQuestion, lookOf, picturesNamed } from "../src/features/agents/panel/paneQuestionText.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const now = Date.parse("2026-12-08T21:00:00Z");
const m = (n) => now - n * 60_000;

check("job 3: ages read now / 4m / 2h / 3d", [ageWords(m(0.2), now), ageWords(m(4), now), ageWords(m(130), now), ageWords(m(3 * 1440), now)].join(",") === "now,4m,2h,3d");
check("job 2: no chat icon and code word in front", bareQuestion("❓ PANEQ: is this the right reading of what you asked?", "PANEQ") === "Is this the right reading of what you asked?", bareQuestion("❓ PANEQ: is this the right reading of what you asked?", "PANEQ"));
check("job 2: a code word it was not told is still taken off when it shouts", bareQuestion("📐 WORKFLOW: which ways of running the chats?") === "Which ways of running the chats?");
check("job 2: ordinary words stay", bareQuestion("Which look: A or B?") === "Which look: A or B?");
const p = picturesNamed("Is this right? See handovers/open/paneq/panel.png and (open/markup/x.webp).");
check("job 4: the pictures it names, and its words without them", p.pictures.join("|") === "handovers/open/paneq/panel.png|open/markup/x.webp" && !/\.png|\.webp/.test(p.words), JSON.stringify(p));
check("job 5: six looks, pink kept, no blue", Q_LOOKS.length === 6 && Q_LOOKS.every((l) => !/#(3f|35|24)[0-9a-f]{4}/i.test(JSON.stringify(l))) && lookOf("nope").id === "q1" && Q_LOOKS.some((l) => /ff6fd8/i.test(JSON.stringify(l))));

console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
