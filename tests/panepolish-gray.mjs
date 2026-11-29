#!/usr/bin/env node
/**
 * 🪟 PANEPOLISH item 1 (J, 29 Nov 2026: "these gray panels need to go"; his picture
 * Pleo/handovers/open/j-2026-11-29/2.png: WORKSPACE3 and MENDMERGE5 are flat grey slabs among glowing panes).
 *
 *   A. the rule, straight under node (`src/features/agents/panel/paneFace.ts`): every chat state has a face (a molten
 *      temperature); parked and idle are told from the other three and from each other; an unknown state is no grey.
 *   B. the panel: a parked and an idle chat's pane is a design block with a molten face inside, like a working one,
 *      and no pane carries the old grey gradient.
 *
 *   npx next dev --webpack -p 3287
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/panepolish-gray.mjs http://localhost:3287 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/panel/paneFace.ts, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- A. the rule ---- */
const { PANE_FACE, paneFace } = await import("../src/features/agents/panel/paneFace.ts").catch(() => ({}));
const STATES = ["need", "work", "done", "park", "rest"];
const KINDS = ["lantern", "ember", "verdant", "azure"];
check("A. the rule exists", typeof paneFace === "function");
if (paneFace) {
  check("A. every state has a face", STATES.every((s) => KINDS.includes(paneFace(s).kind)), STATES.map((s) => `${s}=${paneFace(s)?.kind}`).join(" "));
  const sig = (s) => { const f = paneFace(s); return `${f.kind}/${f.turn}/${f.tone ?? ""}`; };
  check("A. five states, five different faces", new Set(STATES.map(sig)).size === 5, STATES.map(sig).join(" "));
  check("A. red, blue and green keep their own colour", PANE_FACE.need.kind === "ember" && PANE_FACE.work.kind === "azure" && PANE_FACE.done.kind === "verdant" && [PANE_FACE.need, PANE_FACE.work, PANE_FACE.done].every((f) => f.turn === 0 && !f.tone));
  check("A. no face is greyed out", STATES.every((s) => !/grayscale|saturate\((0|0?\.[0-6])\d*\)/.test(paneFace(s).tone ?? "")));
  check("A. a state nobody named still has a face", KINDS.includes(paneFace("mystery").kind) && KINDS.includes(paneFace(undefined).kind));
}

/* ---- B. the panel ---- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 1, ...extra });
  const C = row(50, "Coordinator 50", "work", { kind: "coordinator", lane: "coordinator-50", code: "C50", emoji: "🧭" });
  const chats = [["HOMEPAGE", "🏠", "work"], ["WORKSPACE3", "🧭", "park"], ["SPIDER", "🕷", "need"], ["MENDMERGE5", "🧯", "work"], ["TICKER", "📰", "done"]]
    .map(([c, e, st], i) => row(51 + i, c, st, { code: c, emoji: e, runBy: C.id, area: "Builder", note: `Working on ${c.toLowerCase()}.` }));
  const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, ...chats] }] };
  /* Blue is only ever a beat: a working chat called a tool just now; one the feed calls working with no beat is idle. */
  const BEATS = () => [chats[0]].map((x) => ({ session: x.id, name: x.lane, at: Date.now() - 5_000 }));
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-manager-pane]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/panes.png` });
  const panes = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].map((p) => {
    const face = p.querySelector(":scope > [class*='molten']");
    return {
      name: (p.querySelector("[data-manager-name]")?.textContent ?? "").trim(), state: p.getAttribute("data-state"),
      block: p.getAttribute("data-manager-block"), turn: p.getAttribute("data-turn"), bg: getComputedStyle(p).backgroundImage,
      face: !!face, faceBg: face ? getComputedStyle(face).backgroundImage.slice(0, 40) : "", faceFilter: face ? getComputedStyle(face).filter : "",
    };
  }));
  const of = (re) => panes.find((p) => re.test(p.name));
  const parked = of(/WORKSPACE3/), idle = of(/MENDMERGE5/), working = of(/HOMEPAGE/);
  check("B. the parked, idle and working chats have panes", !!parked && !!idle && !!working, panes.map((p) => `${p.name}:${p.state}`).join(", "));
  check("B. a working pane is a design block with a molten face (the yardstick)", !!working?.block && working.face === true, JSON.stringify(working));
  check("B. the parked pane is a design block with a molten face", !!parked?.block && parked.face === true, JSON.stringify(parked));
  check("B. the idle pane is a design block with a molten face", !!idle?.block && idle.face === true, JSON.stringify(idle));
  check("B. no pane carries the grey slab", panes.every((p) => !/96, 104, 122/.test(p.bg)), panes.filter((p) => /96, 104, 122/.test(p.bg)).map((p) => p.name).join(", "));
  check("B. parked and idle look different from each other and from working", !!parked && !!idle && !!working && new Set([parked, idle, working].map((p) => `${p.block}/${p.turn}`)).size === 3, [parked, idle, working].map((p) => `${p?.block}/${p?.turn}`).join(" "));
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
