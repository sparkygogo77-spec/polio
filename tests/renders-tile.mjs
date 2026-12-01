#!/usr/bin/env node
/**
 * 🎬 LIVE RENDERS tile in 🪟 WORKSPACE4's host: /renders opens as a tab beside the coordinator and shows each running
 * Blender job (a stand-in Helper answers /lanes/renders and the picture).
 *
 *   1. /renders lands on the Builder with "Live renders" as a workspace tab
 *   2. one card per running job: its frame picture, "frame 12 of 48 · 7 min", what it makes
 *   3. with one job running, the tab is owned by that chat (Mark up goes to it)
 *   4. a new frame (its `v` moved) is fetched again; the same `v` is not
 *   5. the host's × closes it
 *
 *   POLIO_TURBO_ROOT="C:/Users/Josh/Downloads/New folder" npx next dev --turbopack -p 3297
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/renders-tile.mjs http://localhost:3297
 *
 * Red on base (no /renders page), green on claude/liverender-tile.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3297").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  let v = 1000;
  const pics = [], asks = [];
  await ctx.route("http://127.0.0.1:47821/**", async (r) => {
    const u = new URL(r.request().url());
    const cors = { "access-control-allow-origin": "*" };
    if (u.pathname === "/lanes/renders") { asks.push(Date.now()); } if (u.pathname === "/lanes/renders") return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, now: Date.now(), renders: [{ lane: "SPIDERHUNT", what: "spider web spin, 8 takes", frame: 12, frames: 48, minutes: 7, v, updated: Date.now() }] }) });
    if (u.pathname.startsWith("/lanes/renders/")) { pics.push(u.search); return r.fulfill({ status: 200, headers: cors, contentType: "image/png", body: PNG }); }
    return r.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);

  await page.goto(`${BASE}/renders`, { waitUntil: "domcontentloaded" });
  const tab = page.locator('[data-workspace-tab="/renders"]');
  await tab.waitFor({ timeout: 120_000 }).catch(() => {});
  check("1 /renders opens as a workspace tab in the Builder", (await tab.count()) === 1 && /\/builder$/.test(new URL(page.url()).pathname), page.url());

  const card = page.locator('[data-workspace-page="/renders"] [data-live-render="SPIDERHUNT"]');
  await card.waitFor({ timeout: 60_000 }).catch(() => {});
  const text = (await card.textContent().catch(() => "")) ?? "";
  check("2 one card per running job, with frame n of m, minutes and what it makes", (await card.count()) === 1 && text.includes("frame 12 of 48 · 7 min") && text.includes("spider web spin"), text);
  const src = await card.locator("img").getAttribute("src").catch(() => null);
  check("2 its picture is the Helper's newest frame", src === "http://127.0.0.1:47821/lanes/renders/SPIDERHUNT.png?v=1000", String(src));

  await page.locator('[data-workspace-page="/renders"][data-workspace-owner]').waitFor({ timeout: 10_000 }).catch(() => {});
  const owner = await page.locator('[data-workspace-page="/renders"]').getAttribute("data-workspace-owner").catch(() => null);
  check("3 with one job running, Mark up on the tab goes to that chat", typeof owner === "string" && owner.endsWith("SPIDERHUNT"), String(owner));

  await page.waitForTimeout(1500);
  const before = pics.length;
  v = 2000;
  for (let i = 0; i < 50 && !pics.includes("?v=2000"); i++) await page.waitForTimeout(100); // within 5 s (a dev server may stall on a compile)
  await page.waitForTimeout(1500);
  check("4 the same frame is not fetched again; a new one is", before === 1 && pics.includes("?v=2000") && pics.filter((p) => p === "?v=2000").length === 1, JSON.stringify({ pics, asks: asks.map((t, i) => i ? t - asks[i - 1] : 0) }));

  await page.locator('[data-workspace-close="/renders"]').first().click().catch(() => {});
  await page.waitForTimeout(500);
  check("5 the host's × closes it", (await page.locator('[data-workspace-tab="/renders"]').count()) === 0);
} finally { await browser.close(); }

const pass = results.filter(Boolean).length;
console.log(`\n${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
