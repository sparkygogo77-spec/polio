#!/usr/bin/env node
/**
 * 💬 QHUB7 part 2 (coordinator 52, J 30 Nov 2026). No server; the presses themselves run in `tests/newsgo.mjs`.
 *   1. "i cant click and be taken to the things mentioned in whats new still": 91 of 96 lines have no `open` steps, so
 *      a press did nothing unless the part was already on screen. Every line with a part can be pressed, and the press
 *      follows its `in` words (the C-Panel, its terminal, Questions, Esc, a button named the same).
 *   2. QHUB6 item 6: a model-take option is marked wherever it is drawn (since QFIX, 2 Dec, a press opens it, never a
 *      hover): grid tile, question page box, Questions row.
 *
 *   node tests/qhub7-news-and-takes.mjs
 * Covers: src/features/whatsnew/open.ts, MergeNews.tsx, src/features/agents/RoundSwap.tsx, AgentsManager.tsx, inbox/InboxCard.tsx
 */
import { readFileSync, readdirSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");

const op = src("whatsnew/open.ts"), mn = src("whatsnew/MergeNews.tsx");
check("1. a press follows the line's in words when nothing else found the part", /if \(!ok && it\.in && !stuck\) ok = await followIn\(it\.in, target\)/.test(mn) && /if \(!ok && it\.in && stuck\) ok = await followIn/.test(mn) && /export async function followIn/.test(op));
check("1. every added line with a part can be pressed", /const canGo = \(it: Item\) => [^\n]*it\.kind === "added"/.test(mn));
check("1. the in words know the C-Panel, its terminal, Questions and Esc", /return "agents"/.test(op) && /return "terminal"/.test(op) && /return "questions"/.test(op) && /return "esc"/.test(op));
check("1. other words press the button named the same", /function pressableNamed/.test(op) && /\[role=button\]/.test(op));

/* What share of real lines carries steps of its own: the reason the in words matter. */
const dir = new URL("../src/data/whats-new/", import.meta.url);
const lines = readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")).added ?? []);
const bare = lines.filter((a) => !(a.open?.length || a.path?.length || a.demo));
check("1. most lines have no steps but do say where (in)", bare.length > 0 && bare.filter((a) => a.in).length / bare.length > 0.9, `${bare.length} of ${lines.length} without steps; ${bare.filter((a) => a.in).length} of those say where`);

const pt = src("playtest/Playtest.tsx");
/* 🎞 ANIMAUDIT (3 Dec) put "Esc again plays on" between the two. */
check("1. Esc opens the game menu without the mouse held, and does not shut the model view", /addEventListener\("keydown", key, true\)/.test(pt) && /stopImmediatePropagation\(\);[^]{0,300}?setMenuOn\(true\)/.test(pt));
check("1. the walk brings a model up for a model-view part, and Play", /model: \(\) => openModel\(\)/.test(op) && /play: async/.test(op));
check("1. the walk's own Esc does not close the What's new card", /!walkingIn\(\)/.test(mn));

const rs = src("agents/RoundSwap.tsx"), am = src("agents/AgentsManager.tsx"), ic = src("agents/inbox/InboxCard.tsx");
/* ❓ QFIX (J, 2 Dec: "hovering these options takes me here"; claude/qfix): pointing opens nothing now; the tile stays marked. */
check("2. pointing at a take marks it and opens nothing", /export function hoverTake[^]{0,250}?return \{ "data-take-hover": t\.name \};/.test(rs));
check("2. on a grid tile", /data-manager-slide-option=\{o\.key\} \{\.\.\.hoverTake\(o\)\}/.test(rs));
check("2. on the question page's option box", /data-manager-option=\{o\.key\} \{\.\.\.hoverTake\(o\)\}/.test(am));
check("2. on a Questions row", /data-inbox-option=\{o\.key\}\s*\{\.\.\.hoverTake\(o\)\}/.test(ic));

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
