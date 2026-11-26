#!/usr/bin/env node
/**
 * 🖍️ MARKUP4 Part 6 (J, 25 Nov 2026, 20:43: "while im marking up another page or once i close the markup after making a
 * change no need to show it through to a whole new page or coordinator just make sure subsequent lines/changes are
 * numbered consecutively").
 *
 *   1. numbers run on: after edits 1 and 2 are sent, the next mark is 3 (on its chip, its row and in the words the chat
 *      reads), and after a reload the one after that is 4;
 *   2. Send and closing Mark up stay where J is: the same page, the coordinator panel as it was, nothing new opened.
 *
 *   npx next dev --webpack -p 3112   (this branch)
 *   node tests/markup6.mjs http://localhost:3112
 *
 * Covers: src/features/markup/kept.ts, edits.ts, MarkupLayer.tsx, NotePrompt.tsx; agents/panel/Boxes.tsx, MarkQueue.tsx, coordpanel/LineQueue.tsx
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3112").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };
const posts = [];
const errors = [];

/* ---- pure: the words count on from `first` */
const E = await tryImport("../src/features/markup/edits.ts");
if (E) {
  const part = (id, name) => ({ how: "moved", nodeId: id, name, tag: "div", box: { x: 0, y: 0, w: 1, h: 1 } });
  const ed = [{ id: 1, kind: "remove", note: "", after: [], target: part("a", "A"), box: { x: 0, y: 0, w: 1, h: 1 } }, { id: 2, kind: "remove", note: "", after: [1], target: part("b", "B"), box: { x: 0, y: 0, w: 1, h: 1 } }];
  const sum = E.summaryOf(ed, 13);
  const rows = E.pressEdits(ed, undefined, 13);
  check("1: with 12 edits sent before, the summary reads 13 and 14, and \"after #13\"", sum.startsWith("13. Remove \"A\"\n14. Remove \"B\" — after #13"), sum.split("\n").slice(0, 2).join(" | "));
  check("1: the press keeps 1 and 2 for the Helper's checks, and carries the numbers J sees", rows[1].n === 2 && rows[1].after.join() === "1" && rows[1].shown === 14);
}

/** Where J is: the page, the panel and what is open in it, any board of screens or stage of pictures. */
const where = (page) => page.evaluate(() => {
  const on = (s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length;
  return JSON.stringify({
    url: location.pathname + location.search, pageId: window.__studioHistory?.doc?.()?.activePageId ?? null,
    docked: on("[data-agents-docked]"), manager: on("[data-agents-manager]"), terminal: document.querySelector("[data-panel-slot='void']")?.getAttribute("data-terminal") ?? null,
    stage: document.querySelector("[data-docked-stage]")?.getAttribute("data-docked-stage") ?? null,
    screens: on("[data-iface-board-label]"), slides: on("[data-manager-slides], [data-slides]"), card: on("[data-line-card]"), products: on("[data-docked-products-page]"),
  });
});
const draw = async (page, y) => {
  const f = await page.locator("[data-frame]").boundingBox();
  await page.mouse.move(f.x + 220, f.y + y); await page.mouse.down(); await page.mouse.move(f.x + 460, f.y + y + 20, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(400);
};
const chipNs = (page) => page.locator("[data-markup-tag]").evaluateAll((els) => els.map((e) => e.getAttribute("data-markup-tag")));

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
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], coordinators: [{ id: "c", name: "Coordinator 28", chats: [{ id: "local_00000028-0000-4000-8000-000000000000", name: "Coordinator 28", kind: "coordinator", state: "work", lane: "coordinator", code: "C28", lastSeen: new Date().toISOString() }] }] }, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  /* The coordinator panel open, its send screen shut, as J marks with it. */
  await page.waitForFunction(() => typeof window.__agents?.openDock === "function", null, { timeout: 60_000 }).catch(() => {});
  await page.evaluate(() => window.__agents?.openDock?.());
  await page.locator("[data-agents-docked]").waitFor({ timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);

  /* Two marks, sent from the panel's box (its Send is the one on screen, or the row's when the box's keys are shut). */
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 30_000 });
  await page.waitForTimeout(800);
  const before = await where(page);
  await page.locator("[data-markup-tool='auto']").click().catch(() => {});
  await draw(page, 160); await draw(page, 260);
  const send = page.locator("[data-markup-send], [data-void-send='say']").filter({ visible: true }).first();
  await send.click();
  /* Send draws each mark's picture first: wait until it has gone (the list empties) and the layer is free again. */
  await page.waitForFunction(() => (window.__markup?.edits?.().length ?? 1) === 0 && !document.querySelector("[data-markup-send][disabled]"), null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1000);
  check("1: the first two marks went", posts.some((p) => p.kind === "markup" && p.edits?.length === 2), JSON.stringify(posts.map((p) => [p.kind, p.edits?.length])));
  check("2: after Send, J stays where he was: nothing opened", (await where(page)) === before, `${before} → ${await where(page)}`);

  /* The next mark is 3. */
  await draw(page, 360);
  const ns = await chipNs(page);
  const press = await page.evaluate(() => window.__markup?.press?.());
  check("1: the next mark after two sent is 3, on its chip and in the words", ns.join() === "3" && /^3\. /.test(press?.summary ?? ""), `${ns.join()} | ${(press?.summary ?? "").split("\n")[0]}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1500);
  const shut = await where(page);
  check("2: closing Mark up stays where J was too", JSON.stringify({ ...JSON.parse(shut) }) === JSON.stringify({ ...JSON.parse(before) }), `${before} → ${shut}`);

  /* After a reload, with 3 still waiting, a new mark is 4. */
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.locator("[data-markup-tool='auto']").click().catch(() => {});
  await draw(page, 460);
  check("1: after a reload the numbers run on: 3 waits, the new mark is 4", (await chipNs(page)).join() === "3,4", (await chipNs(page)).join());
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
