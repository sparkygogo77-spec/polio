#!/usr/bin/env node
/**
 * 🧹 PANEL3: the coordinator panel's third pass, from J's Mark up of 18 Nov 2026, 23:53 (marks 1, 2, 3, 6, 7, 8, 9, 10),
 * plus white and black panel colours (J, 19 Nov). Driven from a stand-in lanes feed, on the real page, docked:
 *
 *   1. mark 6: the tab row is icon buttons with hover names (Words, Rounds, Private, What it made, Float); no Merges
 *      button there; Mark up is a pencil on the terminal line (his line 7); mark 8: no "Give the site panel back";
 *   2. mark 9: no ⋯, note box or Note on the head; one toggle at the chat list's foot folds every chat, then opens them;
 *   3. mark 9 (thinking): each chat shows its newest one-line step (its log's last line, else its timeline's),
 *      folded or open; its steps and context show once;
 *   4. mark 2: Mark up's waiting edits queue on the terminal line before the cursor, a pencil for a drawn one and the
 *      blue crosshair for a pick; the Add bar shows no list and no note box; by Send, the bundling tip;
 *   5. colours: the menu has white, silver, graphite and black, and a labelled "Any colour" button; a black
 *      coordinator's panel keeps its edge (a light hairline and glow), its molten head goes grey, its name reads.
 *
 *   npx next dev --webpack -p 3193     (or a build of this branch)
 *   node tests/panel3.mjs http://127.0.0.1:3193
 *
 * Covers: src/features/agents/AgentsManager.tsx, src/features/agents/panel/MarkQueue.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/markup/MarkupLayer.tsx, src/features/queuebar/ColourMenu.tsx, src/features/queuebar/stage.ts, src/features/agents/manager.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3193").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🎛️", note: "Steering.", colour: "#0b0b0d" });
const STEP = "Reading the tab row's buttons";
const ONE = row(41, "First", "work", { lane: "first", code: "FIRST", emoji: "🧹", runBy: C15.id, area: "Builder", steps: 12, budget: 120, contextPct: 31,
  history: [{ at: ago(30), text: "Started from the brief" }], log: [{ at: ago(20), text: "Cut the checkout", kind: "step" }, { at: ago(1), text: STEP, kind: "step" }] });
const TWO = row(42, "Second", "work", { lane: "second", code: "SECOND", emoji: "🧬", runBy: C15.id, area: "Builder", history: [{ at: ago(5), text: "Running the type check" }] });
const feed = { decisions: [], merges: [{ n: 129, title: "Strip", state: "sent", at: ago(60), note: "" }], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, ONE, TWO] }] };

/* Two waiting Mark up edits, as this browser keeps them: an area (drawn) and a move (a pick). */
const box = { x: 600, y: 300, w: 120, h: 60 };
const part = { how: "moved", tag: "div", name: "Logo", box };
const KEPT = { edits: [
  { id: 1, note: "", after: [], kind: "area", box, elements: [] },
  { id: 2, note: "", after: [], kind: "move", target: part, from: box, drop: { ...box, x: 800 }, landing: { relation: "before", of: "n1", words: "before the menu" } },
], pics: {}, focus: null, zoom: false, failed: "" };

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];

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
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
  await ctx.addInitScript((kept) => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("panel3.seeded")) { localStorage.setItem("polio.markup.kept.v1", kept); sessionStorage.setItem("panel3.seeded", "1"); } } catch {} }, JSON.stringify(KEPT));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.locator("[data-docked-bar]").first().waitFor({ timeout: 30_000 });
  await page.locator(`[data-manager-pane="${ONE.id}"], [data-manager-pane]`).first().waitFor({ timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const panel = page.locator("[data-agents-left]").first();

  /* 1. The tab row. */
  const bar = await panel.locator("[data-docked-bar]").first().evaluate((nav) => [...nav.querySelectorAll("button")].map((b) => ({ words: b.textContent.trim(), title: b.getAttribute("title") ?? "", svg: !!b.querySelector("svg"), icon: b.getAttribute("data-panel-icon") })));
  const named = ["words", "rounds", "private", "made", "float"];
  check("1: the tab row is icon buttons with hover names (Words, Rounds, Private, What it made, Float)",
    named.every((n) => bar.some((b) => b.icon === n)) && bar.every((b) => b.svg && b.title && !/[a-z]{2}/i.test(b.words)), JSON.stringify(bar));
  check("1: no Merges button and no Mark up words in the tab row", (await panel.locator("[data-docked-bar] [data-manager-merges], [data-docked-bar] [data-manager-markup]").count()) === 0);
  check("1: mark 8: \"Give the site panel back\" is gone", (await panel.locator('[aria-label="Give the site panel back"]').count()) === 0);
  const pencil = panel.locator("[data-terminal-row] [data-manager-markup]");
  check("1: Mark up is a pencil on the terminal line, its name on hover", (await pencil.count()) === 1 && /Mark up/.test((await pencil.getAttribute("title")) ?? "") && (await pencil.locator("svg").count()) === 1);

  /* 2. The head's ⋯ and the fold toggle. */
  check("2: no ⋯, note box or Note on the head", (await panel.locator("[data-manager-head-more], [data-manager-head-note-text], [data-manager-head-note]").count()) === 0);
  const toggle = panel.locator("[data-manager-column-body] [data-manager-fold-toggle]");
  const openCount = () => panel.locator('[data-manager-pane-head][aria-expanded="true"]').count();
  const before = await openCount();
  check("2: one fold toggle at the foot of the chat list, after the chats", (await toggle.count()) === 1 && await toggle.evaluate((b) => { const panes = b.parentElement.querySelectorAll("[data-manager-pane]"); const last = panes[panes.length - 1]; return !!last && !!(last.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); }), `open before: ${before}`);
  await toggle.click(); await page.waitForTimeout(300);
  const folded = await openCount();
  await toggle.click(); await page.waitForTimeout(300);
  const reopened = await openCount();
  check("2: it folds every chat, then opens every chat", before >= 2 && folded === 0 && reopened === before, JSON.stringify({ before, folded, reopened }));

  /* 3. Each chat's one-line step. */
  const now = await panel.locator("[data-manager-pane]").evaluateAll((ps) => ps.map((p) => ({ line: p.querySelector("[data-manager-now]")?.textContent ?? "", all: p.textContent })));
  check("3: each chat shows its newest one-line step (its log's last line, else its timeline's), its steps and context once",
    now.some((t) => t.line === STEP && t.all.split("12/120 steps").length === 2 && /31% context/.test(t.all)) && now.some((t) => t.line === "Running the type check"), JSON.stringify(now.map((t) => t.line)));
  await toggle.click(); await page.waitForTimeout(300);
  const nowFolded = await panel.locator("[data-manager-pane] [data-manager-now]").count();
  check("3: the step line stays when the chats are folded", nowFolded >= 2, String(nowFolded));
  await toggle.click(); await page.waitForTimeout(300);

  /* 4. Mark up's queue on the terminal line. */
  const queue = await panel.locator("[data-terminal-row] [data-mark-queue]").evaluate((q) => {
    const caret = q.parentElement.querySelector("[data-terminal-caret]");
    return { kinds: [...q.querySelectorAll("[data-mark-symbol]")].map((s) => [s.getAttribute("data-mark-symbol"), getComputedStyle(s).color, s.getAttribute("title")]), beforeCaret: !!caret && !!(q.compareDocumentPosition(caret) & Node.DOCUMENT_POSITION_FOLLOWING) };
  }).catch((e) => ({ error: String(e) }));
  check("4: Mark up's edits queue on the terminal line before the cursor: a pencil (drawn), the blue crosshair (a pick)",
    queue.kinds?.length === 2 && queue.kinds[0][0] === "pencil" && queue.kinds[1][0] === "pick" && queue.kinds[1][1] === "rgb(58, 160, 255)" && /Move "Logo"/.test(queue.kinds[1][2] ?? "") && queue.beforeCaret, JSON.stringify(queue));
  await pencil.click();
  await page.locator("[data-markup-bar]").first().waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
  const addBar = await page.evaluate(() => ({ list: !!document.querySelector("[data-markup-list]"), note: !!document.querySelector("[data-markup-note]"), bundle: document.querySelector("[data-markup-bundle]")?.textContent ?? "", dock: document.querySelector("[data-markup-bar]")?.getAttribute("data-markup-bar") }));
  check("4: the Add bar shows no edit list and no note box", !addBar.list && !addBar.note, JSON.stringify(addBar));
  check("4: by Send, the bundling tip", addBar.bundle === "Mark everything first, then send once: one turn reads it all.", JSON.stringify(addBar));
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  if (await page.locator("[data-markup-close]").count()) await page.locator("[data-markup-close]").first().click().catch(() => {});

  /* A picture of the panel for the drawing loop, when asked: SHOT=<file.png>. */
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  /* 5. Colours. */
  const col = await panel.locator("[data-manager-column]").first().evaluate((s) => {
    const cs = getComputedStyle(s), head = s.querySelector("[data-manager-head]"), num = s.querySelector("[data-manager-cnumber]");
    const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
    return { outer: s.getAttribute("data-outer"), shadow: cs.boxShadow, tone: head?.getAttribute("data-tone") ?? "", nameLum: num ? lum(getComputedStyle(num).color) : 0 };
  });
  check("5: a black coordinator's panel keeps its edge: a light hairline and a light glow", col.outer === "#0b0b0d" && /0px 0px 0px 1px/.test(col.shadow) && !/rgba?\(11, 11, 13/.test(col.shadow), JSON.stringify(col));
  check("5: its molten head goes grey and its name reads on it", /grayscale\(1\)/.test(col.tone) && col.nameLum > 0.5, JSON.stringify(col));
  await page.locator("[data-agents-colours]").first().click();
  await page.locator("[data-qbar-colours]").waitFor({ timeout: 10_000 });
  const menu = await page.locator("[data-qbar-colours]").evaluate((m) => ({ swatches: [...m.querySelectorAll("[data-swatch]")].map((s) => s.getAttribute("data-swatch")), any: m.querySelector("[data-swatch-any]")?.textContent.trim() ?? "", anyVisible: (() => { const r = m.querySelector("[data-swatch-any]")?.getBoundingClientRect(); return !!r && r.width > 40 && r.height > 16; })() }));
  check("5: the colour menu has white, silver, graphite and black", ["white", "silver", "graphite", "black"].every((n) => menu.swatches.includes(n)), JSON.stringify(menu.swatches));
  check("5: \"Any colour\" is a visible, labelled button", menu.any === "Any colour" && menu.anyVisible, JSON.stringify(menu));
  const black = await page.locator(`[data-qbar-colour-row="${C15.id}"] [data-swatch="black"]`).evaluate((b) => ({ pressed: b.getAttribute("aria-pressed"), ring: getComputedStyle(b).boxShadow, tick: b.querySelector("svg") ? getComputedStyle(b.querySelector("svg")).color : "" }));
  check("5: the black swatch (C15's now) shows its tick and ring in a light colour", black.pressed === "true" && black.tick === "rgb(255, 255, 255)" && !/rgba?\(0, 0, 0/.test(black.ring), JSON.stringify(black));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
