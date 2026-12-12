#!/usr/bin/env node
/* 🖥 CPANEL7: a part's look (words' colour, font) lands on the WORDS of the live C-Panel part, live and after a reload; a line is one part. Usage: node tests/cpanel7b.mjs <BASE> */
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
  await page.waitForTimeout(500);
  const r = await pane.locator("[data-one-feed]").first().boundingBox();
  if (r) await page.mouse.click(r.x + r.width - 4, r.y + r.height - 3);
  await page.waitForTimeout(500);
  const line = pane.locator("[data-one-line]").first();
  const kind = await line.getAttribute("data-one-line");
  check("a line of chat text is one part (marked atomic) with its own name", (await line.getAttribute("data-part-atomic")) !== null && (await line.getAttribute("data-part-look")) === `line:${kind}`, String(kind));
  const guides = await pane.locator("[data-chain-guide]").count();
  check("a step that came of the one above hangs under it by a drawn line", guides >= 1, String(guides));
  const fl = pane.locator("[data-one-file]").first();
  check("a file is a short name, its whole path on hover", (await fl.count()) === 1 && (await fl.textContent()) === "Panel.tsx" && ((await fl.getAttribute("title")) ?? "").includes("features/x/Panel"));
  check("the end of a chain shows an icon for what changed", (await pane.locator("[data-chain-end=interface]").count()) === 1);
  /* The Builder's panel in the C-Panel: right-click a line, edit it there. */
  await line.locator("[data-one-words]").first().click({ button: "right" });
  const pnl = page.locator("[data-part-look-panel]");
  await pnl.waitFor({ timeout: 10000 });
  check("a right-click on a C-Panel part opens the edit panel for that part", (await pnl.getAttribute("data-part-look-panel")) === "line:" + kind);
  await page.locator('[data-shard="size"]').click();
  await pnl.locator("[data-part-look-size]").fill("20");
  await page.locator('[data-shard="font"]').click();
  /* 🔤 PANELFONT: the font is the look menu's reel now (a step is the next face). */
  await pnl.locator('[data-panelfont-step="1"]').click();
  await page.waitForTimeout(200);
  const ed = await line.locator("[data-one-words]").first().evaluate((el) => ({ s: getComputedStyle(el).fontSize, f: getComputedStyle(el).fontFamily }));
  check("the panel's size and font change that line's words at once", ed.s === "20px" && /Goldman/i.test(ed.f), JSON.stringify(ed));
  await page.locator('[data-shard="more"]').click();
  await pnl.locator("[data-part-look-reset]").click();
  await page.keyboard.press("Escape");
  const name = pane.locator("[data-manager-name]").first();
  const headName = await name.getAttribute("data-part-look");
  check("the pane's name is a named part", /^head:/.test(headName ?? ""), String(headName));
  const words = line.locator("[data-one-words]").first();
  const css = (loc) => loc.evaluate((el) => { const s = getComputedStyle(el); return { c: s.color, f: s.fontFamily, bg: s.backgroundColor }; });
  const bg0 = (await css(line)).bg;
  await look({ [`line:${kind}`]: { color: "rgb(255, 0, 0)", font: "Verdana, sans-serif" }, [headName]: { color: "rgb(0, 200, 0)" } });
  await page.waitForTimeout(300);
  const w = await css(words), h = await css(name);
  check("the words take the colour and font live (no reload)", w.c === "rgb(255, 0, 0)" && /Verdana/.test(w.f), JSON.stringify(w));
  check("no box behind the line", (await css(line)).bg === bg0);
  check("the pane's name takes its colour live", h.c === "rgb(0, 200, 0)", h.c);
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90000 });
  if (!(await page.locator(L + "[data-terminal-line]").isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(L + "[data-terminal-line]").waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);
  const pane2 = page.locator(L + "[data-manager-pane]:has([data-manager-pane-head])").first();
  const h2 = await css(pane2.locator("[data-manager-name]").first());
  check("the pane's name keeps its colour after a reload", h2.c === "rgb(0, 200, 0)", h2.c);
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
