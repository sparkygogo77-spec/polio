#!/usr/bin/env node
/**
 * 📟 TICKER items 1 to 3 (J, 29 Nov 2026; brief Pleo/handovers/open/ticker-brief.md), on every chat pane's info line:
 *   1. no step count (x/120); the context % and the total tokens stay;
 *   2. the run timer at the far right, beside a second timer: time since its newest message;
 *   3. no "wrote": one token icon whose hover draws context, input, cache written, cache read, output and total.
 *
 *   npx next dev --webpack -p 3272
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/ticker-line.mjs http://localhost:3272 [shots-dir]
 *
 * Without a URL only the no-browser part runs.
 * Covers: src/features/agents/panel/{ticker.ts,TickerBits.tsx,InfoLine.tsx}, watch/watch.ts, helper/server/watch.ts
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finish = () => { const f = results.filter((r) => !r).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

/* ------------------------------------------------------------------ no browser */
const T = await import("../src/features/agents/panel/ticker.ts");
const now = Date.now();
const t = T.timersOf({ begun: now - 4 * 60_000, lastSeen: ago(1), messages: [{ at: ago(9) }, { at: ago(2) }] }, now);
check("2. it has run 4m; its newest sign of life (a heartbeat 1m ago, CPANEL5c) beats its newest message", t.ran === "4m" && t.since === "1m", JSON.stringify(t));
check("2. with no messages the second timer is its last step", T.timersOf({ lastSeen: ago(7) }, now).since === "7m");
const pic = T.tokenParts({ total: 2_200_000, out: 40_000, in: 10_000, cacheRead: 2_000_000, cacheMade: 150_000 }, { contextTokens: 124_000, contextPct: 31 });
check("3. the picture names input, cache written, cache read and output, and they add up to the total", pic.known && pic.parts.map((p) => p.key).join() === "input,cacheMade,cacheRead,output" && pic.parts.reduce((a, p) => a + p.n, 0) === 2_200_000);
check("3. context now: 124k at 31%", pic.context.n === 124_000 && pic.context.pct === 31);
check("3. an older Helper (total and output only) still draws two parts", T.tokenParts({ total: 100, out: 10 }, {}).parts.map((p) => p.n).join() === "90,10");

/* The Helper sums the parts from a chat's transcript, each request once. */
const H = await import("../helper/server/watch.ts");
const dir = mkdtempSync(join(tmpdir(), "ticker-"));
const file = join(dir, "s.jsonl");
const u = (id, i, cr, cm, o) => JSON.stringify({ type: "assistant", message: { id, model: "claude-opus-5-5", usage: { input_tokens: i, cache_read_input_tokens: cr, cache_creation_input_tokens: cm, output_tokens: o } } });
writeFileSync(file, [u("a", 5, 1000, 200, 30), u("a", 5, 1000, 200, 30), u("b", 7, 1500, 0, 50), ""].join("\n"));
const got = H.tallyOf(file);
check("3. the Helper says input, cache read and cache written (a repeated request counted once)", !!got && got.tally.in === 12 && got.tally.cacheRead === 2500 && got.tally.cacheMade === 200 && got.tally.out === 80 && got.tally.total === 2792, JSON.stringify(got?.tally ?? null, (k, v) => (k === "seen" ? undefined : v)));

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
const LANE = { id: uid(40), name: "RINGTIDY", code: "RINGTIDY", emoji: "🧹", lane: "ringtidy", kind: "lane", area: "Builder", title: "Tidy the ring", runBy: C.id, state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(1), turns: 0, steps: 34, budget: 120, contextPct: 31, contextTokens: 124_000, started: ago(4), messages: [{ at: ago(4), text: "Started." }, { at: ago(2), text: "Read the brief." }], history: [{ at: ago(4), text: "Started with kit builder-lane." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, LANE] }] };
const WATCH = { ok: true, jobs: [], chats: { [LANE.id]: { spent: { total: 2_200_000, out: 40_000, calls: 34, at: Date.now(), in: 10_000, cacheRead: 2_000_000, cacheMade: 150_000 }, helpers: [] } } };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const p = new URL(r.request().url()).pathname, method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (p === "/health") return json({ helper: true, paired: true });
  if (p === "/lanes/watch") return json({ ...WATCH, now: Date.now() });
  if (p === "/lanes/pc") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") return json({ ok: true });
  if (p === "/lanes") return json({ feed: FEED, beats: [{ session: LANE.id, name: "ringtidy", at: Date.now() }], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const line = `[data-agents-left] [data-manager-pane="${LANE.id}"] [data-info-line]`;
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(line).first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  const keys = await page.locator(line).first().evaluate((el) => Object.fromEntries([...el.querySelectorAll("[data-info]")].map((x) => [x.getAttribute("data-info"), x.textContent.trim()])));
  check("1. no step count anywhere on the line; the context % stays", !/\d+\/120/.test(Object.values(keys).join(" ")) && /31%/.test(keys.depth ?? ""), JSON.stringify(keys));
  check("1. the total tokens stay (2.2M)", keys.spent === "2.2M", keys.spent);
  check("3. no \"wrote\" on the line; one token icon instead", !("wrote" in keys) && "tokens" in keys);
  const pos = await page.locator(line).first().evaluate((el) => { const r = el.getBoundingClientRect(), t = el.querySelector('[data-info="timers"]')?.getBoundingClientRect(); return t ? { gap: Math.round(r.right - t.right), last: el.lastElementChild?.getAttribute("data-info") } : null; });
  check("2. the run timer and the since-message timer are the far right of the line", keys.ran === "4m" && keys.since === "2m" && pos?.last === "timers" && pos.gap <= 4, JSON.stringify({ ran: keys.ran, since: keys.since, pos }));
  await page.locator(`${line} [data-info="tokens"]`).hover();
  const card = page.locator("[data-tokens-card]");
  await card.waitFor({ timeout: 5000 });
  const rows = await card.evaluate((el) => Object.fromEntries([...el.querySelectorAll("[data-tokens-row]")].map((x) => [x.getAttribute("data-tokens-row"), x.textContent.trim()])));
  check("3. hover shows context, input, cache written, cache read, output and total in one picture", ["context", "input", "cacheMade", "cacheRead", "output", "total"].every((k) => k in rows) && /124k · 31%/.test(rows.context) && /2\.0M/.test(rows.cacheRead) && /2\.2M/.test(rows.total), JSON.stringify(rows));
  if (SHOTS) await page.locator(`[data-agents-left] [data-manager-pane="${LANE.id}"]`).screenshot({ path: `${SHOTS}/ticker-line.png` });
  await page.mouse.move(5, 5);
  check("3. it goes on leave", (await card.count()) === 0);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the pane ran", false, String(e).slice(0, 300)); }
await browser.close();
finish();
