#!/usr/bin/env node
/**
 * 🪟 BEZEL part 4, items 13 and 14 (J, 23 Nov 2026, his Builder mark-up; brief Pleo/handovers/open/bezel-brief.md).
 *
 *   13. with the coordinator panel open, Mark up shows no floating note box (no second text box): notes go to the panel;
 *   14. a queued edit's line in the panel has no "(area)" word and no quoted words after the note; its number is a larger
 *       coloured number on no ground: red for a drawing, blue for a move or an edit, green for the rest;
 *   14. the mark-up layer reaches the panel above its bottom line: a press there lands on the layer, not the panel.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/bezel-tidy.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/markup/MarkupLayer.tsx, src/features/markup/NotePrompt.tsx
 */
import { checker, draw, markUp, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  await markUp(page);
  await draw(page, [700, 420], [1000, 440]);
  await page.keyboard.type("make this bigger");
  await page.waitForTimeout(400);
  await shoot("tidy-1");

  const line = await page.evaluate(() => {
    const li = document.querySelector("[data-agents-left] [data-note-line='1']");
    if (!li) return null;
    const tag = li.querySelector("[data-note-tag]"), cs = tag ? getComputedStyle(tag) : null;
    return { text: li.textContent ?? "", words: !!li.querySelector("[data-note-words]"), bg: cs?.backgroundColor, color: cs?.color, size: cs ? parseFloat(cs.fontSize) : 0 };
  });
  check("14. no '(line)' or '(area)' word on the edit's line", !!line && !/\((line|area|arrow|stroke|circle|box)\)/.test(line.text), JSON.stringify(line));
  check("14. no quoted words after the note", !!line && !line.words, JSON.stringify(line));
  check("14. the number is larger, on no ground", !!line && line.size >= 14 && (line.bg === "rgba(0, 0, 0, 0)" || line.bg === "transparent"), JSON.stringify(line));
  check("14. a drawing's number is red", !!line && /rgb\(255, 77, 109\)/.test(line.color ?? ""), line?.color);

  /* The layer reaches the panel's body above its bottom line. */
  const hit = await page.evaluate(() => {
    const panel = document.querySelector("[data-agents-left]")?.getBoundingClientRect();
    const row = document.querySelector("[data-agents-left] [data-void-type]")?.getBoundingClientRect();
    if (!panel || !row) return null;
    const x = panel.left + panel.width / 2, y = Math.max(panel.top + 40, row.top - 120);
    const el = document.elementFromPoint(x, y);
    return { layer: !!el?.closest("[data-markup-layer]"), what: el ? `${el.tagName} ${[...el.attributes].map((a) => a.name).join(" ")}`.slice(0, 120) : "", x, y };
  });
  check("14. a press on the panel above its line lands on the mark-up layer", !!hit?.layer, JSON.stringify(hit));
  /* The row floats when the shelf's dock is out of sight (covered, or the page zoomed): hide the dock to get there. */
  await page.addStyleTag({ content: "[data-markup-dock]{display:none!important}" });
  await page.waitForTimeout(600);
  const floating = await page.evaluate(() => ({ bar: document.querySelector("[data-markup-bar]")?.getAttribute("data-markup-bar"), notes: [...document.querySelectorAll("[data-markup-note]")].filter((e) => e.getBoundingClientRect().width > 0).length, list: document.querySelectorAll("[data-markup-ui='floating'] [data-markup-list]").length }));
  await shoot("tidy-0-floating");
  check("13. the row floats here (the shelf's dock is out of sight)", floating.bar === "floating", JSON.stringify(floating));
  check("13. no floating note box or edit list while the coordinator panel is open", floating.notes === 0 && floating.list === 0, JSON.stringify(floating));
  const lineHit = await page.evaluate(() => { const t = document.querySelector("[data-agents-left] [data-terminal-line]")?.getBoundingClientRect(); if (!t) return null; const el = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2); return { line: !!el?.closest("[data-terminal-line]"), layer: !!el?.closest("[data-markup-layer]") }; });
  check("13. with the row floating, the panel's line still takes a press", !!lineHit?.line && !lineHit.layer, JSON.stringify(lineHit));
  check("13. the note went to the panel's line", (await page.locator("[data-agents-left] [data-note-input='1']").inputValue().catch(() => "")) === "make this bigger");

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
