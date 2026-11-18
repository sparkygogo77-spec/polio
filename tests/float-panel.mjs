#!/usr/bin/env node
/**
 * 🪟 FLOAT (J's mark 4, 18 Nov 2026, 4:42 pm): the coordinator panel's live twin, floating in space over the board's
 * nebula: its own place and size, no board space, and its own target for pick and Mark up.
 *
 *   1. the docked panel's "🪟 Float" brings the twin out, over the board's pane and clear of the docked panel;
 *   2. it is live: the same chats as the docked panel, from the same feed;
 *   3. it adds 0 nodes to the board doc and does not move the board's page;
 *   4. J drags it by its head and sizes it from its corner; the place is kept in this browser;
 *   5. pick (the crosshair) names a part in it as on the floating panel, and ↑ reaches the whole panel as one target;
 *   6. a Mark up stroke over it says it was on the floating coordinator panel;
 *   7. its × puts it away.
 *
 *   npx next dev --webpack -p 3163     (or a build of this branch)
 *   node tests/float-panel.mjs http://127.0.0.1:3163
 *
 * Covers: src/features/agents/FloatPanel.tsx, src/features/agents/AgentsManager.tsx, src/features/studio/board/DesktopCanvas.tsx, src/features/studio/interface/pick/PickMode.tsx, src/features/markup/register.ts, src/features/markup/MarkupLayer.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3163").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🎛️", note: "Steering.", messages: [{ at: ago(3), text: "The latest reply from the coordinator." }] });
const FLOAT = row(41, "Float", "work", { code: "FLOAT", emoji: "🪟", runBy: C15.id, area: "Builder" });
const TWIN = row(42, "Twin", "wait", { code: "TWIN", emoji: "🧬", runBy: C15.id, area: "Builder" });
const FEED = {
  decisions: [], merges: [{ n: 125, title: "pick twin", state: "live", at: ago(30), note: "" }], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, FLOAT, TWIN] }],
};

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; }, sel);
const nodes = (page) => page.evaluate(() => (window.__studioHistory?.doc?.()?.nodes ?? []).length);
const paneIds = (page, within) => page.evaluate((w) => [...document.querySelectorAll(`${w} [data-manager-pane]`)].map((e) => e.getAttribute("data-manager-pane")).filter((v, i, a) => v && a.indexOf(v) === i).sort(), within);

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`[data-agents-left] [data-manager-pane="${FLOAT.id}"]`, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(500);
  const nodes0 = await nodes(page), frame0 = await rect(page, "[data-frame]");

  /* 1 */
  const toggle = page.locator("[data-agents-left] [data-float-toggle]");
  check("1: the docked panel has a 🪟 Float press", (await toggle.count()) === 1);
  if (await toggle.count()) await toggle.click();
  await page.waitForSelector(`[data-float-panel] [data-manager-pane="${FLOAT.id}"]`, { timeout: 15_000 }).catch(() => {});
  const fl = await rect(page, "[data-float-panel]"), pane = await rect(page, "[data-studio-scroll]"), left = await rect(page, "[data-agents-left]");
  check("1: the twin floats over the board's nebula, inside the board's pane and clear of the docked panel",
    !!fl && !!pane && !!left && fl.x >= pane.x && fl.r <= pane.r + 1 && fl.y >= pane.y && fl.x >= left.r, `float ${JSON.stringify(fl)} pane ${JSON.stringify(pane)} docked ${JSON.stringify(left)}`);
  /* SHOT=<folder>: a picture of the twin out (no check rests on it). */
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/float.png` });
  check("1: it says it is a board of its own", (await page.locator('[data-float-panel][data-own-board="coordinator-twin"]').count()) === 1);

  /* 2 */
  const docked = await paneIds(page, "[data-agents-left]"), twin = await paneIds(page, "[data-float-panel]");
  check("2: live: the twin shows the same chats as the docked panel", twin.length >= 1 && JSON.stringify(twin) === JSON.stringify(docked), `docked ${docked.length}, twin ${twin.length}`);
  check("2: it is the real panel (its own tab row, no Float or give-back press in the twin)",
    (await page.locator("[data-float-panel] [data-docked-bar]").count()) === 1 && (await page.locator("[data-float-panel] [data-float-toggle], [data-float-panel] [data-manager-close]").count()) === 0);

  /* 4 */
  if (fl) {
    const head = await rect(page, "[data-float-head]");
    await page.mouse.move(head.x + 60, head.y + head.h / 2); await page.mouse.down();
    await page.mouse.move(head.x - 140, head.y + head.h / 2 + 50, { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(150);
    const moved = await rect(page, "[data-float-panel]");
    check("4: dragged by its head, it moves with the pointer", !!moved && Math.abs(moved.x - (fl.x - 200)) <= 2 && Math.abs(moved.y - (fl.y + 50)) <= 2 && moved.w === fl.w, `${JSON.stringify(fl)} → ${JSON.stringify(moved)}`);
    const grip = await rect(page, "[data-float-size]");
    await page.mouse.move(grip.x + 8, grip.y + 8); await page.mouse.down();
    await page.mouse.move(grip.x + 8 + 70, grip.y + 8 - 90, { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(200);
    const sized = await rect(page, "[data-float-panel]");
    check("4: sized from its corner, it grows wider and shorter, standing where it was", !!sized && Math.abs(sized.w - (moved.w + 70)) <= 2 && Math.abs(sized.h - (moved.h - 90)) <= 2 && sized.x === moved.x && sized.y === moved.y, `${JSON.stringify(moved)} → ${JSON.stringify(sized)}`);
    const kept = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("polio.agents.float.v1") ?? "null"); } catch { return null; } });
    check("4: its place and size are kept in this browser", !!kept && kept.on === true && Math.abs(kept.box?.x - sized.x) <= 1 && Math.abs(kept.box?.w - sized.w) <= 1, JSON.stringify(kept));
  }

  /* 3 */
  const nodes1 = await nodes(page), frame1 = await rect(page, "[data-frame]");
  check("3: no board space: 0 nodes added to the board doc", nodes1 === nodes0, `${nodes0} → ${nodes1}`);
  check("3: the board's page has not moved by a pixel", JSON.stringify(frame0) === JSON.stringify(frame1), `${JSON.stringify(frame0)} → ${JSON.stringify(frame1)}`);

  /* 5 */
  const press = page.locator("[data-dissect-press]");
  if (await press.count()) {
    await press.first().click();
    const target = (await rect(page, "[data-float-panel] [data-manager-pane]")) ?? (await rect(page, "[data-float-body]"));
    if (target) await page.mouse.move(target.x + Math.min(40, target.w / 2), target.y + Math.min(12, target.h / 2));
    await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(200);
    check("5: pick names a part of the twin as on the floating panel", (await page.locator('[data-dissect-board="coordinator-twin"]').count()) === 1);
    const whole = await rect(page, "[data-float-panel]");
    let reached = false;
    for (let i = 0; i < 25 && !reached; i++) {
      const o = await rect(page, "[data-dissect-outline]");
      reached = !!o && !!whole && Math.abs(o.x - whole.x) <= 1 && Math.abs(o.y - whole.y) <= 1 && Math.abs(o.w - whole.w) <= 1 && Math.abs(o.h - whole.h) <= 1;
      if (!reached) { await page.keyboard.press("ArrowUp"); await page.waitForTimeout(60); }
    }
    check("5: ↑ reaches the whole floating panel as one target", reached);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  } else check("5: the crosshair pick press is on the page", false);

  /* 6 */
  const mk = page.locator("[data-markup-button]");
  if (await mk.count()) {
    await mk.first().click();
    await page.locator("[data-markup-layer]").waitFor({ timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(500);
    const f = await rect(page, "[data-float-panel]");
    if (f) {
      const y = f.y + Math.round(f.h * 0.45);
      await page.mouse.move(f.x + 30, y); await page.mouse.down();
      await page.mouse.move(f.x + f.w - 30, y + 10, { steps: 14 }); await page.waitForTimeout(60); await page.mouse.up();
      await page.waitForTimeout(400);
    }
    const words = await page.evaluate(() => [...document.querySelectorAll("[data-markup-tag]")].map((e) => e.getAttribute("title") ?? "").join(" | "));
    check("6: Mark up names a stroke over the twin as on the floating coordinator panel", /floating coordinator panel/.test(words), words.slice(0, 200));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  } else check("6: the Mark up press is on the page", false);

  /* 7 */
  const close = page.locator("[data-float-close]");
  if (await close.count()) { await close.click(); await page.waitForTimeout(200); }
  check("7: its × puts it away", (await page.locator("[data-float-panel]").count()) === 0 && (await nodes(page)) === nodes0);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 400));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
