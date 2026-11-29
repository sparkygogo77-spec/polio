#!/usr/bin/env node
/**
 * 📡 FEEDLINE part 2 (J's Builder sends AGENTS and CTX, 26 Nov 2026; brief Pleo/handovers/open/feedline2-brief.md):
 *   1. every chat card shows the same things, running or waiting (no "needs you" line on some cards only);
 *   2. context is off the card (the steps row at the foot keeps it);
 *   3. the tracker is one thick line on every card, even a chat that has written nothing;
 *   4. pressing a card's head does not blow it up into a big box (no terminal opens from the head);
 *   5. J's two moves: open, the watch line sits above the tracker (about 21 px up);
 *   6. a check's picture is read inside handovers/, so Screens finds it.
 *
 *   npx next dev --webpack -p 3122
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/feedline2.mjs http://localhost:3122 [shots-dir]
 *
 * Covers: src/features/agents/panel/FeedLine.tsx, panel/feedWords.ts, lanes.ts (readChecks), AgentsManager.tsx (the card)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

/* ------------------------------------------------------------------ part 1: no browser */
const LN = await import("../src/features/agents/lanes.ts");
const F = await import("../src/features/agents/panel/feedWords.ts");
const ch = LN.readChecks([{ id: "k1", lane: "polish2", what: "Look at the panel", picture: "handovers/open/polish2/round-3/panel.png" }]);
check("6. a check's picture is read inside handovers/ (where the picture door starts)", ch[0]?.picture === "open/polish2/round-3/panel.png", JSON.stringify(ch));
check("2. context is not on the checklist (it is at the foot already)", !F.FEEDS.some((f) => f.key === "context"));
check("3. the line is not on the checklist (it is always on)", !F.FEEDS.some((f) => f.key === "line"));

/* ------------------------------------------------------------------ part 2: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C26 = { id: uid(26), name: "Coordinator 26", code: "C26", emoji: "🧭", lane: "coordinator-26", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(11), turns: 1 };
const LOG = Array.from({ length: 14 }, (_, i) => ({ at: ago(40 - i * 2), text: `Step ${i + 1}: ran the check`, kind: "run" }));
const BENCH = { id: uid(40), name: "BENCH", code: "BENCH", emoji: "📊", lane: "bench", kind: "lane", runBy: C26.id, state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(2), turns: 3,
  steps: 78, budget: 120, contextPct: 20, contextTokens: 203_000, messages: [], history: [], log: LOG };
const POLISH2 = { id: uid(41), name: "POLISH2", code: "POLISH2", emoji: "💠", lane: "polish2", kind: "lane", runBy: C26.id, state: "need", model: "Opus 5.5", effort: "medium", lastSeen: ago(30), turns: 2, messages: [], history: [] };
let FEED = { decisions: [], merges: [], checks: [{ id: "k1", lane: "polish2", what: "Look at the panel", checked: false }], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C26, BENCH, POLISH2] }] };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc" || u.pathname === "/lanes/watch") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const L = "[data-agents-left] ";
const pane = (id) => `${L}[data-manager-pane="${id}"]`;
const lineOf = async (id) => page.locator(`${pane(id)} [data-feed-line]`).evaluate((el) => ({ text: el.textContent, h: Math.round(el.getBoundingClientRect().height), newest: el.querySelector("[data-feed-newest]")?.textContent ?? "", right: Math.round(el.getBoundingClientRect().right - el.querySelector("[data-feed-line-words]").getBoundingClientRect().right) }), null, { timeout: 5000 }).catch(() => null);
const box = (sel) => page.locator(sel).first().boundingBox({ timeout: 4000 }).catch(() => null);
const KEYS = ["data-feed-line", "data-manager-meta", "data-manager-needs", "data-manager-pane-head", "data-manager-bar"];
const parts = (id) => page.evaluate(([p, keys]) => { const el = document.querySelector(p); if (!el) return ""; return keys.filter((k) => el.querySelector(`[${k}]`)).join(","); }, [pane(id), KEYS]);
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(pane(BENCH.id)).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await shoot("1-cards");

  /* 1 */
  const pb = await parts(BENCH.id), pp = await parts(POLISH2.id);
  check("1. a working card and a waiting card show the same parts", pb === pp && pb.includes("data-feed-line"), `${pb} | ${pp}`);
  check("1. no \"needs you\" line on one card only", (await page.locator(`${L}[data-manager-needs]`).count()) === 0);
  /* 2 */
  const txt = await page.locator(`${L}[data-manager-pane]`).allInnerTexts();
  check("2. no \"context now\" on any card", !txt.some((t) => /context now/.test(t)), txt.map((t) => t.slice(0, 60)).join(" | "));
  /* 📊 INFOLINE: the steps are on the info line; the context is in the PC bar's ring (J's pick B of polish2-pcbar-1), so the foot has no steps ring. */
  check("2. the steps are on the info line, not in a ring at the foot", (await page.locator(`${pane(BENCH.id)} [data-manager-steps]`).count()) === 0 && (await page.locator(`${pane(BENCH.id)} [data-info="steps"]`).innerText()).trim() === "78/120");
  /* 3 */
  const tb = await box(`${pane(BENCH.id)} [data-feed-line]`), tp = await box(`${pane(POLISH2.id)} [data-feed-line]`);
  check("3. the tracker is one thick line (18 to 22 px) on the working card", !!tb && tb.height >= 18 && tb.height <= 22, JSON.stringify(tb));
  check("3. and on the card that has written nothing, with what it waits on in words (📊 INFOLINE: \"1 to look at\")", !!tp && tp.height >= 18 && tp.height <= 22 && /waits on you|to look at/.test(await page.locator(`${pane(POLISH2.id)} [data-feed-line]`).innerText()), JSON.stringify(tp));
  /* 5 */
  const w = await box(`${pane(BENCH.id)} [data-watch]`), wb = await box(`${pane(BENCH.id)} [data-watch-press]`);
  check("5. open, the watch line and its steps key sit above the tracker (J's moves)", !!w && !!tb && !!wb && w.y + w.height <= tb.y + 1 && wb.y < tb.y, JSON.stringify({ w, wb, tb }));
  /* 4 */
  const h0 = (await box(pane(BENCH.id)))?.height ?? 0;
  await page.locator(`${pane(BENCH.id)} [data-manager-pane-head]`).click({ position: { x: 4, y: 4 } });
  await page.waitForTimeout(500);
  const h1 = (await box(pane(BENCH.id)))?.height ?? 0;
  await page.locator(`${pane(BENCH.id)} [data-manager-pane-head]`).click({ position: { x: 4, y: 4 } });
  await page.waitForTimeout(500);
  const h2 = (await box(pane(BENCH.id)))?.height ?? 0;
  await shoot("2-pressed");
  check("4. pressing the card's head opens no terminal box", (await page.locator(`${pane(BENCH.id)} [data-card-terminal]`).count()) === 0);
  check("4. pressed twice, the card is back at its own height (it never grows)", h2 > 0 && Math.abs(h2 - h0) <= 2 && h1 <= h0 + 2, JSON.stringify({ h0, h1, h2 }));
  await page.locator(`${pane(BENCH.id)} [data-manager-pane-head]`).click({ position: { x: 4, y: 4 } });
  await page.waitForTimeout(500);
  const tf = await box(`${pane(BENCH.id)} [data-feed-line]`);
  check("3. folded or open, the tracker stays the same thick line", !!tf && Math.abs(tf.height - (tb?.height ?? 0)) <= 1, JSON.stringify({ tf, tb }));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
finish();

function finish() {
  const bad = results.filter((x) => !x).length;
  console.log(`\n${results.length - bad}/${results.length} passed`);
  process.exit(bad ? 1 : 0);
}
