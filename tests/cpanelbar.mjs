#!/usr/bin/env node
/**
 * 🎛 CPANELBAR: THE C-PANEL'S BOTTOM-RIGHT KEYS (coordinator 74's brief, J's presses of 8 Dec 2026;
 * handovers/open/cpanelbar-brief.md). One check group per job:
 *
 *   1. one grid of equal squares at the line's right end, each key its own bright colour; the + bottom right,
 *      Iterations to its left, the crosshair and Mark up in the row above, Notes stacked on the +;
 *   2. Iterations is one gold square that cycles icon → 3 → 6 → 9 → icon; its count is the chip in the prompt, goes
 *      with that prompt, and is off again once it has gone (never "stays at 6"); six looks for J's round;
 *   3. Research is a square in the grid too, and its ask is a report of several paper pages J flips through;
 *   4. Notes (on the +) toggles the chat and J's own lines, numbered by place (one taken out moves the rest up), each
 *      with what it cost; the tokens estimate line is gone; a say-why note saves on its own (no second press);
 *   5. "day to day" is off the coordinator head; the new model icons (r1) are the default, on every chat and up top.
 *
 * Part A, no browser (the rules and the source). Part B, the Builder with a stand-in Helper (tests/lib/bezel-panel.mjs).
 *
 *   npx next dev --webpack -p 3671
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/cpanelbar.mjs http://localhost:3671 [shots-dir]
 *   node tests/cpanelbar.mjs            (Part A only)
 *
 * Covers: src/features/agents/panel/{cpanelBits.ts,LineGrid.tsx,IterPick.tsx,MessageVoid.tsx,InfoLine.tsx,FeedLine.tsx,
 *         feedWords.ts,inlineTokens.ts,mention/ResearchKey.tsx}, src/features/markup/LineMark.tsx,
 *         src/features/agents/limits/SeatSwitch.tsx, src/features/verdict/VerdictButtons.tsx, AgentsManager.tsx
 */
import { readFileSync, existsSync } from "node:fs";

const src = (p) => (existsSync(new URL(`../${p}`, import.meta.url)) ? readFileSync(new URL(`../${p}`, import.meta.url), "utf8") : "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

/* ------------------------------------------------------------------ part A */
let bits = null;
try { bits = await import("../src/features/agents/panel/cpanelBits.ts"); } catch { bits = null; }
check("A0. the rules file is there", !!bits);
if (bits) {
  const { GRID, GRID_COLUMNS, GRID_ROWS, CELL_COLOUR, cellSize, nextIter, ITER_LOOKS, messageCosts, dollars, numberNotes } = bits;
  /* job 1 */
  const at = (c) => { const i = GRID.indexOf(c); return [Math.floor(i / GRID_COLUMNS), i % GRID_COLUMNS]; };
  const [pr, pc] = at("plus"), [ir, ic] = at("iterations"), [nr, nc] = at("notes"), [cr] = at("crosshair"), [mr] = at("markup");
  check("A1. job 1: the + is bottom right", pr === GRID_ROWS - 1 && pc === GRID_COLUMNS - 1);
  check("A1. job 1: Iterations to the left of the +, crosshair and Mark up in the row above", ir === pr && ic === pc - 1 && cr === pr - 1 && mr === pr - 1);
  check("A1. job 1: every key its own colour", new Set(Object.values(CELL_COLOUR)).size === GRID.length);
  check("A1. job 1: two equal rows fit in the 32 px line", cellSize(32) * 2 + 2 <= 32 && cellSize(32) >= 12);
  /* job 2 */
  check("A2. job 2: a press cycles icon → 3 → 6 → 9 → icon", nextIter(0) === 3 && nextIter(3) === 6 && nextIter(6) === 9 && nextIter(9) === 0);
  check("A2. job 2: six looks for the round", ITER_LOOKS.length === 6 && new Set(ITER_LOOKS.map((l) => l.id)).size === 6);
  check("A2. job 2: Iterations is gold", /^#ff[c-d]/i.test(CELL_COLOUR.iterations));
  /* job 4 */
  const lines = [{ at: "1", to: "c", spent: 100 }, { at: "2", to: "c" }, { at: "3", to: "c", spent: 400 }, { at: "4", to: "c", spent: 1000 }];
  const cost = messageCosts(lines, 1500);
  check("A4. job 4: each message cost what was spent from it to the next", cost[0] === 300 && cost[1] === null && cost[2] === 600 && cost[3] === 500, JSON.stringify(cost));
  check("A4. job 4: dollars as J reads them", dollars(1_000_000, 5) === "$5.00" && dollars(100, 5) === "<$0.01");
  const n = numberNotes(["a", "b", "c"].filter((x) => x !== "b"));
  check("A4. job 4: a note taken out moves the rest up", n.map((x) => x.n).join() === "1,2" && n[1].note === "c");
}
const line = src("src/features/markup/LineMark.tsx"), grid = src("src/features/agents/panel/LineGrid.tsx");
check("A1. job 1: the line's keys are laid out by the grid", /<LineGrid\b/.test(line) && /gridTemplateColumns/.test(grid));
const iterSrc = src("src/features/agents/panel/IterPick.tsx"), mv = src("src/features/agents/panel/MessageVoid.tsx");
check("A2. job 2: a square Iterations key with no menu", /export function IterSquare\b/.test(iterSrc) && /nextIter\(/.test(iterSrc));
check("A2. job 2: Send takes the count from the chip in the words", /const chip = tokensIn\(typed\)\.find/.test(mv));
check("A2. job 2: the count goes off once the chip is gone", /tokensIn\(text\)\.some\(\(t\) => t\.kind === "iterations"\)[^]{0,80}useIterations\.setState/.test(mv));
const tok = src("src/features/agents/panel/inlineTokens.ts"), rk = src("src/features/agents/panel/mention/ResearchKey.tsx");
check("A3. job 3: the research ask is a report of several paper pages to flip", /RESEARCH_ASK = "[^"]*several pages[^"]*paper page[^"]*(flip|swipe)/.test(tok));
check("A3. job 3: Research is a square in the grid", /square\s*\?|if \(square\)/.test(rk) && /research: <ResearchKey[^>]*square=/.test(mv));
check("A4. job 4: the tokens estimate line is gone", !/<SizeReadLine\b/.test(mv));
check("A4. job 4: a Notes key toggles the chat and J's lines", /data-line-notes=""/.test(mv) && /setView\("notes"\)/.test(mv));
/* 🎚 RATESEND: a say-why note is kept as the option's draft as he types, and goes with Send. */
check("A4. job 4: a say-why note is kept as he types", /setDraft\(question, option, \{ words: v \}\)/.test(src("src/features/verdict/VerdictButtons.tsx")));
const seat = src("src/features/agents/limits/SeatSwitch.tsx");
check("A5. job 5: no \"day to day\" on the coordinator head", !/<span>\{SEAT_WORD\[shown\]\}<\/span>/.test(seat));
const info = src("src/features/agents/panel/InfoLine.tsx"), words = src("src/features/agents/panel/feedWords.ts"), am = src("src/features/agents/AgentsManager.tsx");
check("A5. job 5: new model icons (r1) are the default", /function ModelTile\b/.test(info) && /NEW_MARK_SET: MarkSet = "r1"/.test(info));
check("A5. job 5: the model shows on every chat", /key: "model", words: "Model and effort", shown: true/.test(words));
check("A5. job 5: one model icon up top in the coordinator panel", /data-head-model=\{col\.coord\.id\}[^]{0,80}<ModelMark/.test(am));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
try {
  await page.waitForTimeout(1500);
  /* job 1: the grid's squares */
  const cells = await page.evaluate((p) => [...document.querySelectorAll(p + "[data-line-cell]")].map((e) => { const r = e.getBoundingClientRect(); return { cell: e.getAttribute("data-line-cell"), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), has: !!e.firstElementChild }; }), P);
  const by = Object.fromEntries(cells.map((c) => [c.cell, c]));
  check("B1. job 1: eight squares (♊ NEONFIX added Gemini's two), all the same size", cells.length === 8 && cells.every((c) => c.w === cells[0].w && c.h === cells[0].h && c.w === c.h), JSON.stringify(cells));
  check("B1. job 1: + bottom right, Iterations left of it, Notes on it", !!by.plus && by.plus.x > by.iterations.x && by.plus.y === by.iterations.y && by.notes.x === by.plus.x && by.notes.y < by.plus.y && by.crosshair.y < by.plus.y && by.markup.y < by.plus.y);
  check("B1. job 1: every square has its key", cells.every((c) => c.has));
  await shoot("1-grid");
  /* job 2: cycle and send */
  const sq = page.locator(P + "[data-iter-square]");
  await page.locator(P + "[data-terminal-line]").click();
  await page.keyboard.type("make the shark bigger");
  await sq.click(); await page.waitForTimeout(200);
  const after1 = await sq.getAttribute("data-void-iter");
  await sq.click(); await page.waitForTimeout(200);
  const after2 = await sq.getAttribute("data-void-iter");
  const typed = await page.locator(P + "[data-terminal-line]").inputValue();
  check("B2. job 2: presses go 3 then 6, the chip in the prompt", after1 === "3" && after2 === "6" && /\[iterations 6\]/.test(typed), `${after1} ${after2} ${JSON.stringify(typed)}`);
  await page.locator(P + "[data-terminal-line]").press("Enter");
  await page.waitForTimeout(800);
  const left = await sq.getAttribute("data-void-iter");
  check("B2. job 2: sent, the count is off again", left === "0", left);
  /* job 2: the six looks for J's round, each at the icon and at 6 (pictures only) */
  const shots = process.argv[3];
  if (shots) {
    for (const look of ["i1", "i2", "i3", "i4", "i5", "i6"]) {
      await page.evaluate((l) => { localStorage.setItem("polio.iterlook", l); window.dispatchEvent(new Event("polio-iterlook")); }, look);
      await page.waitForTimeout(150);
      const g = page.locator(P + "[data-line-grid]");
      await g.screenshot({ path: `${shots}/iter-${look}-icon.png` });
      await page.locator(P + "[data-terminal-line]").click();
      await sq.click(); await sq.click();
      await page.waitForTimeout(150);
      await g.screenshot({ path: `${shots}/iter-${look}-6.png` });
      await page.locator(P + "[data-terminal-line]").fill("");
      await page.waitForTimeout(150);
    }
    await page.evaluate(() => localStorage.removeItem("polio.iterlook"));
  }
  /* job 3 */
  check("B3. job 3: Research is in the grid", (await page.locator(P + "[data-line-cell=research] [data-research-square]").count()) === 1);
  /* job 4 */
  await page.locator(P + "[data-line-notes]").click();
  await page.waitForTimeout(600);
  const notes = await page.locator(P + "[data-void-note]").count();
  check("B4. job 4: Notes opens the list of J's lines", notes >= 1, String(notes));
  await shoot("4-notes");
  check("B4. job 4: no tokens estimate line", (await page.locator(P + "[data-size-read]").count()) === 0 && !(await page.locator(P).textContent()).includes("characters ÷ 4"));
  /* job 5 */
  check("B5. job 5: no \"day to day\" in the head", !((await page.locator("[data-seat-switch]").allTextContents()).join(" ").includes("day to day")));
  check("B5. job 5: a model icon up top", (await page.locator("[data-head-model] [data-model-mark]").count()) >= 1);
  check("B5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("B. ran to the end", false, String(e?.message ?? e).slice(0, 300));
} finally {
  await browser.close();
}
done();
