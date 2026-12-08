#!/usr/bin/env node
/**
 * 🪟 BEZEL part 3: EVERY EDIT WAITING FOLDS INTO ONE "+N" KEY AT THE LINE'S LEFT; POINTED AT OR PRESSED, THEY STACK UP
 * FROM THE LINE (J's Builder note, 23 Nov 2026: "compress all the edit boxes into the singular +x button that on hover or
 * press should show/access each edit stacked vertically"; brief Pleo/handovers/open/bezel-brief.md, Part 3 item 11).
 *
 *   1. +N counts the edits waiting, at the left of the line; no edit chips or boxes anywhere else in the panel;
 *   2. pointed at, the edits stack vertically above the line (number, kind, words, ×), the line's foot unmoved;
 *      pointer away, the stack goes;
 *   3. pressed, the stack stays; × drops one and +N counts down;
 *   4. a key typed while marking still lands on the newest mark's line in the stack.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-line-edits.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/markup/NotePrompt.tsx, src/features/markup/store.ts, src/features/agents/coordpanel/LineQueue.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, draw, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null);
const P = "[data-agents-left] ";
try {
  const ROW = P + "[data-terminal-row]", KEY = P + "[data-line-edits]", STACK = P + "[data-edit-stack]";
  const key = await rectOf(KEY), line = await rectOf(P + "[data-terminal-line]"), foot0 = (await rectOf(ROW)).b;
  check("1. +N says the two edits waiting, at the line's left", (await page.locator(KEY).textContent()) === "+2" && key.x < line.x, `${key?.x} / ${line?.x}`);
  /* 🌈 NOTELINES (J, 7 Dec): the stack opens only on a press now, and floats (kept, hidden) while shut. */
  const seen = () => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => getComputedStyle(e).visibility === "visible" && e.getBoundingClientRect().height > 0), STACK);
  check("1. no edit chips or boxes elsewhere", (await page.locator(P + "[data-line-chip][data-mark-symbol]").count()) === 0 && !(await seen()));

  await page.locator(KEY).hover();
  await page.waitForTimeout(400);
  check("2. pointed at, nothing opens (NOTELINES)", !(await seen()));
  await page.locator(KEY).click();
  await page.waitForTimeout(250);
  const rows = await page.evaluate((s) => [...document.querySelectorAll(`${s} [data-note-line]`)].map((li) => { const r = li.getBoundingClientRect(); return { n: li.getAttribute("data-note-line"), y: r.y, kind: li.querySelector("[data-note-tag]")?.getAttribute("data-note-kind"), words: !!li.querySelector("[data-note-input]"), x: !!li.querySelector("[data-note-remove]") }; }), STACK);
  const stack = await rectOf(STACK);
  await shoot("edits-1-stack");
  check("2. pressed, the edits stack vertically", rows.length === 2 && rows[1].y > rows[0].y && rows.every((r) => r.words && r.x && ["stroke", "area"].includes(r.kind ?? "")), JSON.stringify(rows));
  check("2. the stack sits above the line, the line's foot unmoved", !!stack && stack.b <= (await rectOf(ROW)).y + 0.6 && Math.abs((await rectOf(ROW)).b - foot0) < 0.6);
  await page.mouse.move(900, 200);
  await page.waitForTimeout(600);
  check("3. pressed, the stack stays with the pointer away", await seen());
  await page.locator(P + "[data-note-remove='1']").click();
  await page.waitForTimeout(200);
  check("3. × drops one; +N counts down", (await page.locator(`${STACK} [data-note-line]`).count()) === 1 && (await page.locator(KEY).textContent()) === "+1");
  await page.locator(KEY).click();

  await markUp(page);
  await draw(page, [700, 420], [1000, 440]);
  await page.keyboard.type("hello");
  await page.waitForTimeout(400);
  check("4. typed while marking, it lands on the newest mark's line in the stack", (await page.locator(`${STACK} [data-note-input='2']`).inputValue().catch(() => "")) === "hello");
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
