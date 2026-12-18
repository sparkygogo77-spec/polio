/** Start page with a simulated Helper inbox. No desktop or real messages. */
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
const waiting = [];
const helper = (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/ext/nano/neon") return json({ ok: true, settings: { stopped: true, bridge: "antigravity" } });
  if (u.pathname === "/ext/nano/neon/inbox") return json({ ok: true, messages: waiting });
  if (u.pathname === "/ext/nano/neon/wake" && method === "POST") {
    const note = r.request().postDataJSON().note;
    waiting.push({ text: note });
    return json({ ok: true, id: "test" + waiting.length });
  }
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
page.setDefaultTimeout(18000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await openBoard(page, BASE, "solface");
  const left = page.locator("[data-agents-left]").first();
  if (!await left.locator("[data-queue-swap]").count()) await page.locator("[data-agents-key]").first().click();
  await left.locator("[data-queue-swap]").first().click();
  const panel = left.locator("[data-start-page]").first();
  await panel.waitFor();
  const click = async s => panel.locator(s).first().click();
  await panel.getByText(/Stopped · 0 waiting/).waitFor();
  check("no direct launch choices", await panel.locator('[data-start-coordinator="fable"],[data-start-coordinator="opus"]').count() === 0);
  check("coordinator, merge and 20 prepared cards", await panel.locator("[data-start-standing]").count() === 2 && await panel.locator("[data-start-card]").count() === 20);
  check("stale chips filtered", await page.locator('[data-model-chip="Sonnet 5.5"]').count() === 0);
  await panel.getByLabel("Opus effort").selectOption("high");
  await click("[data-start-coordinator=neon]");
  await panel.getByText(/Stopped · 1 waiting/).waitFor();
  check("high effort only when requested", waiting[0].text.includes("Opus 5.5 high"));
  await click("[data-start-coordinator=neon]");
  await panel.getByText(/Already queued/).waitFor();
  check("duplicate did not send", waiting.length === 1);
  await click("[data-start-merge]");
  await panel.getByText(/Stopped · 2 waiting/).waitFor();
  check("merge review", /ready merges/.test(waiting[1].text));
  const choice = panel.locator('[data-card-choice="PANEA"]');
  await choice.locator("summary").click();
  await choice.locator("textarea").first().fill("Keep reference A");
  await choice.locator("textarea").last().fill("the black overlay");
  await click('[data-start-card-start="PANEA"]');
  await panel.getByText(/Stopped · 3 waiting/).waitFor();
  check("source path and guidance", /panea-brief.md/.test(waiting[2].text) && /Keep reference A/.test(waiting[2].text) && /Leave out the black overlay/.test(waiting[2].text));
  check("a coordinator's missed notes counted", /C84\s*2/.test(await panel.locator("[data-missed-notes]").innerText()));
  const boxes = await panel.locator(":scope > *").evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.top, r.bottom, e.scrollWidth - e.clientWidth]; }));
  check("cards fit without overlap", boxes.every((b,i) => b[2] <= 1 && (!i || b[0] >= boxes[i-1][1] - 0.5)));
  if (SHOTS) await page.screenshot({ path: SHOTS + "/start-page.png" });
  await click("[data-start-page-back]");
  check("back to chat", !await panel.isVisible());
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} catch (e) { if (SHOTS) await page.screenshot({path: SHOTS + "/failed.png"}); check("ran to the end", false, e.message.slice(0, 500)); }
await browser.close();
console.log(results.filter(Boolean).length + "/" + results.length + " passed");
process.exit(results.every(Boolean) ? 0 : 1);
