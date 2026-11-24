#!/usr/bin/env node
/**
 * 🗂️ HEADER (J, 23 Nov 2026: "in the C25 panel of this coordinator every folder that is there should be clickable and
 * directly in my space to the right"; brief Pleo/handovers/open/header-brief.md).
 *
 * Every build folder in the docked C-number head opens, right of the panel, a view with its title on top: the chats
 * working on that build and what they made. One at a time; × or Escape brings the board back.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/header-folders.mjs http://localhost:3164 [shots-dir]
 *
 * Covers: src/features/agents/inbox/HeadButtons.tsx, src/features/agents/inbox/store.ts, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync } from "node:fs";
import { boxOf, checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3164").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE);

const folders = await page.evaluate(() => [...document.querySelectorAll("[data-head-folder]")].map((b) => ({ area: b.getAttribute("data-head-folder"), tag: b.tagName })));
check("the head has a folder for each build: Builder and Blender, each a button", folders.map((f) => f.area).join() === "Builder,Blender" && folders.every((f) => f.tag === "BUTTON"), JSON.stringify(folders));
const want = { Builder: { chat: "SHELF", made: 2 }, Blender: { chat: "LAMP", made: 0 } };
for (const f of folders) {
  await page.locator(`[data-head-folder="${f.area}"]`).click();
  await page.waitForSelector(`[data-right-space="folder:${f.area}"]`, { timeout: 10_000 }).catch(() => {});
  const panel = await boxOf(page, "[data-agents-left]"), space = await boxOf(page, "[data-right-space-stage]");
  const v = await page.evaluate(() => ({ title: document.querySelector("[data-right-space-title]")?.textContent ?? "", chats: [...document.querySelectorAll("[data-folder-chat]")].map((c) => c.textContent ?? ""), made: document.querySelectorAll("[data-folder-made]").length, close: !!document.querySelector("[data-right-space-close]"), count: document.querySelectorAll("[data-right-space]").length }));
  check(`${f.area} opens to the right of the panel with its title and a close`, !!space && !!panel && space.x >= panel.right - 2 && v.title === `${f.area} folder` && v.close && v.count === 1, JSON.stringify({ v, space }));
  check(`…holding the chat working on it and what it made`, v.chats.length === 1 && v.chats[0].includes(want[f.area]?.chat ?? "?") && v.made === want[f.area]?.made, JSON.stringify(v));
  if (process.argv[3]) await page.screenshot({ path: `${process.argv[3]}/folder-${f.area}.png` }).catch(() => {});
}
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
check("Escape closes it and the board comes back", (await page.locator("[data-right-space]").count()) === 0 && (await page.evaluate(() => getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility)) === "visible");
await page.locator('[data-head-folder="Builder"]').click();
await page.locator('[data-head-folder="Builder"]').click();
await page.waitForTimeout(300);
check("a second press on the same folder closes it", (await page.locator("[data-right-space]").count()) === 0);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
