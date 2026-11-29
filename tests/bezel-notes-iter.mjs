#!/usr/bin/env node
/**
 * 🪟 BEZEL part 2: AN ITERATIONS TOGGLE BESIDE SEND (J, 23 Nov 2026: "make that a button when prompting to confirm i
 * need iteration attempts of various degrees"; brief Pleo/handovers/open/bezel-brief.md, Part 2 item 8).
 *
 *   1. off by default; a press offers 3, 6, 9 and off (QHUB6; was 1 → 3 → 5 → off);
 *   2. on 3, Send carries "Iterations wanted: 3 attempts, from close to bold" under the words;
 *   3. off, Send carries the words alone;
 *   4. with marks waiting, their Send carries the line too.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-notes-iter.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/agents/panel/MessageVoid.tsx, src/features/markup/store.ts
 */
import { checker, draw, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
try {
  await page.locator(P + "[data-terminal-toggle]").click();
  await page.waitForTimeout(800);
  /* 💬 QHUB6: two keys open the same choices (the glyph in the typing row, Iterations in the keys row); this presses the keys row's. CHATLOOK moved it from beside Send to the row's left (fixed to base). */
  const iter = page.locator(P + "[data-void-keys] [data-void-iter]");
  const near = await page.evaluate((p) => { const a = document.querySelector(p + "[data-void-iter]").getBoundingClientRect(), b = document.querySelector(p + "[data-void-send='say']").getBoundingClientRect(); return Math.abs(a.y - b.y) < 4 && a.left >= b.right - 1 && a.left - b.right < 60; }, P);
  check("1. off by default", (await iter.getAttribute("data-void-iter")) === "0");
  /* 💬 QHUB6 (J, 29 Nov 19:11: "the options should be 3 6 or 9"): a press opens 3, 6, 9 and Off, each with its cost. */
  const pickN = async (n) => { await iter.click(); await page.locator(P + `[data-void-iter-step="${n}"]`).click(); };
  await iter.click();
  const steps = await page.locator(P + "[data-void-iter-step]").evaluateAll((els) => els.map((e) => e.getAttribute("data-void-iter-step")));
  check("1. it offers 3, 6, 9, off", steps.join(",") === "3,6,9,0", steps.join(","));
  await page.locator(P + `[data-void-iter-step="3"]`).click();
  await page.locator(P + "[data-void-text-input]").fill("try the header darker");
  await shoot("iter-1-on");
  await page.locator(P + "[data-void-send='say']").click();
  await page.waitForTimeout(1200);
  const said = posts.filter((p) => p.kind === "say").at(-1)?.text ?? "";
  check("2. on 3, Send carries the line under the words", said === "try the header darker\n\nIterations wanted: 3 attempts, from close to bold", JSON.stringify(said));

  await pickN(0);
  check("toggled back off", (await iter.getAttribute("data-void-iter")) === "0");
  await page.locator(P + "[data-void-text-input]").fill("plain words");
  await page.locator(P + "[data-void-send='say']").click();
  await page.waitForTimeout(1200);
  check("3. off, the words go alone", posts.filter((p) => p.kind === "say").at(-1)?.text === "plain words");

  await pickN(3);
  await markUp(page);
  await draw(page, [700, 420], [1000, 440]);
  await page.keyboard.type("this one");
  await page.waitForTimeout(300);
  await page.locator(P + "[data-void-send='say']").click();
  await page.waitForTimeout(1500);
  const mk = posts.filter((p) => p.kind === "markup").at(-1);
  check("4. with marks, their Send carries the line too", /Iterations wanted: 3 attempts, from close to bold/.test(mk?.note ?? ""), JSON.stringify(mk?.note));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
