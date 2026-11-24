#!/usr/bin/env node
/**
 * 🗂️ HEADER (J, 23 Nov 2026: "remove these boxes/section and move the question and guides as a single button into the
 * above C25 coordinator with pictures as well"; brief Pleo/handovers/open/header-brief.md).
 *
 *   1. the four inbox rows (Since, Questions, Guides, Pictures) are gone from the docked panel;
 *   2. the C-number head has Questions & guides (the open-question count) and Pictures (its count);
 *   3. Questions & guides opens, right of the panel over the board, one view with tabs Since, Questions, Guides;
 *   4. Pictures opens there too, grouped by the chat that sent them; one view at a time;
 *   5. Escape and × close it and the board comes back.
 *
 *   npx next dev --webpack -p 3164
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/header-buttons.mjs http://localhost:3164 [shots-dir]
 *
 * Covers: src/features/agents/inbox/HeadButtons.tsx, src/features/agents/inbox/InboxShelf.tsx, src/features/agents/inbox/store.ts, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync } from "node:fs";
import { boxOf, checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3164").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const { page, errors, close } = await open(BASE);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }).catch(() => {}); };

check("the docked panel is up", (await page.locator("[data-agents-docked]").count()) > 0);
check("1. no inbox shelf rows in the pane", (await page.locator("[data-inbox-shelf], [data-inbox-jump]").count()) === 0);
const counts = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-head-open]")].map((b) => [b.getAttribute("data-head-open"), b.getAttribute("data-count")])));
check("2. the head has Questions & guides and Pictures, each with its count", counts.questions === "3" && counts.pictures === "2", JSON.stringify(counts));
const head = await boxOf(page, "[data-manager-head]"), qBtn = await boxOf(page, '[data-head-open="questions"]');
check("…inside the C-number head", !!head && !!qBtn && qBtn.y >= head.y && qBtn.y + qBtn.h <= head.y + head.h, JSON.stringify({ head, qBtn }));
check("nothing opens on its own", (await page.locator("[data-right-space]").count()) === 0);
await shot("1-head");

await page.locator('[data-head-open="questions"]').click();
await page.waitForSelector('[data-right-space="questions"]', { timeout: 10_000 }).catch(() => {});
const panel = await boxOf(page, "[data-agents-left]"), space = await boxOf(page, "[data-right-space-stage]");
check("3. Questions & guides opens to the right of the panel", !!panel && !!space && space.x >= panel.right - 2 && space.w > 300, JSON.stringify({ panel, space }));
const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-inbox-tab]")].map((t) => t.getAttribute("data-inbox-tab")).join());
check("…one list with tabs Since, Questions, Guides", tabs === "since,questions,guides", tabs);
check("…showing every open question", (await page.locator("[data-right-space] [data-inbox-question]").count()) === 3);
check("…while the chats stay in the panel", await page.locator("[data-manager-column-body]").first().isVisible());
await page.locator('[data-inbox-tab="guides"]').click();
await page.waitForSelector("[data-right-space] [data-inbox-guide]", { timeout: 10_000 }).catch(() => {});
check("the Guides tab opens the newest guide whole", (await page.locator("[data-right-space] [data-inbox-guide]").getAttribute("data-inbox-guide").catch(() => null)) === "Laptop sync");
await shot("2-guides");

await page.keyboard.press("Escape");
await page.waitForTimeout(300);
check("5. Escape closes it and the board comes back", (await page.locator("[data-right-space]").count()) === 0 && (await page.evaluate(() => getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility)) === "visible");

await page.locator('[data-head-open="pictures"]').click();
await page.waitForSelector('[data-right-space="pictures"]', { timeout: 10_000 }).catch(() => {});
const groups = await page.evaluate(() => [...document.querySelectorAll("[data-inbox-picture-group]")].map((g) => `${g.getAttribute("data-inbox-picture-group")}:${g.querySelectorAll("[data-inbox-picture]").length}`));
check("4. Pictures opens on the right, grouped by the chat that sent them", groups.length === 2 && groups.some((g) => /SHELF:1$/.test(g)), groups.join(" | "));
await shot("3-pictures");
await page.locator('[data-head-open="questions"]').click();
await page.waitForTimeout(300);
check("…one view at a time: Questions & guides replaces Pictures", (await page.locator("[data-right-space]").count()) === 1 && (await page.locator('[data-right-space="questions"]').count()) === 1);
await page.locator("[data-right-space-close]").click();
await page.waitForTimeout(300);
check("× closes it", (await page.locator("[data-right-space]").count()) === 0);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await close();
process.exit(done());
