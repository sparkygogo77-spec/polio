#!/usr/bin/env node
/**
 * 💬 QHUB7 (coordinator 52, J 30 Nov 2026). No server.
 *   1. "cant open this question": a picture round whose id is also a question that sits in no column (🍓 FRUITPICK's
 *      fruitpick-1) still becomes a slide, so its card's Open lands; and Open falls back to any slide by id.
 *   2. "hovering on images inline in the chat no loonger expand in the workspace": a picture set in the typed words and
 *      a picture on a sent line show big over the workspace on hover.
 *
 *   node tests/qhub7-open-and-hover.mjs
 * Covers: src/features/agents/manager.ts (slidesOf), inbox/HeadButtons.tsx, AgentsManager.tsx, panel/LinePicture.tsx,
 * panel/MessageVoid.tsx, panel/ChatText.tsx
 */
import { readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => readFileSync(new URL(`../src/features/agents/${p}`, import.meta.url), "utf8");

/* 1. slidesOf with FRUITPICK's shape: the question has pictures but no column holds it. */
const { slidesOf } = await import("../src/features/agents/manager.ts");
const opt = (key) => ({ key, label: key, picture: `handovers/open/fruitpick/round-1/${key}.png` });
const q = { id: "fruitpick-1", about: "FRUITPICK", question: "What should happen with the nine ways to pick?", options: ["A", "B"].map(opt), asked: "2026-11-30T00:50:00Z" };
const round = { id: "fruitpick-1", lane: "fruitpick", title: "Nine ways to see options and pick from them", at: "2026-11-30T00:51:00Z", options: ["1", "2", "3"].map(opt), sets: [] };
const feed = { questions: [q], rounds: [round], chats: [], coordinators: [], checks: [] };
let slides = [];
try { slides = slidesOf(feed, [{ coord: null, panes: [], foot: [], questions: [] }]); } catch (e) { check("slidesOf runs", false, e.message); }
check("1. a round whose question is in no column is still a slide", slides.some((s) => s.id === "fruitpick-1"), JSON.stringify(slides.map((s) => [s.kind, s.id])));
let both = [];
try { both = slidesOf(feed, [{ coord: null, panes: [], foot: [], questions: [q] }]); } catch {}
check("1. a round shown as its question still shows once", both.filter((s) => s.id === "fruitpick-1").length === 1 && both[0]?.kind === "question", JSON.stringify(both.map((s) => [s.kind, s.id])));

const hb = src("inbox/HeadButtons.tsx"), am = src("AgentsManager.tsx");
check("1. Open falls back to any slide by id", /onOpen\?\.\(id\)/.test(hb) && /onOpen\?: \(id: string\) => boolean/.test(hb));
check("1. the manager hands in its slide opener", /<RightSpace[^]{0,600}?onOpen=\{showSlide\}/.test(am));

/* 2. Hover shows a chat's pictures big over the workspace. */
const lp = src("panel/LinePicture.tsx"), mv = src("panel/MessageVoid.tsx"), ct = src("panel/ChatText.tsx");
check("2. one big view for any chat picture", /export function BigPicture/.test(lp) && lp.includes("data-void-picture-big") && /workspaceBox\(\)/.test(lp));
check("2. a picture set in the typed words shows big on hover", /onMouseMove=\{\(e\) => pointAt\(e\.clientX, e\.clientY\)\}/.test(mv) && /onMouseLeave=\{\(\) => setInlineBig\(null\)\}/.test(mv) && /\[data-void-inline="pic"\]/.test(mv) && /<BigPicture src=\{inlineBig\.src\}/.test(mv));
check("2. a picture on a sent line shows big on hover", /<img data-you-pic=\{[^]{0,700}?onMouseEnter=\{\(\) => setBig\(true\)\}/.test(ct) && /<BigPicture /.test(ct));

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
