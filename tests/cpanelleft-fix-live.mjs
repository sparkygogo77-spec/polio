#!/usr/bin/env node
/**
 * 🧩 CPANELLEFT (J, 8 Dec: "I need to be able to prompt fix each update"), in the real Builder: the What's new card's
 * lines each carry a Fix key; pressing it opens a box (the card stays, the line does not run), and the box names the lane.
 *   node tests/cpanelleft-fix-live.mjs [base, default http://localhost:3308]
 * Red on base: no [data-merge-news-fix-open].
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3308").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await page.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/whats-new|merge/i.test(k)) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* The top bar's ⋯ What's new sends this event: the last few merges show again (a robot browser gets no card on its own). */
await page.waitForFunction(() => { window.__home?.leave?.(); if (!document.querySelector("[data-merge-news-item]")) window.dispatchEvent(new Event("studio:whats-new")); return !!document.querySelector("[data-merge-news-fix-open]"); }, null, { timeout: 300_000, polling: 1000 }).catch(() => null);
const keys = await page.$$eval("[data-merge-news-item]", (li) => li.map((l) => !!l.querySelector("[data-merge-news-fix-open]")));
check("1. Every line on the What's new card has a Fix key", keys.length > 0 && keys.every(Boolean), `${keys.filter(Boolean).length} of ${keys.length}`);
const mine = await page.$("[data-merge-news-fix='CPANELLEFT'] [data-merge-news-fix-open]");
const first = mine ?? (await page.$("[data-merge-news-fix-open]"));
if (first) {
  await first.click();
  await page.waitForTimeout(400);
  const st = await page.evaluate(() => ({ card: !!document.querySelector("[data-merge-news-item]"), box: !!document.querySelector("[data-merge-news-fix-words]"), says: document.querySelector("[data-merge-news-fix-words]")?.getAttribute("placeholder") ?? "", focus: document.activeElement?.hasAttribute("data-merge-news-fix-words") ?? false }));
  check("2. Fix opens a box with the caret in it, and the card stays", st.card && st.box && st.focus, JSON.stringify(st));
  check("3. The box names who it goes to", /Goes to /.test(st.says), st.says);
  await page.keyboard.type("this line is wrong");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/fix-box.png`, clip: await page.$eval("[data-merge-news-fix-words]", (e) => { const r = e.closest("[role=status]").getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }) }).catch(() => null);
} else check("2. Fix opens a box", false, "no Fix key");
await browser.close();
done();
