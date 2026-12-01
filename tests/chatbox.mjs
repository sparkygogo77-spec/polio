#!/usr/bin/env node
/**
 * 💬 CHATBOX (J, 1 Dec 2026, his pictures Pleo/handovers/open/c55-shots/1dec-2120/3.webp and 4.png): one chat box that
 * opens, with its pictures on hover.
 *
 *   A. hovering the red "Asking you" line opens that chat's newest question's pictures (the A-D grid); no picture is
 *      in the page before the hover
 *   B. the wheel over the line goes to the chat's next open question, and the column does not scroll
 *   C. a press on the line opens that question whole in the workspace (the slides over the board)
 *   D. shut, the box is the status lines only (no input line, no End / Aa, no terminal); pressed, the same box grows:
 *      history above, the news at its foot (newest step last), then the input line and the options
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3322
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chatbox.mjs http://localhost:3322 [shots-dir]
 *
 * Covers: src/features/agents/AgentsManager.tsx (Pane), src/features/agents/panel/PaneNews.tsx, panel/PanePolish.tsx (PicturePeek)
 */
import { mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3322").replace(/\/$/, "");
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
const C = row(55, "Coordinator 55", "work", { kind: "coordinator", lane: "coordinator-55", code: "C55", emoji: "🧭" });
const steps = ["Read the brief", "Changed the spider's legs", "Rendered round 2 pictures"].map((t, i) => ({ at: ago(20 - i * 5), text: t }));
const spider = row(56, "SPIDERHUNT", "need", { code: "SPIDERHUNT", emoji: "🕷", runBy: C.id, area: "Builder", note: "Working on the spider.", history: steps, messages: [{ at: ago(30), text: "I started on the spider." }] });
const kraken = row(57, "KRAKEN", "work", { code: "KRAKEN", emoji: "🐙", runBy: C.id, area: "Builder", note: "Working on the kraken.", history: steps });
const opts = (tag) => ["a", "b", "c", "d"].map((k) => ({ key: k, label: `${k.toUpperCase()} ${tag}`, picture: `pics/${tag}-${k}.png` }));
const FEED = {
  decisions: [
    { id: "q-spider-2", order: 0, about: "spiderhunt", question: "What else should your spider do?", options: opts("two"), answer: "", answeredAt: "", asked: ago(2), by: C.id, chat: spider.id },
    { id: "q-spider-1", order: 1, about: "spiderhunt", question: "Which spider body?", options: opts("one"), answer: "", answeredAt: "", asked: ago(9), by: C.id, chat: spider.id },
  ],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C, spider, kraken] }],
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
const pictureGets = [];
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (/\.png$/.test(u.pathname)) { pictureGets.push(u.pathname); return r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: PNG }); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (method === "POST") return json({ ok: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.pane.look", "p3"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
await page.locator("[data-agents-key]").first().click();
const pane = page.locator(`[data-agents-left] [data-manager-pane="${spider.id}"]`).first();
await pane.waitFor({ timeout: 60_000 });
await page.waitForTimeout(1200);

/* ---- D (shut) ---- */
const shut = await pane.evaluate((p) => ({
  box: p.querySelector("[data-chat-box]")?.getAttribute("data-chat-box"),
  input: !!p.querySelector("[data-manager-say]"), end: !!p.querySelector("[data-manager-end]"), term: !!p.querySelector("[data-card-terminal]"),
  order: p.querySelector("[data-pane-news='ladder']")?.getAttribute("data-news-order"),
  rows: [...p.querySelectorAll("[data-pane-news='ladder'] [data-teach-step]")].map((li) => li.getAttribute("data-teach-step")),
}));
check("D. shut: the box is its status lines only (no input line, End or terminal)", shut.box === "shut" && !shut.input && !shut.end && !shut.term, JSON.stringify(shut));
check("D. the news reads newest last (the ask is the bottom row)", shut.order === "newest-last" && shut.rows[shut.rows.length - 1] === "ask", shut.rows.join(","));
check("A. no picture is read before the hover", pictureGets.length === 0 && (await page.locator("[data-manager-peek-pictures]").count()) === 0, pictureGets.join(","));

/* ---- A. hover ---- */
const askRow = pane.locator("[data-chat-ask]").first();
check("A. the red Asking you line is there", (await askRow.count()) === 1);
await askRow.hover();
const peek = page.locator("[data-manager-peek-pictures]");
await peek.waitFor({ timeout: 5000 }).catch(() => {});
const p1 = await peek.evaluate((el) => ({ id: el.getAttribute("data-manager-peek-pictures"), at: el.getAttribute("data-peek-at"), of: el.getAttribute("data-peek-of"), pics: el.querySelectorAll("[data-manager-peek-picture]").length, title: el.querySelector("b")?.textContent })).catch(() => null);
check("A. hover opens the newest question's four pictures", p1?.id === "q-spider-2" && p1.pics === 4 && p1.of === "2", JSON.stringify(p1));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/hover.png`, clip: { x: 0, y: 0, width: 1100, height: 700 } });

/* ---- B. wheel ---- */
const colTop = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] *")].map((e) => e.scrollTop).reduce((a, b) => a + b, 0));
const box = await askRow.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.wheel(0, 120);
await page.waitForTimeout(300);
const p2 = await peek.evaluate((el) => ({ id: el.getAttribute("data-manager-peek-pictures"), at: el.getAttribute("data-peek-at") })).catch(() => null);
const colTop2 = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] *")].map((e) => e.scrollTop).reduce((a, b) => a + b, 0));
check("B. the wheel goes to the next open question", p2?.id === "q-spider-1" && p2.at === "1", JSON.stringify(p2));
check("B. the column does not scroll under the wheel", colTop2 === colTop, `${colTop} → ${colTop2}`);
await page.mouse.wheel(0, -120);
await page.waitForTimeout(300);
const p3 = await peek.getAttribute("data-manager-peek-pictures").catch(() => null);
check("B. back the other way", p3 === "q-spider-2", String(p3));

/* ---- C. press ---- */
await askRow.click();
await page.waitForTimeout(800);
const slides = await page.evaluate(() => { const s = [...document.querySelectorAll("[data-manager-slides]")].find((e) => e.getClientRects().length); return s ? { at: s.getAttribute("data-slide-at"), has: /What else should your spider do/.test(s.textContent ?? "") } : null; });
check("C. a press opens that question whole in the workspace", !!slides?.has, JSON.stringify(slides));
check("C. the popup closes on the press", (await page.locator("[data-manager-peek-pictures]").count()) === 0);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/workspace.png`, clip: { x: 0, y: 0, width: 1500, height: 950 } });
const back = page.locator("[data-manager-slides-back]:visible").first();
if (await back.count()) await back.click().catch(() => {});
await page.waitForTimeout(500);
if (!(await pane.count())) { await page.keyboard.press("Escape"); await page.waitForTimeout(400); }
if (!(await pane.count())) { await page.reload(); await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 }); if (!(await pane.count())) await page.locator("[data-agents-key]").first().click(); await pane.waitFor({ timeout: 60_000 }); await page.waitForTimeout(800); }

/* ---- D (open) ---- */
await pane.locator("[data-pane-news='ladder'] [data-teach-step]:not([data-chat-ask])").first().click();
await page.waitForTimeout(500);
const open = await pane.evaluate((p) => {
  const b = p.querySelector("[data-chat-box='open']");
  if (!b) return null;
  const kids = [...b.children].map((k) => k.matches("[data-card-terminal]") ? "history" : k.matches("[data-pane-news]") || k.querySelector("[data-pane-news]") ? "news" : k.matches("[data-manager-bar]") ? "input" : k.matches("[data-manager-meta]") ? "options" : "other");
  return { kids, boxes: p.querySelectorAll("[data-chat-box]").length, input: !!b.querySelector("[data-manager-say]"), end: !!b.querySelector("[data-manager-end]") };
});
const seq = (open?.kids ?? []).filter((k) => k !== "other");
check("D. pressed: one box, grown in place", open?.boxes === 1, JSON.stringify(open));
check("D. history above, news at its foot, then the input line and options", seq.join(">") === "history>news>input>options", seq.join(">"));
if (SHOTS) await pane.screenshot({ path: `${SHOTS}/open.png` });
await pane.locator("[data-pane-news='ladder'] [data-teach-step]:not([data-chat-ask])").first().click();
await page.waitForTimeout(400);
check("D. a second press shuts it again", (await pane.locator("[data-chat-box='shut']").count()) === 1 && (await pane.locator("[data-manager-say]").count()) === 0);
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
