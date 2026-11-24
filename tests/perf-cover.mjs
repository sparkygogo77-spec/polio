#!/usr/bin/env node
/** Where each ground (nebula) sits with the Agents manager open, and what is on top of each one's middle. node tests/perf-cover.mjs <base> */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "https://polio-two.vercel.app").replace(/\/$/, "");
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const ctx = await b.newContext({ viewport: { width: 1523, height: 1000 } });
const H = "http://127.0.0.1:47821";
const FEED = { decisions: [], checks: [], iterations: [], coordinators: [{ id: "local_1", name: "Coordinator 25", kind: "coordinator", state: "work", lastSeen: new Date().toISOString(), chats: [{ id: "local_2", name: "Perf", kind: "lane", state: "work", lastSeen: new Date().toISOString() }] }] };
await ctx.route(`${H}/**`, (r) => { const o = new URL(BASE).origin, cors = { "access-control-allow-origin": o }; if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "content-type" } }); const p = new URL(r.request().url()).pathname; return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(p === "/health" ? { helper: true, paired: true } : p === "/lanes" ? { feed: FEED, beats: [], now: Date.now() } : { ok: true }) }); });
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
const page = await ctx.newPage();
await openBoard(page, BASE, "solface");
await page.waitForTimeout(3000);
await page.locator("[data-agents-button]").first().click();
await page.locator("[data-agents-manager-open]").click({ timeout: 15000 });
await page.locator("[data-agents-manager]").waitFor();
await page.waitForTimeout(3000);
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("[data-workspace-ground]")].map((g) => { const r = g.getBoundingClientRect(); const cs = getComputedStyle(g.querySelector("[data-ground-sky]") ?? g); return { inManager: !!g.closest("[data-manager-nebula]"), box: [r.x, r.y, r.width, r.height].map(Math.round), sky: cs.backgroundImage.slice(0, 120) }; })), null, 1));
await page.screenshot({ path: "../handovers/open/perf/manager-live.png" });
await b.close();
