#!/usr/bin/env node
/**
 * 📟 TICKER2 items 4 and 5 (J, 29 Nov 2026; brief Pleo/handovers/open/ticker2-brief.md), on every chat pane's activity line:
 *   4. the line says what the chat needs J to do (its question, pictures, a reply, its report when done), as one of its lines;
 *   5. a news line that runs to the left, each item coloured by kind: red a question for J, white edits or thinking,
 *      blue working on what J sent, green done and wants to tell him.
 *
 *   npx next dev --webpack -p 3272
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/ticker-news.mjs http://localhost:3272 [shots-dir]
 *
 * Without a URL only the no-browser part runs.
 * Covers: src/features/agents/panel/{ticker.ts,FeedLine.tsx}, AgentsManager.tsx (the pane)
 */
import { mkdirSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finish = () => { const f = results.filter((r) => !r).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

/* ------------------------------------------------------------------ no browser */
const T = await import("../src/features/agents/panel/ticker.ts");
const now = Date.now();
check("4. an open question comes first, in red, and says to answer it", JSON.stringify(T.needLine({ state: "work" }, { question: "Which blue for the head?\nmore" })) === JSON.stringify({ kind: "ask", words: "Answer its question: Which blue for the head?" }));
check("4. pictures to look at ask J to look and pick", T.needLine({ state: "work" }, { pictures: 3 })?.words === "Look at 3 pictures it made and pick");
check("4. a chat waiting on J says what to reply to", T.needLine({ state: "need", last: "Can I use the live key?" })?.words === "Reply to it: Can I use the live key?");
check("4. a done chat says its report, in green", JSON.stringify(T.needLine({ state: "done", report: "Pushed; the board shows the news." })) === JSON.stringify({ kind: "done", words: "Done: Pushed; the board shows the news." }));
check("4. a chat whose turn ended with a report is done, in green", T.needLine({ state: "rest", report: "All three built." })?.kind === "done");
check("4. a working chat with nothing for J says nothing", T.needLine({ state: "work", last: "Reading" }) === null);
const steps = [{ at: now - 9 * 60_000, text: "Read the brief" }, { at: now - 3 * 60_000, text: "Built the news line" }, { at: now - 2 * 60_000, text: "pushed" }, { at: ago(1), text: "Wrote the test" }];
const news = T.newsOf({ state: "work", sentAt: now - 5 * 60_000 }, {}, steps, { quiet: (t) => /push/.test(t) });
check("5. newest first; steps after J's send are blue, before it white; housekeeping left out", news.map((n) => `${n.kind}:${n.words}`).join("|") === "queued:Wrote the test|queued:Built the news line|edit:Read the brief", JSON.stringify(news));
const asked = T.newsOf({ state: "need", last: "Pick a colour" }, {}, steps);
check("5. the need line leads the news", asked[0]?.kind === "ask" && asked.length === 5 && asked.slice(1).every((n) => n.kind === "edit"), JSON.stringify(asked));
check("5. four distinct colours", new Set(Object.values(T.NEWS_INK)).size === 4 && T.NEWS_INK.ask === "#ff6b6b" && T.NEWS_INK.edit === "#f6f1ff");

/* ------------------------------------------------------------------ the pane */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { chromium } = await import("playwright-core");
const { openBoard } = await import("./lib/board.mjs");

const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(29), name: "Coordinator 29", code: "C29", emoji: "🧭", lane: "coordinator-29", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "high", lastSeen: ago(4), turns: 3 };
const lane = (k, code, extra) => ({ id: uid(k), name: code, code, emoji: "📟", lane: code.toLowerCase(), kind: "lane", area: "Builder", title: `${code} job`, runBy: C.id, model: "Opus 5.5", effort: "medium", lastSeen: ago(1), turns: 1, started: ago(20), ...extra });
const WORK = lane(40, "WORKER", { state: "work", sentAt: now - 10 * 60_000, history: [{ at: ago(30), text: "Looked at the old pill" }, { at: ago(4), text: "Built the colours" }] });
const ASKER = lane(41, "ASKER", { state: "need", last: "Can I move the cube left?", history: [{ at: ago(30), text: "Drew three cubes" }] });
const DONE = lane(42, "FINISHED", { state: "work", report: "The pill runs news now.", history: [{ at: ago(30), text: "Wrote the ticker" }] });
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, WORK, ASKER, DONE] }] };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const p = new URL(r.request().url()).pathname, method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (p === "/health") return json({ helper: true, paired: true });
  if (p === "/lanes/watch") return json({ ok: true, jobs: [], chats: {}, now: Date.now() });
  if (p === "/lanes/pc") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") return json({ ok: true });
  if (p === "/lanes") return json({ feed: FEED, beats: [{ session: WORK.id, name: "worker", at: Date.now() }], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [{ session: WORK.id, name: "worker", at: Date.now() }], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const pane = (id) => `[data-agents-left] [data-manager-pane="${id}"]`;
const newsOfPane = (id) => page.locator(`${pane(id)} [data-news-line]`).first().evaluate((el) => ({
  items: [...el.querySelectorAll("[data-news-item]")].map((x) => ({ kind: x.getAttribute("data-news-item"), words: x.textContent, ink: getComputedStyle(x).color })),
  anim: getComputedStyle(el.querySelector("[data-news-run]")).animationName,
}), null, { timeout: 5000 }).catch(() => null);
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(pane(WORK.id)).first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  const w = await newsOfPane(WORK.id), a = await newsOfPane(ASKER.id), d = await newsOfPane(DONE.id);
  check("5. the news line runs to the left", w?.anim === "polio-news-left", JSON.stringify(w?.anim));
  check("5. a working chat: its step after J's send blue, the older one white", w?.items[0]?.kind === "queued" && w.items[0].ink === "rgb(111, 184, 255)" && w.items.some((i) => i.kind === "edit" && i.ink === "rgb(246, 241, 255)"), JSON.stringify(w?.items));
  check("4. a chat waiting on J leads with what to reply to, in red", a?.items[0]?.kind === "ask" && /Reply to it: Can I move the cube left\?/.test(a.items[0].words) && a.items[0].ink === "rgb(255, 107, 107)", JSON.stringify(a?.items));
  check("4. a chat whose turn ended with a report leads with it, in green", d?.items[0]?.kind === "done" && /Done: The pill runs news now\./.test(d.items[0].words) && d.items[0].ink === "rgb(78, 224, 138)", JSON.stringify(d?.items));
  if (SHOTS) await page.locator("[data-agents-left] [data-manager-column]").first().screenshot({ path: `${SHOTS}/ticker-news.png` });
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the pane ran", false, String(e).slice(0, 300)); }
await browser.close();
finish();
