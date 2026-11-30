#!/usr/bin/env node
/**
 * 🪟 PANEPOLISH2 (J's picks, 29-30 Nov 2026): pane look p3 and head look "now" are the defaults, landing once over a
 * look a browser kept from before (`pickedOnce`); the C-Panel cycler's ‹ › turn through open models ("missing my
 * cycle buttons for the models"); and J's 21:34 head marks: the emoji first, before the C number, with a menu of
 * emojis and marks (mark 1); no Private and no What-it-made keys (mark 2); Words always on, no key (mark 3); the cube
 * up beside Pictures and its one ? (mark 4); no chat cursors switch or ghost look (mark 5); no Settings key or page (mark 6).
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3287
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/panepolish2.mjs http://localhost:3287 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/panel/paneLook.ts, src/features/agents/panel/PaneNews.tsx, src/features/agents/picks.ts, src/features/agents/coordpanel/cycler/Cycler.tsx, src/features/agents/coordpanel/EmojiDrop.tsx, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => { try { return readFileSync(new URL(`../${p}`, import.meta.url), "utf8"); } catch { return ""; } };

/* ---- A. the rules and the source ---- */
const L = await import("../src/features/agents/panel/paneLook.ts").catch(() => null);
check("A. J's picks are the defaults: pane p3, head now", L?.DEFAULT_PANE_LOOK === "p3" && L?.DEFAULT_HEAD_LOOK === "now" && L?.paneLookOf("zz") === "p3");
const picks = src("src/features/agents/picks.ts");
check("A. both rounds are marked picked", /"panepolish-1": "p3"/.test(picks) && /"panepolish-2": "now"/.test(picks));
const news = src("src/features/agents/panel/PaneNews.tsx");
check("A. the picks land once over a kept look (pickedOnce)", /pickedOnce\("panepolish-1"\)[^]{0,120}PANE_LOOK_KEY, DEFAULT_PANE_LOOK/.test(news) && /pickedOnce\("panepolish-2"\)[^]{0,120}HEAD_LOOK_KEY, DEFAULT_HEAD_LOOK/.test(news));
const cyc = src("src/features/agents/coordpanel/cycler/Cycler.tsx");
check("A. the cycler's sides show for two or more models", /modelSides = !!model && models\.length > 1/.test(cyc) && /sides = modelSides \|\|/.test(cyc));
check("A. a model side singles out the next model, wrapping round", /\(i \+ d \+ models\.length\) % models\.length/.test(cyc) && /focusFloating\(next\.id\)/.test(cyc) && /data-model-turn/.test(cyc));
const am = src("src/features/agents/AgentsManager.tsx");
check("A. the emoji comes before the C number", /<EmojiDrop [^]{0,300}?<RenameLabel/.test(am));
check("A. no Words, Private or What-it-made key in the docked head", !/data-panel-icon="(words|private|made)"/.test(am));
check("A. no Settings key, no Settings page, no cursors switch in the head", !/<SettingsHeadKey/.test(am) && !/data-panel-slot="settings"/.test(am) && !/<LiveSwitch/.test(am));
check("A. the cube stands up beside Pictures and its ?, once", /<HeadButtons [^\n]*\n[^]{0,400}?data-head-asks[^]{0,300}?<CubeButton/.test(am) && !/data-head-questions/.test(am) && /col\.coord && !isDocked \? <CubeButton/.test(am));

/* ---- B. the panel ---- */
if (BASE && L) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 2, ...extra });
  const C = row(50, "Coordinator 50", "work", { kind: "coordinator", lane: "coordinator-50", code: "C50", emoji: "🧭", messages: [{ at: ago(4), text: "Four rounds are up for you." }] });
  const steps = (list) => list.map((text, i) => ({ at: ago(list.length * 2 - i * 2), text }));
  const HOME = row(51, "HOMEPAGE", "work", { code: "HOMEPAGE", emoji: "🏠", runBy: C.id, area: "Builder", contextPct: 43, note: "Your home page, rebuilt.",
    history: steps(["Read how the home page is put together", "Found the cause: the hero waits for a font that never loads", "Wrote the red test for the hero", "Changed the hero to draw before its font", "Queued for the lock", "Took a picture of the new hero", "Add after check and rerun on GPU"]) });
  const FRUIT = row(52, "FRUITPICK", "work", { code: "FRUITPICK", emoji: "🍓", runBy: C.id, area: "Builder", contextPct: 27,
    history: steps(["Read how card look G is drawn", "Check heavy lock", "Sketch nine question cards"]) });
  const WORK = row(53, "WORKSPACE3", "park", { code: "WORKSPACE3", emoji: "🧭", runBy: C.id, area: "Builder", contextPct: 41,
    history: steps(["Both runs are queued for the lock (probe first, then test)"]) });
  const MEND = row(54, "MENDMERGE5", "work", { code: "MENDMERGE5", emoji: "🧯", runBy: C.id, area: "Harness", report: "You get: clean merges again." });
  const opts = (tag) => ["a", "b"].map((k) => ({ key: k, label: `${tag} ${k}`, picture: `pics/${tag}-${k}.svg` }));
  const ROUNDS = ["one", "two", "three", "four", "five"].map((t, i) => ({ id: `r-${t}`, lane: [HOME, FRUIT, WORK][i % 3].lane, at: ago(5 + i * 9), title: `Round ${t}`, options: opts(t) }));
  const FEED = { decisions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C, HOME, FRUIT, WORK, MEND] }] };
  const svg = (tag) => `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#243a52"/><circle cx="300" cy="170" r="90" fill="#35c8ff" opacity=".5"/><text x="60" y="340" font-size="70" fill="#fff">${tag}</text></svg>`;
  /* Blue is only ever a beat: a working chat called a tool just now; one the feed calls working with no beat is idle. */
  const BEATS = () => [HOME, FRUIT].map((x) => ({ session: x.id, name: x.lane, at: Date.now() - 5_000 }));
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/([\w-]+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "x") }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("pp2")) { sessionStorage.setItem("pp2", "1"); localStorage.setItem("polio.manager.panelook", "now"); localStorage.removeItem("polio.picked.panepolish-1"); } } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-manager-pane]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const P = "[data-agents-left] ";
  const home = `${P}[data-manager-pane="${HOME.id}"]`;
  /* Open HOMEPAGE and FRUITPICK, as in J's picture. */
  for (const id of [HOME.id, FRUIT.id]) {
    const pane = page.locator(`${P}[data-manager-pane="${id}"]`).first();
    if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").first().click();
  }
  await page.waitForTimeout(500);
  const wear = async (key, v) => { await page.evaluate(([k, val]) => { localStorage.setItem(k, val); dispatchEvent(new Event("polio:looks")); }, [key, v]); await page.waitForTimeout(450); };
  const shot = async (name, sel) => { if (!SHOTS) return; const el = page.locator(sel).first(); if (await el.count()) await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const head = `${P}[data-manager-head]`;
  const look = await page.locator(`${P}[data-pane-look]`).first().getAttribute("data-pane-look");
  check("B. a browser that kept 'now' wears p3 after J's pick", look === "p3", String(look));
  const order = await page.evaluate((h) => { const e = document.querySelector(`${h} [data-manager-emoji-pick]`), c = document.querySelector(`${h} [data-manager-rename-press]`); return e && c ? !!(e.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) : null; }, head);
  check("B. the emoji sits before the C number", order === true, String(order));
  await page.locator(`${head} [data-manager-emoji-pick]`).first().click();
  const menu = await page.evaluate(() => ({ groups: document.querySelectorAll("[data-emoji-menu] [data-emoji-group]").length, picks: document.querySelectorAll("[data-emoji-menu] [data-emoji-pick]").length, typed: !!document.querySelector("[data-emoji-menu] [data-emoji-type]") }));
  check("B. a press opens emojis and marks in groups, with a box for any emoji", menu.groups >= 5 && menu.picks >= 60 && menu.typed, JSON.stringify(menu));
  await shot("emoji-menu", "[data-emoji-menu]");
  await page.locator('[data-emoji-menu] [data-emoji-pick="🦉"]').click();
  await page.waitForTimeout(300);
  const now = await page.locator(`${head} [data-manager-emoji-pick]`).first().getAttribute("data-manager-emoji");
  check("B. a pick shows at once and closes the menu", now === "🦉" && (await page.locator("[data-emoji-menu]").count()) === 0, String(now));
  const keys = await page.evaluate((h) => ({ words: document.querySelectorAll(`${h} [data-panel-icon="words"]`).length, priv: document.querySelectorAll(`${h} [data-panel-icon="private"]`).length, made: document.querySelectorAll(`${h} [data-panel-icon="made"]`).length, cursors: document.querySelectorAll(`${h} [data-livework-switch], ${h} [data-livework-look]`).length, settings: document.querySelectorAll(`${h} [data-settings-key], [data-cpanel-settings]`).length }), head);
  check("B. no Words, Private, What-it-made, cursor or Settings keys", Object.values(keys).every((n) => n === 0), JSON.stringify(keys));
  const asks = await page.evaluate((h) => { const a = document.querySelector(`${h} [data-head-asks]`); return a ? { q: a.querySelector("[data-head-questions]")?.getAttribute("data-head-questions") ?? null, cube: !!a.querySelector("[data-manager-cube]") } : null; }, head);
  check("B. the head has its cube group, and Pictures keeps the one ?", !!asks && asks.q === null, JSON.stringify(asks));
  await shot("head", head);
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
