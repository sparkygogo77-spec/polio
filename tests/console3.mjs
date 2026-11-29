#!/usr/bin/env node
/**
 * 🕹 CONSOLE3 (J, 28 Nov 2026, his marks on the C-Panel):
 *   B. "clicking on something needs to stop opening the settings tab"; "SETTINGS SHOULD BE WHERE LINE 11 IS" (the
 *      "+N" slot at the left of the coordinator's bottom terminal line);
 *   C. "The coordinator name here should be the same one as the C" (head and badge from one name);
 *   P3.1 no Merges or "Checks for you" graphs; P3.2 one context line per chat in its own colour, keyed by emoji.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/console3.mjs http://127.0.0.1:3116
 *
 * Covers: src/features/console/Outputs.tsx, src/features/console/chatColour.ts, src/features/console/settingsKey.tsx,
 * src/features/agents/AgentsLeft.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/manager.ts,
 * src/features/studio/page/StudioPage.tsx
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { openBoard } from "./lib/board.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = (process.argv[2] ?? "http://127.0.0.1:3116").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------ the made feed: J's coordinator as it is now */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k / 100), turns: 1, ...extra });
const C34 = row(34, "Coordinator 34", "work", { kind: "coordinator", lane: "coordinator", code: "COORDINATOR", emoji: "🧭" });
const A = row(2, "Console three", "work", { code: "CONSOLE3", emoji: "🕹", runBy: C34.id, contextPct: 30 });
const B = row(3, "Message box", "work", { code: "MSGBOX", emoji: "✉", runBy: C34.id, contextPct: 60 });
const C = row(4, "Icons", "need", { code: "ICONS", emoji: "🎨", runBy: C34.id, contextPct: 45 });
/* Working chats beat (a tool call in the last two minutes), or the feed draws them resting (`lanes.ts#withBeats`). */
const BEATS = () => [A, B].map((x) => ({ session: x.id, name: x.lane, at: Date.now() }));
const FEED = { decisions: [], merges: [{ n: 1, title: "x", state: "live", at: ago(9) }], checks: [{ id: "k", checked: false }], iterations: [], coordinators: [{ id: "c-all", name: "Coordinator 4", chats: [C34, A, B, C] }] };

/* ------------------------------------------------------------ 1. pure */
const M = await tryImport("../src/features/agents/manager.ts");
const K = await tryImport("../src/features/console/chatColour.ts");
const STATE = ["#ff4d4d", "#35c8ff", "#3dffae", "#6f7f99", "#ffb547"];
if (M?.coordName) {
  check("C: a coordinator still called COORDINATOR is named by its C badge", M.coordName({ label: "C34", coord: { code: "COORDINATOR" } }) === "C34");
  check("C: renamed with the badge, its new name is the one name", M.coordName({ label: "C34", coord: { code: "HELM", namedAt: ago(1) } }) === "HELM");
  check("C: its label carries that one name, never 'C34 · COORDINATOR'", M.coordLabel({ label: "C34", name: "x", coord: { code: "COORDINATOR", emoji: "🧭" } }) === "🧭 C34");
}
if (K?.chatColours) {
  const cols = K.chatColours([A, B, C].map((x) => ({ id: x.id, code: x.code })));
  const list = Object.values(cols);
  check("P3.2: each chat its own colour, no two the same", new Set(list).size === 3, list.join());
  check("P3.2: none is a state's colour", list.every((c) => !STATE.includes(c)), list.join());
  check("P3.2: a chat keeps its colour from one read to the next", JSON.stringify(K.chatColours([A, B, C].map((x) => ({ id: x.id, code: x.code })))) === JSON.stringify(cols));
}

/* ------------------------------------------------------------ 2. in the Builder */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (method === "POST") return json({ ok: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>stub</title>" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
await ctx.route("https://api.github.com/**", (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await openBoard(page, BASE, "pst");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 3, null, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(1500);

  /* P3.1 / P3.2: the graphs above the console. */
  const outs = await page.locator("[data-console-outputs] [data-console-output]").evaluateAll((e) => e.map((x) => x.getAttribute("data-console-output")));
  check("P3.1: only the context graph stands above the console (no Merges, no Checks for you)", outs.join() === "context", outs.join());
  await page.waitForSelector("[data-console-context-line]", { timeout: 20000 }).catch(() => {});
  const lines = await page.locator("[data-console-context-line]").evaluateAll((e) => e.map((x) => x.getAttribute("stroke")));
  check("P3.2: one line per working chat, each its own colour, none a state's", lines.length === 3 && new Set(lines).size === 3 && lines.every((c) => !STATE.includes(c)), lines.join());
  const key = await page.locator("[data-console-context-chat]").evaluateAll((e) => e.map((x) => ({ text: x.textContent, colour: x.getAttribute("data-colour") })));
  check("P3.2: a key of the chats' emoji under the lines, each in its line's colour", key.length === 3 && key.every((k, i) => k.colour === lines[i]) && /🕹/.test(key[0]?.text ?? ""), JSON.stringify(key));

  /* B: a press on a part does not open Settings. */
  const before = await page.locator("[data-cpanel-settings] [data-settings-page]").count();
  const part = page.locator("[data-node-id]").nth(2);
  await part.click({ force: true }); await page.waitForTimeout(1200);
  await page.locator("[data-node-id]").nth(4).click({ force: true }); await page.waitForTimeout(1200);
  const after = await page.locator("[data-cpanel-settings] [data-settings-page]").count();
  const dock = await page.locator("[data-agents-left]").count();
  check("B: pressing parts on the board opens neither the C-Panel nor its Settings", before === 0 && after === 0 && dock === 0, `settings ${before}→${after}, C-Panel ${dock}`);

  /* The C-Panel, opened by its own key. */
  await page.locator("[data-agents-button]").first().click(); await page.waitForTimeout(1500);
  await page.waitForSelector("[data-agents-left] [data-manager-cnumber]", { timeout: 20000 }).catch(() => {});

  /* C: the head's name is the C badge's. */
  const head = await page.evaluate(() => {
    const b = document.querySelector("[data-agents-left] [data-manager-cnumber]"), n = document.querySelector("[data-agents-left] [data-manager-head-name]");
    return { badge: b?.textContent?.trim() ?? "", name: n?.textContent?.trim() ?? "", label: n?.getAttribute("data-manager-coord-label") ?? "", head: document.querySelector("[data-agents-left] [data-manager-head]")?.textContent ?? "" };
  });
  check("C: the head shows the C badge's name and not COORDINATOR", /^C\d+$/.test(head.badge) && !/COORDINATOR/.test(head.head) && head.label === `🧭 ${head.badge}`, JSON.stringify(head));

  /* Part 5 (J, 28 Nov: "put it at the top near the chat slider and have the settings open in the body of the
     coordinator panel … not a whole another panel below it"): the key in the head beside the slider; Settings in the
     C-Panel's body in place of the chats; no second panel below. */
  const where = await page.evaluate(() => {
    const k = document.querySelector("[data-agents-left] [data-settings-head-key]"), room = document.querySelector("[data-agents-left] [data-head-room]");
    const kr = k?.getBoundingClientRect(), rr = room?.getBoundingClientRect();
    return { key: !!k, inHead: !!k?.closest("[data-manager-head]"), besideSlider: !!kr && !!rr && Math.abs(kr.top + kr.height / 2 - (rr.top + rr.height / 2)) < 20 && kr.left >= rr.right - 2 && kr.left - rr.right < 40,
      notInLine: !document.querySelector("[data-agents-left] [data-terminal-row] [data-cpanel-settings-open]"), all: document.querySelectorAll("[data-agents-left] [data-cpanel-settings-open]").length };
  });
  check("Part 5: the Settings key is in the C-Panel's head beside the chats slider, not on the terminal line, and the only one", where.key && where.inHead && where.besideSlider && where.notInLine && where.all === 1, JSON.stringify(where));
  const headKey = page.locator("[data-agents-left] [data-settings-head-key]");
  check("Part 5: the C-Panel opens on its chats, Settings shut", (await page.locator("[data-agents-left] [data-settings-page]").count()) === 0);
  await headKey.click(); await page.waitForTimeout(800);
  const body = await page.evaluate(() => {
    const pg = document.querySelector("[data-agents-left] [data-settings-page]"), chats = document.querySelector("[data-agents-left] [data-manager-column-body]");
    const left = document.querySelector("[data-agents-left]"), lr = left?.getBoundingClientRect(), col = document.querySelector("[data-agents-left] [data-manager-column]")?.getBoundingClientRect();
    return { open: !!pg, inBody: !!pg?.closest("[data-manager-column] [data-panel-slot='settings']"), chatsHidden: !!chats?.hidden, outside: document.querySelectorAll("[data-agents-left] > [data-cpanel-settings]").length,
      fullHeight: !!lr && !!col && col.bottom >= lr.bottom - 12 };
  });
  check("Part 5: pressed, Settings opens in the C-Panel's body in place of the chats (no panel below, no split)", body.open && body.inBody && body.chatsHidden && body.outside === 0 && body.fullHeight, JSON.stringify(body));
  await headKey.click(); await page.waitForTimeout(600);
  check("Part 5: pressed again, the chats come back", (await page.locator("[data-agents-left] [data-settings-page]").count()) === 0 && !(await page.locator("[data-agents-left] [data-manager-column-body]").evaluate((e) => e.hidden)));
  await page.locator("[data-node-id]").nth(3).click({ force: true }); await page.waitForTimeout(1200);
  check("B: with the C-Panel open and Settings folded, a part's press leaves it folded", (await page.locator("[data-cpanel-settings] [data-settings-page]").count()) === 0);

  /* One Draw (green coordinator 34's add, J: "mark and markup are for some reason two different things"; "the strokes
     are there just invisible"): the console's Draw is Mark up's pen, and a stroke shows over whatever it crosses. */
  await page.keyboard.press("Escape").catch(() => {});
  await page.locator("[data-control-console] [data-console-tool='draw']").first().click(); await page.waitForTimeout(800);
  const pen = await page.evaluate(() => ({ marking: document.querySelector("[data-console-markup]")?.getAttribute("aria-pressed"), pen: !!document.querySelector("[data-markup-tool='auto'][aria-pressed='true']"), route: document.querySelector("[data-control-console] [data-console-tool='draw']")?.getAttribute("data-console-route") ?? "" }));
  check("One Draw: the console's Draw opens Mark up with its pen, not the board's freehand pen", pen.marking === "true" && pen.pen && pen.route === "markup:auto", JSON.stringify(pen));
  const hole = await page.evaluate(() => { const h = document.querySelector("[data-markup-layer]")?.getAttribute("data-markup-hole"); return h ? h.split(",").map(Number) : null; });
  if (hole) {
    const [hx, hy, hw, hh] = hole;
    const y = hy + hh / 2, x0 = Math.max(10, hx - 90), x1 = hx + hw / 2;
    await page.mouse.move(x0, y - 40); await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(x0 + (x1 - x0) * i / 12, y - 40 + 40 * i / 12);
    await page.mouse.up(); await page.waitForTimeout(600);
  }
  const over = await page.evaluate((h) => {
    const svg = document.querySelector("[data-markup-ink-over]"), layer = document.querySelector("[data-markup-layer]");
    const line = svg?.querySelector("[data-markup-ink-line]"), r = line?.getBoundingClientRect();
    const z = (e) => Number(getComputedStyle(e).zIndex) || 0;
    return { over: !!svg, strokes: Number(svg?.getAttribute("data-markup-ink-over") ?? 0), above: !!svg && !!layer && z(svg) > z(layer), uncut: !!svg && getComputedStyle(svg).clipPath === "none", crosses: !!r && !!h && r.left < h[0] && r.right > h[0] + 10 };
  }, hole);
  check("One Draw: a stroke across the coordinator panel's line shows on top of it (drawn above the cut layer)", !!hole && over.over && over.strokes >= 1 && over.above && over.uncut && over.crosses, JSON.stringify({ hole, ...over }));
} catch (e) {
  check("ran to the end", false, String(e?.message ?? e).split("\n")[0]);
}
check("no page error", errors.length === 0, errors.slice(0, 3).join(" / "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
