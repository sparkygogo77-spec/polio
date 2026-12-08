#!/usr/bin/env node
/**
 * ✨ NEWSHOVER (J, 8 Dec 2026: "I want to visually see the whats new updates as work from the chat panes that on hover
 * expand on the workspace and highlights the changed part like it was temporarily put into the interface").
 *
 *   A. a chat's pane lists the What's new lines of its own file (PANEQ: its two lines); a chat with none lists nothing
 *   B. hovering a line opens what shows its part (the top bar's ⋯ for the background pick) and outlines it on the
 *      workspace; moving off closes it again and the outline goes
 *   C. a line whose part is not on this page says so under the line instead of doing nothing
 *
 *   npx next dev --webpack -p 3663
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/newshover.mjs http://localhost:3663 [shots-dir]
 *
 * Covers: src/features/whatsnew/PaneAdds.tsx, addsOf.ts, src/features/agents/AgentsManager.tsx (Pane)
 */
import { mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3663").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const { chromium } = await import("playwright-core");
const { openBoard } = await import("./lib/board.mjs");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 1, ...extra });
const C = row(73, "Coordinator 73", "work", { kind: "coordinator", lane: "coordinator-73", code: "C73", emoji: "🧭" });
const steps = ["Read the brief", "Built the pane questions"].map((t, i) => ({ at: ago(20 - i * 5), text: t }));
const paneq = row(74, "PANEQ", "work", { code: "PANEQ", emoji: "💬", runBy: C.id, area: "Builder", note: "Questions in panes.", history: steps });
const kraken = row(75, "KRAKEN", "work", { code: "KRAKEN", emoji: "🐙", runBy: C.id, area: "Builder", note: "Working on the kraken.", history: steps });
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, paneq, kraken] }] };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (method === "POST") return json({ ok: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
await page.locator("[data-agents-key]").first().click();
const pane = page.locator(`[data-agents-left] [data-manager-pane="${paneq.id}"]`).first();
await pane.waitFor({ timeout: 60_000 });
await page.waitForTimeout(1200);

/* ---- A ---- */
const lines = await pane.locator("[data-pane-add]").allInnerTexts().catch(() => []);
check("A: PANEQ's pane lists its own What's new lines", lines.length >= 2 && lines.some((t) => /Background in the top-right/.test(t)), JSON.stringify(lines.map((t) => t.slice(0, 40))));
const krakenLines = await page.locator(`[data-agents-left] [data-manager-pane="${kraken.id}"] [data-pane-add]`).count();
check("A: a chat with no lines lists none", krakenLines === 0, `${krakenLines}`);

const away = async () => { await page.mouse.move(1450, 900); await page.waitForTimeout(900); };
const pickShown = () => page.evaluate(() => { const el = [...document.querySelectorAll("[data-backdrop-pick]")].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }); return !!el; });

/* ---- B ---- */
await away();
const before = await pickShown();
const bg = pane.locator("[data-pane-add]", { hasText: "Background in the top-right" }).first();
if (await bg.count()) {
  await bg.hover();
  await page.locator("[data-pane-adds-spot]").first().waitFor({ timeout: 8000 }).catch(() => {});
  const on = await page.evaluate(() => {
    const spot = document.querySelector("[data-pane-adds-spot]"), pick = [...document.querySelectorAll("[data-backdrop-pick]")].find((e) => e.getBoundingClientRect().width > 0);
    if (!spot || !pick) return { spot: !!spot, pick: !!pick };
    const a = spot.getBoundingClientRect(), b = pick.getBoundingClientRect();
    return { spot: true, pick: true, around: a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom, tip: !!document.querySelector("[data-pane-adds-tip]") };
  });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/hover-background.png` });
  check("B: hover opens the ⋯ menu and outlines the background pick", !before && on.spot && on.pick && on.around === true && on.tip === true, JSON.stringify({ before, ...on }));
  await away();
  const off = { pick: await pickShown(), spot: await page.locator("[data-pane-adds-spot]").count() };
  check("B: moving off closes it and the outline goes", !off.pick && off.spot === 0, JSON.stringify(off));
} else check("B: the background line is there to hover", false);

/* ---- C ---- */
const qs = pane.locator("[data-pane-add]", { hasText: "questions sit in its own pane" }).first();
if (await qs.count()) {
  await qs.hover();
  await pane.locator("[data-pane-add-where]").first().waitFor({ timeout: 8000 }).catch(() => {});
  const where = await pane.locator("[data-pane-add-where]").first().innerText().catch(() => "");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/hover-elsewhere.png` });
  check("C: a part not on this page says so under its line", /Not on this page/.test(where) && (await page.locator("[data-pane-adds-spot]").count()) === 0, where);
  await away();
} else check("C: the questions line is there to hover", false);

check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);
