#!/usr/bin/env node
/**
 * ✒️ PENPHONE: the pen test page (`/phone/pen`) says what a pen and fingers really send, with real (CDP) pen and touch events.
 *
 *   PW_DEV=3832 node --import ../shared/pw-args.mjs tests/penphone-try.mjs http://localhost:3832 [shots folder]
 *
 * Covers: src/features/phone/pen/read.ts, src/features/phone/pen/PenTest.tsx, src/app/phone/pen/page.tsx
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { lean, nowWords, penPhone, see, NOTHING } from "../src/features/phone/pen/read.ts";

const URL_BASE = process.argv[2] ?? "http://localhost:3832", SHOTS = process.argv[3];
let fails = 0;
const check = (what, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra && !ok ? `  (${extra})` : ""}`); };

const pen = { pointerType: "pen", pressure: 0.4, tiltX: 40, tiltY: 0, buttons: 1 };
check("a leaning pen: how far and which way", lean(40, 0).by === 40 && lean(40, 0).way === "right" && lean(0, 0).way === "straight up", JSON.stringify(lean(40, 0)));
check("a pen in the air is not a press", nowWords({ ...pen, pressure: 0, buttons: 0 }, 0).startsWith("Pen in the air"));
check("a phone that sends one fixed pressure is not called pressure-aware", !see(NOTHING, pen, 0, true, new Set([25])).press);
check("phones: S24 Ultra in, Fold6 its own pen, Fold7 none, others unknown", penPhone("SM-S928B")?.pen === "in" && penPhone("SM-F956U")?.pen === "fold" && penPhone("SM-F966B")?.pen === "none" && penPhone("Pixel 9") === null);

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${URL_BASE}/phone/pen`, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("[data-pen-pad]")?.width > 300);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page);
  const r = await page.locator("[data-pen-pad]").boundingBox();
  const at = (x, y) => ({ x: r.x + x, y: r.y + y, pointerType: "pen", tiltX: 35, tiltY: 10 });
  const on = (id) => page.locator(`[data-pen-seen="${id}"]`).getAttribute("data-on");
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at(40, 40), buttons: 0, force: 0 });
  await page.waitForTimeout(60);
  check("pen seen in the air", (await on("pen")) === "1" && (await on("hover")) === "1" && (await on("press")) === "0");
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at(40, 40), button: "left", buttons: 1, force: 0.1, clickCount: 1 });
  for (let i = 1; i <= 12; i++) await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at(40 + i * 20, 40 + i * 8), button: "left", buttons: 1, force: 0.1 + i * 0.07 });
  await page.waitForTimeout(60);
  const now = await page.locator("[data-pen-now]").innerText();
  check("pressing hard is said in words", /Pen, pressing hard \(9\d%\), leaning \d+° right/.test(now), now);
  check("pressure and lean light up, the side button not yet", (await on("press")) === "1" && (await on("lean")) === "1" && (await on("side")) === "0");
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at(280, 136), button: "left", buttons: 0, force: 0, clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at(60, 160), button: "right", buttons: 2, force: 0.4, clickCount: 1 });
  await page.waitForTimeout(60);
  check("the side button lights up", (await on("side")) === "1");
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at(60, 160), button: "right", buttons: 0, force: 0, clickCount: 1 });
  const f = (x, id) => ({ x: r.x + x, y: r.y + 200, id });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [f(80, 1)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [f(80, 1), f(200, 2)] });
  await page.waitForTimeout(60);
  check("one and two fingers light up", (await on("finger")) === "1" && (await on("two")) === "1");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  check("the page never scrolls sideways", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, "try.png") }); }
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} finally { await browser.close(); }
console.log(fails ? `${fails} FAILED` : "all green");
process.exit(fails ? 1 : 0);
