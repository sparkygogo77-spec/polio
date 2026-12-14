#!/usr/bin/env node
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026): the C-Panel's line and removed parts, with a real keyboard.
 *
 *   PW_DEV=3814 node --import file:///<Pleo>/shared/pw-args.mjs tests/marknotes-panel.mjs http://localhost:3814
 *
 *  1. "longer than the 3 lines it fits": a line past its box stands whole in the notes above while it is typed, no letter lost;
 *  2. "doesnt come up as being removed on the actual thing": with Mark up shut the cross is on the part, and goes where it goes.
 *
 * Covers: src/features/agents/panel/MessageVoid.tsx, src/features/agents/coordpanel/NoteStack.tsx, src/features/markup/RemovedMarks.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(skipped: no Builder URL)"); process.exit(0); }
const { browser, page } = await openPanel(BASE, null, { kept: false });
try {
  const line = page.locator("[data-agents-left] [data-terminal-line]");
  await line.focus(); await page.mouse.move(1000, 300);
  await page.keyboard.type("a short one");
  await page.waitForTimeout(900);
  check("1. a short line opens no notes", (await page.locator("[data-note-stack]").count()) === 0);
  const long = " and then it goes on for much longer than the three lines that fit, so the words I typed first slide out of the top of the box and I can no longer read what I said at the start, which is why the whole of it should stand with my notes above while I am still typing the end of it and not only after I have sent it away, every single word of it, down to the very last one";
  await page.keyboard.type(long);
  await page.waitForTimeout(1800);
  const up = await page.locator("[data-note-stack]").innerText({ timeout: 5000 }).catch(() => "");
  const flat = up.replace(/\s+/g, " ");
  check("1b. past its box it stands whole in the notes above", flat.includes("a short one and then") && flat.includes("down to the very last one"), flat.slice(0, 120));
  check("1c. no letter is lost on the way", (await line.inputValue()) === "a short one" + long);

  await line.fill("");
  await page.waitForTimeout(3000);
  const rest = () => page.evaluate(() => ({ lift: document.querySelector("[data-agents-left] [data-manager-column-body]")?.style.transform, stack: document.querySelectorAll("[data-note-stack]").length }));
  const quiet = await rest();
  check("1d. the line emptied, the notes go and the chats are back in their place", !quiet.lift && !quiet.stack, JSON.stringify(quiet));
  await page.evaluate(() => document.querySelector("[data-markup-button]").click()); // its key may stand in a fold
  await page.locator("[data-markup-layer]").waitFor();
  await page.waitForTimeout(1500);
  await page.locator("[data-markup-layer]").getByRole("button", { name: /Move/ }).first().click().catch(() => page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.offsetParent && b.textContent.trim().endsWith("Move"))?.click()));
  await page.waitForTimeout(500);
  /* a card on Home, the Builder's own part, as J marks them */
  const card = page.getByText("Documents", { exact: true }).first();
  const at = await card.boundingBox();
  await page.mouse.move(at.x + 20, at.y + 4, { steps: 3 }); await page.mouse.move(at.x + 26, at.y + 6, { steps: 4 });
  await page.mouse.down(); await page.mouse.up();
  await page.locator("[data-markup-remove]").first().waitFor();
  await page.locator("[data-markup-remove]").first().click();
  await page.locator("[data-markup-removed]").first().waitFor({ state: "attached" });
  await page.waitForTimeout(500);
  const cross = () => page.evaluate(() => { const e = document.querySelector("[data-markup-removed]"), b = e?.getBoundingClientRect(); return b && b.width ? [b.left, b.top, b.width, b.height].map(Math.round) : null; });
  const open = await cross();
  await page.evaluate(() => document.querySelector("[data-markup-button]").click()); // shut
  await page.waitForTimeout(1500);
  const there = await cross(), word = await card.boundingBox();
  const holds = (c, w) => !!c && !!w && c[0] <= w.x + 2 && c[1] <= w.y + 2 && c[0] + c[2] >= w.x + 20 && c[1] + c[3] >= w.y + 8;
  check("2. Mark up shut: the cross is still on the part itself", !(await page.locator("[data-markup-layer]").count()) && holds(there, word), JSON.stringify([open, there, word]));
  await card.evaluate((e) => { let p = e; for (let k = 0; k < 8 && p.parentElement; k++) p = p.parentElement; p.style.translate = "60px 35px"; });
  await page.waitForTimeout(600);
  const moved = await cross();
  check("2b. the part moves: the cross goes with it", !!moved && moved[0] - there[0] === 60 && moved[1] - there[1] === 35, JSON.stringify(moved));
} finally { if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT }); await browser.close(); }
done();
