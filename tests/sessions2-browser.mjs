#!/usr/bin/env node
/**
 * 🎬 SESSIONS2 (J, 6 Dec): Start session on Home and the session summary page, in a real browser.
 *   node --import ../shared/pw-args.mjs tests/sessions2-browser.mjs http://localhost:3635 [shotsDir]
 *
 *  1. Home has one Start session control, idle.
 *  2. A press with an older Helper (it refuses "session-start") falls back to a note with target session:<id>,
 *     and the control lights up as running.
 *  3. A press on the running control opens /session/<id>; with no record yet it shows the 6 Dec sample and says so.
 *  4. /session draws the sample: stats, a bar per chat, created · animated · learned cards, merges, picks, carried;
 *     a project tab narrows the cards.
 *  5. A record the Helper serves replaces the sample (no sample mark, its own name).
 * The Helper is stood in for by the page's routes (nothing reaches J's real Helper).
 *
 * Covers: src/features/sessions/StartSession.tsx, src/features/sessions/start.ts, src/features/sessions/live.ts, src/features/sessions/SessionPage.tsx, src/features/home/HomeLayer.tsx
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3635").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const { check, done } = checker();

const sample = JSON.parse(fs.readFileSync(new URL("../src/features/sessions/sample.json", import.meta.url), "utf8"));
const presses = [];
let served = null; // a record the Helper serves, once step 5 sets it

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
  if (url.pathname === "/lanes/press" && req.method() === "POST") {
    const body = JSON.parse(req.postData() ?? "{}");
    presses.push(body);
    if (body.kind === "session-start") return route.fulfill({ status: 400, headers: cors, body: JSON.stringify({ error: "The Helper does not know the press session-start" }) });
    return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ok: true }) });
  }
  if (served && url.pathname === "/lanes/file/sessions/index.json") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ list: [{ id: served.id }] }) });
  if (served && url.pathname === `/lanes/file/sessions/${served.id}.json`) return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(served) });
  return route.fulfill({ status: 404, headers: cors, body: "{}" });
});

await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 300_000 });
await page.waitForSelector("[data-home-layer]", { timeout: 180_000 });

/* 1. */
const ctl = page.locator("[data-session-start]");
await ctl.first().waitFor({ timeout: 60_000 });
check("1. Home has one Start session control, idle", (await ctl.count()) === 1 && (await ctl.getAttribute("data-session-start")) === "idle" && /Start session/.test(await ctl.innerText()));
await shot(page, "1-home-start");

/* 2. */
await ctl.click();
await page.waitForSelector('[data-session-start="running"]', { timeout: 20_000 }).catch(() => {});
const id = await ctl.getAttribute("data-session-id");
const kinds = presses.map((p) => p.kind).join(",");
check("2. An older Helper: session-start, then a note with target session:<id>", kinds === "session-start,note" && presses[1]?.target === `session:${id}` && /Session started/.test(presses[1]?.text ?? ""), JSON.stringify(presses));
check("2b. The control is lit and reads how long", (await ctl.getAttribute("data-session-start")) === "running" && /Session · /.test(await ctl.innerText()), await ctl.innerText());
check("2c. The session's id is its local start (yyyy-mm-dd-hhmm)", /^\d{4}-\d{2}-\d{2}-\d{4}$/.test(id ?? ""), id);
await shot(page, "2-home-running");

/* 3. */
await ctl.click();
await page.waitForURL(/\/session\//, { timeout: 30_000 }).catch(() => {});
await page.waitForSelector("[data-session-page]", { timeout: 120_000 }).catch(() => {});
await page.waitForSelector("[data-session-sample]", { timeout: 20_000 }).catch(() => {});
check("3. A press on the running control opens its page", page.url().includes(`/session/${id}`), page.url());
check("3b. With no record yet it shows 6 Dec's sample and says so", (await page.locator("[data-session-page][data-sample]").count()) === 1 && /6 Dec/.test(await page.locator("[data-session-sample]").innerText().catch(() => "")));
await page.waitForTimeout(1500);
await shot(page, "3-session-page");

/* 4. */
await page.goto(`${BASE}/session`, { waitUntil: "load", timeout: 300_000 });
await page.waitForSelector("[data-session-page]", { timeout: 120_000 });
await page.waitForSelector("[data-session-card]", { timeout: 30_000 });
const counts = await page.evaluate(() => ({
  stats: document.querySelectorAll("[data-session-stat]").length,
  bars: document.querySelectorAll("[data-session-bar]").length,
  created: document.querySelectorAll('[data-session-card="created"]').length,
  animated: document.querySelectorAll('[data-session-card="animated"]').length,
  learned: document.querySelectorAll('[data-session-card="learned"]').length,
  merges: document.querySelectorAll("[data-session-merge]").length,
  picks: document.querySelectorAll("[data-session-pick]").length,
  carried: !!document.querySelector("[data-session-carried]"),
}));
check("4. Six stats and a bar for every chat", counts.stats === 6 && counts.bars === sample.chats.length, JSON.stringify(counts));
check("4b. Created, animated and learned each have cards", counts.created > 0 && counts.animated > 0 && counts.learned > 0, JSON.stringify(counts));
check("4c. Merges, picks and the carried list are on the page", counts.merges > 0 && counts.picks > 0 && counts.carried, JSON.stringify(counts));
const allCards = await page.locator("[data-session-card]").count();
const tab = page.locator('[data-session-project="Models"]');
if (await tab.count()) {
  await tab.click();
  await page.waitForTimeout(400);
  const projs = await page.$$eval("[data-session-card]", (els) => [...new Set(els.map((e) => e.getAttribute("data-project")))]);
  check("4d. The Models tab narrows the cards to Models", (await tab.getAttribute("aria-pressed")) === "true" && projs.length === 1 && projs[0] === "Models" && (await page.locator("[data-session-card]").count()) < allCards, JSON.stringify(projs));
  await shot(page, "4-models-tab");
} else check("4d. The Models tab narrows the cards to Models", false, "no Models tab");
const fits = await page.evaluate(() => { const el = document.querySelector("[data-session-page]"); const r = el.getBoundingClientRect(); return r.width > 900 && r.height > 500; });
check("4e. The page fills the workspace", fits);

/* 5. */
served = { ...sample, id: "2026-12-08-0900", name: "8 Dec: test session", startedAt: "2026-12-08T09:00:00.000Z" };
await page.goto(`${BASE}/session/2026-12-08-0900`, { waitUntil: "load", timeout: 300_000 });
await page.waitForSelector('[data-session-page="2026-12-08-0900"]', { timeout: 60_000 }).catch(() => {});
const name = await page.locator("[data-session-name]").innerText().catch(() => "");
check("5. A record the Helper serves replaces the sample", (await page.locator('[data-session-page="2026-12-08-0900"]').count()) === 1 && (await page.locator("[data-session-page][data-sample]").count()) === 0 && /8 Dec: test session/.test(name), name);

await browser.close();
process.exit(done());
