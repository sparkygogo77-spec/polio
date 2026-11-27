#!/usr/bin/env node
/**
 * 📡 FEEDLINE (J, 26 Nov 2026; brief Pleo/handovers/open/feedline-brief.md): every chat card, folded or open, shows one
 * running line of what the chat is doing, from its terminal; a new step adds to it and it stays one line; a checklist
 * lists the feeds a card can show, and a tick hides or shows one on every card.
 *
 * Part 1, no browser: the pure words (panel/feedWords.ts). Part 2, the Builder with a stand-in Helper.
 *
 *   npx next dev --webpack -p 3122
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/feedline.mjs http://localhost:3122 [shots-dir]
 *
 * Covers: src/features/agents/panel/FeedLine.tsx, panel/feedWords.ts, watch/WatchLine.tsx (hide),
 *         src/features/agents/AgentsManager.tsx (the chat card and the column head's key)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

/* ------------------------------------------------------------------ part 1: the words */
const F = await import("../src/features/agents/panel/feedWords.ts");
check("plain words: no paths, ids, links or markdown", F.plainWords("**Edited** `src/features/agents/Header.tsx` for local_ec95938d-a449-4b3b-8ea5-787ffdda16b1 https://x.y/z") === "Edited Header.tsx for", F.plainWords("**Edited** `src/features/agents/Header.tsx` for local_ec95938d-a449-4b3b-8ea5-787ffdda16b1 https://x.y/z"));
const base = { history: [], messages: [], whole: { messages: [{ at: ago(30), text: "Read the brief" }], log: [{ at: ago(20), text: "Edited C:\\x\\y\\Header.tsx", kind: "edit" }] } };
const l1 = F.runningLine(base);
check("the line holds the terminal, oldest first, newest at the end", l1 === "Read the brief › Edited Header.tsx", l1);
const l2 = F.runningLine({ ...base, whole: { ...base.whole, log: [...base.whole.log, { at: ago(1), text: "Ran the type check", kind: "run" }] } });
check("a new step adds to the end", l2.endsWith("› Ran the type check") && l2.startsWith("Read the brief"), l2);
const many = { history: [], messages: [], whole: { messages: [], log: Array.from({ length: 40 }, (_, i) => ({ at: ago(60 - i), text: `Step ${i + 1}: ran the long check over every part of the board again`, kind: "run" })) } };
const l3 = F.runningLine(many);
check("it stays short: older words drop off the left, the newest stays whole", l3.length <= F.LINE_CHARS + 1 && l3.startsWith("…") && l3.endsWith("Step 40: ran the long check over every part of the board again"), `${l3.length}: ${l3}`);
check("the checklist lists every feed, one plain line each", F.FEEDS.length >= 12 && F.FEEDS.every((f) => f.words.length < 50 && !/[\\/]/.test(f.words)));
check("a saved pick lays over the defaults", F.readPicks({ age: false, bogus: true }).age === false && F.readPicks(null).age === true && !("bogus" in F.readPicks({ bogus: true })));

/* ------------------------------------------------------------------ part 2: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C26 = { id: uid(26), name: "Coordinator 26", code: "C26", emoji: "🧭", lane: "coordinator-26", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(11), turns: 1, contextPct: 19, contextTokens: 191_000 };
const LOG = [{ at: ago(9), text: "Read the brief", kind: "run" }, { at: ago(6), text: "Edited src/features/agents/Header.tsx", kind: "edit" }];
const BENCH = { id: uid(40), name: "BENCH", code: "BENCH", emoji: "📊", lane: "bench", kind: "lane", runBy: C26.id, state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(2), turns: 3,
  steps: 78, budget: 120, contextPct: 20, contextTokens: 203_000, messages: [], history: [], log: LOG };
const SLIM = { id: uid(41), name: "SLIM", code: "SLIM", emoji: "🪶", lane: "slim", kind: "lane", runBy: C26.id, state: "work", model: "Fable 5.2", effort: "medium", lastSeen: ago(30), turns: 1,
  steps: 58, budget: 120, contextPct: 22, contextTokens: 223_000, messages: [], history: [], log: [{ at: ago(31), text: "Pushed the branch", kind: "run" }], last: "Done: the slim header is in." };
let FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C26, BENCH, SLIM] }] };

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
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(pane(BENCH.id)).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  await shoot("1-cards");

  const openOf = (id) => page.locator(`${pane(id)} [data-manager-pane-head]`).getAttribute("aria-expanded");
  const folded = await openOf(BENCH.id);
  const a = await lineOf(BENCH.id);
  check(`a ${folded === "true" ? "open" : "folded"} card shows the line, one line high, newest at the right`, !!a && /Read the brief › Edited \S+/.test(a.text) && !/[\/]/.test(a.text) && a.h <= 22 && /^Edited \S+$/.test(a.newest) && a.right >= -1, JSON.stringify(a));
  const s = await lineOf(SLIM.id);
  check("the line takes the row's last words when nothing newer is in its terminal", !!s && s.newest === "Done: the slim header is in.", JSON.stringify(s));
  check("and the open card does not say them twice", ((await page.locator(pane(SLIM.id)).innerText()).match(/Done: the slim header is in\./g) ?? []).length === 1);

  /* open the card from its head: the line still shows */
  /* Fold every card with the column's fold key (the cards start open in this column). */
  await page.locator(`${L}[data-manager-fold-toggle]`).first().click();
  await page.waitForTimeout(500);
  const open = await openOf(BENCH.id);
  const b = await lineOf(BENCH.id);
  check(`the ${open === "true" ? "open" : "folded"} card shows it too`, open !== folded && !!b && /^Edited \S+$/.test(b.newest), JSON.stringify({ folded, open, b }));
  await shoot("2-open");

  /* a new step: the line adds to it and stays one line */
  const longStep = "Ran the type check over the whole Builder and every chat card, then the new feedline test against the dev server";
  FEED = { ...FEED, coordinators: [{ ...FEED.coordinators[0], chats: [C26, { ...BENCH, lastSeen: ago(0), log: [...LOG, { at: ago(0), text: longStep, kind: "run" }] }, SLIM] }] };
  await page.waitForFunction((id) => /type check over/.test(document.querySelector(`[data-agents-left] [data-manager-pane="${id}"] [data-feed-newest]`)?.textContent ?? ""), BENCH.id, { timeout: 20_000 }).catch(() => {});
  const c = await lineOf(BENCH.id);
  check("a new step is added at the end of the line", !!c && c.newest.startsWith("Ran the type check") && /Edited \S+ ›/.test(c.text), JSON.stringify(c));
  check("and it stays one line", !!c && c.h <= 22, JSON.stringify(c));
  await shoot("3-new-step");

  /* the checklist: opens only on a press */
  check("nothing opens on its own", (await page.locator("[data-feed-list]").count()) === 0);
  const key = page.locator(`${L}[data-feed-key]`).first();
  check("the key shows a new dot the first time", (await key.getAttribute("data-feed-seen")) === "0");
  await key.click();
  await page.waitForTimeout(300);
  const ticks = await page.locator("[data-feed-list] [data-feed-tick]").count();
  check("the checklist lists every feed", ticks === F.FEEDS.length, String(ticks));
  await shoot("4-checklist");

  /* untick the line: gone from every card; untick context: the context words go */
  /* FEEDLINE 2: the line is always on and context left the card, so the ticks tried are time and model. */
  await page.locator('[data-feed-tick="age"]').uncheck();
  await page.locator('[data-feed-tick="model"]').uncheck();
  await page.waitForTimeout(300);
  check("unticking time hides it on every card", (await page.locator(`${pane(BENCH.id)} [data-info="age"]`).count()) === 0 && (await page.locator(`${pane(SLIM.id)} [data-info="age"]`).count()) === 0);
  check("unticking model hides it on every card", (await page.locator(`${pane(BENCH.id)} [data-manager-chip]`).count()) === 0 && (await page.locator(`${pane(SLIM.id)} [data-manager-chip]`).count()) === 0);
  /* tick an extra on: it shows on every card */
  await page.locator('[data-feed-tick="turns"]').check();
  await page.waitForTimeout(300);
  check("ticking turns on shows it on every card (on the info line since 📊 INFOLINE)", (await page.locator(`${pane(BENCH.id)} [data-info="turns"]`).innerText()).trim() === "3/5" && (await page.locator(`${pane(SLIM.id)} [data-info="turns"]`).innerText()).trim() === "1/5");
  await shoot("5-picked");
  /* the pick is kept: after a reload the line is still off */
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.feeds") ?? "{}"));
  check("the pick is saved", saved.age === false && saved.model === false && saved.turns === true, JSON.stringify(saved));
  await page.locator('[data-feed-tick="age"]').check();
  await page.waitForTimeout(300);
  check("ticking time back shows it again", (await page.locator(`${pane(BENCH.id)} [data-info="age"]`).count()) === 1);
  check("the key's dot is gone once opened", (await key.getAttribute("data-feed-seen")) === "1");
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
