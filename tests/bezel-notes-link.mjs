#!/usr/bin/env node
/**
 * 🪟 BEZEL part 2: `^` OR "next line" IN A NOTE LINKS IT TO THE NEXT MARK J DRAWS (J, 23 Nov 2026: "referring to the
 * next line im going to draw is sufficient for now"; brief Pleo/handovers/open/bezel-brief.md, Part 2 item 7).
 *
 *   1. a note with ^ and a mark drawn after it: the prompt shows "1 → 2";
 *   2. the board draws a thin dotted link between badges 1 and 2;
 *   3. "next line" in words does the same; a note without either links nothing;
 *   4. Send tells the coordinator: edit 1 carries next: 2 and its words say it goes with #2.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-notes-link.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/markup/edits.ts, src/features/markup/NotePrompt.tsx, src/features/markup/MarkupLayer.tsx
 */
import { checker, draw, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  await markUp(page);
  await draw(page, [700, 420], [1000, 440]);
  await page.keyboard.type("same colour as ^");
  await page.waitForTimeout(300);
  check("before the next mark, nothing is linked", (await page.locator("[data-note-link]").count()) === 0);
  await page.locator("[data-note-input='1']").blur();
  await draw(page, [700, 560], [1000, 580]);
  await page.waitForTimeout(300);
  /* 🪟 BEZEL item 14: the line's own number stands before it, so the link reads "→ 2". */
  check("1. the prompt shows 1 → 2", (await page.locator("[data-note-link='1→2']").textContent().catch(() => ""))?.replace(/\s/g, "") === "→2");
  check("2. a dotted link between badges 1 and 2 on the board", await page.evaluate(() => { const l = document.querySelector("[data-markup-link='1→2']"); return !!l && !!l.getAttribute("stroke-dasharray"); }));
  await shoot("link-1");

  await page.keyboard.type("see the next line");
  await page.waitForTimeout(300);
  await page.locator("[data-note-input='2']").blur();
  await draw(page, [700, 700], [1000, 720]);
  await page.waitForTimeout(300);
  check("3. 'next line' in words links 2 → 3", (await page.locator("[data-note-link='2→3']").count()) === 1);
  check("3. mark 3, with no ^, links nothing", (await page.locator("[data-note-line='3'][data-note-next]").count()) === 0);

  /* Part 3: shut, the panel is its line alone; Send shows with the messages open. */
  await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await page.waitForTimeout(500);
  await page.locator("[data-agents-left] [data-void-send='say']").click();
  await page.waitForTimeout(1500);
  const rows = posts.find((p) => p.kind === "markup")?.edits ?? [];
  check("4. Send carries the link", rows[0]?.next === 2 && /goes with #2/.test(rows[0]?.words ?? "") && rows[1]?.next === 3 && rows[2]?.next === undefined, JSON.stringify(rows.map((r) => [r.n, r.next, r.words])));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
