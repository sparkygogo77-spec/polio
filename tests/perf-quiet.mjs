#!/usr/bin/env node
/**
 * NOTHING PAINTS OR FETCHES THAT NOBODY SEES (⚡ PERF, 23 Nov 2026; numbers in Pleo/handovers/open/perf-report.md).
 *
 *   node tests/perf-quiet.mjs <base url>          (a dev server or build of this branch)
 *
 * A. The Agents manager stands its own nebula over the board's. The board's, wholly under it, holds still (no
 *    embers drawn, its clouds' slide paused); the manager's keeps moving; and the board's moves again once the
 *    manager closes. With the dock closed the board's ground moves as before.
 * B. The orrery's sun frames (/orb/*.webp) are kept by the browser: served with a max-age, so with the dock open for
 *    20 s no frame goes back to the server once the first 5 s have loaded them.
 * The Helper is a stand-in: the test browser never reaches J's real one.
 *
 * Covers: src/features/studio/ground.ts, next.config.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3165").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const FEED = { decisions: [], checks: [], iterations: [], coordinators: [{ id: "local_c25", name: "Coordinator 25", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 4, chats: [{ id: "local_perf", name: "Perf", kind: "lane", state: "work", lastSeen: ago(1), turns: 1 }] }] };

/**
 * The Helper's stand-in, through Chrome's own interception (CDP Fetch) for the Helper and /api/lanes only.
 * Not Playwright's route(): any route turns the browser's cache off for the page, which is the very thing B measures.
 */
async function standIn(page, origin) {
  const cdp = await page.context().newCDPSession(page);
  const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64");
  const head = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
  cdp.on("Fetch.requestPaused", async (e) => {
    const u = new URL(e.request.url), cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (o) => cdp.send("Fetch.fulfillRequest", { requestId: e.requestId, responseCode: 200, responseHeaders: head({ ...cors, "content-type": "application/json" }), body: b64(o) }).catch(() => {});
    if (u.host !== "127.0.0.1:47821") return json({ feed: FEED, beats: [], now: Date.now() });
    if (e.request.method === "OPTIONS") return cdp.send("Fetch.fulfillRequest", { requestId: e.requestId, responseCode: 204, responseHeaders: head({ ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }), body: "" }).catch(() => {});
    return json(u.pathname === "/health" ? { helper: true, paired: true } : u.pathname === "/lanes" ? { feed: FEED, beats: [], now: Date.now() } : { ok: true });
  });
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "http://127.0.0.1:47821/*" }, { urlPattern: "*/api/lanes" }] });
  return cdp;
}

const AT = process.env.PLAYWRIGHT_CHROMIUM;
const browser = await chromium.launch({ ...(AT && existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1000 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(90_000);
  const cdp = await standIn(page, new URL(BASE).origin);
  await openBoard(page, BASE, "solface");
  await page.waitForTimeout(4000);

  /** Whether a ground's embers change over 1.5 s, and its clouds' slide state. */
  const moving = (inManager) => page.evaluate(async (inMgr) => {
    const g = [...document.querySelectorAll("[data-workspace-ground]")].find((x) => !!x.closest("[data-manager-nebula]") === inMgr);
    if (!g) return null;
    const c = g.querySelector("[data-ground-sparks]");
    const a = c.toDataURL();
    await new Promise((ok) => setTimeout(ok, 1500));
    const layer = g.querySelector("[data-cloud-layer]");
    return { embers: c.toDataURL() !== a, slide: layer ? getComputedStyle(layer).animationPlayState : "", covered: g.hasAttribute("data-ground-covered") };
  }, inManager);

  const alone = await moving(false);
  check("A: the dock closed, the board's ground moves as before", alone?.embers === true && alone.slide === "running" && !alone.covered, JSON.stringify(alone));

  /* B: network of the orb frames, by CDP, while the dock is open. */
  await cdp.send("Network.enable");
  const orbHits = new Map(); const orbLate = []; let orbHeader = ""; let dockAt = Infinity;
  const cached = new Set();
  cdp.on("Network.requestServedFromCache", (e) => cached.add(e.requestId));
  cdp.on("Network.responseReceived", (e) => {
    if (!/\/orb\/[^/]+\.webp/.test(e.response.url)) return;
    orbHeader ||= e.response.headers["cache-control"] ?? e.response.headers["Cache-Control"] ?? "";
    /* Only answers that came from the server: the browser's own caches answer with no headers, or say so. */
    if (e.response.fromDiskCache || e.response.fromMemoryCache || e.response.fromServiceWorker || cached.has(e.requestId) || !Object.keys(e.response.headers ?? {}).length) return;
    const k = new URL(e.response.url).pathname; orbHits.set(k, (orbHits.get(k) ?? 0) + 1); if (Date.now() - dockAt > 5000) orbLate.push(k);
  });
  await page.locator("[data-agents-button]").first().click();
  dockAt = Date.now();
  await page.waitForTimeout(20_000);
    check("B: the sun frames are served with a max-age", /max-age=[1-9]/.test(orbHeader), orbHeader || "(no orb frame seen)");
  check("B: with the dock open 20 s, no sun frame goes back to the server after the first 5 s", orbHits.size > 0 && orbLate.length === 0, JSON.stringify({ all: Object.fromEntries(orbHits), after5s: orbLate }));

  await page.locator("[data-agents-manager-open]").click({ timeout: 15000 });
  await page.locator("[data-agents-manager]").waitFor();
  await page.waitForTimeout(2500);
  const under = await moving(false), over = await moving(true);
  check("A: the manager open, the board's ground under it holds still", under?.embers === false && under.slide === "paused" && under.covered === true, JSON.stringify(under));
  check("A: ...and the manager's own ground keeps moving", over?.embers === true && over.slide === "running" && !over.covered, JSON.stringify(over));

  await page.locator("[data-manager-close]").click();
  await page.waitForTimeout(2000);
  const back = await moving(false);
  check("A: the manager closed, the board's ground moves again", (await page.locator("[data-agents-manager]").count()) === 0 && back?.embers === true && back.slide === "running" && !back.covered, JSON.stringify(back));
} finally { await browser.close(); }
const bad = results.filter((x) => !x).length;
console.log(bad ? `\n${bad} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(bad ? 1 : 0);
