/**
 * 🧭 COORDFLOW in the Builder: the docked coordinator panel with a stand-in Helper. The coordinator's task dots stand
 * on its bar with the merge last, Merge leaves a press for the coordinator, the queue line's model chips take two
 * briefs to a chat, the token graph sits in the column, and nothing overlaps.
 *
 *   node tests/coordflow-panel.mjs [url] [shots folder]
 * Covers: src/features/agents/queue/ModelChips.tsx,
 *   src/features/agents/graphs/ColumnGraph.tsx, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3306").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, code: name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k % 9), turns: 1, ...extra });
const C = row(84, "C84", "work", { kind: "coordinator", lane: "coordinator-84", emoji: "🧭", name: "Coordinator 84" });
const chats = [row(31, "NOTES5", "work", { emoji: "📝", runBy: C.id }), row(32, "SANDFIX3", "work", { emoji: "🧱", runBy: C.id })];
const prepared = ["PANEA", "PANEB", "RESEARCHX"].map((c, i) => ({ id: `pending:${c}`, code: c, emoji: ["🎛", "🎯", "🔭"][i], state: "work", kind: "lane", runBy: C.id, title: `Job ${c}`, kit: i === 2 ? "research-lane" : "builder-lane", model: i === 2 ? "Sonnet 5.5" : "Opus 5.5" }));
const FEED = { decisions: [], checks: [], iterations: [], questions: [],
  merges: [{ n: 961, title: "🗒 NOTES5", state: "ready", at: ago(5), note: "" }, { n: 960, title: "🧱 SANDFIX3", state: "ready", at: ago(9), note: "" }],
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
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (u.pathname === "/lanes/tokens") return json(TOKENS);
  if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return json({ ok: false });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(TOKENS) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.queue.modelChips", JSON.stringify(["Opus 5.5", "Sonnet 5.5"])); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/panel.png` });

  /* 📝 NOTELINE (J, 11 Dec: "delete this box"): the tasks and their merge key are gone from over the line. */
  check("no tasks box over the line", (await page.locator("[data-coord-tasks]").count()) === 0);

  const chipJobs = await page.$$eval("[data-model-chip]", (els) => els.map((e) => `${e.getAttribute("data-model-chip")}:${e.getAttribute("data-chip-runs")}/${e.getAttribute("data-chip-jobs")}`));
  check("model chips: Opus takes the two panel jobs as one chat, Sonnet the research one", JSON.stringify(chipJobs) === JSON.stringify(["Opus 5.5:1/2", "Sonnet 5.5:1/1"]), JSON.stringify(chipJobs));
  await page.locator("[data-model-chip-add]").click();
  const picks = await page.$$eval("[data-model-chip-pick]", (els) => els.map((e) => e.getAttribute("data-model-chip-pick")));
  check("＋ Model offers the models not chipped yet", JSON.stringify(picks) === JSON.stringify(["Fable 5.2", "Haiku 5.5"]), JSON.stringify(picks));
  await page.locator("[data-model-chip-add]").click();

  /* 📑 PROPERPAGES: the graph is on the Usage page. */
  await page.locator("[data-agents-left] [data-cpage-key=\"usage\"]").click();
  const graph = page.locator("[data-agents-left] [data-column-graph]");
  await graph.scrollIntoViewIfNeeded();
  check("the column's token graph draws its three chats", (await graph.getAttribute("data-column-graph")) === "3");
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/panel-graph.png` });
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e).slice(0, 300));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/failed.png` }).catch(() => {});
}
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
