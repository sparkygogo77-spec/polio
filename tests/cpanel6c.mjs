#!/usr/bin/env node
/* 🖥 CPANEL6c (J, 7 Dec: "the font is STILL NOT working for the indivdual chat panes"): the SAME clicks he makes: open a chat pane, press its Aa key, press a font; the pane's feed words change, and stay after a reload. */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
/* The shared stand-in coordinator has no messages; this page's feed gives it one, so his lines and its can be compared. */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C25 = { id: "local_00000025-0000-4000-8000-000000000000", name: "Coordinator 25", lane: "coordinator-25", state: "work", kind: "coordinator", code: "C25", emoji: "🧭", lastSeen: ago(2), turns: 1,
  messages: [{ at: ago(30), text: "**You get:** the folder grid is in the C-Panel." }] };
const CHAT = { history: [{ at: ago(5), text: "Read the brief" }, { at: ago(4), text: "Edited header.md" }], id: "local_00000030-0000-4000-8000-000000000000", name: "DOWNLOAD", code: "DOWNLOAD", lane: "download", state: "work", kind: "lane", runBy: C25.id, area: "Builder", note: "Working on download.", lastSeen: ago(3), turns: 1, steps: 40, budget: 120 };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, CHAT] }] };
const feedBody = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
await page.route("http://127.0.0.1:47821/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" }, body: feedBody }));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: feedBody }));
try {
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const pane = page.locator(L+"[data-manager-pane]:has([data-manager-pane-head])").first();
  if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").click();
  await page.waitForTimeout(500);
  const fam = () => pane.locator("[data-one-words], [data-feed-line]").first().evaluate((el) => getComputedStyle(el).fontFamily).catch(() => "");
  /* Press the status box: the chat box opens with its feed and its Aa key. */
  { const r = await pane.locator("[data-one-feed]").first().boundingBox(); await page.mouse.click(r.x + r.width - 4, r.y + r.height - 3); }
  await page.waitForTimeout(500);
  const before = await fam();
  await pane.locator("[data-manager-meta] [data-chat-text-key]").click();
  await pane.locator("[data-chat-text-font=\"clear\"]").click();
  await page.waitForTimeout(300);
  const after = await fam();
  check("pressing Clear on the pane changes the words of its feed lines", before !== after && /Verdana/.test(after), before + " -> " + after);
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90000 });
  if (!(await page.locator(L + "[data-terminal-line]").isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(L + "[data-terminal-line]").waitFor({ timeout: 60000 });
  const pane2 = page.locator(L+"[data-manager-pane]:has([data-manager-pane-head])").first();
  await pane2.waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  const kept = await pane2.locator("[data-one-words], [data-feed-line]").first().evaluate((el) => getComputedStyle(el).fontFamily).catch(() => "");
  check("the pane keeps its font after a reload", /Verdana/.test(kept), kept);
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
