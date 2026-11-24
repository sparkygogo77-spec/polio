#!/usr/bin/env node
/**
 * 🪟 BEZEL: THE COORDINATOR PANEL'S BOTTOM LINE NEVER MOVES; THE BLACK GROWS UP ABOVE IT WITH ONE THIN EDGE
 * (J, 23 Nov 2026; brief Pleo/handovers/open/bezel-brief.md).
 *
 *   1. pressing +N on the line (part 3: the edits stack up from the line) leaves the line where it was;
 *   2. opening the terminal leaves the line at the very same bottom, before, during and after the slide, while the
 *      box's top edge moves up (the messages open above the line);
 *   3. the edge is 1 to 2 px, and the open box has no fire in it: one black from its top to the line.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-grow.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/agents/AgentsManager.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/agents/coordpanel/LineQueue.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null);
try {
  const ROW = "[data-agents-left] [data-terminal-row]", SLOT = "[data-agents-left] [data-panel-slot=void]";
  const before = await rectOf(ROW), slot0 = await rectOf(SLOT);
  check("the line is there, shut", !!before && !!slot0, JSON.stringify(before));
  await shoot("grow-1-shut");

  await page.locator("[data-agents-left] [data-line-edits]").click();
  await page.locator("[data-agents-left] [data-edit-stack]").waitFor();
  const afterChip = await rectOf(ROW);
  check("1. a +N press leaves the line where it was", Math.abs(afterChip.b - before.b) < 0.6, `${before.b} → ${afterChip.b}`);
  await page.locator("[data-agents-left] [data-line-edits]").click();
  await page.mouse.move(700, 300);
  await page.waitForTimeout(400);

  await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await page.waitForTimeout(120);
  const mid = await rectOf(ROW), slotMid = await rectOf(SLOT);
  await page.waitForTimeout(900);
  const open = await rectOf(ROW), slot1 = await rectOf(SLOT);
  await shoot("grow-2-open");
  check("2. mid-slide, the line has not moved", Math.abs(mid.b - before.b) < 0.6, `${before.b} → ${mid.b}`);
  check("2. open, the line sits at the same bottom", Math.abs(open.b - before.b) < 0.6, `${before.b} → ${open.b}`);
  check("2. the line is the slot's last thing, at its foot", Math.abs(open.b - slot1.b) < 0.6, `line ${open.b}, slot ${slot1.b}`);
  check("2. the box's top edge moved up", slot1.y < slot0.y - 150 && slotMid.y < slot0.y && slotMid.y >= slot1.y - 0.5, `${slot0.y} → ${slotMid.y} → ${slot1.y}`);
  const look = await page.evaluate((sel) => {
    const s = document.querySelector(sel), cs = getComputedStyle(s), v = s.querySelector("[data-message-void]");
    const list = v.querySelector("[data-void-lines]").getBoundingClientRect(), row = s.querySelector("[data-terminal-row]").getBoundingClientRect();
    return { edge: parseFloat(cs.borderTopWidth), side: parseFloat(cs.borderLeftWidth), bg: cs.backgroundColor, fire: s.querySelectorAll("[data-void-fade], .molten:not([data-void-send])").length, voidBg: getComputedStyle(v).backgroundColor, aboveRow: list.bottom <= row.top + 0.6, listTop: list.top - s.getBoundingClientRect().top };
  }, SLOT);
  check("3. the edge is 1 to 2 px, top only", look.edge >= 1 && look.edge <= 2 && look.side === 0, JSON.stringify(look));
  check("3. one black, no fire in the box", look.bg === "rgb(0, 0, 0)" && look.voidBg === "rgb(0, 0, 0)" && look.fire === 0, JSON.stringify(look));
  check("3. the messages open above the line, words from the top", look.aboveRow && look.listTop < 20, JSON.stringify(look));

  await page.locator("[data-agents-left] [data-terminal-toggle]").click();
  await page.waitForTimeout(900);
  const shut = await rectOf(ROW);
  check("shut again, the line is still where it was", Math.abs(shut.b - before.b) < 0.6, `${before.b} → ${shut.b}`);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
