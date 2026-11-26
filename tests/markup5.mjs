#!/usr/bin/env node
/**
 * 🖍️ MARKUP4 Part 5: THE FLOATING QUEUED CHANGES BOX IS GONE (J, 25 Nov 2026: "delete the changes live building not
 * started floating thing entirely").
 *
 *   1. with Mark up open, and after a Send, no "N changes: … live, … building" box floats over the Builder, and no
 *      sent-edit ghosts are drawn on the board;
 *   2. Mark up itself still works: a stroke registers and Send carries it.
 *
 * Red on base (the live Builder shows the box as soon as Mark up opens), green on this branch.
 *
 *   npx next dev --webpack -p 3112   (this branch)
 *   node tests/markup5.mjs http://localhost:3112
 *
 * Covers: src/features/markup/index.ts (PendingMarks.tsx removed)
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3112").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const posts = [];
const errors = [];
const BOX = "[data-queued-changes], [data-queued-head], [data-ghosts-toggle]";
const GHOSTS = "[data-markup-ghosts]";

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push(b); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    /* A coordinator's grouping as the box used to read it: on base the box heads "1 change: 1 building". */
    if (u.pathname === "/lanes/marks") return json({ groups: [{ id: "g1", title: "Header tidy", state: "building", edits: [{ press: new Date().toISOString(), summary: "Move the logo" }] }] });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  check("1: with Mark up open, no Queued changes box floats over the Builder", (await page.locator(BOX).count()) === 0, `${await page.locator(BOX).count()} found`);

  /* A stroke, then the row's Send (no message box on screen). */
  const f = await page.locator("[data-frame]").boundingBox();
  await page.locator("[data-markup-tool='auto']").click().catch(() => {});
  if (f) { await page.mouse.move(f.x + 200, f.y + 200); await page.mouse.down(); await page.mouse.move(f.x + 420, f.y + 230, { steps: 10 }); await page.mouse.up(); }
  await page.waitForTimeout(300);
  const n = await page.evaluate(() => window.__markup?.edits?.().length ?? 0);
  check("2: Mark up still registers a stroke", n === 1, `${n} edits`);
  await page.locator("[data-markup-send]").click().catch(() => {});
  await page.waitForTimeout(2500);
  check("2: Send still carries it", posts.some((p) => p.kind === "markup" && p.edits?.length === 1));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1500);
  check("1: after Send, no box and no ghosts float over the board", (await page.locator(BOX).count()) === 0 && (await page.locator(GHOSTS).count()) === 0, `${await page.locator(BOX).count()} box, ${await page.locator(GHOSTS).count()} ghosts`);
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
