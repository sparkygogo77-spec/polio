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
check("cubes hold questions and rounds (SANDBOXQ)", /cubesOf\(feed, cols\)/.test(am));
const mgr = src("src/features/agents/manager.ts");
check("cubesOf takes an only filter", /filter\(\(a\) => !only \|\| a\.kind === only\)/.test(mgr));

/* The column: no slideshow, no live model, short lines with one thumbnail. */
const stack = src("src/features/agents/panel/QuestionStack.tsx");
check("no live model in the box", !/ModelStage|LiveTake/.test(stack));
check("no slideshow frame", !/data-qbox-frame/.test(stack));
check("each option is a line with one thumbnail", /data-qbox-lines=/.test(stack) && /data-qbox-thumb=\{x\.key\}/.test(stack));
/* ❓ PANEQ (7 Dec, claude/paneq): J removed the box's head row with its Open; each model option has its own 🧊. */
check("an option's cube button opens it in the workspace", /data-qbox-one=\{x\.key\}[^]{0,300}?onOpenOne\(x\.key\)/.test(stack));

/* Takes by round (J, 1 Dec ~19:50): one entry per model, clips as chips, scenes apart from model rounds. */
const T = await import("../src/features/agents/coordpanel/files/takeGroups.ts");
check("model name in plain words", T.modelName("megalodon_r2_t1") === "Megalodon, take 1", T.modelName("megalodon_r2_t1"));
check("a clips file is just the creature", T.modelName("spidercrab_clips") === "Spidercrab", T.modelName("spidercrab_clips"));
check("a path's .glb is named the same", T.modelName("C:/x/creatures/shark/shark_r1_t3.glb") === "Shark, take 3", T.modelName("C:/x/creatures/shark/shark_r1_t3.glb"));
const glb = "C:/Users/Josh/Documents/LanternLive/creatures/shark/megalodon_r2_t1.glb";
const scene = ["Cruise", "Ambush from below", "Bite and shake", "Roll and tear", "Breach", "Eats the spider crab", "Snapping thrash"].map((w, i) => ({ key: `S${i + 1}`, label: `${i + 1} · ${w}`, model: "megalodon_r2_t1", glb, clip: `mega_${i}` }));
const g6 = T.groupTakes(scene);
check("MOBS round 6: seven takes of one model are one entry", g6.length === 1 && g6[0].name === "Megalodon, take 1", JSON.stringify(g6.map((g) => g.name)));
check("its seven clips are chips in plain words", g6[0].clips.length === 7 && g6[0].clips[0].label === "Cruise" && g6[0].clips[2].label === "Bite and shake", JSON.stringify(g6[0].clips.map((c) => c.label)));
check("round 6 is a scene", T.isScene(scene) === true);
const r3 = [1, 2, 3, 4].map((n) => ({ key: `T${n}`, label: `T${n} · Look ${n}`, model: `megalodon_r2_t${n}`, glb: `C:/x/megalodon_r2_t${n}.glb` }));
const g3 = T.groupTakes(r3);
check("a round of four models is four entries", g3.length === 4 && g3[1].name === "Megalodon, take 2" && g3[1].note === "Look 2" && !g3[1].clips.length, JSON.stringify(g3.map((g) => [g.name, g.note, g.clips.length])));
check("a round of models is not a scene", T.isScene(r3) === false);
check("picture takes with no model stay one each", T.groupTakes([{ key: "a", label: "A" }, { key: "b", label: "B" }]).length === 2);
const rf = src("src/features/agents/coordpanel/files/RoundFiles.tsx");
check("Takes by round draws model entries with clip chips and a Scene mark", /groupTakes\(r\.takes\)/.test(rf) && /data-cpanel-round-clip=/.test(rf) && /data-cpanel-round-kind=/.test(rf));
check("the feed keeps each take's clip", /clip: words\(o\?\.clip\)\.trim\(\)/.test(src("src/features/agents/lanes.ts")) && /o\.clip && o\.glb \? \{ clip: o\.clip \}/.test(src("src/features/agents/askRow.ts")));

/* QBOARD 2 (C55, from J's answer to spiderhunt-3 "[pic 1]i should be able to delete my line here"). */
const IT = await import("../src/features/agents/panel/inlineTokens.ts");
check("an answer's [pic N] names its picture, not a bare token", IT.answerWithPictures("[pic 1]i should be able to delete my line here") === "[picture 1, in the note sent with this answer] i should be able to delete my line here", IT.answerWithPictures("[pic 1]i should be able to delete my line here"));
const mv = src("src/features/agents/panel/MessageVoid.tsx");
check("an answer with pictures sends them first, as a note", /kind === "answer" && \(pictureCount \|\| chips\.length\)[^]{0,400}?sendParked\([^]{0,200}?, true\)[^]{0,200}?answerWithPictures\(words\)/.test(mv));
const vb = src("src/features/verdict/VerdictButtons.tsx");
/* 🎚 RATESEND: the × closes the line and his words stay a draft until Send. */
check("a verdict line has a × that closes it", /data-verdict-close=""[^]{0,300}?setOpen\(false\)/.test(vb));
/* 🗳 ROUNDTIDY2 (10 Dec) took the take-back key out (roundtidy2-panes.mjs holds that); a given verdict is changed by the next press or rating. */
check("a given verdict has no take-back key; the next rating changes the draft", !/data-verdict-clear=/.test(vb) && /<RateTen [^]{0,80}?setDraft\(/.test(vb));
const { textZoom } = await import("../src/features/agents/inbox/qboardLook.ts");
check("text zoom is 1 at the default size", textZoom(DEFAULT_LOOK) === 1, textZoom(DEFAULT_LOOK));
check("text zoom grows with A+", textZoom({ ...DEFAULT_LOOK, size: 1.5 }) === 1.25, textZoom({ ...DEFAULT_LOOK, size: 1.5 }));
check("the in-chat question follows the text size", /const zoom = useTextZoom\(\);[^]*?<div data-chat-question=\{s\.id\} data-text-zoom=\{zoom\}[^]{0,800}?style=\{\{ zoom, minWidth: 0 \}\}>/.test(src("src/features/agents/coordpanel/QuestionInChat.tsx")));
check("the Feed follows the text size", /data-text-zoom=\{zoom\} style=\{\{ zoom, display: "flex"/.test(src("src/features/feed/FeedView.tsx")));
check("Takes by round follows the text size", /data-text-zoom=\{zoom\} style=\{\{ zoom, padding/.test(src("src/features/agents/coordpanel/files/RoundFiles.tsx")));
check("Since folds to one line with only the question showing", /look\.detail === "question"[^]{0,200}?data-qboard-since=/.test(src("src/features/agents/inbox/InboxShelf.tsx")));

console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
