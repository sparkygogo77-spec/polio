#!/usr/bin/env node
/**
 * 🌈 NOTELINES: J'S NOTES ARE COLOURED, NUMBERED LINES THAT STACK UP FROM ONE BLACK TERMINAL LINE AND STAY PUT (J, 7 Dec
 * 2026: "the fact we are on note 170 is a design flaw … I would prefer all the notes have a different color and number
 * associated to them, with the option of maybe making it ABC in the settings … i want my colored prompts to extend
 * upward as many as there are up to the green cpanel top, but without the pitch black background … the notes should
 * only open above my most recent prompt if i toggle the left button"; brief handovers/open/notelines-brief.md).
 *
 *   1. each note has its own colour and number; Aa → Notes → A B C labels them A, B, C;
 *   2. the stack stands above the black line on no ground, outside the black box, and may reach the stage's top;
 *      the black line stays the bottom line;
 *   3. pointing at +N opens nothing; only a press opens and shuts it; a note stays where it is while the page updates;
 *   4. numbers count only what is unread: with the last send read (a coordinator message after it), notes start at 1.
 *
 * Part A, no browser: park/lines.ts. Part B, the Builder with a stand-in Helper (tests/lib/bezel-panel.mjs).
 *
 *   npx next dev --webpack -p 3657
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notelines.mjs http://localhost:3657 [shots-dir]
 *
 * Covers: src/features/markup/NotePrompt.tsx, src/features/markup/kept.ts, src/features/agents/park/lines.ts,
 *         src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/ChatText.tsx, panel/textPrefs.ts
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { noteColour, noteLabel, readRestarts } from "../src/features/agents/park/lines.ts";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A */
check("A1. labels: 1 2 3, or A B C … Z AA", noteLabel(3) === "3" && noteLabel(1, true) === "A" && noteLabel(3, true) === "C" && noteLabel(26, true) === "Z" && noteLabel(27, true) === "AA");
const six = [1, 2, 3, 4, 5, 6].map((n) => noteColour(n, ["a", "b", "c", "d", "e", "f"]));
check("A2. six notes, six colours", new Set(six).size === 6);
const t0 = "2026-12-07T20:00:00.000Z", t1 = "2026-12-07T20:05:00.000Z";
check("A3. a coordinator line after the send restarts the count", readRestarts(t0, t1, 170) === true);
check("A3. one before it, or none, does not", readRestarts(t1, t0, 170) === false && readRestarts(undefined, t1, 170) === false && readRestarts(t0, t1, 1) === false);

/* ------------------------------------------------------------------ part B */
const BASE = (process.argv[2] ?? "http://localhost:3657").replace(/\/$/, "");
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C25 = { id: "local_00000025-0000-4000-8000-000000000000", name: "Coordinator 25", lane: "coordinator-25", state: "work", kind: "coordinator", code: "C25", emoji: "🧭", lastSeen: ago(1), turns: 1,
  whole: ["Read your notes."], messages: [{ at: ago(2), text: "Read your notes; on it." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25] }] };
const KEPT = { edits: [
  { id: 1, kind: "stroke", note: "", after: [], shape: "line", points: [[10, 10], [60, 40]], elements: [], near: [] },
  { id: 2, kind: "area", note: "", after: [], box: { x: 80, y: 40, w: 90, h: 60 }, elements: [] },
  { id: 3, kind: "area", note: "", after: [], box: { x: 180, y: 40, w: 90, h: 60 }, elements: [] },
], pics: {}, focus: null, zoom: false, failed: "", first: 170, sentAt: ago(30) };

const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
try {
  const feed = (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) });
  await page.route("http://127.0.0.1:47821/lanes", feed);
  await page.route("**/api/lanes", feed);
  /* After openPanel's own seed (it runs on every load), so this one wins. */
  await page.addInitScript((k) => { try { localStorage.setItem("polio.markup.kept.v1", JSON.stringify(k)); } catch {} }, KEPT);
  await page.reload({ waitUntil: "load" });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await page.locator(P + "[data-terminal-line]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator(P + "[data-terminal-line]").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);

  const KEY = P + "[data-line-edits]", ROW = P + "[data-terminal-row]";
  check("4. +N counts the three notes waiting", (await page.locator(KEY).textContent())?.trim().endsWith("+3"));

  await page.locator(KEY).hover();
  await page.waitForTimeout(500);
  const seen = () => page.evaluate(() => [...document.querySelectorAll("[data-edit-stack]")].some((e) => getComputedStyle(e).visibility === "visible" && e.getBoundingClientRect().height > 0));
  check("3. pointing at +N opens nothing", (await seen()) === false);
  await page.locator(KEY).click();
  await page.mouse.move(1200, 300);
  await page.waitForTimeout(500);
  check("3. a press opens the stack, and it stays with the pointer away", (await seen()) === true);
  await shoot("notelines-1-open");

  const info = await page.evaluate(() => {
    const ol = document.querySelector("[data-edit-stack]");
    const slot = document.querySelector("[data-panel-slot='void']"), stage = document.querySelector("[data-docked-stage]");
    const rows = [...ol.querySelectorAll("[data-note-line]")].map((li) => ({ n: li.getAttribute("data-note-line"), label: li.querySelector("[data-note-tag]")?.textContent, colour: li.getAttribute("data-note-colour"), y: li.getBoundingClientRect().y }));
    const r = ol.getBoundingClientRect(), s = slot.getBoundingClientRect(), g = stage.getBoundingClientRect();
    return { rows, bg: getComputedStyle(ol).backgroundColor, inBlack: !!ol.closest("[data-panel-slot='void']"), bottom: r.bottom, slotTop: s.top, slotBottom: s.bottom, room: parseFloat(getComputedStyle(ol).maxHeight), stageRoom: s.top - g.top };
  });
  check("4. read already: the notes count 1, 2, 3, not 170 on", info.rows.map((r) => r.label).join(",") === "1,2,3", JSON.stringify(info.rows.map((r) => r.label)));
  check("1. each note its own colour", new Set(info.rows.map((r) => r.colour)).size === 3, JSON.stringify(info.rows.map((r) => r.colour)));
  check("2. on no ground, outside the black box", info.bg === "rgba(0, 0, 0, 0)" && !info.inBlack, `${info.bg} inBlack=${info.inBlack}`);
  check("2. stands on the black line and may reach the stage's top", Math.abs(info.bottom - info.slotTop) < 2 && info.room >= info.stageRoom - 6, `bottom ${info.bottom} / line top ${info.slotTop}; room ${info.room} / ${info.stageRoom}`);
  const row = await rectOf(ROW);
  check("2. the black line is the bottom line", !!row && Math.abs(row.b - info.slotBottom) < 2);

  const y0 = info.rows[0].y;
  await page.locator("[data-note-input='1']").click();
  await page.keyboard.type("move the header left");
  await page.waitForTimeout(4000);
  const y1 = await page.evaluate(() => document.querySelector("[data-note-line='1']")?.getBoundingClientRect().y ?? -1);
  check("3. a note stays where it is while J types and the page updates", Math.abs(y1 - y0) < 1, `${y0} → ${y1}`);

  await page.locator(P + "[data-terminal-toggle]").click();
  await page.waitForTimeout(500);
  await page.locator(P + "[data-chat-text-key]").first().click();
  await page.locator("[data-chat-text-labels='abc']").click();
  await page.keyboard.press("Escape");
  await page.locator(P + "[data-terminal-toggle]").click();
  await page.waitForTimeout(600);
  const labels = await page.evaluate(() => [...document.querySelectorAll("[data-edit-stack] [data-note-tag]")].map((e) => e.textContent).join(","));
  check("1. Aa → Notes → A B C letters them", labels === "A,B,C", labels);
  await shoot("notelines-2-abc");
  await page.locator(KEY).click();
  await page.waitForTimeout(300);
  check("3. a second press shuts it", (await seen()) === false);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
