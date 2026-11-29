#!/usr/bin/env node
/**
 * 🎨 CHATLOOK item 2, the second place (J, 29 Nov 2026: "flaw that needs to befixed in multiple places"): a loop drawn
 * in Mark up over the coordinator panel's chat view names what J sees there (the messages), never the chat panes that
 * lie hidden under them. Same rule as the crosshair pick (`studio/interface/pick/covered.ts`).
 *
 *   npx next dev --webpack -p 3275
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chatlook-markup.mjs http://localhost:3275
 *
 * Covers: src/features/markup/register.ts, src/features/studio/interface/pick/covered.ts
 */
import { openPanel, checker, markUp } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3275").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, rectOf } = await openPanel(BASE, null, { kept: false });

await page.locator("[data-agents-left] [data-terminal-toggle]").first().click();
await page.waitForTimeout(800);
check("the chat view is open", (await page.locator('[data-agents-left] [data-terminal="open"]').count()) === 1);
const s = await rectOf("[data-agents-left] [data-docked-stage]");
await markUp(page);

/* A closed loop round the upper middle of the messages (where, under them, the first chat panes lie). */
const cx = s.x + s.w / 2, cy = s.y + 170, rx = s.w * 0.42, ry = 150;
const pts = Array.from({ length: 41 }, (_, i) => [cx + rx * Math.cos((i / 40) * 2 * Math.PI), cy + ry * Math.sin((i / 40) * 2 * Math.PI)]);
await page.mouse.move(pts[0][0], pts[0][1]); await page.mouse.down();
for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y);
await page.mouse.up();
await page.waitForTimeout(800);

const named = await page.evaluate(() => {
  const all = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/markup/i.test(k)) all.push([k, localStorage.getItem(k)]); }
  return all.map(([k, v]) => `${k}=${v}`).join("\n");
});
const loopEls = /"how":"circled"/.test(named);
const fromUnder = (named.match(/"(attr|name|hook)":"[^"]*(manager-pane|manager-column-body|Manager pane|Manager column body)[^"]*"/g) ?? []);
check("the loop was kept as a circle with what it holds", loopEls, named.slice(0, 200));
check("the loop names nothing from under the messages", loopEls && fromUnder.length === 0, fromUnder.slice(0, 3).join(" | "));
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
done();
