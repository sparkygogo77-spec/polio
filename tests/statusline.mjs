#!/usr/bin/env node
/**
 * 📊 STATUSLINE (J, 28 Nov 2026; brief Pleo/handovers/open/statusline-brief.md): the chat cards in the coordinator panel.
 *   1. depth, true: steps of the kit's budget, tokens re-read, context full against 400k (a lane at 220,861 tokens reads
 *      55%, as it said itself, not 22%); a lane card has no "0/5" turns count;
 *   2. one updating line: only what the chat is doing now; a press drops the full list down, a second folds it;
 *   3. skill colours: the line's words in the kit's colour pair, its skill icons ^ under it, no time column pushing
 *      the terminal's words right;
 *   4. the folder: one icon in the chat's colour where "Builder" and the folder name were; a press asks the Helper to
 *      open work-<lane>.
 *
 *   npx next dev --webpack -p 3254
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/statusline.mjs http://localhost:3254 [shots-dir] [--look a|b|c|d|e]
 *
 * Covers: src/features/agents/panel/{depth.ts,skills.ts,StatusBits.tsx,InfoLine.tsx,FeedLine.tsx}, AgentsManager.tsx (the card), helper/pack/route.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finish = () => { const f = results.filter((r) => !r).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const argv = process.argv.slice(2);
const LOOK = argv.includes("--look") ? argv.splice(argv.indexOf("--look"), 2)[1] : null;

/* ------------------------------------------------------------------ no browser */
try {
  const D = await import("../src/features/agents/panel/depth.ts");
  const S = await import("../src/features/agents/panel/skills.ts");
  const q = D.depthOf({ steps: 84, budget: 120, contextTokens: 220_861, contextPct: 22.1 }, null);
  check("1. a lane at 220,861 tokens is 55% full, not 22%", Math.round(q.ctxFill * 100) === 55, String(q.ctxFill));
  check("1. 84 steps re-read about 8.4M when the Helper has no sum (1M per 10 steps)", q.reread === 8_400_000 && q.guessed, String(q.reread));
  check("1. the Helper's own sum wins over the guess", D.depthOf({ steps: 84, budget: 120 }, 4_300_000).reread === 4_300_000);
  check("1. one number is the deeper of steps and context", Math.round(q.fill * 100) === 70, String(q.fill));
  check("1. a row written before the fix (only its %) still reads true", Math.round(D.ctxFillOf({ contextPct: 22.1 }) * 100) === 55);
  check("3. each kit is its own colour pair", S.inkOf(S.skillsOf({ kit: "builder-lane" })).a === "#3fb6ff" && S.inkOf(S.skillsOf({ kit: "kit-modelling-lane" })).a === "#4ff08f");
  check("3. two skills mix: the first's colour into the second's", JSON.stringify(S.inkOf(S.skillsOf({ kit: "builder-lane", skills: ["drawing-loop"] }))) === JSON.stringify({ a: "#3fb6ff", b: "#ff5fa2" }));
} catch (e) { check("the depth and skills modules are there", false, String(e.message).slice(0, 120)); }

/* ------------------------------------------------------------------ the Builder */
const BASE = (argv[0] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = argv[1] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(38), name: "Coordinator 38", code: "C38", emoji: "🧭", lane: "coordinator-38", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(1), turns: 3 };
const LOG = [{ at: ago(9), text: "Read FloatModels parent component", kind: "run" }, { at: ago(6), text: "Wrote compare.ts", kind: "edit" }, { at: ago(2), text: "Start dev server on port 3255", kind: "run" }];
const row = (n, code, kit, extra = {}) => ({ id: uid(n), name: code, code, emoji: "🎞", lane: code.toLowerCase(), kind: "lane", area: "Builder", kit, title: `${code} work`, runBy: C.id, state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(1), turns: 0, steps: 84, budget: 120, contextTokens: 220_861, contextPct: 22.1, started: ago(30), messages: [{ at: ago(20), text: "Started." }], history: [], log: LOG, ...extra });
const chats = [row(40, "VIEWER", "builder-lane"), row(41, "WEBSWING", "modelling-lane", { steps: 17, budget: 100, contextTokens: 90_000, contextPct: 9 }), row(42, "PANEL", "console-lane", { skills: ["drawing-loop"], steps: 41, contextTokens: 120_000 })];
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, ...chats] }] };
const WATCH = { ok: true, now: Date.now(), jobs: [], chats: Object.fromEntries(chats.map((x) => [x.id, { spent: { total: x.steps * 51_000, out: 90_000, calls: x.steps, at: Date.now(), compactions: 0 }, helpers: [] }])) };
const POSTS = [];

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1300 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/watch") return json({ ...WATCH, now: Date.now() });
  if (u.pathname === "/lanes/pc") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") { POSTS.push(`${u.pathname} ${r.request().postData() ?? ""}`); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: chats.map((x) => ({ session: x.id, name: x.lane, at: Date.now() })), now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: chats.map((x) => ({ session: x.id, name: x.lane, at: Date.now() })), now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript((look) => { try { localStorage.setItem("polio.helper.seen", "1"); const f = JSON.parse(localStorage.getItem("polio.feeds") || "null"); if (!f) localStorage.setItem("polio.feeds", JSON.stringify({ line: true, steps: true, questions: true, pictures: true, age: true, spent: true, compacted: true, turns: true, model: true, pc: true, area: true, folder: true })); if (look) localStorage.setItem("polio.depthlook", look); } catch {} }, LOOK);
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const L = "[data-agents-left] ";
const pane = (id) => `${L}[data-manager-pane="${id}"]`;
const V = chats[0].id;
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(pane(V)).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);

  /* 1. depth */
  const depth = await page.locator(`${pane(V)} [data-info="depth"]`).first().evaluate((el) => ({ text: el.textContent, words: el.getAttribute("title") })).catch(() => null);
  check("1. the card says its depth", !!depth, JSON.stringify(depth));
  check("1. its context reads 55% (or deeper), never 22%", !!depth && /55%|70%/.test(`${depth.text} ${depth.words}`) && !/22%/.test(`${depth.text} ${depth.words}`), JSON.stringify(depth));
  check("1. no 0/5 turns on a lane card", (await page.locator(`${pane(V)} [data-info="turns"]`).count()) === 0);

  /* 2. one updating line */
  const feed = page.locator(`${pane(V)} [data-feed-line]`).first();
  const line = await feed.evaluate((el) => ({ newest: el.querySelectorAll("[data-feed-newest]").length, text: el.querySelector("[data-feed-line-words]")?.textContent ?? "" }));
  check("2. one line: only what it is doing now", line.newest === 1 && !line.text.includes("›") && /Start dev server/.test(line.text), JSON.stringify(line));
  check("2. folded, the full list is not shown", (await page.locator(`${pane(V)} [data-manager-pane-past]`).count()) === 0);
  await feed.click();
  await page.waitForTimeout(400);
  check("2. a press drops the full list down", (await page.locator(`${pane(V)} [data-manager-pane-past]`).count()) === 1);

  /* 3. skill colours */
  /* 📟 TICKER2 (J, 29 Nov): the line's words are coloured by what the chat is telling J (red, white, blue, green), no longer by its skills; the skill icons stay under it. */
  const ink = await page.locator(`${pane(V)} [data-feed-newest]`).first().evaluate((el) => ({ kind: el.getAttribute("data-news-item"), color: getComputedStyle(el).color }));
  check("3. the line's newest words take their news colour", !!ink.kind && /^rgb/.test(ink.color), JSON.stringify(ink));
  check("3. one kit icon, after the name (PANERIM, J 4 Dec: keep the one at the top)", (await page.locator(`${pane(V)} [data-kit-badge~="builder-lane"]`).count()) === 1 && (await page.locator(`${pane(V)} [data-skill-icons]`).count()) === 0);
  check("3. no time column in the dropped-down list", (await page.locator(`${pane(V)} [data-manager-pane-past] [data-chat-line-lead]`).count()) === 0);
  if (SHOTS) {
    const clip = await page.locator(`${L}[data-manager-column]`).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.max(0, Math.floor(r.left) - 4), y: Math.max(0, Math.floor(r.top) - 4), width: Math.ceil(r.width) + 8, height: Math.ceil(Math.min(r.height, innerHeight - r.top)) + 8 }; }).catch(() => null);
    await page.screenshot({ path: `${SHOTS}/${LOOK ?? "a"}.png`, ...(clip ? { clip } : {}) });
  }
  await feed.click();
  await page.waitForTimeout(300);
  check("2. a second press folds it", (await page.locator(`${pane(V)} [data-manager-pane-past]`).count()) === 0);

  /* 4. the folder */
  check("4. no \"Builder\" tag or folder name", (await page.locator(`${pane(V)} [data-info="area"], ${pane(V)} [data-info="folder"]`).count()) === 0);
  const key = page.locator(`${pane(V)} [data-folder-key="viewer"]`);
  check("4. one folder icon in the chat's colour", (await key.count()) === 1 && /63, 182, 255/.test(await key.evaluate((el) => getComputedStyle(el).color)));
  await key.click();
  await page.waitForTimeout(500);
  check("4. a press opens the projects in the panel (💬 CARDLINE)", await page.evaluate(() => window.__cpanelFiles?.state().open === true));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
} catch (e) { check("ran to the end", false, String(e.message).slice(0, 200)); }
await browser.close();
finish();
