#!/usr/bin/env node
/**
 * 🎨 CHATLOOK item 3 (J, 29 Nov 2026, his marks on the coordinator's message view,
 * Pleo/handovers/open/markup/2026-11-29/c47chat-3-message-markup.png): the sections of a report (You get, Look at,
 * Not done, then any other head) show as coloured blocks (green, yellow, blue, purple); the controls he struck under
 * the message box go (the model, Park, Note, the questions key, the help line); Aa and Iterations stay, and To C47 and
 * Send stand at the right, just over the terminal button (J's later words; a note is still Ctrl+Enter).
 *
 *   npx next dev --webpack -p 3275
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chatlook-message.mjs http://localhost:3275 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/panel/sections.ts, src/features/agents/panel/ChatText.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { mkdirSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const REPORT = [
  "I merged both branches and sent the merge request.",
  "",
  "**You get:**",
  "- 🕷 **SPIDER**: 4 spider options you can open as models.",
  "- 🕸 **WEBSWING8**: your long swing from a 30-block rope.",
  "",
  "**Look at:**",
  "- Rounds `spider-1` and `webswing-7-swing`.",
  "",
  "**Not done:**",
  "- **Tests:** two older tests still check the old dock.",
  "",
  "**Your call: the timeline.** The green key used to be Finish.",
].join("\n");

/* ---- A. the rule ---- */
const { sectionsOf, boldRuns } = await import("../src/features/agents/panel/sections.ts");
const parts = sectionsOf(REPORT);
check("A. a report comes apart into lead, You get, Look at, Not done and its call", parts.map((p) => p.kind).join(",") === "lead,get,look,notdone,more", parts.map((p) => `${p.kind}:${p.label}`).join(" | "));
check("A. a bold line inside a section's list stays in it", parts[3]?.body.includes("**Tests:**") === true);
check("A. a message with no report heads is left whole", sectionsOf("Just a line.\n**Bold** words.").length === 1);
check("A. bold runs lose their asterisks", boldRuns("a **b** c").map((r) => `${r.bold ? "B" : ""}${r.text}`).join("|") === "a |Bb| c");

/* ---- B. the coordinator's message view ---- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 1, ...extra });
  const C47 = row(47, "Coordinator 47", "work", { kind: "coordinator", lane: "coordinator-47", code: "C47", emoji: "🧭", messages: [{ at: ago(2), text: REPORT }] });
  const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C47, row(50, "SPIDER", "work", { code: "SPIDER", emoji: "🕷", runBy: C47.id })] }] };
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
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-toggle]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-left] [data-terminal-toggle]").first().click();
  await page.waitForTimeout(1200);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/message.png` });
  const blocks = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-chat-section]")].map((b) => ({ kind: b.getAttribute("data-chat-section"), bg: getComputedStyle(b).backgroundColor, head: b.querySelector("[data-chat-section-head]")?.textContent ?? "" })));
  const kinds = blocks.map((b) => b.kind).join(",");
  check("B. the report shows as its sections", kinds === "lead,get,look,notdone,more", kinds);
  const tint = (k) => blocks.find((b) => b.kind === k)?.bg ?? "";
  check("B. You get green, Look at yellow, Not done blue, the rest purple", /^rgba\(61, 255, 174/.test(tint("get")) && /^rgba\(255, 209, 102/.test(tint("look")) && /^rgba\(77, 171, 247/.test(tint("notdone")) && /^rgba\(177, 151, 252/.test(tint("more")), blocks.map((b) => `${b.kind}=${b.bg}`).join(" "));
  check("B. no raw ** in the message", !(await page.locator("[data-agents-left] [data-message-void] [data-void-lines]").first().innerText()).includes("**"));
  const shown = (sel) => page.evaluate((s) => { const e = document.querySelector(`[data-agents-left] ${s}`); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }, sel);
  /* J (29 Nov): "delete except the ones i dragged down to near the terminal button, font size and the note button. the
     note button shouldnt be a button" … "keep iterations buttons too". */
  const gone = ["[data-void-model]", "[data-void-park]", '[data-void-send="note"]', "[data-void-questions]", "[data-void-says]", "[data-void-more]"];
  const g = await Promise.all(gone.map(shown));
  check("B. the model, Park, Note, the questions key and the help line are gone", g.every((x) => !x), gone.filter((_, k) => g[k]).join(" "));
  const kept = ["[data-void-keys] [data-chat-text]", "[data-void-iter]", '[data-void-near-line] [data-void-send="say"]', "[data-void-near-line] [data-void-new-coord]"];
  const k = await Promise.all(kept.map(shown));
  check("B. Aa, Iterations, To C47 and Send stay", k.every(Boolean), kept.filter((_, n) => !k[n]).join(" "));
  const near = await page.evaluate(() => {
    const send = document.querySelector('[data-agents-left] [data-void-send="say"]')?.getBoundingClientRect();
    const plus = document.querySelector("[data-agents-left] [data-terminal-toggle]")?.getBoundingClientRect();
    return send && plus ? { dx: Math.round(plus.right - send.right), dy: Math.round(plus.top - send.bottom) } : null;
  });
  check("B. Send sits just over the terminal button, at the right", !!near && Math.abs(near.dx) < 30 && near.dy >= -2 && near.dy < 40, JSON.stringify(near));
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/message-keys.png` });
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
