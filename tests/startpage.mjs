/**
 * 🚀 STARTPAGE in the Builder: the docked coordinator panel with a stand-in Helper. A key in the coordinator's + opens
 * the Start page: Start coordinator (Fable at once, Opus asks medium or high), a merge card that is there with nothing
 * ready and comes back after use, then every start card; no chat pane, graph or card box beside it.
 *
 *   node tests/startpage.mjs [url] [shots folder]
 * Covers: src/features/agents/queue/start/StartPage.tsx, src/features/agents/queue/start/StartPageKey.tsx,
 *   src/features/agents/queue/QueueLine.tsx, src/features/agents/queue/queue.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3745").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, code: name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k % 9), turns: 1, ...extra });
const C = row(84, "C84", "work", { kind: "coordinator", lane: "coordinator-84", emoji: "🧭", name: "Coordinator 84" });
const chats = [row(31, "NOTES5", "work", { emoji: "📝", runBy: C.id }), row(32, "SANDFIX3", "work", { emoji: "🧱", runBy: C.id })];
const prepared = ["PANEA", "PANEB", "RESEARCHX", ...Array.from({ length: 17 }, (_, i) => `JOB${i + 1}`)].map((c, i) => ({ id: `pending:${c}`, code: c, emoji: ["🎛", "🎯", "🔭"][i] ?? "🧩", state: "work", kind: "lane", runBy: C.id, cardNo: i + 3, title: `Job ${c}`, kit: i === 2 ? "research-lane" : "builder-lane", model: i === 2 ? "Sonnet 5.5" : "Opus 5.5" }));
const FEED = { decisions: [], checks: [], iterations: [], questions: [],
  merges: [],
  coordinators: [{ id: C.id, name: "Coordinator 84", chats: [C, ...chats, ...prepared] }] };
const now = Date.now();
const steps = (k) => Array.from({ length: 24 }, (_, i) => ({ at: now - (24 - i) * 90_000, tokens: 40_000 + ((i * k * 7919) % 30_000), out: 600, kind: i % 4 ? "tool" : "think", what: i === 23 ? "Bash: Merge NOTES5 into the base" : "Read: lanes.json", turn: 1 + Math.floor(i / 8) }));
const turns = [1, 2, 3].map((n) => ({ n, at: now - (24 - (n - 1) * 8) * 90_000, by: "J", tokens: 300_000, steps: 8 }));
const TOKENS = { ok: true, now, chats: [C, ...chats].map((c, k) => ({ id: c.id, total: 0, out: 0, at: now, turns, steps: steps(k + 1),
  ...(c === C ? { plan: { at: now - 60_000, done: false, items: [
    { content: "Read the handover and J's notes", status: "completed" },
    { content: "Start NOTES5 and SANDFIX3 as one chat each", status: "completed" },
    { content: "Pack the panel jobs two to a chat", status: "in_progress" },
    { content: "Live check after the merge", status: "pending" },
  ] } } : {}) })) };

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
const posts = [];
const DOOR = "https://claude.ai/code/session_01StandInCoordinator84";
const helper = (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (u.pathname === "/lanes/tokens") return json(TOKENS);
  if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname.endsWith("/phone-start.json")) return json({ chat: C.id, url: DOOR });
  if (u.pathname.endsWith("/coordinator-misses.json")) return json({ list: [{ code: "C84", model: "Opus 5.5 high", missed: ["locks", "3D documents"] }] });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return json({ ok: false });
};
const wire = async (ctx) => {
await ctx.route(`${HELPER}/**`, helper);
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(TOKENS) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
};
await wire(ctx);
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.queue.modelChips", JSON.stringify(["Opus 5.5", "Sonnet 5.5"])); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(180_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 180_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 180_000 });
  await page.locator("[data-coord-tasks]").first().waitFor({ timeout: 180_000 });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/panel.png` });

  /* The app's link leaves the page for claude://, which a test browser cannot open: read it where it is asked for. */
  const cdp = await ctx.newCDPSession(page);
  const links = [];
  await cdp.send("Page.enable");
  cdp.on("Page.frameRequestedNavigation", (e) => links.push(e.url));
  const pressed = async (sel) => { const n = links.length; await page.locator(sel).click(); for (let i = 0; i < 40 && links.length === n; i++) await page.waitForTimeout(50); const u = links[n] ? new URL(links[n]) : null; return u ? { to: u.protocol + u.host + u.pathname, q: u.searchParams.get("q") ?? "", folder: u.searchParams.get("folder") } : null; };
  const P = "[data-agents-left] [data-start-page]";

  check("the line has no start card boxes, only the count and the page's button", (await page.locator("[data-queue-line] [data-queue-box]").count()) === 0 && (await page.locator("[data-queue-swap]").count()) === 1);
  await page.locator("[data-agents-left] [data-terminal-plus]").click();
  await page.locator("[data-agents-left] [data-start-page-key]").click();
  await page.locator(P).waitFor();
  await page.waitForTimeout(600);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: SHOTS + "/startpage.png" });
  check("the + key shuts the send screen and opens the page", (await page.locator('[data-panel-slot="void"]').getAttribute("data-terminal")) === "shut");
  const order = await page.$$eval(P + " > *", (els) => els.map((e) => e.getAttribute("data-start-standing") ?? e.getAttribute("data-start-card") ?? (e.querySelector("[data-start-card]")?.getAttribute("data-start-card") ?? "")).filter(Boolean));
  check("coordinator first, the merge next, then every start card", JSON.stringify(order) === JSON.stringify(["Start coordinator", "Merge everything", ...prepared.map((x) => x.code)]), JSON.stringify(order));
  check("no chat pane and no graph on the page", (await page.locator("[data-agents-left] [data-manager-column-body] [data-manager-pane], [data-agents-left] [data-column-graph]").count()) === 0);
  const boxes = await page.$$eval(P + " > *", (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, e.scrollWidth - e.clientWidth]; }));
  check("nothing on the page lies over the next thing or runs out of its card", boxes.every((b, i) => b[2] <= 1 && (!i || b[0] >= boxes[i - 1][1] - 0.5)), JSON.stringify(boxes));

  check("a coordinator's missed notes are counted", /C84\s*2/.test(await page.locator(P + " [data-missed-notes]").innerText()));
  const end = await page.evaluate(() => { const b = document.querySelector("[data-agents-left] [data-manager-column-body]"); b.scrollTop = b.scrollHeight; const last = [...document.querySelectorAll("[data-start-card]")].at(-1).getBoundingClientRect(), foot = document.querySelector('[data-panel-slot="void"]').getBoundingClientRect(); const r = last.bottom <= foot.top + 1; b.scrollTop = 0; return r; });
  check("20 cards: scrolled to the end, the last one stands clear above the line", end);

  const fable = await pressed('[data-start-coordinator="fable"]');
  check("Fable starts at once: a new coordinator, one command that takes the last hand-over", fable?.to === "claude:code/new" && /--fresh/.test(fable.q) && /Do what it prints\.$/.test(fable.q.trim()) && !/do not read/.test(fable.q) && /^\[Fable 5\.2 medium/.test(fable.q) && !fable.q.includes(C.id), fable?.q.slice(0, 90));
  check("the card says what to do in the app", /pick Fable 5\.2 medium, then Send/.test(await page.locator('[data-start-standing="Start coordinator"]').innerText()));
  const before = links.length;
  await page.locator('[data-start-coordinator="opus"]').click();
  check("Opus asks medium or high first", links.length === before && (await page.locator('[data-start-coordinator="opus-medium"]').count()) === 1 && (await page.locator('[data-start-coordinator="opus-high"]').count()) === 1);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: SHOTS + "/opus.png" });
  const opus = await pressed('[data-start-coordinator="opus-high"]');
  check("Opus high goes with that effort", /^\[Opus 5\.5 high/.test(opus?.q ?? ""), opus?.q.slice(0, 60));

  const merge = await pressed("[data-start-merge]");
  check("the merge card starts a merge chat with nothing marked ready", /merge-start\.mjs/.test(merge?.q ?? ""), merge?.q.slice(0, 90));
  check("after use the merge card is still there to press", await page.locator("[data-start-merge]").isEnabled());
  await page.locator('[data-start-standing="Merge everything"] [data-start-says="about"]').waitFor({ timeout: 60_000 });
  check("and it is a fresh card again", true);
  const lane = await pressed('[data-start-card-start="PANEA"]');
  check("a start card opens its chat in the app", /lane PANEA/.test(lane?.q ?? "") && /New folder$/.test(lane?.folder ?? ""), lane?.folder);

  await page.locator("[data-start-page-back]").click();
  check("Chats brings the panes back", (await page.locator(P).count()) === 0);
  await page.locator("[data-queue-swap]").click();
  check("the top line opens the page too", await page.locator(P).isVisible());
  check("each start card wears its number", (await page.locator('[data-start-card="PANEA"] [data-start-no]').innerText()) === "3" && (await page.locator("[data-start-no]").count()) === prepared.length);
  check("on the PC nothing about writing numbers", (await page.locator("[data-start-by-number]").count()) === 0);

  /* 14 Dec: the same page on his phone. Start copies one message and opens the coordinator's chat; nothing goes to claude://. */
  const pctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 15; SM-S926B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", permissions: ["clipboard-read", "clipboard-write"] });
  await wire(pctx);
  const went = [];
  await pctx.route("https://claude.ai/**", (r) => { went.push(r.request().url()); return r.fulfill({ status: 204, body: "" }); }); // 204: the page stays
  const ph = await pctx.newPage();
  await openBoard(ph, BASE, "solface");
  await ph.locator("[data-agents-key]").first().click();
  await ph.locator("[data-queue-swap]").waitFor({ timeout: 180_000 });
  await ph.locator("[data-queue-swap]").click();
  await ph.locator("[data-agents-left] [data-start-page]").waitFor();
  check("phone: the page says how to write it", (await ph.locator("[data-start-by-number]").innerText()).endsWith("start 3 4 5"));
  const before2 = posts.length;
  const pressPhone = async (sel) => { const n = went.length; await ph.locator(sel).click(); for (let i = 0; i < 60 && went.length === n; i++) await ph.waitForTimeout(50); return { url: went[n], words: (await ph.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n") }; };
  const one = await pressPhone('[data-start-card-start="PANEA"]');
  check("phone: Start opens the coordinator's chat", one.url === DOOR, one.url);
  check("phone: and copies start PANEA", one.words.startsWith("start PANEA\n") && one.words.includes("cards.mjs --start PANEA"), one.words);
  check("phone: the card says to paste it", /Paste it in the coordinator's chat/.test(await ph.locator('[data-start-card="PANEA"]').innerText()));
  const mg = await pressPhone("[data-start-merge]");
  check("phone: the merge card copies start MERGE", mg.url === DOOR && mg.words.startsWith("start MERGE\n"), mg.words);
  const co = await pressPhone('[data-start-coordinator="fable"]');
  check("phone: the coordinator card copies start COORDINATOR and its model", co.words.startsWith("start COORDINATOR\non Fable 5.2 medium\n"), co.words);
  check("phone: no press is left for the coordinator as well", posts.slice(before2).every((p) => p.path !== "/lanes/press"));
  await pctx.close();
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} catch (e) { check("ran to the end", false, e.message.slice(0, 500)); }
await browser.close();
console.log(results.filter(Boolean).length + "/" + results.length + " passed");
process.exit(results.every(Boolean) ? 0 : 1);
