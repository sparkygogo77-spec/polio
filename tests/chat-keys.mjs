#!/usr/bin/env node
/**
 * 🔤 CHATTEXT Part 2, P2.2 to P2.4: THE COORDINATOR BOX'S KEYS, A COLOUR PER LINE, AND THE STRIP AS A DROPDOWN AT THE
 * TOP (J, 27 Nov 2026: "make shift enter a new line and change the font color for each line prompt and cycle some good
 * colors, then enter should regularly send and ctrl enter should fold all the lines into notes colored properly in the
 * terminal when sent"; "remove the queue line of images/questions to the very top of the black terminal box … a
 * collapsible dropdown from the top that floats over the terminal instead of shoving space for it").
 *
 *   P2.3 Shift+Enter is a new line (nothing sent); Enter sends; Ctrl+Enter sends the lines as a note; the hint says so;
 *   P2.4 each typed line has its own colour from the set, and the sent lines keep those colours in the terminal;
 *   P2.2 the strip is a tab at the very top of the black box; open, it floats over the messages and moves nothing.
 *
 *   npx next dev --webpack -p 3113
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chat-keys.mjs http://localhost:3113 [shots-dir]
 *
 * Covers: src/features/agents/panel/MessageVoid.tsx, panel/StripDrop.tsx, panel/textPrefs.ts, panel/ChatText.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const T = await import("../src/features/agents/panel/textPrefs.ts");
const lc = T.lineColours("one\n\ntwo\nthree");
check("P2.4 each line with words gets the next colour; a blank line none", lc[0].colour === T.LINE_COLOURS[0] && lc[1].n === 0 && lc[2].colour === T.LINE_COLOURS[1] && lc[3].colour === T.LINE_COLOURS[2], JSON.stringify(lc));
check("P2.4 the colours cycle", T.lineColour(T.LINE_COLOURS.length) === T.LINE_COLOURS[0] && new Set(T.LINE_COLOURS).size === T.LINE_COLOURS.length);

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const presses = () => posts.filter((x) => x.path === "/lanes/press");
try {
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(400);
  const box = page.locator(`${L}[data-void-text-input]`);

  /* P2.2: the strip at the top. The stand-in feed has rounds, so there is something to look at. */
  const strip = page.locator(`${L}[data-strip-drop]`);
  const listBefore = await page.locator(`${L}[data-void-lines]`).boundingBox();
  const sb = await strip.boundingBox();
  const sec = await page.locator(`${L}[data-message-void]`).boundingBox();
  check("P2.2 the strip is a tab at the very top of the black box, shut", (await strip.getAttribute("data-strip-drop")) === "shut" && !!sb && !!sec && Math.abs(sb.y - sec.y) <= 2 && sb.height <= 24, JSON.stringify({ sb, secY: sec?.y }));
  check("P2.2 no strip left above the box he types in", (await page.locator(`${L}[data-void-input] [data-void-boxes]`).count()) === 0);
  await page.locator(`${L}[data-strip-toggle]`).click();
  await page.waitForTimeout(300);
  const panel = await page.locator(`${L}[data-strip-panel] [data-void-boxes]`).boundingBox();
  const listAfter = await page.locator(`${L}[data-void-lines]`).boundingBox();
  await shoot("keys-1-strip-open");
  check("P2.2 open, the strip floats over the messages from the top", !!panel && !!listAfter && panel.y >= sec.y && panel.y < listAfter.y + 120, JSON.stringify({ panel, list: listAfter }));
  check("P2.2 and moves nothing (the messages keep their place and size)", JSON.stringify(listBefore) === JSON.stringify(listAfter), JSON.stringify({ listBefore, listAfter }));
  await page.locator(`${L}[data-strip-toggle]`).click();
  check("P2.2 it folds shut again", (await strip.getAttribute("data-strip-drop")) === "shut");

  /* P2.3 + P2.4 */
  const hint = await page.locator(`${L}[data-void-says]`).innerText();
  check("P2.3 the hint says the keys", /Enter sends/.test(hint) && /Shift\+Enter: a new line/.test(hint) && /Ctrl\+Enter sends the lines as notes/.test(hint), hint);
  const n0 = presses().length;
  await box.click();
  await box.type("make the grid two wide");
  await page.keyboard.press("Shift+Enter");
  await box.type("then three on a wide screen");
  await page.waitForTimeout(200);
  const typed = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-typed-line]")].map((s) => getComputedStyle(s).color));
  const value = await box.inputValue();
  await shoot("keys-2-typed");
  check("P2.3 Shift+Enter is a new line, nothing sent", value === "make the grid two wide\nthen three on a wide screen" && presses().length === n0, JSON.stringify({ value, sent: presses().length - n0 }));
  check("P2.4 each typed line in its own colour", typed.length === 2 && typed[0] === rgb(T.LINE_COLOURS[0]) && typed[1] === rgb(T.LINE_COLOURS[1]), JSON.stringify(typed));
  const see = await box.evaluate((el) => getComputedStyle(el).color);
  check("P2.4 the box's own letters are see-through (the coloured copy shows)", see === "rgba(0, 0, 0, 0)", see);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  const sent = presses().pop();
  check("P2.3 Enter sends (a say press with both lines)", sent?.kind === "say" && sent.text === "make the grid two wide\nthen three on a wide screen" && (await box.inputValue()) === "", JSON.stringify(sent ?? null));
  const kept = await page.locator(`${L}[data-void-line='you']`).last().evaluate((li) => [...li.querySelectorAll("[data-you-line]")].map((b) => getComputedStyle(b).color));
  check("P2.4 the sent lines keep their colours in the terminal", kept.length === 2 && kept[0] === rgb(T.LINE_COLOURS[0]) && kept[1] === rgb(T.LINE_COLOURS[1]), JSON.stringify(kept));

  await box.type("note one");
  await page.keyboard.press("Shift+Enter");
  await box.type("note two");
  await page.keyboard.press("Shift+Enter");
  await box.type("note three");
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(900);
  const note = presses().pop();
  check("P2.3 Ctrl+Enter sends the lines as a note", note?.kind === "note" && note.text === "note one\nnote two\nnote three", JSON.stringify(note ?? null));
  const notes = await page.locator(`${L}[data-void-line='you']`).last().evaluate((li) => [...li.querySelectorAll("[data-you-line]")].map((b) => ({ n: b.getAttribute("data-you-line"), colour: getComputedStyle(b).color })));
  await shoot("keys-3-notes");
  check("P2.3 shown in the terminal as numbered notes, each in its colour", notes.length === 3 && notes.map((x) => x.n).join() === "1,2,3" && notes[2].colour === rgb(T.LINE_COLOURS[2]), JSON.stringify(notes));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
