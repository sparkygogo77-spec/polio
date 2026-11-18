#!/usr/bin/env node
/**
 * LEFTDOCK (J, 2026-11-15; Pleo/handovers/open/dockleft/j-words.md, lines 1 to 7, 9, 11, 12, 14): the coordinator
 * panel opens on the left of the board.
 *
 *   1/14. the green flag key at the far right of the board's tool row is the Agents button, for the first coordinator;
 *   2.    every other live coordinator is a tab beside it, in its colour (green, blue, yellow, red; a row's own wins);
 *   3/4.  no red question ball, no Agents button in the top bar, no dock on the right;
 *   5.    a press opens that coordinator's panel on the left, in the site panel's place; the board is never covered,
 *         at 1280 and at 1920; the same press again gives the site panel back;
 *   6/9.  the panel is the Manager's column for that coordinator, one column;
 *   7.    the helper is the key's outline, its state on the key; one press in the panel starts it when it is off;
 *   11.   dragging the panel's edge sizes it, kept in this browser, and the board refits;
 *   12.   the ring sits small over the board's top right corner, inside the board's box.
 *   8/10 (⬛ VOID's pieces, wired here): collapsed, the head over the coordinator's messages, every one of them whole;
 *         extended, the column with every chat; the foot opens the page of what the coordinator made.
 *   steps (coordinator 11's added item): a pane whose row has steps, budget and contextPct shows them, amber past
 *         the budget; a row without them shows nothing new.
 *
 *   npx next dev --webpack -p 3101     (or a build of this branch)
 *   node tests/left-dock.mjs http://127.0.0.1:3101
 *
 * Covers: src/features/agents/AgentsLeft.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/manager.ts, src/features/agents/store.ts, src/features/studio/page/StudioPage.tsx, src/features/studio/page/toolbar.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3101").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------ the made feed: three live coordinators */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const MSGS = Array.from({ length: 7 }, (_, i) => ({ at: ago(70 - i * 10), text: `Message ${i + 1} from the coordinator, whole.` }));
const C11 = row(11, "Coordinator 11", "work", { kind: "coordinator", lane: "coordinator-11", code: "PIONEER", emoji: "🧽", note: "Steering the lanes.", messages: MSGS });
const C12 = row(12, "Coordinator 12", "work", { kind: "coordinator", lane: "coordinator-12", code: "SECOND", emoji: "🛰️" });
const C13 = row(13, "Coordinator 13", "need", { kind: "coordinator", lane: "coordinator-13", code: "THIRD", emoji: "🧭", colour: "red" });
const C9 = row(9, "Coordinator 9", "done", { kind: "coordinator", lane: "coordinator-9", code: "OLD" });
const LEFT = row(21, "Left dock", "work", { code: "LEFTDOCK", emoji: "🟩", runBy: C11.id, area: "Builder", note: "Building the panel.", steps: 52, budget: 40, contextPct: 63.4 });
const VOID = row(22, "Void", "need", { code: "VOID", emoji: "⬛", runBy: C11.id, area: "Builder", note: "The message void." });
const DONE = row(23, "Done one", "done", { code: "DONE", runBy: C11.id, lastSeen: ago(90), report: "You get: a finished thing." });
const OTHER = row(24, "Other lane", "work", { code: "OTHER", runBy: C12.id });
const FEED = {
  decisions: [{ id: "q-void", order: 1, about: "void", question: "Black or deep blue?", options: [{ key: "a", label: "Black" }, { key: "b", label: "Blue" }], answer: "", answeredAt: "", asked: ago(5) }],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C11, C12, C13, C9, LEFT, VOID, DONE, OTHER] }],
};

/* ------------------------------------------------------------ 1. pure: the colours */
const M = await tryImport("../src/features/agents/manager.ts");
const L = await tryImport("../src/features/agents/lanes.ts");
if (M?.rankColours && L?.readFeed) {
  const words = [0, 1, 2, 3].map((k) => M.rankColours(k).outer);
  check("2: the live coordinators are green, blue, yellow, red by their place", words.join() === [M.NAMED_COLOURS.green.outer, M.NAMED_COLOURS.blue.outer, M.NAMED_COLOURS.yellow.outer, M.NAMED_COLOURS.red.outer].join(), words.join());
  const cols = M.columnsOf(L.readFeed(FEED));
  const st = M.stepsOf(L.readFeed(FEED).coordinators[0].chats.find((x) => x.id === LEFT.id));
  check("steps: steps against the budget and the context, amber past the budget; nothing for a row without them", st?.words === "52/40 steps · 63% context" && st.over === true && M.stepsOf(L.readFeed(FEED).coordinators[0].chats.find((x) => x.id === VOID.id)) === null, JSON.stringify(st));
  check("2: oldest first, and a row's own colour wins over its place", cols.map((c) => c.label).join() === "C11,C12,C13" && cols[0].colours.outer === M.NAMED_COLOURS.green.outer && cols[1].colours.outer === M.NAMED_COLOURS.blue.outer && cols[2].colours.outer === M.NAMED_COLOURS.red.outer, cols.map((c) => `${c.label}:${c.colours.outer}`).join());
}

/* ------------------------------------------------------------ 2. in the Builder */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
let healthy = true;
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (!healthy) return r.abort();
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
const overlaps = (a, b) => !!a && !!b && a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;

try {
  const origin = new URL(BASE).origin;
  for (const [W, H] of [[1280, 800], [1920, 1080]]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: "reduce" });
    await standIn(ctx, origin);
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${W}: ${e.message}`));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    const key = page.locator("[data-agents-key]");
    const there = await key.waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
    /* J's Mark up (17 Nov 2026) moved the key from the tool row's right end up into the top bar's far left (`tests/topbar-cycle.mjs`). */
    check(`1 @${W}: the green key is in the top bar`, there && (await page.locator("[data-app-topbar] [data-agents-key]").count()) === 1 && (await page.locator("[data-studio-bar] [data-agents-key]").count()) === 0);
    if (!there) { await ctx.close(); continue; }
    const bar = await box(page, "[data-app-topbar]"), kb = await box(page, "[data-agents-key]");
    check(`1 @${W}: at its far left`, !!bar && !!kb && kb.x - bar.x < 200, `bar starts ${bar?.x}, key starts ${kb?.x}`);
    check(`3/4 @${W}: no question ball, one Agents button, no dock on the right`,
      (await page.locator("[data-agents-pie], [data-agents-dock]").count()) === 0 && (await page.locator("[data-agents-button]").count()) === 1 );
    await page.waitForSelector("[data-agents-tab-coord]", { timeout: 20_000 }).catch(() => {});
    const tabs = await page.$$eval("[data-agents-tab-coord]", (els) => els.map((e) => ({ id: e.getAttribute("data-agents-tab-coord"), colour: e.getAttribute("data-colour") })));
    check(`2 @${W}: one tab per other live coordinator, in its colour, oldest first`, tabs.map((t) => t.id).join() === [C12.id, C13.id].join() && tabs[0]?.colour === "#2f7bff" && tabs[1]?.colour === "#ff4a3d", JSON.stringify(tabs));
    await page.waitForFunction(() => document.querySelector("[data-agents-key]")?.getAttribute("data-agents-helper-mark") === "paired", null, { timeout: 15_000 }).catch(() => {});
    check(`7 @${W}: the helper's state is the key's outline`, (await key.getAttribute("data-agents-helper-mark")) === "paired");

    /* 5: the press */
    const sideBefore = await box(page, "[data-side-panel]");
    const boardBefore = await box(page, "[data-studio-scroll]");
    await key.click();
    const opened = await page.locator("[data-agents-left]").waitFor({ timeout: 15_000 }).then(() => true).catch(() => false);
    check(`5 @${W}: the press opens the panel on the left, in the site panel's place`, opened && !(await page.locator("[data-side-panel]").count()), `side before ${JSON.stringify(sideBefore)}`);
    await page.waitForSelector("[data-manager-column]", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(400);
    const pan = await box(page, "[data-agents-left]"), board = await box(page, "[data-studio-scroll]");
    check(`5 @${W}: the panel stands at the left wall, the board to the right of it, never covered`, !!pan && pan.x <= 1 && !!board && board.x >= pan.r - 1 && !overlaps(pan, board) && board.r <= W + 0.5, `panel ${JSON.stringify(pan)} board ${JSON.stringify(board)} was ${JSON.stringify(boardBefore)}`);
    const covering = await page.evaluate(() => {
      /* Nothing fixed over the board but the small ring: probe the board's middle and its lower corners. */
      const b = document.querySelector("[data-studio-scroll]").getBoundingClientRect();
      const pts = [[b.x + b.width / 2, b.y + b.height / 2], [b.x + 20, b.bottom - 20], [b.right - 20, b.bottom - 20]];
      return pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e && !e.closest("[data-studio-scroll]") ? (e.closest("[data-agents-left],[data-agents-manager],aside,section")?.outerHTML.slice(0, 80) ?? e.tagName) : ""; }).filter(Boolean);
    });
    check(`5 @${W}: nothing stands over the board`, covering.length === 0, covering.join(" | "));
    const cols = await page.$$eval("[data-manager-column]", (els) => els.map((e) => e.getAttribute("data-label")));
    check(`6/9 @${W}: the panel is the first coordinator's column, alone`, cols.join() === "C11" && (await page.getAttribute("[data-agents-left]", "data-coord")) === C11.id, cols.join());
    check(`6 @${W}: VOID's slot is there, and What it made is one press in the tab bar (🪐 SKY)`, (await page.locator("[data-agents-left] [data-panel-slot=void]").count()) === 1 && (await page.locator("[data-agents-left] [data-docked-bar] [data-docked-products]").count()) === 1);
    if (W === 1280) {
      /* 8/10: VOID's pieces in the slots. Collapsed first (kept per browser; it starts collapsed). */
      await page.waitForSelector("[data-agents-left] [data-panel-slot=void] [data-message-void]", { timeout: 15_000 }).catch(() => {});
      const said = await page.$$eval("[data-agents-left] [data-message-void] [data-void-text]", (els) => els.map((e) => e.textContent));
      check("8: collapsed, the coordinator's messages fill the panel under its head, all seven whole (not the reader's five)", MSGS.every((m) => said.includes(m.text)) && (await page.locator("[data-agents-left] [data-manager-column-body]").isHidden()), `${said.length} lines`);
      await page.locator("[data-docked-collapse]").click();
      await page.waitForSelector("[data-agents-left] [data-manager-pane]", { timeout: 10_000 }).catch(() => {});
      check("9: extended, the column with its chats; the void put away", (await page.locator("[data-agents-left] [data-manager-pane]").count()) >= 2 && (await page.locator("[data-agents-left] [data-message-void]").count()) === 0);
      const steps = await page.getAttribute(`[data-manager-pane="${LEFT.id}"] [data-manager-steps]`, "data-manager-steps").catch(() => null);
      check("steps: the pane shows steps against budget and context used, amber past the budget; the other pane shows none", steps === "over" && ((t) => t.includes("52/40 steps · 63% context"))((await page.locator(`[data-manager-pane="${LEFT.id}"] [data-manager-steps]`).textContent()) ?? "") && (await page.locator(`[data-manager-pane="${VOID.id}"] [data-manager-steps]`).count()) === 0, String(steps));
      await page.locator("[data-agents-left] [data-docked-products]").click();
      await page.waitForSelector("[data-agents-left] [data-products-line]", { timeout: 10_000 }).catch(() => {});
      check("10: the foot opens the page of what the coordinator made, a line per finished chat", (await page.locator(`[data-agents-left] [data-products-line="${DONE.id}"]`).count()) === 1 && (await page.locator("[data-agents-left] [data-panel-slot=products]").count()) === 1);
      await page.locator("[data-docked-collapse]").click();
      await page.waitForSelector("[data-agents-left] [data-message-void]", { timeout: 10_000 }).catch(() => {});
    }
    /* 🪐 SKY (J, 18 Nov, edit 4): the ring board moved from the board's corner to the panel's top left, above the coordinator. */
    await page.waitForSelector("[data-agents-left] [data-ring-top] [data-lanes-sun]", { timeout: 15_000 }).catch(() => {});
    const ring = await box(page, "[data-agents-left] [data-ring-top]"), col0 = await box(page, "[data-agents-left] [data-manager-column]");
    check(`12 @${W}: the ring board sits at the panel's top left, above the coordinator`, !!ring && !!col0 && ring.x <= col0.x + 12 && ring.b <= col0.y + 1, `ring ${JSON.stringify(ring)} column ${JSON.stringify(col0)}`);

    /* 11: the edge */
    const edge = await box(page, "[data-agents-left] [data-side-edge]");
    if (edge) {
      await page.mouse.move(edge.x + edge.w / 2, edge.y + 200);
      await page.mouse.down();
      await page.mouse.move(edge.x + edge.w / 2 + 120, edge.y + 200, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(300);
    }
    const pan2 = await box(page, "[data-agents-left]"), board3 = await box(page, "[data-studio-scroll]");
    const kept = await page.evaluate(() => localStorage.getItem("polio.agents.leftWidth"));
    check(`11 @${W}: dragging the edge widens the panel and the board refits beside it`, !!edge && !!pan2 && Math.abs(pan2.w - pan.w - 120) <= 4 && !!board3 && board3.x >= pan2.r - 1 && board3.r <= W + 0.5 && Number(kept) === Math.round(pan2.w), `was ${pan?.w}, now ${pan2?.w}, kept ${kept}, board ${JSON.stringify(board3)}`);
    const frame = await box(page, "[data-frame]");
    check(`5 @${W}: the site is whole in the board beside the panel`, !!frame && frame.x >= board3.x - 1 && frame.r <= board3.r + 1, `frame ${JSON.stringify(frame)} board ${JSON.stringify(board3)}`);

    /* 2: a tab swaps the panel; the same tab again gives the site panel back */
    await page.locator(`[data-agents-tab-coord="${C12.id}"]`).click();
    await page.waitForFunction((id) => document.querySelector("[data-agents-left]")?.getAttribute("data-coord") === id, C12.id, { timeout: 10_000 }).catch(() => {});
    const cols2 = await page.$$eval("[data-manager-column]", (els) => els.map((e) => e.getAttribute("data-label")));
    check(`2 @${W}: a tab opens that coordinator's panel in place of the other`, (await page.getAttribute("[data-agents-left]", "data-coord")) === C12.id && cols2.join() === "C12", cols2.join());
    await page.locator(`[data-agents-tab-coord="${C12.id}"]`).click();
    await page.waitForTimeout(400);
    check(`5 @${W}: the same press again gives the site panel back`, (await page.locator("[data-agents-left]").count()) === 0 && (await page.locator("[data-side-panel]").count()) >= 1);

    if (W === 1280) {
      /* 7: the helper off: a red outline, and one press in the panel starts it */
      healthy = false;
      await page.waitForFunction(() => document.querySelector("[data-agents-key]")?.getAttribute("data-agents-helper-mark") === "off", null, { timeout: 20_000 }).catch(() => {});
      check("7: the helper off shows on the key", (await key.getAttribute("data-agents-helper-mark")) === "off");
      const told = await key.getAttribute("aria-label");
      check("7: last heard from is in the key's words", /last heard from/.test(told ?? ""), told ?? "");
      await key.click();
      await page.locator("[data-agents-left]").waitFor({ timeout: 10_000 }).catch(() => {});
      check("7: the panel offers one press to start the helper", (await page.getAttribute("[data-agents-left] [data-agents-start]", "href").catch(() => null)) === "polio-helper://start");
      healthy = true;
    }
    await ctx.close();
  }
} catch (e) {
  check("the run finished", false, String(e?.stack ?? e).slice(0, 400));
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
