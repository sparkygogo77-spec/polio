#!/usr/bin/env node
/**
 * 🔤 CHATTEXT: CHAT TEXT J SIZES AND TELLS APART, AND PICTURES IN HIS NOTES (J's Builder presses of 27 Nov 2026: the
 * note press at 21:30 UTC, "I also couldnt add my image to the note", and Mark up mark 2 at 21:47 circling "End this
 * chat"; brief Pleo/handovers/open/chattext-brief.md). One check per part:
 *
 *   1. a picture pasted in the box goes with a Note (it was dropped: Note sent the words alone);
 *   2. the chat text's size and font are J's to set (an "Aa" key by Note and by End), kept in this browser, and the same
 *      setting reaches the chat pane's own terminal;
 *   3. his lines and the chat's are told apart (icons and his own tint by default; Colour and Sides as the other two);
 *   4. no line down the side of his lines;
 *   5. his message shows as numbered lines, each folded to one line until pressed.
 *
 * Part A, no browser: the pure words (panel/textPrefs.ts, panel/notePress.ts). Part B, the Builder with a stand-in Helper.
 *
 *   npx next dev --webpack -p 3113
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chat-text.mjs http://localhost:3113 [shots-dir]
 *
 * Covers: src/features/agents/panel/ChatText.tsx, panel/textPrefs.ts, panel/notePress.ts, panel/MessageVoid.tsx,
 *         src/features/agents/AgentsManager.tsx (the chat pane's terminal and its End row)
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ------------------------------------------------------------------ part A: the words */
const T = await import("../src/features/agents/panel/textPrefs.ts");
const N = await import("../src/features/agents/panel/notePress.ts");
const nl = T.noteLines("first thing to do\n\n  second thing, longer\nthird");
check("5. a message becomes numbered lines, blank lines dropped", nl.length === 3 && nl[0].n === 1 && nl[2].n === 3 && nl[1].text === "second thing, longer", JSON.stringify(nl));
const own = T.noteLines("1. make it bigger\n   and bolder\n2. move it left");
check("5. his own numbers are kept, a carried-on line joins the line above", own.length === 2 && own[0].text === "make it bigger and bolder" && own[1].n === 2, JSON.stringify(own));
check("5. one line is one line", T.noteLines("just this").length === 1);
const p = T.cleanPrefs({ size: 99, font: "comic", tell: "sides" });
check("2. a kept size is held in range, an unknown font falls back", p.size === T.SIZE_MAX && p.font === "mono" && p.tell === "sides", JSON.stringify(p));
check("2. nothing kept: the default (13 px, mono, icons)", JSON.stringify(T.cleanPrefs(null)) === JSON.stringify({ size: 13, font: "mono", tell: "icons" }));
check("1. a note of words alone is a note press", N.asNote({ kind: "say", target: "x", text: "hi" }).kind === "note");
const mk = N.asNote({ kind: "markup", note: "look at this", edits: [{ picture: { mime: "image/png", data: "x" } }] });
check("1. a note with pictures keeps them and says it is a note", mk.kind === "markup" && /^Note\b/.test(mk.note) && /look at this/.test(mk.note) && mk.edits.length === 1, JSON.stringify(mk));

/* ------------------------------------------------------------------ part B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) done();
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
/* The shared stand-in coordinator has no messages; this page's feed gives it one, so his lines and its can be compared. */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C25 = { id: "local_00000025-0000-4000-8000-000000000000", name: "Coordinator 25", lane: "coordinator-25", state: "work", kind: "coordinator", code: "C25", emoji: "🧭", lastSeen: ago(2), turns: 1,
  messages: [{ at: ago(30), text: "**You get:** the folder grid is in the C-Panel." }] };
const CHAT = { id: "local_00000030-0000-4000-8000-000000000000", name: "DOWNLOAD", code: "DOWNLOAD", lane: "download", state: "work", kind: "lane", runBy: C25.id, area: "Builder", note: "Working on download.", lastSeen: ago(3), turns: 1, steps: 40, budget: 120 };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, CHAT] }] };
const feedBody = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
await page.route("http://127.0.0.1:47821/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" }, body: feedBody }));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: feedBody }));
try {
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  /* Open the coordinator's messages above the line. */
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(400);
  const box = page.locator(`${L}[data-void-text-input]`);

  /* Part 1: paste a picture, type, press Note. */
  await box.click();
  await page.evaluate(() => {
    const el = document.querySelector("[data-agents-left] [data-void-text-input]");
    const c = document.createElement("canvas"); c.width = 40; c.height = 30; const g = c.getContext("2d"); g.fillStyle = "#e33"; g.fillRect(0, 0, 40, 30);
    const bin = atob(c.toDataURL("image/png").split(",")[1]);
    const dt = new DataTransfer();
    dt.items.add(new File([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], "shot.png", { type: "image/png" }));
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.locator(`${L}[data-void-pictures]`).waitFor({ timeout: 5000 }).catch(() => {});
  await box.type("the folder I meant");
  await page.locator(`${L}[data-void-send='note']`).click();
  await page.waitForTimeout(1500);
  const sent = posts.filter((x) => x.path === "/lanes/press").pop();
  const pics = (sent?.edits ?? []).filter((e) => e.picture?.data).length;
  check("1. Note with a pasted picture sends the picture with it", !!sent && sent.kind === "markup" && pics === 1, JSON.stringify(sent ? { kind: sent.kind, note: sent.note, pics } : null));
  check("1. and it is marked as a note, with his words", /^Note\b/.test(sent?.note ?? "") && /the folder I meant/.test(sent?.note ?? ""), sent?.note);
  check("1. the box is empty after", (await box.inputValue()) === "" && (await page.locator(`${L}[data-void-pictures]`).count()) === 0);

  /* Parts 3-5: a two-line message, sent. */
  await box.click();
  await box.type("first: the folder grid");
  await page.keyboard.press("Shift+Enter");
  await box.type("second: a much longer line that keeps on going so that it cannot fit on one line of the coordinator box at all, however wide");
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(1200);
  const you = page.locator(`${L}[data-void-line='you']`).last();
  await you.waitFor({ timeout: 5000 });
  await shoot("1-icons");
  const look = await you.evaluate((li) => {
    const cs = getComputedStyle(li), inner = li.querySelector("[data-you-lines]");
    const sides = [...li.querySelectorAll("*")].map((e) => getComputedStyle(e)).filter((s) => parseFloat(s.borderLeftWidth) > 0 && s.borderLeftStyle !== "none").length;
    const lines = [...li.querySelectorAll("[data-you-line]")].map((b) => ({ n: b.getAttribute("data-you-line"), open: b.getAttribute("data-you-open"), h: Math.round(b.getBoundingClientRect().height), ws: getComputedStyle(b.querySelector("[data-you-text]")).whiteSpace, num: b.querySelector("[data-you-n]")?.textContent }));
    return { border: parseFloat(cs.borderLeftWidth) > 0 && cs.borderLeftStyle !== "none", sides, lines, colour: getComputedStyle(inner).color, icon: !!li.querySelector("[data-chat-who-icon='you']") };
  });
  check("4. no line down the side of his lines", !look.border && look.sides === 0, JSON.stringify({ border: look.border, sides: look.sides }));
  check("5. his message shows as numbered lines 1 and 2", look.lines.length === 2 && look.lines[0].num === "1" && look.lines[1].num === "2", JSON.stringify(look.lines));
  check("5. each folded to one line", look.lines.every((l) => l.open === "0" && l.ws === "nowrap"), JSON.stringify(look.lines));
  await you.locator("[data-you-line='2']").click();
  await page.waitForTimeout(200);
  const opened = await you.locator("[data-you-line='2']").evaluate((b) => ({ open: b.getAttribute("data-you-open"), h: Math.round(b.getBoundingClientRect().height) }));
  check("5. pressed, the line opens whole (taller)", opened.open === "1" && opened.h > look.lines[1].h, JSON.stringify(opened));
  await shoot("2-opened");
  const them = await page.locator(`${L}[data-void-line='them']`).last().evaluate((li) => ({ colour: getComputedStyle(li).color, icon: !!li.querySelector("[data-chat-who-icon='them']") })).catch(() => null);
  check("3. told apart: a person icon on his lines, a chat icon on the coordinator's", look.icon && !!them?.icon, JSON.stringify({ you: look.icon, them }));
  check("3. and his lines in his own tint", look.colour === "rgb(255, 217, 138)" && them?.colour !== look.colour, JSON.stringify({ you: look.colour, them: them?.colour }));

  /* Part 2: the Aa key by Note. */
  const key = page.locator(`${L}[data-void-keys] [data-chat-text-key]`);
  check("2. an Aa key sits by Note", (await key.count()) === 1);
  const before = await page.locator(`${L}[data-void-lines]`).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await key.click();
  await page.locator(`${L}[data-chat-text-bigger]`).click();
  await page.locator(`${L}[data-chat-text-bigger]`).click();
  await page.locator(`${L}[data-chat-text-font='thick']`).click();
  await page.waitForTimeout(200);
  await shoot("3-menu");
  const after = await page.locator(`${L}[data-void-lines]`).evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), font: getComputedStyle(el).fontFamily, weight: getComputedStyle(el).fontWeight }));
  check("2. A+ twice makes the coordinator's text 2 px bigger", before === 13 && after.size === 15, JSON.stringify({ before, after }));
  check("2. Thick picks a thicker font", /Segoe UI/.test(after.font) && Number(after.weight) >= 600, JSON.stringify(after));
  const keptNow = await page.evaluate(() => localStorage.getItem("polio.chatText.v1"));
  check("2. kept in this browser", /"size":15/.test(keptNow ?? "") && /"font":"thick"/.test(keptNow ?? ""), keptNow);

  /* Part 3: the other two ways. */
  await page.locator(`${L}[data-chat-text-tell='tint']`).click();
  await page.waitForTimeout(150);
  const tint = await page.locator(`${L}[data-void-line='you']`).last().evaluate((li) => ({ icons: li.querySelectorAll("[data-chat-who-icon]").length, colour: getComputedStyle(li.querySelector("[data-you-lines]")).color }));
  check("3. Colour: no icons, his lines still in his tint", tint.icons === 0 && tint.colour === "rgb(255, 217, 138)", JSON.stringify(tint));
  await page.locator(`${L}[data-chat-text-tell='sides']`).click();
  await page.waitForTimeout(150);
  const sides = await page.evaluate(() => {
    const list = document.querySelector("[data-agents-left] [data-void-lines]").getBoundingClientRect();
    const y = [...document.querySelectorAll("[data-agents-left] [data-void-line='you'] [data-you-lines]")].pop().parentElement.getBoundingClientRect();
    const t = [...document.querySelectorAll("[data-agents-left] [data-void-line='them'] [data-chat-text-body]")].pop()?.parentElement.getBoundingClientRect();
    return { youRightGap: Math.round(list.right - y.right), youLeftGap: Math.round(y.left - list.left), themLeftGap: t ? Math.round(t.left - list.left) : null };
  });
  await shoot("4-sides");
  check("3. Sides: his lines on the right, the coordinator's on the left", sides.youLeftGap > 30 && sides.youRightGap < sides.youLeftGap && (sides.themLeftGap ?? 99) < 30, JSON.stringify(sides));
  await page.locator(`${L}[data-chat-text-tell='icons']`).click();
  await page.keyboard.press("Escape");

  /* Part 2 in a chat pane: its terminal takes the same setting; his line to the chat sits there; Aa sits by End. */
  const P = `${L}[data-manager-pane]:has([data-manager-pane-head])`;
  const pane = page.locator(P).first();
  if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").click();
  await page.waitForTimeout(400);
  check("2. an Aa key sits by End in the chat pane", (await pane.locator("[data-manager-meta] [data-chat-text-key]").count()) === 1);
  await pane.locator("[data-manager-say]").fill("check the folder grid");
  await pane.locator("[data-manager-say]").press("Enter");
  await page.waitForTimeout(800);
  const term = pane.locator("[data-card-terminal]");
  await term.waitFor({ timeout: 4000 }).catch(() => {});
  const pt = await term.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), font: getComputedStyle(el).fontFamily, you: el.querySelectorAll("[data-chat-line='you']").length, text: el.innerText })).catch(() => null);
  await shoot("5-pane");
  check("2. the chat pane's terminal takes J's size and font (smaller by the same step)", !!pt && pt.size === 12.5 && /Segoe UI/.test(pt.font), JSON.stringify(pt));
  check("3. his line to the chat shows in its terminal, told apart", !!pt && pt.you === 1 && pt.text.includes("check the folder grid"), JSON.stringify(pt));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
done();
