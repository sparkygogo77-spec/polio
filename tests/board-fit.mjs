#!/usr/bin/env node
/**
 * 📐 FIT (J, 18 Nov 2026: "just make the board top out here and this big and extend down to the bottom and make it
 * left and right scrollable for the board here, reduce panel width by 15%"; Pleo/handovers/open/board-fit-brief.md).
 *
 *   1. an Interface's Screens board starts where it did (the pane's top plus the gutter), as wide as the fit makes
 *      it, and its foot is the pane's foot: no nebula under it;
 *   2. it scrolls left and right: the wheel with Shift moves the pane's scrollLeft, and the thin bar under it follows
 *      (and moves the pane when it is moved); up and down still scrolls;
 *   3. the coordinator panel is 0.85 of what it was: 391 by default, and a width J kept (500) comes back as 425;
 *   4. a site's board is as it was: no sideways scroll, no bar, its frame its own height.
 *
 *   npx next dev --webpack -p 3127     (or a build of this branch)
 *   node tests/board-fit.mjs http://localhost:3127
 *
 * Covers: src/features/studio/board/boardFit.ts, src/features/studio/board/DesktopCanvas.tsx,
 * src/features/studio/page/StudioPage.tsx, src/features/studio/page/sideScroll.tsx, src/features/agents/AgentsLeft.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3127").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C15 = { id: uid(15), name: "Coordinator 15", lane: "coordinator-15", state: "work", kind: "coordinator", code: "C15", lastSeen: ago(1), turns: 1 };
const lane = (k, code) => ({ id: uid(k), name: code, lane: code.toLowerCase(), state: "work", kind: "lane", code, runBy: C15.id, lastSeen: ago(k), turns: 1 });
const FEED = { decisions: [], iterations: [], merges: [], checks: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, lane(31, "QBAR"), lane(32, "FIT")] }] };
const page1 = { id: "page_home", name: "Screens", path: "/", prompt: "", scroll: "inherit" };
/* Two screens side by side: the second ends at 3040, twice the frame's width. */
const part = (id, x) => ({ id, pageId: "page_home", featureId: "box", label: id, prompt: "", content: "", data: "", x, y: 40, w: 1440, h: 500, groupId: null, options: {}, priority: "must", custom: false, byHand: true });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [part("one", 40), part("two", 1600)] }, version: 0 });

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const W = 1523, H = 1167;
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, sl: e.scrollLeft, st: e.scrollTop, sw: e.scrollWidth, cw: e.clientWidth, ox: getComputedStyle(e).overflowX }; }, sel);

async function open({ kind, kept, agents }) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: "reduce" });
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
  await page.evaluate(({ doc, kind, kept }) => {
    localStorage.clear();
    localStorage.setItem("polio.helper.seen", "1");
    localStorage.setItem("builder.builds", JSON.stringify({ state: { projects: [{ id: "b", name: "Interface 2", updatedAt: Date.now(), ...(kind ? { kind } : {}) }], activeId: "b" }, version: 0 }));
    localStorage.setItem("builder.studio", doc);
    if (kept) localStorage.setItem("polio.agents.leftWidth", String(kept));
  }, { doc, kind, kept });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-agents-key]").waitFor();
  await page.waitForSelector("[data-frame]");
  await page.waitForTimeout(1200);
  if (agents) { await page.locator("[data-agents-key]").click(); await page.waitForSelector("[data-agents-left]"); }
  await page.waitForTimeout(1500);
  return { ctx, page };
}

/* 1–3: an Interface, the coordinator's panel open (J's picture). */
{
  const { ctx, page } = await open({ kind: "interface", agents: true });
  const pane = await box(page, "[data-studio-pane]"), frame = await box(page, "[data-frame]"), panel = await box(page, "[data-agents-left]");
  check("1: the board starts where it did: the pane's top plus the 20px gutter", !!frame && Math.abs(frame.y - (pane.y + 20)) <= 1.5, `frame top ${frame?.y}, pane top ${pane?.y}`);
  check("1: the board is as wide as the fit makes it: the pane less the 128px gutter", !!frame && Math.abs(frame.w - (pane.w - 128)) <= 2, `frame ${frame?.w} in pane ${pane?.w}`);
  check("1: the board's foot is the pane's foot (no nebula under it)", !!frame && Math.abs(frame.b - pane.b) <= 2, `frame bottom ${frame?.b}, pane bottom ${pane?.b}`);
  const bar = await box(page, "[data-side-scroll]"), band = await box(page, "[data-studio-band]");
  check("1: under it only the thin sideways bar and the Add strip, to the window's foot", !!bar && bar.h <= 12 && Math.abs(bar.y - pane.b) <= 1 && !!band && Math.abs(band.b - H) <= 1, `bar ${JSON.stringify(bar && { y: bar.y, h: bar.h })}, band bottom ${band?.b}`);
  check("2: the pane scrolls across: the second screen is past its right edge", pane.ox === "auto" && pane.sw > pane.cw + 200, `overflow-x ${pane.ox}, scrollWidth ${pane.sw}, clientWidth ${pane.cw}`);
  await page.mouse.move(frame.x + frame.w / 2, frame.y + 200);
  await page.keyboard.down("Shift");
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(60); }
  await page.keyboard.up("Shift");
  await page.waitForTimeout(500);
  const after = await box(page, "[data-studio-pane]"), barAfter = await box(page, "[data-side-scroll]");
  check("2: the wheel with Shift scrolls the board sideways (scrollLeft moves)", after.sl > 100, `scrollLeft ${after.sl}`);
  check("2: the thin bar follows the board", !!barAfter && after.sl > 100 && Math.abs(barAfter.sl - after.sl) <= 1, `bar ${barAfter?.sl}, pane ${after.sl}`);
  const moved = await page.evaluate(() => { const b = document.querySelector("[data-side-scroll]"); if (!b) return false; b.scrollLeft = 120; return true; });
  await page.waitForTimeout(300);
  const byBar = (await box(page, "[data-studio-pane]")).sl;
  check("2: moving the bar moves the board", moved && Math.abs(byBar - 120) <= 1, `scrollLeft ${byBar}`);
  check("3: the coordinator panel is 15% narrower: 391 (was 460)", !!panel && Math.abs(panel.w - 391) <= 1, `panel ${panel?.w}`);
  const clipped = await page.evaluate(() => {
    const p = document.querySelector("[data-agents-left]").getBoundingClientRect();
    return [...document.querySelectorAll("[data-agents-left] [data-manager-column] button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.right > p.right + 0.5 || r.left < p.left - 0.5); }).map((b) => b.textContent?.trim().slice(0, 20));
  });
  check("3: nothing in the narrower panel is cut off", clipped.length === 0, clipped.join(" | "));
  await ctx.close();
}

/* 3: a width J kept is narrowed by the same share, once. */
{
  const { ctx, page } = await open({ kind: "interface", agents: true, kept: 500 });
  const panel = await box(page, "[data-agents-left]");
  check("3: a kept width of 500 comes back as 425", !!panel && Math.abs(panel.w - 425) <= 1, `panel ${panel?.w}`);
  await ctx.close();
}

/* 4: a site is as it was. */
{
  const { ctx, page } = await open({ kind: null, agents: false });
  const pane = await box(page, "[data-studio-pane]"), frame = await box(page, "[data-frame]");
  check("4: a site's board does not scroll sideways and has no bar", pane.ox === "hidden" && !(await box(page, "[data-side-scroll]")), `overflow-x ${pane.ox}`);
  check("4: a site's frame keeps its own height (1440 × 900 at the fit), not the pane's", !!frame && Math.abs(frame.h - frame.w * 900 / 1440) <= 2, `frame ${frame?.w}×${frame?.h}`);
  await ctx.close();
}

await browser.close();
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
