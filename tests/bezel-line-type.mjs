#!/usr/bin/env node
/**
 * 🪟 BEZEL part 3: THE PANEL'S BOTTOM LINE IS THE MESSAGE BOX, AND A CLICK ON IT ALWAYS TYPES (J's Builder note, 23 Nov
 * 2026: "this textbox im currently texting from should actually be the bottom terminal line" and "clicking on it should
 * start the blinking cursor to indicate typing"; brief Pleo/handovers/open/bezel-brief.md, Part 3 items 9 and 10).
 *
 *   1. shut, a click on the line focuses it at once (the caret is there) and the messages stay shut;
 *   2. what is typed lands in it; it grows upward with more lines and keeps taking keys, the line's foot unmoved;
 *   3. there is one typing box in the panel, open or shut;
 *   4. open, the same line still types; Esc in it shuts the messages, the words kept;
 *   5. Ctrl+Enter from the shut line sends.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-line-type.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/agents/panel/MessageVoid.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, rectOf, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
try {
  const LINE = P + "[data-terminal-line]", ROW = P + "[data-terminal-row]";
  const foot0 = (await rectOf(ROW)).b;
  await page.locator(LINE).click();
  const st = await page.evaluate((sel) => { const el = document.querySelector(sel); return { focused: document.activeElement === el, tag: el.tagName, typing: el.matches("[data-void-text-input]") }; }, LINE);
  check("1. a click on the line focuses it at once, as a typing box", st.focused && st.tag === "TEXTAREA" && st.typing, JSON.stringify(st));
  check("1. the messages stay shut", (await page.locator(P + "[data-panel-slot=void]").getAttribute("data-terminal")) === "shut");

  await page.keyboard.type("first line");
  const h0 = (await rectOf(LINE)).h;
  for (let i = 0; i < 3; i++) { await page.keyboard.press("Shift+Enter"); await page.keyboard.type(`more ${i}`); }
  await page.waitForTimeout(200);
  const r1 = await rectOf(LINE), v1 = await page.locator(LINE).inputValue();
  await shoot("line-1-grown");
  check("2. the words land in the line", v1.startsWith("first line") && v1.includes("more 2"), JSON.stringify(v1));
  check("2. it grew upward and still has the caret", r1.h > h0 + 20 && (await page.evaluate((s) => document.activeElement === document.querySelector(s), LINE)), `${h0} → ${r1.h}`);
  check("2. the line's foot did not move", Math.abs((await rectOf(ROW)).b - foot0) < 0.6, `${foot0} → ${(await rectOf(ROW)).b}`);
  await page.keyboard.type(" still typing");
  check("2. grown, it keeps taking keys", (await page.locator(LINE).inputValue()).endsWith("still typing"));
  check("3. one typing box in the panel", (await page.locator(P + "textarea").count()) === 1);

  await page.locator(P + "[data-terminal-toggle]").click();
  await page.waitForTimeout(500);
  check("3. open, still the one typing box, at the foot", (await page.locator(P + "textarea").count()) === 1 && Math.abs((await rectOf(ROW)).b - foot0) < 0.6);
  await page.locator(LINE).click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("!");
  check("4. open, the same line types", (await page.locator(LINE).inputValue()).endsWith("still typing!"));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("4. Esc shuts the messages, the words kept", (await page.locator(P + "[data-panel-slot=void]").getAttribute("data-terminal")) === "shut" && (await page.locator(LINE).inputValue()).endsWith("still typing!"));

  await page.locator(LINE).fill("send me");
  await page.locator(LINE).press("Control+Enter");
  await page.waitForTimeout(1200);
  check("5. Ctrl+Enter from the shut line sends", posts.some((p) => p.kind === "say" && p.text === "send me") && (await page.locator(LINE).inputValue()) === "");
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
