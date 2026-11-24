#!/usr/bin/env node
/**
 * 💍 RINGS (J, 23 Nov 2026: "make efficient the build because its seems to be using a significant amount of Cpu is
 * that the ring? optimize it if so especially if all my active ones are causing it"). The Orbit at the top of the
 * coordinator's panel:
 *
 *   1. with no chat at work it rests: over 10 s untouched it draws itself fewer than 15 times (it drew about 600);
 *   2. with a chat at work and the pointer elsewhere it drifts slowly: about 12 draws a second, never the screen's rate;
 *   3. with the pointer over it, it runs at the screen's rate again, and the planets still move.
 * Red on base: 1 and 2 (it drew on every frame, whatever the chats did).
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/rings-idle.mjs http://localhost:3158
 * Covers: src/features/agents/LanesBoard.tsx, src/features/agents/lanes.ts, src/features/agents/boardTune.ts
 */
import { checker, drawsOf, feedOf, openOrbit, row } from "./rings-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3158").replace(/\/$/, "");
const { check, done } = checker();
const QUIET = [row(31, "Needs you", "need", { code: "NEEDS", begun: 1 }), row(32, "Parked", "park", { code: "PARKED", begun: 2 }), row(33, "Finished", "done", { code: "FINISHED", begun: 3 })];
const BUSY = [row(41, "Working", "work", { code: "WORKING", begun: 1, note: "Builds." }), ...QUIET];

try {
  const L = await import("../src/features/agents/lanes.ts");
  const coords = (chats) => L.readFeed(feedOf(chats)).coordinators;
  check("pure: a board with no chat at work is at rest", L.boardBusy(coords(QUIET)) === false && L.boardBusy(coords(BUSY)) === true);
} catch (e) { check("pure: lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); }

/* 1: at rest */
{
  const { browser, page, errors, shown } = await openOrbit(BASE, feedOf(QUIET));
  try {
    check("the Orbit shows", shown);
    await page.mouse.move(1400, 1100);
    await page.waitForTimeout(1500);
    const a = await drawsOf(page);
    await page.waitForTimeout(10_000);
    const b = await drawsOf(page);
    check("1: at rest, fewer than 15 draws in 10 s untouched", a >= 0 && b - a < 15, `${b - a} draws`);
    check("1: the board says it is at rest", (await page.getAttribute("[data-manager-orbs] [data-orrery]", "data-orrery-idle")) === "1");
    check("1: the rings and their colours are all still there", (await page.locator("[data-manager-orbs] [data-orrery-ring]").count()) === QUIET.length);
    check("no page errors (at rest)", errors.length === 0, errors.join(" | "));
  } finally { await browser.close(); }
}

/* 2 and 3: a chat at work */
{
  const { browser, page, errors, shown } = await openOrbit(BASE, feedOf(BUSY));
  try {
    check("the Orbit shows (a chat at work)", shown);
    await page.mouse.move(1400, 1100);
    await page.waitForTimeout(1500);
    const a = await drawsOf(page);
    const p0 = await page.getAttribute("[data-manager-orbs] [data-orrery-planet]", "transform");
    await page.waitForTimeout(5000);
    const b = await drawsOf(page);
    const p1 = await page.getAttribute("[data-manager-orbs] [data-orrery-planet]", "transform");
    /* A dev server draws everything twice (React strict mode), so the ceiling is twice 12 a second, and 3 compares rates. */
    const slow = (b - a) / 5;
    check("2: pointer elsewhere, a slow drift: 4 to 26 draws a second", slow >= 4 && slow <= 26, `${slow.toFixed(1)} a second`);
    check("2: the planets still move", !!p0 && p0 !== p1, `${p0} → ${p1}`);
    const box = await page.locator("[data-manager-orbs] [data-orrery]").boundingBox();
    await page.mouse.move(box.x + 8, box.y + box.height - 8);
    await page.waitForTimeout(300);
    const c = await drawsOf(page);
    await page.waitForTimeout(3000);
    const d = await drawsOf(page);
    check("3: under the pointer, the screen's rate again (well over the drift)", (d - c) / 3 > slow * 1.4, `${((d - c) / 3).toFixed(1)} a second against ${slow.toFixed(1)}`);
    check("no page errors (at work)", errors.length === 0, errors.join(" | "));
  } finally { await browser.close(); }
}
process.exit(done());
