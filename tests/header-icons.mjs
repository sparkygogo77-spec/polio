#!/usr/bin/env node
/**
 * 🗂️ HEADER Part 3 (J's Builder note, 23 Nov 2026, edits 2 to 7: "delete the pane these buttons all came from after
 * moving these up and deleting the 4 rounds button, make them all icons now only").
 *
 *   1. Words, Private, Made, Float and the chats-at-once slider are in the C-number head, icons only, named on hover;
 *   2. Words and Private show when they are on;
 *   3. no Rounds button and no "Coordinator tabs" row;
 *   4. Pictures still opens a round: its line opens the round's swap view (Choose, Tweak), as Rounds did.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/header-icons.mjs http://localhost:3164 [shots-dir]
 *
 * Covers: src/features/agents/AgentsManager.tsx, src/features/agents/inbox/HeadButtons.tsx
 */
import { mkdirSync } from "node:fs";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3164").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE, { round: true });

const icons = await page.evaluate(() => {
  const head = document.querySelector("[data-manager-head]");
  return ["words", "private", "made", "float"].map((k) => {
    const b = head?.querySelector(`[data-panel-icon="${k}"]`);
    return { k, inHead: !!b, name: b?.getAttribute("title") ?? "", label: b?.getAttribute("aria-label") ?? "", text: (b?.textContent ?? "").trim(), svg: !!b?.querySelector("svg") };
  });
});
check("1. Words, Private, Made and Float are in the C-number head", icons.every((i) => i.inHead), JSON.stringify(icons.map((i) => [i.k, i.inHead])));
check("…as icons only, each named on hover", icons.every((i) => i.svg && i.text === "" && i.name.length > 4 && i.label.length > 3), JSON.stringify(icons.map((i) => [i.k, i.text, i.name.slice(0, 20)])));
check("…and the chats-at-once slider is in the head too, still a slider", (await page.locator("[data-manager-head] [data-chat-room] input[type=range]").count()) === 1);
const lit = async (k) => page.locator(`[data-manager-head] [data-panel-icon="${k}"]`).evaluate((b) => ({ pressed: b.getAttribute("aria-pressed"), bg: getComputedStyle(b).backgroundColor }));
const w0 = await lit("words");
await page.locator('[data-manager-head] [data-panel-icon="words"]').click();
const w1 = await lit("words");
check("2. Words shows when it is on: pressed and lit, and back", w0.pressed !== w1.pressed && w0.bg !== w1.bg, JSON.stringify({ w0, w1 }));
await page.locator('[data-manager-head] [data-panel-icon="words"]').click();
const p0 = await lit("private");
await page.locator('[data-manager-head] [data-panel-icon="private"]').click();
const p1 = await lit("private");
check("…and so does Private", p0.pressed !== p1.pressed && p0.bg !== p1.bg, JSON.stringify({ p0, p1 }));
await page.locator('[data-manager-head] [data-panel-icon="private"]').click();
check("3. no Rounds button", (await page.locator('[data-manager-rounds], [data-panel-icon="rounds"]').count()) === 0);
check("…and no Coordinator tabs row", (await page.locator('[data-docked-bar], nav[aria-label="Coordinator tabs"]').count()) === 0);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/head-icons.png` }).catch(() => {});

await page.locator('[data-head-open="pictures"]').click();
await page.waitForSelector('[data-pictures-round="r1"]', { timeout: 10_000 }).catch(() => {});
check("4. Pictures lists the open round", (await page.locator('[data-right-space="pictures"] [data-pictures-round="r1"]').count()) === 1);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/pictures-rounds.png` }).catch(() => {});
await page.locator('[data-pictures-round="r1"]').click();
await page.waitForSelector("[data-board-stage]", { timeout: 10_000 }).catch(() => {});
check("…and its line opens the round in place of the board, as Rounds did", (await page.locator("[data-board-stage]").count()) === 1 && (await page.locator("[data-right-space]").count()) === 0);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
