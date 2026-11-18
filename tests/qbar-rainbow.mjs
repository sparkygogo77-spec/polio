#!/usr/bin/env node
/**
 * 📶 QBAR: A RAINBOW BAR PER WAITING CHANGE BESIDE THE GREEN COORDINATOR BUTTON, AND EACH COORDINATOR'S COLOUR FROM IT
 * (J, 18 Nov 2026: "give me something like this per task and put it next to the green coordinator button / then give
 * me some options on the coorinator button to assign the colors of my coorindators"; brief
 * Pleo/handovers/open/qbar-brief.md).
 *
 *   0. pure: a change's bar fills by its stage (and inside Building by its chat's steps), moves only while its chat
 *      works; "7 of 11"; a #hex becomes a colour pair; the Helper saves a colour press on the coordinator's row only;
 *   1. the Builder: "7 of 11" and seven bars sit right beside the green key, in the top row; the working chats'
 *      stripes slide, the held and chatless ones stand still; pressing a bar opens its card, and Open … chat opens
 *      the panel;
 *   2. the ▾ beside the key opens Coordinator colours; a swatch posts {kind: "colour", target, value} and the key and
 *      its tab take the colour at once; the board does not move.
 *
 *   npx next dev --webpack -p 3188     (this branch)
 *   node tests/qbar-rainbow.mjs http://localhost:3188
 *
 * Covers: src/features/queuebar/stage.ts, src/features/queuebar/QueueBars.tsx, src/features/queuebar/ColourMenu.tsx, src/features/agents/AgentsLeft.tsx, src/features/agents/manager.ts, src/features/studio/page/head.tsx, helper/server/lanes.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3188").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SHOTS = process.env.QBAR_SHOTS ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const ch = (k, code, emoji, state, steps, budget) => ({ id: uid(k), name: code, title: code, kind: "lane", state, code, emoji, steps, budget, lastSeen: new Date().toISOString(), turns: 1 });
/* The coordinator's file and chats as they stood on 18 Nov ~7:30 pm: 11 changes, 4 live, 7 waiting. */
const SKY = ch(1, "SKY", "🪐", "work", 108, 120), WORDS = ch(2, "WORDS", "✍️", "work", 152, 120), QBAR = ch(3, "QBAR", "📶", "work", 6, 120), NEWS = ch(4, "NEWS", "✨", "work", 32, 120);
const P = "2026-11-18T02:17:02.906Z";
const g = (id, state, chat, extra = {}) => ({ id, title: `Change ${id}`, state, chat: chat ? { code: chat.code, emoji: chat.emoji, id: chat.id } : null, edits: [{ press: P, n: [1] }], ...extra });
const STATUS = { updated: "2026-11-18T03:07:04.135Z", by: "coordinator 15", groups: [
  g("g1", "live", SKY), g("g2", "live", null), g("g3", "held", WORDS, { why: "105 is live; WORDS is folding it in", merge: 108 }), g("g4", "live", WORDS), g("g5", "live", null),
  g("g6", "not-started", null), g("g7", "building", SKY), g("g8", "building", WORDS), g("g9", "building", SKY), g("g10", "building", QBAR), g("g11", "building", NEWS),
] };

/* ------------------------------------------------------------ 0. pure */
const S = await import("../src/features/queuebar/stage.ts").catch((e) => { check("stage.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (S) {
  const chats = [SKY, WORDS, QBAR, NEWS];
  check("0: \"7 of 11\" changes waiting", S.countWords(STATUS.groups).words === "7 of 11");
  const b = (id) => S.stageOf(STATUS.groups.find((x) => x.id === id), S.chatOf(STATUS.groups.find((x) => x.id === id), chats));
  check("0: building fills past half by its chat's steps, and slides while the chat works", b("g7").stage === 2 && Math.abs(b("g7").fill - (2 + 0.9) / 4) < 1e-9 && b("g7").moving && Math.abs(b("g10").fill - (2 + 0.1) / 4) < 1e-9, JSON.stringify([b("g7"), b("g10")]));
  check("0: a held one stands still at Merging; one with no chat stands still at Sent", b("g3").stage === 3 && !b("g3").moving && b("g3").held && b("g6").stage === 0 && !b("g6").moving && b("g6").fill < 0.2);
  check("0: an idle chat's bar does not move", !S.stageOf(STATUS.groups[6], { ...SKY, state: "done" }).moving);
}
const M = await import("../src/features/agents/manager.ts").catch((e) => { check("manager.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (M) {
  const c = M.hexColours("#22D3C0");
  check("0: a #hex becomes a colour pair (lighter inner line, dark fill, the nearest molten block)", c?.outer === "#22d3c0" && c.block === "azure" && /^#[0-9a-f]{6}$/.test(c.inner) && c.inner !== c.outer && M.hexColours("teal") === null, JSON.stringify(c));
  check("0: a saved colour wins over the place's", M.rankColours(0, "#ff7ab8").outer === "#ff7ab8" && M.rankColours(0, "purple").outer === "#a06bff" && M.rankColours(1).outer === M.RANK_COLOURS[1].outer);
}
const HL = await import("../helper/server/lanes.ts").catch((e) => { check("helper lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (HL) {
  const dir = mkdtempSync(join(tmpdir(), "qbar-"));
  try {
    const lanes = join(dir, "lanes.json"), presses = join(dir, "console-presses.json");
    const C = { id: uid(15), name: "Coordinator 15", kind: "coordinator", state: "work" };
    writeFileSync(lanes, JSON.stringify({ updated: "x", coordinators: [{ id: "c", name: "Coordinator", chats: [C, SKY] }], iterations: [{ id: "keep" }] }, null, 1));
    const ok = HL.pressLanes(presses, { kind: "colour", target: C.id, value: "#22D3C0" });
    const after = JSON.parse(readFileSync(lanes, "utf8"));
    const row = JSON.parse(readFileSync(presses, "utf8")).at(-1);
    check("0: the Helper saves a colour press on the coordinator's lanes.json row, and keeps the press", ok.ok && after.coordinators[0].chats[0].colour === "#22d3c0" && after.iterations[0].id === "keep" && row.kind === "colour" && row.value === "#22d3c0", JSON.stringify({ ok, row }));
    check("0: only a coordinator takes a colour, and only as #rrggbb", HL.pressLanes(presses, { kind: "colour", target: SKY.id, value: "#000000" }).status === 400 && HL.pressLanes(presses, { kind: "colour", target: C.id, value: "teal" }).status === 400 && !("colour" in JSON.parse(readFileSync(lanes, "utf8")).coordinators[0].chats[1]));
    writeFileSync(lanes, "{ broken");
    check("0: a lanes.json that does not parse is never overwritten", HL.pressLanes(presses, { kind: "colour", target: C.id, value: "#2f7bff" }).status === 409 && readFileSync(lanes, "utf8") === "{ broken");
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* ------------------------------------------------------------ the Builder */
const errors = [];
const posts = [];
const C15 = { id: uid(15), name: "Coordinator 15", kind: "coordinator", state: "work", lane: "coordinator-15", code: "ALL", emoji: "🧭", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready." }] };
const C16 = { ...C15, id: uid(16), name: "Coordinator 16", lane: "coordinator-16" };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, C16, SKY, WORDS, QBAR, NEWS].map((x) => ({ ...x, runBy: C15.id })) }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/marks") return json({ ok: true, ...STATUS });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
const boxes = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })));
const rect = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);

let browser;
try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  /* J's browser has met his Helper, so the chats feed is read without the panel open. */
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-qbar-bar]").first().waitFor({ timeout: 60000 }).catch(() => {});
  /* The chats come with the lanes feed, a beat after the changes. */
  await page.waitForFunction(() => document.querySelector("[data-agents-keys]")?.getAttribute("data-agents-keys") === "2", null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "bars.png") });

  /* 1. Count and bars beside the key. */
  const head = await page.evaluate(() => { const q = document.querySelector("[data-qbar]"); return { waiting: q?.getAttribute("data-qbar-waiting"), all: q?.getAttribute("data-qbar-all"), words: q?.querySelector("[data-qbar-count]")?.textContent?.replace(/\s+/g, " ").trim(), bars: [...document.querySelectorAll("[data-qbar-bar]")].map((b) => [b.getAttribute("data-qbar-bar"), b.getAttribute("data-stage"), b.getAttribute("data-moving")]) }; });
  check("1: \"7 of 11\" and one bar per waiting change", head.waiting === "7" && head.all === "11" && /^7s*of 11$/.test(head.words ?? "") && head.bars.length === 7, JSON.stringify(head));
  const key = await rect(page, "[data-agents-key]"), bars = await rect(page, "[data-qbar]");
  check("1: the bars sit right beside the green key, in the top row", key && bars && bars.x > key.r && bars.x - key.r < 70 && Math.abs((bars.y + bars.h / 2) - (key.y + key.h / 2)) < 6 && bars.b < 48, JSON.stringify({ key, bars }));
  const moving = Object.fromEntries(head.bars.map(([id, , m]) => [id, m]));
  check("1: working chats' stripes slide; the held and chatless ones stand still", moving.g7 === "1" && moving.g11 === "1" && moving.g3 === "0" && moving.g6 === "0", JSON.stringify(moving));
  const anim = await page.evaluate(() => { const f = document.querySelector('[data-qbar-bar="g7"] [data-qbar-fill]'), s = document.querySelector('[data-qbar-bar="g6"] [data-qbar-fill]'); return [getComputedStyle(f).animationName, getComputedStyle(s).animationName, f.getBoundingClientRect().width, s.getBoundingClientRect().width]; });
  check("1: a sliding bar really animates and is fuller than one nobody took", anim[0] === "qbar-slide" && anim[1] === "none" && anim[2] > anim[3] * 4, JSON.stringify(anim));
  const before = await boxes(page);
  await page.locator('[data-qbar-bar="g7"]').click();
  const card = await page.locator('[data-qbar-card="g7"]').textContent().catch(() => "");
  check("1: pressing a bar opens its card (its chat, stage, edits)", /SKY/.test(card) && /Building/.test(card) && /1 in 1 send/.test(card), card);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "card.png") });
  await page.locator("[data-qbar-chat]").click();
  await page.waitForTimeout(800);
  check("1: Open SKY's chat opens the coordinator panel and closes the card", (await page.locator("[data-qbar-card]").count()) === 0 && (await page.locator("[data-agents-key]").getAttribute("aria-pressed")) === "true");
  await page.locator("[data-agents-key]").click();
  await page.waitForTimeout(800);

  /* 2. Colours. */
  await page.locator("[data-agents-colours]").click();
  const rows = await page.locator("[data-qbar-colour-row]").count();
  check("2: ▾ opens Coordinator colours with a row per live coordinator and its swatches", rows === 2 && (await page.locator(`[data-qbar-colour-row="${C15.id}"] [data-swatch]`).count()) === 8, String(rows));
  await page.locator(`[data-qbar-colour-row="${C16.id}"] [data-swatch="pink"]`).click();
  await page.waitForTimeout(500);
  const press = posts.find((p) => p.kind === "colour");
  const tab = await page.locator(`[data-agents-tab-coord="${C16.id}"]`).getAttribute("data-colour");
  check("2: a swatch posts {kind: colour, target, value} and the tab takes it at once", press?.target === C16.id && press?.value === "#ff7ab8" && tab === "#ff7ab8", JSON.stringify({ press, tab }));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "colours.png") });
  await page.keyboard.press("Escape");
  check("2: the bars and the menu never move the board", before === (await boxes(page)));
  await ctx.close();
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
