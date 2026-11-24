#!/usr/bin/env node
/**
 * 🪟 BEZEL: THE PENCILS ON THE COORDINATOR'S LINE ARE IN COLOUR AND PRESS IN AND OUT (J, 23 Nov 2026: "make the pencil
 * buttons colored properly and a tactile press in and out on let go"; brief Pleo/handovers/open/bezel-brief.md).
 *
 *   1. the drawn-line pencil and the shape pencil each have their own colour, neither white; + and the chevron are lit too;
 *   2. pointer down sinks a pencil (about 0.94, an inset shadow); let go, it springs back out, quickly;
 *   3. Space held on a focused pencil does the same; released, it is back;
 *   4. reduced motion: no scale, the colour changes instead.
 *
 *   npx next dev --webpack -p 3162
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/bezel-press.mjs http://localhost:3162 [shots-dir]
 *
 * Covers: src/features/agents/coordpanel/LineQueue.tsx, src/features/agents/panel/PanePolish.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3162").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null);
const look = (sel) => page.evaluate((s) => { const e = document.querySelector(s), cs = getComputedStyle(e); const m = new DOMMatrix(cs.transform === "none" ? undefined : cs.transform); return { scale: m.a, shadow: cs.boxShadow, color: cs.color, bg: cs.backgroundColor, filter: cs.filter, down: e.hasAttribute("data-down") }; }, sel);
try {
  /* Part 3: the line's edits are one +N key; the chevron stands in for the second key. */
  const LINE = "[data-agents-left] [data-line-edits]", SHAPE = "[data-agents-left] [data-terminal-toggle]";
  const line = await look(LINE), shape = await look(SHAPE), plus = await look("[data-agents-left] [data-terminal-new-coord]"), chev = await look("[data-agents-left] [data-terminal-toggle]");
  const white = (c) => /rgb\((24[0-9]|25[0-5]), (2[34][0-9]|25[0-5]), (2[4-5][0-9])\)/.test(c);
  check("1. +N is in the ring's colour", !white(line.color), `${line.color} / ${shape.color}`);
  check("1. neither pencil is white, each sits on its own tint", !white(line.color) && !white(shape.color) && line.bg !== "rgba(0, 0, 0, 0)" && shape.bg !== "rgba(0, 0, 0, 0)", `${line.bg} / ${shape.bg}`);
  check("1. + and the chevron are lit in the ring's colour", !white(plus.color) && !white(chev.color) && plus.bg !== "rgba(0, 0, 0, 0)", `${plus.color} ${plus.bg} / ${chev.color}`);

  const box = await page.locator(LINE).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(160);
  const held = await look(LINE);
  await shoot("press-1-held");
  check("2. pointer down sinks the pencil", held.down && held.scale > 0.92 && held.scale < 0.96 && held.shadow.includes("inset"), JSON.stringify(held));
  await page.mouse.up();
  await page.waitForTimeout(60);
  const springing = await look(LINE);
  await page.waitForTimeout(160);
  const back = await look(LINE);
  check("2. let go, it springs back out within about 120 ms", !back.down && Math.abs(back.scale - 1) < 0.01 && !springing.down, `${springing.scale} → ${back.scale}`);
  await page.keyboard.press("Escape");

  await page.locator(SHAPE).focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(160);
  const kHeld = await look(SHAPE);
  await page.keyboard.up("Space");
  await page.waitForTimeout(220);
  const kBack = await look(SHAPE);
  check("3. Space held sinks it, released it is back", kHeld.down && kHeld.scale < 0.96 && !kBack.down && Math.abs(kBack.scale - 1) < 0.002, `${kHeld.scale} → ${kBack.scale}`);
  await page.keyboard.press("Escape");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(160);
  const calm = await look(LINE);
  await page.mouse.up();
  check("4. reduced motion: no scale, the colour changes", calm.down && Math.abs(calm.scale - 1) < 0.002 && calm.filter.includes("brightness"), JSON.stringify(calm));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
