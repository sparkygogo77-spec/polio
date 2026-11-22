#!/usr/bin/env node
/**
 * 🪐 SKY (J's Mark up, 18 Nov 2026, 6:17 and 6:26 pm; Pleo/handovers/open/manager-layout-brief.md): the coordinator
 * panel on the board's nebula, its tab bar at the top, its rings above it.
 *
 *   1.  the panel has no ground of its own: one nebula spans the panel and the board;
 *   3.  no Whole screen button in the panel: the board's side-panel key puts the coordinator on the whole screen
 *       and the whole screen's Panel brings it back;
 *   4.  the ring board stands at the panel's top left, above the coordinator's column;
 *   6.  the tab bar (Words, Rounds, Private, What it made; PANEL3 moved Merges and Mark up out) sits inside the column, under its head, above the messages;
 *   13. three equal big boxes above the message box, a picture question in one of them;
 *   6:26 pm: no New chat button: a checkbox sends the next Send to a new coordinator, then unticks;
 *            the messages run to the bottom: What it made is a press in the tab bar, no foot under the messages.
 *
 *   npx next dev --webpack -p 3127     (or a build of this branch)
 *   node tests/manager-layout.mjs http://127.0.0.1:3127
 *
 * Covers: src/features/agents/AgentsLeft.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/store.ts, src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/Boxes.tsx, src/features/studio/page/StudioPage.tsx, src/features/studio/page/toolbar.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3127").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C14 = row(14, "Coordinator 14", "work", { kind: "coordinator", lane: "coordinator-14", code: "INPUTS2", emoji: "🎛️", note: "Steering.", messages: [{ at: ago(3), text: "The latest reply from the coordinator." }] });
const SKY = row(31, "Sky", "work", { code: "SKY", emoji: "🪐", runBy: C14.id, area: "Builder" });
const DONE = row(32, "Done one", "done", { code: "DONE", runBy: C14.id, lastSeen: ago(90) });
const FEED = {
  decisions: [{ id: "q-pic", order: 1, about: "sky", question: "Which ring?", options: [{ key: "a", label: "Thin", picture: "pics/a.png" }, { key: "b", label: "Thick", picture: "pics/b.png" }], answer: "", answeredAt: "", asked: ago(5) }],
  merges: [{ n: 103, title: "orb", state: "live", at: ago(30), note: "" }], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C14, SKY, DONE] }],
};

/* 6:34 pm (pure): a header is the time alone, at most one every 5 minutes. */
try {
  const V = await import("../src/features/agents/panel/voidFeed.ts");
  const at = (h, m) => new Date(2026, 10, 17, h, m).toISOString();
  const hs = V.headersOf([at(18, 30), at(18, 31), at(18, 34), at(18, 35), at(18, 41)].map((x) => ({ at: x })));
  check("6:34 pm: headers are the time alone, '06 30', and no more than one every 5 minutes", hs.join("|") === "06 30|||06 35|06 41", hs.join("|"));
} catch (e) { check("voidFeed.ts loads", false, String(e?.message ?? e).slice(0, 140)); }

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  /* Collapsed (the messages) is the panel's own default; set it so a kept choice can't change the test. */
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-column]", { timeout: 20_000 }).catch(() => {});
  await page.waitForSelector("[data-agents-left] [data-terminal-line]", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(500);
  /* SHOT=<folder>: pictures of the panel for the drawing loop (no check rests on them). */
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/panel-shut.png` });

  /* ---------------- round 2 (J, 18 Nov, 7:00 pm) ---------------- */
  /* R1: the Add bar the whole width, under the panel too */
  const drawer = await box(page, "[data-drawer]"), pan0 = await box(page, "[data-agents-left]");
  check("R1: the Add bar runs the whole width, under the coordinator panel too", !!drawer && !!pan0 && drawer.x <= 1 && drawer.r >= 1440 - 1 && drawer.y >= pan0.b - 1, `drawer ${JSON.stringify(drawer)} panel ${JSON.stringify(pan0)}`);
  /* R2: Every chat is no toggle: the panes show */
  check("R2: no Every chat / Messages toggle; the chat panes always show", (await page.locator("[data-agents-left] [data-docked-collapse]").count()) === 0 && (await page.locator(`[data-agents-left] [data-manager-pane="${SKY.id}"]`).isVisible()));
  /* R3: the terminal is one line at the panel's foot */
  const line = await box(page, "[data-agents-left] [data-terminal-line]"), colS = await box(page, "[data-agents-left] [data-manager-column]");
  check("R3: the terminal is one line at the bottom of the coordinator panel", !!line && !!colS && line.h <= 36 && colS.b - line.b <= 16 && (await page.locator("[data-agents-left] [data-message-void]").count()) === 0, `line ${JSON.stringify(line)} column ${JSON.stringify(colS)}`);
  /* R4: pressed, it opens upward over the chats */
  await page.locator("[data-agents-left] [data-terminal-line]").click();
  await page.waitForTimeout(900);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/panel-open.png` });
  const slot = await box(page, "[data-agents-left] [data-panel-slot=void]"), stage = await box(page, "[data-agents-left] [data-docked-stage]");
  const covered = await page.evaluate((id) => { const p = document.querySelector(`[data-agents-left] [data-manager-pane="${id}"]`); if (!p) return false; const r = p.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + Math.min(12, r.height / 2)); return !!e?.closest("[data-panel-slot=void]"); }, SKY.id);
  check("R4: pressing the line opens the terminal upward, its darkness over the chats", (await page.getAttribute("[data-agents-left] [data-panel-slot=void]", "data-terminal")) === "open" && !!slot && !!stage && Math.abs(slot.y - stage.y) <= 2 && covered, `slot ${JSON.stringify(slot)} stage ${JSON.stringify(stage)} covered ${covered}`);
  /* R5: its buttons stay in view while the messages scroll */
  const sendB = await box(page, '[data-agents-left] [data-void-send="say"]'), tickB = await box(page, "[data-agents-left] [data-void-new-coord]");
  check("R5: the terminal's buttons stay in view at its foot", !!sendB && !!tickB && !!slot && sendB.b <= slot.b && tickB.b <= slot.b && sendB.y >= slot.y, `send ${JSON.stringify(sendB)} slot ${JSON.stringify(slot)}`);
  /* R6: the strip left at the top is the button row */
  const barO = await box(page, "[data-agents-left] [data-docked-bar]");
  /* 🪡 MEND: PANEL3 moved Mark up to a pencil on the terminal line, so the row left is the tabs (Words first). */
  check("R6: the strip left above the open terminal is the button row (the tabs)", !!barO && !!slot && barO.b <= slot.y + 1 && (await page.locator("[data-agents-left] [data-docked-bar] [data-manager-words]").isVisible()), `bar ${JSON.stringify(barO)} slot ${JSON.stringify(slot)}`);

  /* 1: one ground, under the panel and the board */
  const grounds = await page.$$eval("[data-workspace-ground]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, r: r.right }; }));
  const pan = await box(page, "[data-agents-left]"), board = await box(page, "[data-studio-scroll]");
  const panBg = await page.$eval("[data-agents-left]", (e) => getComputedStyle(e).backgroundColor).catch(() => "");
  const secBg = await page.$eval("[data-agents-left] [data-agents-docked]", (e) => getComputedStyle(e).backgroundColor).catch(() => "");
  check("1: one nebula spans the panel and the board", grounds.length === 1 && !!pan && !!board && grounds[0].x <= pan.x + 1 && grounds[0].r >= board.r - 1, JSON.stringify(grounds));
  check("1: the panel has no ground of its own (the nebula shows round the coordinator)", /rgba\(0, 0, 0, 0\)|transparent/.test(panBg) && /rgba\(0, 0, 0, 0\)|transparent/.test(secBg), `${panBg} / ${secBg}`);

  /* 4: the ring board at the top left, above the column */
  await page.waitForSelector("[data-agents-left] [data-ring-top] [data-lanes-sun]", { timeout: 15_000 }).catch(() => {});
  const ring = await box(page, "[data-agents-left] [data-ring-top]"), col = await box(page, "[data-agents-left] [data-manager-column]");
  /* 🎚️ CHATS (Merges 146) put the chat slider above the rings: the ring board starts right under it. */
  const room = await box(page, "[data-agents-left] [data-chat-room]");
  check("4: the ring board stands at the panel's top left, above the coordinator", !!ring && !!col && !!pan && ring.x <= pan.x + 12 && ring.y <= (room?.b ?? pan.y) + 60 && ring.b <= col.y + 1 && (await page.locator("[data-ring-floating]").count()) === 0, `ring ${JSON.stringify(ring)} column ${JSON.stringify(col)}`);

  /* 6: the tab bar under the head, inside the column, above the messages */
  const bar = await box(page, "[data-agents-left] [data-manager-column] [data-docked-bar]");
  const head = await box(page, "[data-agents-left] [data-manager-head]");
  const vd = await box(page, "[data-agents-left] [data-message-void]");
  const inBar = await page.$$eval("[data-agents-left] [data-manager-column] [data-docked-bar] button", (els) => els.map((e) => e.getAttribute("data-manager-words") !== null ? "words" : e.getAttribute("data-manager-rounds") !== null ? "rounds" : e.getAttribute("data-manager-merges") !== null ? "merges" : e.hasAttribute("data-manager-markup") ? "markup" : e.getAttribute("data-manager-private") !== null ? "private" : e.getAttribute("data-docked-products") !== null ? "made" : "").filter(Boolean));
  check("6: the tab bar sits inside the column, under its head, above the messages", !!bar && !!head && !!vd && bar.y >= head.b - 1 && bar.b <= vd.y + 1 && bar.x >= col.x && bar.r <= col.r, `bar ${JSON.stringify(bar)} head ${JSON.stringify(head)} void ${JSON.stringify(vd)}`);
  /* 🪡 MEND: as PANEL3 left it (J's 23:53 mark 6): Merges went to the head's Merge button and Mark up to the terminal line's pencil. */
  check("6: Words, Rounds, Private and What it made are in it; Merges and Mark up are not", ["words", "rounds", "private", "made"].every((k) => inBar.includes(k)) && !inBar.includes("merges") && !inBar.includes("markup"), inBar.join());

  /* 6:30 pm: the model is a very small drop-down by the message box, not a block in the head */
  const sel = await box(page, "[data-agents-left] [data-message-void] [data-void-model]");
  check("6:30 pm: a very small model drop-down by the message box; no Runs on block in the head", !!sel && sel.h <= 26 && sel.w <= 160 && (await page.locator("[data-agents-left] [data-manager-head] [data-manager-chip-open]").count()) === 0, JSON.stringify(sel));
  const heads = await page.$$eval("[data-agents-left] [data-void-who]", (els) => els.map((e) => e.textContent.trim()));
  check("6:34 pm: the terminal's header lines are the time alone", heads.length >= 1 && heads.every((h) => /^\d\d \d\d$/.test(h)), heads.join(" | "));

  /* 3: no Whole screen button; the side-panel key does it */
  const wholeWords = await page.locator("[data-agents-left]", { hasText: "Whole screen" }).count();
  check("3: the panel has no Whole screen button", wholeWords === 0);
  const key = page.locator('[data-studio-bar] [aria-label="Toggle the side panel"], [aria-label="Toggle the side panel"]').first();
  check("3: the side-panel key is on while the coordinator's panel shows", (await key.getAttribute("aria-pressed")) === "true");
  await key.click();
  const whole = await page.locator("[data-agents-manager]").waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
  check("3: turning the side-panel key off puts the coordinator on the whole screen", whole);
  if (whole) {
    await page.locator("[data-manager-to-dock]").click();
    const back = await page.locator("[data-agents-left] [data-manager-column]").waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
    check("3: Panel brings it back beside the board, the key on again", back && (await page.locator("[data-agents-manager]").count()) === 0 && (await key.getAttribute("aria-pressed")) === "true");
  }
  await page.waitForSelector("[data-agents-left] [data-terminal-line]", { timeout: 15_000 }).catch(() => {});
  await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
  await page.waitForSelector("[data-agents-left] [data-message-void]", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);

  /* 13: three equal big boxes, the picture question in one */
  const boxes = await page.$$eval("[data-agents-left] [data-void-box]", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), kind: e.getAttribute("data-void-box-kind") }; }));
  check("13: three equal big boxes above the message box", boxes.length === 3 && boxes.every((b) => Math.abs(b.w - boxes[0].w) <= 1 && b.h >= 60) && boxes[0].w >= 80, JSON.stringify(boxes));
  check("13: the picture question shows in a box, not only on the board", boxes.some((b) => b.kind === "question"), boxes.map((b) => b.kind).join());

  /* R8: a picture box opens in place of the board, on the nebula right of the panel, not inside the column */
  await page.locator('[data-agents-left] [data-void-box-kind="question"]').first().click().catch(() => {});
  await page.waitForSelector("[data-board-stage] [data-manager-slides]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(500);
  const stageB = await box(page, "[data-board-stage]"), boardB = await box(page, "[data-studio-scroll]"), panB = await box(page, "[data-agents-left]");
  check("R8: a picture question opens in place of the board, right of the panel, not in the column", !!stageB && !!boardB && !!panB && Math.abs(stageB.x - boardB.x) <= 2 && Math.abs(stageB.w - boardB.w) <= 2 && stageB.x >= panB.r - 1 && (await page.locator("[data-agents-left] [data-manager-slides]").count()) === 0, `stage ${JSON.stringify(stageB)} board ${JSON.stringify(boardB)}`);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/stage.png` });
  /* R9: expand covers nearly the whole nebula, the panel too; the same press shrinks it */
  await page.locator("[data-board-stage] [data-manager-slides-expand]").click().catch(() => {});
  await page.waitForTimeout(600);
  const wideB = await box(page, "[data-board-stage]");
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/stage-wide.png` });
  await page.locator("[data-board-stage] [data-manager-slides-expand]").click().catch(() => {});
  await page.waitForTimeout(600);
  const backB = await box(page, "[data-board-stage]");
  check("R9: Expand covers nearly the whole nebula, the coordinator too; the same press shrinks it back", !!wideB && !!panB && wideB.x <= panB.x + 16 && wideB.r >= boardB.r - 16 && wideB.w >= 1440 - 40 && !!backB && Math.abs(backB.x - boardB.x) <= 2, `wide ${JSON.stringify(wideB)} back ${JSON.stringify(backB)}`);
  await page.locator("[data-board-stage] [data-manager-slides-back]").click().catch(() => {});
  await page.waitForTimeout(300);
  check("R8: Back returns to the board", (await page.locator("[data-board-stage]").count()) === 0);

  /* 6:26 pm: the checkbox instead of New chat */
  check("6:26 pm: no New chat button in the message box", (await page.locator('[data-agents-left] [data-void-send="new-chat"]').count()) === 0);
  const tick = page.locator("[data-agents-left] [data-void-new-coord-box]");
  check("6:26 pm: a checkbox 'Next send goes to a new coordinator'", (await tick.count()) === 1 && /new coordinator/i.test((await page.locator("[data-agents-left] [data-void-new-coord]").textContent()) ?? ""));
  const hasTick = (await tick.count()) === 1;
  if (hasTick) await tick.check();
  check("6:26 pm: ticked, it turns an obvious colour", (await page.getAttribute("[data-agents-left] [data-void-new-coord]", "data-void-new-coord")) === "on" && /255, 209, 102/.test(await page.$eval("[data-agents-left] [data-void-new-coord]", (e) => getComputedStyle(e).backgroundColor)));
  if (hasTick) {
    await page.locator("[data-agents-left] [data-void-text-input]").fill("Start the next coordinator on the layout.");
    await page.locator('[data-agents-left] [data-void-send="say"]').click();
  }
  await page.waitForTimeout(800);
  const press = posts.find((p) => p.path === "/lanes/press" && p.kind === "new-coordinator");
  check("6:26 pm: the next Send asks for a new coordinator with the words as its brief, then unticks", !!press && press.text === "Start the next coordinator on the layout." && hasTick && !(await tick.isChecked()), JSON.stringify(posts.slice(-2)));

  /* the messages run to the bottom: no foot under them; What it made is in the tab bar */
  const foot = await page.locator("[data-agents-left] [data-manager-foot]").isVisible().catch(() => false);
  const vd2 = await box(page, "[data-agents-left] [data-message-void]"), col2 = await box(page, "[data-agents-left] [data-manager-column]");
  check("6:26 pm: the messages run to the bottom of the column; What it made is a press in the tab bar", !foot && !!vd2 && !!col2 && col2.b - vd2.b <= 16 && (await page.locator("[data-agents-left] [data-docked-bar] [data-docked-products]").count()) === 1, `void ends ${vd2?.b}, column ${col2?.b}`);

  /* R7: Esc shuts it the same way, back to the line */
  await page.locator("[data-agents-left] [data-docked-bar]").click({ position: { x: 2, y: 2 } }).catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(900);
  const shut = await box(page, "[data-agents-left] [data-panel-slot=void]");
  check("R7: Esc shuts the terminal back to its line", (await page.getAttribute("[data-agents-left] [data-panel-slot=void]", "data-terminal")) === "shut" && !!shut && shut.h <= 36, JSON.stringify(shut));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close();
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
