#!/usr/bin/env node
/**
 * 🖍️ PICKMARK 3: THE MOVE CHIP IS J'S PICK "BLUE 2" (J, 26 Nov 2026, round bubble-chips-1; his picture
 * Pleo/handovers/open/markup-clip/chips-round-1/blue-2.png): the moved part's small picture in a thin blue ring, four
 * small blue arrowheads at the ring's sides. Red (remove) and green (change) chips are as they were.
 *
 *   1. a waiting move's line in the coordinator's line wears that chip: picture, ring, four arrowheads, blue, small;
 *   2. a waiting remove's line has no such chip.
 *
 *   npx next dev --webpack -p 3121
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pickmark3.mjs http://localhost:3121 [shots-dir]
 *
 * Covers: src/features/markup/Chip.tsx, src/features/markup/NotePrompt.tsx, src/features/agents/coordpanel/LineQueue.tsx
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3121").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C29 = row(29, "Coordinator 29", "work", { kind: "coordinator", lane: "coordinator-29", code: "C29", emoji: "🧭" });
const ASK = row(31, "ASK", "work", { code: "ASK", emoji: "🎯", runBy: C29.id, area: "Builder", note: "Asking.", steps: 20, budget: 120, contextPct: 10 });
const FEED = {
  decisions: [{
    id: "q-learn", order: 0, about: "ask", question: "Build the part that lets chats learn from your past answers?",
    what: "Every press, typed answer and highlight saved as one line.", why: "None of your saved answers are read back today.", how: "One lane after your pick.",
    options: [{ key: "record", label: "Record and read back", desc: "Nothing new on screen.", pick: true }, { key: "screen", label: "Also a new question screen", desc: "Bigger job." }, { key: "taste", label: "Weekly taste update only", desc: "Questions still do not learn." }],
    answer: "", answeredAt: "", asked: ago(5), by: ASK.id, askedBy: ASK.id, chat: ASK.id,
  }],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C29, ASK] }],
};

const posts = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let failed = "";
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { posts.push(u.pathname); return json({ ok: true }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}); };
  const doc = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
  const kept = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}"); } catch { return {}; } });
  const lines = async () => ((await kept()).edits ?? []).filter((e) => e.board === "line");

  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 });

  /* Two waiting edits: a move (with its part's small picture) and a remove. */
  const box = { x: 200, y: 160, w: 320, h: 200 };
  const part = { how: "moved", name: "Hero heading", tag: "h1", box };
  const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  const seed = {
    edits: [
      { id: 1, note: "", after: [], kind: "move", target: part, from: box, drop: { x: 240, y: 520, w: 320, h: 200 }, landing: { relation: "after", of: "n2", ofName: "Buy button", words: "after Buy button" } },
      { id: 2, note: "", after: [], kind: "remove", target: { ...part, how: "removed", name: "Old banner" }, box },
    ],
    pics: { 1: { sig: "s", picture: null, chip: PNG, missing: [] }, 2: { sig: "s", picture: null, chip: PNG, missing: [] } },
    first: 1,
  };
  await page.evaluate((k) => { localStorage.setItem("polio.markup.kept.v1", JSON.stringify(k)); window.dispatchEvent(new StorageEvent("storage", { key: "polio.markup.kept.v1" })); }, seed);
  await page.waitForSelector("[data-line-edits='2']", { timeout: 10_000 });
  await page.locator("[data-line-edits]").first().hover();
  await page.waitForSelector("[data-note-line]", { timeout: 8000 });
  const got = await page.evaluate(() => [...document.querySelectorAll("[data-note-line]")].map((li) => {
    const c = li.querySelector("[data-move-chip]");
    if (!c) return { chip: false };
    const ring = c.querySelector("[data-move-chip-ring]"), r = c.getBoundingClientRect();
    return { chip: true, arrows: c.querySelectorAll("[data-move-chip-arrows] path").length, stroke: getComputedStyle(ring).stroke, fills: [...c.querySelectorAll("[data-move-chip-arrows] path")].map((p) => getComputedStyle(p).fill), picture: !!c.querySelector("image"), w: Math.round(r.width), h: Math.round(r.height), sw: parseFloat(getComputedStyle(ring).strokeWidth) };
  }));
  const blue = (c) => { const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(c ?? ""); return !!m && +m[3] > 180 && +m[3] > +m[1] + 40; };
  const mv = got[0] ?? {};
  check("the move's line wears a chip: its part's picture in a ring", mv.chip === true && mv.picture === true, JSON.stringify(got));
  check("four small arrowheads round the ring", mv.arrows === 4);
  check("ring and arrowheads are blue, the ring thin", blue(mv.stroke) && (mv.fills ?? []).every(blue) && mv.sw <= 2, `${mv.stroke} ${mv.sw}`);
  check("it is small (true size in the line)", mv.w >= 16 && mv.w <= 24 && mv.w === mv.h, `${mv.w}×${mv.h}`);
  check("the remove's line is unchanged: no move chip", got[1]?.chip === false);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/move-chip.png` }).catch(() => {});
  if (SHOTS) { const b = await page.locator("[data-move-chip]").first().boundingBox(); if (b) await page.screenshot({ path: `${SHOTS}/move-chip-close.png`, clip: { x: Math.max(0, b.x - 30), y: Math.max(0, b.y - 14), width: 330, height: 50 } }); }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  failed = String(e?.stack ?? e);
} finally {
  await browser.close();
}
if (failed) { console.log(` FAIL  the run stopped: ${failed}`); results.push(false); }
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
