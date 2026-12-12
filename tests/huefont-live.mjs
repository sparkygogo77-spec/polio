#!/usr/bin/env node
/* 🎨 HUEFONT: right-click a C-Panel part and the side board opens beside the C-Panel; its fonts, spectrum and align change the words. Usage: node tests/huefont-live.mjs <BASE> */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
const L = "[data-agents-left] ";
/* The shared stand-in coordinator has no messages; this page's feed gives it one, so his lines and its can be compared. */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C25 = { id: "local_00000025-0000-4000-8000-000000000000", name: "Coordinator 25", lane: "coordinator-25", state: "work", kind: "coordinator", code: "C25", emoji: "🧭", lastSeen: ago(2), turns: 1,
  messages: [{ at: ago(30), text: "**You get:** the folder grid is in the C-Panel." }] };
const CHAT = { history: [], messages: [], log: [{ at: ago(6), text: "Read src/features/x/Panel.tsx", kind: "read" }, { at: ago(5), text: "Edited src/features/x/Panel.tsx", kind: "edit" }, { at: ago(4), text: "Ran the type check", kind: "run" }], id: "local_00000030-0000-4000-8000-000000000000", name: "DOWNLOAD", code: "DOWNLOAD", lane: "download", state: "work", kind: "lane", runBy: C25.id, area: "Builder", note: "Working on download.", lastSeen: ago(3), turns: 1, steps: 40, budget: 120 };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, CHAT] }] };
const feedBody = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
await page.route("http://127.0.0.1:47821/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" }, body: feedBody }));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: feedBody }));
const KEY = "polio.partLook.v1";
const look = (o) => page.evaluate(([k, o]) => { localStorage.setItem(k, JSON.stringify(o)); window.dispatchEvent(new StorageEvent("storage", { key: k, newValue: JSON.stringify(o) })); }, [KEY, o]);
try {
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const pane = page.locator(L + "[data-manager-pane]:has([data-manager-pane-head])").first();
  if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").click();
  const line = pane.locator("[data-one-line]").first();
  const words = line.locator("[data-one-words]").first();
  await words.click({ button: "right" });
  const brd = page.locator("[data-huefont-board]");
  await brd.waitFor({ timeout: 10000 });
  const side = await page.evaluate(() => { const a = document.querySelector("[data-agents-left]").getBoundingClientRect(), b = document.querySelector("[data-huefont-board]").getBoundingClientRect(); return { a: [a.left, a.right], b: [b.left, b.right] }; });
  /* 🔤 PANELFONT (J, 10 Dec: "this menu here should be within the right click menu"): it opens at the right-click, beside the words, never over them. */
  await page.locator('[data-shard="font"]').click();
  await page.waitForTimeout(250);
  const wb = await words.boundingBox(), bb = await page.locator("[data-small-wheel-tag]").boundingBox();
  check("the menu opens beside the words, not over them", bb.x >= wb.x + wb.width - 1 || bb.x + bb.width <= wb.x + 1 || bb.y >= wb.y + wb.height - 1 || bb.y + bb.height <= wb.y + 1, JSON.stringify({ wb, bb, side }));
  await brd.locator("[data-panelfont-every]").click();
  check("it offers hundreds of fonts", (await brd.locator("[data-huefont-family]").count()) >= 300);
  await brd.locator("[data-huefont-search]").fill("Lobster");
  await brd.locator('[data-huefont-family="Lobster"]').click();
  await page.waitForFunction(() => document.fonts.check("16px Lobster"), null, { timeout: 20000 }).catch(() => {});
  const f = await words.evaluate((el) => ({ f: getComputedStyle(el).fontFamily, loaded: document.fonts.check("16px Lobster") }));
  check("a picked font is on the words and loads", /Lobster/.test(f.f) && f.loaded, JSON.stringify(f));
  await page.locator('[data-shard="colour"]').click();
  await page.waitForTimeout(250);
  const sv = await brd.locator("[data-huefont-sv]").boundingBox();
  await page.mouse.click(sv.x + sv.width * 0.9, sv.y + sv.height * 0.1);
  const hex = await brd.locator("[data-huefont-hex]").inputValue();
  const c = await words.evaluate((el) => getComputedStyle(el).color);
  const rgb = hex.length === 7 ? `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})` : "?";
  check("a press on the spectrum colours the words", c === rgb, `${c} vs ${hex}`);
  await page.locator('[data-shard="style"]').click();
  await brd.locator('[data-huefont-align="center"]').click();
  check("align centres the words", (await words.evaluate((el) => getComputedStyle(el).textAlign)) === "center");
  await page.locator('[data-shard="more"]').click();
  await brd.locator("[data-part-look-reset]").click();
  await page.keyboard.press("Escape");
  check("Esc closes it", (await brd.count()) === 0);
  check("the chat panes have no Aa text key", (await page.locator(L + "[data-manager-pane] [data-chat-text-key]").count()) === 0);
} catch (e) { check("ran", false, String(e).slice(0, 200)); }
console.log(errors.length ? "page errors: " + errors.slice(0, 3).join(" | ") : "no page errors");
await browser.close();
done();
