#!/usr/bin/env node
/**
 * 🪟 BEZEL part 2: A MARK'S NOTE IS TYPED IN THE COORDINATOR'S BOTTOM BOX, NOT IN A FLOATING CARD (J, 23 Nov 2026:
 * "These notes chats should all be managed and typed within the console terminal so i can see my full prompt being
 * typed up"; brief Pleo/handovers/open/bezel-brief.md, Part 2 item 6).
 *
 *   1. drawing a mark and typing puts the words in the bottom box, as "1 (line): <words>", the number a coloured tag;
 *   2. no note box opens on the board, and the number badge on the board stays;
 *   3. a second mark is line 2 under it; Enter on line 1 goes to line 2; Send carries both notes.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-notes-terminal.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/markup/NotePrompt.tsx, src/features/markup/MarkupLayer.tsx, src/features/markup/store.ts, src/features/agents/panel/MessageVoid.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, draw, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  await markUp(page);
  await draw(page, [700, 420], [1000, 440]);
  await page.keyboard.type("make this bigger");
  await page.waitForTimeout(400);
  const line1 = await page.evaluate(() => {
    const li = document.querySelector("[data-note-line='1']");
    if (!li) return null;
    const i = li.querySelector("[data-note-input]"), tag = li.querySelector("[data-note-tag]");
    return { kind: tag?.getAttribute("data-note-kind"), tag: tag?.textContent, tagColour: getComputedStyle(tag).color, value: i.value, focused: document.activeElement === i, inBox: !!li.closest("[data-agents-left] [data-void-input]") };
  });
  await shoot("notes-1-typed");
  check("1. the words land in the bottom box, on mark 1's line", !!line1?.inBox && line1.value === "make this bigger" && line1.focused, JSON.stringify(line1));
  /* 🪟 BEZEL item 14: the "(line)" word went; the number alone, coloured by kind. */
  check("1. the line starts with mark 1's coloured number", line1?.tag === "1" && line1.kind === "stroke" && line1.tagColour !== "rgb(255, 255, 255)", JSON.stringify(line1));
  check("2. no note box on the board", (await page.locator("[data-markup-edit-note]").count()) === 0 && !(await page.locator("[data-markup-card]").first().isVisible().catch(() => false)));
  check("2. the board's number badge stays", await page.locator("[data-markup-tag='1']").isVisible());

  await page.locator("[data-note-input='1']").blur();
  await draw(page, [700, 560], [1000, 580]);
  await page.keyboard.type("and move it left");
  await page.waitForTimeout(300);
  const two = await page.locator("[data-note-input='2']").inputValue();
  check("3. a second mark is line 2", two === "and move it left", two);
  await page.locator("[data-note-input='1']").focus();
  await page.keyboard.press("Enter");
  check("3. Enter on line 1 goes to line 2", await page.evaluate(() => document.activeElement?.getAttribute("data-note-input") === "2"));
  await shoot("notes-2-two");

  /* Part 3: shut, the panel is its line alone; Send shows with the messages open. */
  await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await page.waitForTimeout(500);
  await page.locator("[data-agents-left] [data-void-send='say']").click();
  await page.waitForTimeout(1500);
  const mark = posts.find((p) => p.kind === "markup");
  const notes = (mark?.edits ?? []).map((e) => e.note);
  check("3. Send carries both notes", notes[0] === "make this bigger" && notes[1] === "and move it left", JSON.stringify(notes));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
