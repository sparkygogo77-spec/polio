#!/usr/bin/env node
/**
 * 🧩 PANELCLICK (J, 11 Dec 2026): the C-Panel's chat panes open and close right, the Everything list redone, every font
 * setting in the right-click (wheel) menu, and Draw folded into Mark up. One check per point:
 *   1. panes start folded, with no pink "questions for you" bar anywhere;
 *   2. a press on the pane's status lines opens the WHOLE pane (feed, the line J types in); a press on it again closes it
 *      (08:56: "it cant be reclosed"); the head does the same; a press in the typing line keeps it open;
 *   3. the cube drops this chat's questions down under the status lines without opening the pane; again, they go;
 *   4. the Everything list: a thin edge, three tabs (one list at a time), questions in age groups with the newest open,
 *      a card with the whole question beside a row under the pointer, search counts on every tab;
 *   5. the right-click menu paints a line's highlight (the colour behind the words), and has letter spacing, line
 *      height, italic, underline and capitals;
 *   6. the top bar has no Draw button; Mark up's bar has the drawing pad.
 *
 *   npx next dev --webpack -p 3319
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/panelclick.mjs http://localhost:3319 [--shots dir]
 *
 * Fixture feed only; every Helper call is answered here. Covers AgentsManager.tsx (Pane), panel/PaneQuestionAll.tsx,
 * panel/fontboard/LookMenu.tsx, panel/partLook.ts, panel/fontboard/anyPart.ts, panel/FeedBox.tsx, markup/MarkupLayer.tsx,
 * drawpad/index.ts.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : "");
const BASE = (process.argv[2] ?? "http://localhost:3319").replace(/\/$/, "");
const SHOTS = arg("--shots");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const hist = (lines) => lines.map(([m, text]) => ({ at: ago(m), text }));
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const GZ = row(41, "Gzthree", "need", { code: "GZTHREE", emoji: "🦖", runBy: C32.id, area: "Models", history: hist([[30, "Started with kit modelling-lane."], [20, "Wrote gzthree.md"], [9, "Rounds posted: three walks"]]), last: "Three walks are up for you to pick." });
const BAT = row(43, "Batpane", "work", { code: "BATPANE", emoji: "🦇", runBy: C32.id, area: "Models", history: hist([[15, "Changing the glide"], [4, "Glide tried again"]]) });
const pic = (k) => `pics/${k}.svg`;
const opts = (keys) => keys.map(([c, l], i) => ({ key: String.fromCharCode(65 + i), label: l, picture: pic(c) }));
const ROUNDS = [
  { id: "gz-walk", lane: "gzthree", at: ago(20), title: "Design 02: three walks, pick the one that feels heavy", options: opts([["a", "Stomp"], ["b", "Plod"], ["c", "Lope"]]) },
  { id: "bat-glide", lane: "batpane", at: ago(60 * 30), title: "The bat-man's glide, try 2", options: opts([["d", "Glide"], ["e", "Swoop"]]) },
  { id: "c-old", lane: "coordinator-32", at: ago(60 * 70), title: "Your old lantern colours, three takes from close to bold", options: opts([["f", "Warm"], ["g", "Cold"]]) },
];
const FEED = { decisions: [], questions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C32, GZ, BAT] }] };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="140"><rect width="220" height="140" fill="#8fd3ff"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
/* The browser line can take longer than a quiet dev server is let live: a runner may start the server only once this
   says the browser is ready; the test then waits (up to 6 min) for the server to answer. */
console.log("BROWSER-READY");
for (let i = 0; i < 180; i++) { try { const r = await fetch(`${BASE}/api/version`); if (r.ok) break; } catch { /* not up yet */ } await new Promise((ok) => setTimeout(ok, 2000)); }
const errors = [];
const L = "[data-agents-left]";
async function open() {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg });
  const lanes = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/watch") return json({ ok: true, at: Date.now(), lanes: {} });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: lanes });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: lanes }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* none */ } addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 240_000 });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  await page.locator(`${L} [data-manager-pane="${GZ.id}"]`).first().waitFor({ timeout: 20_000 });
  await page.waitForTimeout(800);
  return { ctx, page };
}
const pane = (id) => `${L} [data-manager-pane="${id}"]`;
const shot = async (page, name, clip) => { if (!SHOTS) return; mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name), ...(clip ? { clip } : {}) }); };

try {
  const { page } = await open();
  const G = pane(GZ.id);
  const state = async () => page.locator(G).first().evaluate((el) => ({ open: el.getAttribute("data-open"), box: el.querySelector("[data-chat-box]")?.getAttribute("data-chat-box") ?? null, say: !!el.querySelector("[data-manager-say]"), asks: !!el.querySelector("[data-pane-asks-under]") }));

  /* 1. Folded, no pink bar. */
  const s0 = await state();
  const bars = await page.locator(`${L} [data-pane-asks-bar]`).count();
  check("1 panes start folded; no pink questions bar", s0.open === "0" && s0.box === "shut" && !s0.say && bars === 0, JSON.stringify({ ...s0, bars }));
  await shot(page, "1-folded.png");

  /* 2. One press opens the whole pane, another closes it. */
  /* The head off the name (the name is a link to the chat): three quarters across, on the status words. */
  const headPress = async () => { const h = page.locator(`${G} [data-manager-pane-head]`).first(); const b = await h.boundingBox(); await h.click({ position: { x: Math.round(b.width * 0.75), y: Math.min(9, b.height / 2) } }); };
  const hit = await page.locator(`${G} [data-chat-box="shut"]`).first().evaluate((el) => { const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t ? `${t.tagName}.${[...t.attributes].map((a) => a.name).join(",")}` : "none"; });
  await page.locator(`${G} [data-chat-box="shut"]`).first().click();
  await page.waitForTimeout(300);
  const s1 = await state();
  await shot(page, "2-open.png");
  if (!s1.say) console.log("  (press landed on", hit, ")");
  await page.locator(`${G} [data-manager-say]`).first().click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(200);
  const s1b = await state();
  await page.locator(`${G} [data-card-terminal]`).first().click({ position: { x: 30, y: 6 } });
  await page.waitForTimeout(300);
  const s2 = await state();
  await headPress();
  await page.waitForTimeout(300);
  const s3 = await state();
  await headPress();
  await page.waitForTimeout(300);
  const s4 = await state();
  check("2 a press on the status lines opens the whole pane; a press on it again closes it; the head too; typing keeps it open",
    s1.open === "1" && s1.box === "open" && s1.say && s1b.open === "1" && s2.open === "0" && s2.box === "shut" && s3.open === "1" && s4.open === "0",
    JSON.stringify({ s1, s1b, s2, s3, s4 }));

  /* 3. The cube drops the questions down, the pane stays folded. */
  await page.locator(`${G} [data-manager-cube]`).first().evaluate((e) => e.click());
  await page.waitForTimeout(500);
  const c1 = await state();
  await shot(page, "3-cube.png");
  await page.locator(`${G} [data-manager-cube]`).first().evaluate((e) => e.click());
  await page.waitForTimeout(500);
  const c2 = await state();
  check("3 the cube drops this chat's questions under the status lines (pane still folded); again, they go", c1.asks && c1.open === "0" && !c2.asks, JSON.stringify({ c1, c2 }));
  await page.keyboard.press("Escape");

  /* 4. Everything. */
  await page.locator(`${L} [data-head-asks] [data-manager-cube]`).first().evaluate((e) => e.click());
  await page.waitForSelector("[data-all-in-one]", { timeout: 8000 }).catch(() => {});
  const all = await page.locator("[data-all-in-one]").first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { edge: cs.borderTopWidth, tabs: el.querySelectorAll("[data-all-tab-key]").length, groups: [...el.querySelectorAll("[data-all-group]")].map((g) => `${g.getAttribute("data-all-group")}:${g.getAttribute("data-open")}`), rows: el.querySelectorAll("[data-all-ask]").length, pics: el.querySelectorAll("[data-all-ask-face] img").length, pages: el.querySelectorAll("[data-all-page]").length };
  }).catch((e) => ({ err: String(e) }));
  await page.locator("[data-all-ask]").first().hover();
  await page.waitForTimeout(250);
  const cardOn = await page.locator("[data-all-card]").count();
  await shot(page, "4-everything.png");
  await page.locator('[data-all-tab-key="pages"]').click();
  await page.waitForTimeout(400);
  const pagesNow = { pages: await page.locator("[data-all-page]").count(), asks: await page.locator("[data-all-ask]").count() };
  await page.locator("[data-all-in-one-find]").fill("walk");
  await page.waitForTimeout(250);
  const counts = await page.locator("[data-all-tab-count]").allInnerTexts();
  check("4 Everything: a thin edge, three tabs, age groups with only the newest open, pictures, a card on hover, search counts on each tab",
    all.edge === "1px" && all.tabs === 3 && all.groups?.[0]?.endsWith(":1") && all.groups.slice(1).every((g) => g.endsWith(":0")) && all.rows >= 1 && all.pics >= 1 && all.pages === 0 && cardOn === 1 && pagesNow.pages > 0 && pagesNow.asks === 0 && counts[0] === "1",
    JSON.stringify({ all, cardOn, pagesNow, counts }));
  await page.locator("[data-all-in-one-close]").click();
  await page.waitForTimeout(200);

  /* 5. The right-click menu: highlight and the website settings. */
  const line = page.locator(`${G} [data-one-line] [data-one-words]`).first();
  await line.click({ button: "right" });
  await page.waitForSelector("[data-panelfont-menu]", { timeout: 5000 }).catch(() => {});
  /* 📝 NOTELINE: the settings are sorted under the wheel's keys; each is looked for under its own. */
  const missing = [];
  for (const [k, marks] of [["size", ["data-panelfont-spacing", "data-panelfont-leading"]], ["style", ["data-panelfont-italic", "data-panelfont-underline", "data-panelfont-caps"]], ["colour", ["data-panelfont-paint"]]]) {
    await page.locator(`[data-shard="${k}"]`).click();
    for (const a of marks) if (!(await page.locator(`[${a}]`).count())) missing.push(a);
  }
  await page.locator('[data-panelfont-paint="mark"]').click();
  await page.locator("[data-huefont-hex]").fill("#00ff00");
  await page.locator('[data-shard="size"]').click();
  await page.locator("[data-panelfont-spacing]").fill("10");
  await page.locator('[data-shard="style"]').click();
  await page.locator("[data-panelfont-italic]").click();
  await page.waitForTimeout(300);
  await shot(page, "5-menu.png");
  const lineLook = await page.locator(`${G} [data-one-line] [data-one-words]`).first().evaluate((el) => { const li = el.closest("[data-one-line]"), a = getComputedStyle(el), b = getComputedStyle(li); return { words: a.backgroundColor, line: b.backgroundColor, italic: a.fontStyle, spacing: a.letterSpacing }; });
  await page.locator('[data-shard="colour"]').click();
  if (!(await page.locator("[data-panelfont-mark-none]").count())) await page.locator('[data-panelfont-paint="mark"]').click();
  await page.locator("[data-panelfont-mark-none]").click();
  await page.waitForTimeout(200);
  const noneLook = await page.locator(`${G} [data-one-line] [data-one-words]`).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  check("5 the right-click menu paints the highlight behind the words (or none), with letter spacing, line height, italic, underline and capitals",
    missing.length === 0 && lineLook.words === "rgb(0, 255, 0)" && lineLook.line === "rgb(0, 255, 0)" && lineLook.italic === "italic" && lineLook.spacing !== "normal" && noneLook === "rgba(0, 0, 0, 0)",
    JSON.stringify({ missing, lineLook, noneLook }));
  await page.locator('[data-shard="more"]').click();
  await page.locator("[data-part-look-reset]").click().catch(() => {});
  await page.keyboard.press("Escape");

  /* 6. Draw is in Mark up. */
  const drawTop = await page.locator("[data-drawpad-button]").count();
  await page.locator("[data-markup-button]").first().evaluate((e) => e.click());
  await page.waitForSelector("[data-markup-drawpad]", { timeout: 8000 }).catch(() => {});
  const padKey = await page.locator("[data-markup-drawpad]").count();
  check("6 no Draw button on the top bar; the drawing pad is a key in Mark up's bar", drawTop === 0 && padKey >= 1, JSON.stringify({ drawTop, padKey }));
} catch (e) {
  check("ran", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | ").slice(0, 400));
  await browser.close();
  const n = results.filter(Boolean).length;
  console.log(`\n${n}/${results.length} passed`);
  process.exit(n === results.length ? 0 : 1);
}
