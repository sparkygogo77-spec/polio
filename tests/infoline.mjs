#!/usr/bin/env node
/**
 * 📊 INFOLINE (J, 26 Nov 2026; brief Pleo/handovers/open/infoline-brief.md):
 *   1. "Every chat card shows" has the new options, off until ticked, J's seven on; each one ticked shows on a card;
 *   2. the info line (J's pick A of the round) carries every ticked fact on ONE line, on every card, and the card
 *      says none of them a second time;
 *   3. the card's words are what J must act on, never its housekeeping (pushed, waits to merge…);
 *   4. the model as one small neon mark, twelve sets over his two rounds (p1 to p6, q1 to q6); the effort on hover, a press sets the next.
 *
 *   npx next dev --webpack -p 3128
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/infoline.mjs http://localhost:3128 [shots-dir] [--real <lanes.json> [--coord C29] [--deal]]
 *
 * With a shots dir it also saves one picture of the line and one per model-mark set, cropped to the coordinator column; `--real` draws
 * the newest coordinator's own chats from that lanes.json instead of the stand-ins (`--coord`: that coordinator's;
 * `--deal`: the four model families dealt over the cards, for judging the model marks).
 *
 * Covers: src/features/agents/panel/InfoLine.tsx, panel/feedWords.ts, panel/FeedLine.tsx, AgentsManager.tsx (the card)
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

/* ------------------------------------------------------------------ part 1: no browser */
const F = await import("../src/features/agents/panel/feedWords.ts");
const SEVEN = ["steps", "questions", "pictures", "age", "spent", "compacted", "turns"];
const OLD_OFF = ["model", "state", "coordinator", "files", "made", "merge"];
const NEW = ["ran", "left", "waited", "wrote", "requests", "helpers", "jobs", "edits", "messages", "quiet", "job", "area", "kind", "folder"];
const on = F.FEEDS.filter((f) => f.shown).map((f) => f.key);
check("1. J's seven are ticked from the start", SEVEN.every((k) => on.includes(k)), on.join(","));
check("1. the six he left unticked are off", OLD_OFF.every((k) => !on.includes(k)), on.join(","));
check("1. the new options are on the list, off until ticked", NEW.every((k) => F.FEEDS.some((f) => f.key === k && !f.shown)), F.FEEDS.map((f) => f.key).join(","));
check("1. the PC bar is an option too (on: it was on the card already)", F.FEEDS.some((f) => f.key === "pc" && f.shown));
const all = Object.fromEntries(F.FEEDS.map((f) => [f.key, true]));
const now = Date.now();
const row = { state: "work", begun: now - 2 * 3600_000, steps: 78, budget: 120, lastSeen: ago(9), title: "The side panel as a page", area: "Builder", kind: "lane", lane: "bench", messages: [{ at: ago(5), text: "hi" }],
  whole: { messages: [{ at: ago(5), text: "a" }, { at: ago(4), text: "b" }], log: [{ at: ago(8), text: "Wrote a.md", kind: "edit" }, { at: ago(7), text: "Wrote a.md", kind: "edit" }, { at: ago(6), text: "Wrote b.md", kind: "edit" }] } };
const said = Object.fromEntries(F.moreOf(row, all, { now, askedAt: [ago(12)], spent: { total: 8_300_000, out: 120_000, calls: 214 }, helpers: 2, jobs: 1 }).map((m) => [m.key, m.words]));
const want = { ran: "ran 2h", left: "42 steps left", waited: "asked 12m ago", wrote: "wrote 120k", requests: "214 requests", helpers: "2 helpers", jobs: "1 left running", edits: "2 files written", messages: "2 messages", quiet: "quiet 9m", job: "The side panel as a page", area: "Builder", kind: "chat", folder: "work-bench" };
for (const k of NEW) check(`1. "${k}" says "${want[k]}"`, said[k] === want[k], String(said[k]));
check("1. nothing ticked, nothing said", F.moreOf(row, F.DEFAULT_PICKS, { now }).length === 0);
check("3. housekeeping words are known", F.isHousekeeping("pushed and waiting to merge; its test passes") && F.isHousekeeping("Write PR body and merge request") && !F.isHousekeeping("Reading the card's head row") && !F.isHousekeeping("Ran the type check"));
check("3. the calm line drops them and keeps the real steps", F.calmLine({ messages: [], history: [{ at: ago(9), text: "Built the gauges" }, { at: ago(3), text: "Commit and push infoline" }], last: "pushed and waiting to merge" }) === "Built the gauges");

/* ------------------------------------------------------------------ part 2: the Builder */
const argv = process.argv.slice(2);
const realAt = argv.indexOf("--real");
const REAL = realAt >= 0 ? argv.splice(realAt, 2)[1] : null;
const BASE = (argv[0] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = argv[1] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(29), name: "Coordinator 29", code: "C29", emoji: "🧭", lane: "coordinator-29", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "high", lastSeen: ago(4), turns: 3 };
const LOG = [...Array.from({ length: 6 }, (_, i) => ({ at: ago(40 - i * 2), text: `Read the card, part ${i + 1}`, kind: "run" })), { at: ago(20), text: "Wrote InfoLine.tsx", kind: "edit" }, { at: ago(12), text: "Built the gauges", kind: "run" }, { at: ago(3), text: "Commit and push bench", kind: "run" }];
const BENCH = { id: uid(40), name: "BENCH", code: "BENCH", emoji: "📊", lane: "bench", kind: "lane", area: "Builder", title: "Speed numbers for the board", runBy: C.id, state: "work", model: "Fable 5.2", effort: "medium", lastSeen: ago(3), turns: 3, steps: 78, budget: 120, contextPct: 20, contextTokens: 203_000, started: ago(120), messages: [{ at: ago(30), text: "Started." }], history: [{ at: ago(120), text: "Started with kit builder-lane." }], log: LOG, last: "pushed and waiting to merge; its test passes" };
const ASKS = { id: uid(41), name: "ASKS", code: "ASKS", emoji: "🎯", lane: "asks", kind: "lane", area: "Builder", title: "Where Combine starts", runBy: C.id, state: "need", model: "Opus 5.5", effort: "medium", lastSeen: ago(30), turns: 5, steps: 131, budget: 120, compactions: 2, messages: [], history: [{ at: ago(200), text: "Started." }] };
const DONE = { id: uid(42), name: "SWEPT", code: "SWEPT", emoji: "🧹", lane: "swept", kind: "lane", area: "Harness", title: "Old files cleared", runBy: C.id, state: "done", model: "Haiku 5.5", effort: "low", lastSeen: ago(190), turns: 1, steps: 23, budget: 120, messages: [], history: [{ at: ago(400), text: "Started." }], last: "Pushed; merge request written; handover current." };
let FEED = { decisions: [{ id: "q1", order: 1, about: "asks", owner: ASKS.id, askedBy: "🎯 ASKS", askedAt: ago(12), question: "Where should keep and Combine start?", options: [{ key: "a", label: "Rounds", desc: "", pick: true }, { key: "b", label: "Models", desc: "" }] }], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, BENCH, ASKS, DONE] }] };
let WATCH = { ok: true, now: Date.now(), jobs: [{ chat: BENCH.id, lane: "bench", purpose: "Builder copy, port 3999", port: 3999, created: Date.now() - 600_000 }],
  chats: { [BENCH.id]: { spent: { total: 8_300_000, out: 120_000, calls: 214, at: Date.now(), compactions: 0 }, helpers: [{ id: "h1", what: "reads the head row", type: "Explore", model: "claude-haiku-5-5", tokens: 40_000, out: 900, at: Date.now(), finished: false }] }, [ASKS.id]: { spent: { total: 14_100_000, out: 210_000, calls: 388, at: Date.now() }, helpers: [] }, [DONE.id]: { spent: { total: 1_200_000, out: 30_000, calls: 41, at: Date.now(), compactions: 0 }, helpers: [] } } };
let chats = [BENCH, ASKS, DONE];
/* ⏹️ AUTOEND part 2 draws a working chat with no fresh beat as idle, so the stand-in BENCH beats; the real rows are left as the feed has them. */
const BEATS = () => (REAL ? [] : [{ session: BENCH.id, name: "bench", at: Date.now() }]);

/* --sets q1,q2: only these model-mark sets (a picture run for one round). */
const ONLY = argv.includes("--sets") ? argv[argv.indexOf("--sets") + 1] : null;
const WHO = argv.includes("--coord") ? argv[argv.indexOf("--coord") + 1] : null;
if (REAL) {
  /* The newest coordinator's own rows, as written; tokens spent are not on a row (the Helper sums them from each chat's
     file), so the pictures carry a stand-in sized from the row's own context and steps. */
  const j = JSON.parse(readFileSync(REAL, "utf8").replace(/^\uFEFF/, ""));
  const coord = [...(j.coordinators ?? [])].reverse().flatMap((c) => c.chats ?? []).filter((x) => x.kind === "coordinator" && (WHO ? x.code === WHO : !x.archived && !x.runBy)).sort((a, b) => Date.parse(b.lastSeen || 0) - Date.parse(a.lastSeen || 0))[0];
  const mine = (j.coordinators ?? []).flatMap((c) => c.chats ?? []).filter((x) => x.runBy === coord.id && !x.archived && !x.hidden).slice(-6);
  const ask = (j.decisions ?? []).filter((d) => !d.answer).at(-1);
  /* A finished chat is not a card (it sits in the foot), so the finished ones are drawn as they were at work, and one as waiting on J. */
  for (let i = 0; i < mine.length; i++) mine[i] = { ...mine[i], state: i === 1 ? "need" : mine[i].state === "done" ? "work" : mine[i].state };
  /* The mark sets must be judged on all four families, and these rows run on two: the models are dealt out in turn (said in the round's title). */
  const DEAL = [["Fable 5.2", "high"], ["Opus 5.5", "medium"], ["Sonnet 5.5", "medium"], ["Haiku 5.5", "low"], ["Fable 5.2", "medium"], ["Opus 5.5", "high"]];
  if (argv.includes("--deal")) for (let i = 0; i < mine.length; i++) mine[i] = { ...mine[i], model: DEAL[i % DEAL.length][0], effort: DEAL[i % DEAL.length][1] };
  chats = mine;
  FEED = { decisions: ask && mine[1] ? [{ ...ask, about: mine[1].lane, owner: mine[1].id }] : [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [coord, ...mine] }] };
  WATCH = { ok: true, now: Date.now(), jobs: [], chats: Object.fromEntries(mine.map((x, i) => [x.id, { spent: { total: Math.round((x.contextTokens ?? 150_000) * (x.steps ?? 40) * 0.45), out: (x.steps ?? 40) * 1400, calls: (x.steps ?? 40) + 12, at: Date.now(), compactions: i === 1 ? 2 : i === 4 ? 1 : 0 }, helpers: [] }])) };
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
/* The round's pictures (J, 26 Nov: "the specific part thats changed … the whole coordinator pane to show what a whole
   list of them look like, i dont need to see the site board"): a window tall enough for the whole list, drawn at twice
   the size so the line reads, and cropped to the coordinator column, the same crop for every option. */
const ctx = await browser.newContext({ viewport: { width: 1523, height: REAL ? 1900 : 1167 }, deviceScaleFactor: REAL ? 2 : 1 });
let CLIP = null;
const POSTS = [];
const shoot = async (name) => {
  if (!SHOTS) return;
  if (REAL && !CLIP) CLIP = await page.locator("[data-agents-left] [data-manager-column]").first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.max(0, Math.floor(r.left) - 4), y: Math.max(0, Math.floor(r.top) - 4), width: Math.ceil(r.width) + 8, height: Math.ceil(Math.min(r.height, innerHeight - r.top)) + 8 }; });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, ...(CLIP ? { clip: CLIP } : {}) });
  if (CLIP) console.log(`      ${name}: ${JSON.stringify(CLIP)}`);
};
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/watch") return json({ ...WATCH, now: Date.now() });
  if (u.pathname === "/lanes/pc") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") { POSTS.push(r.request().postData() ?? ""); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const L = "[data-agents-left] ";
const pane = (id) => `${L}[data-manager-pane="${id}"]`;
const first = chats[0].id;
const open = async (store = {}) => {
  await page.evaluate((s) => { for (const k of ["polio.infoline", "polio.modelmark", "polio.feeds"]) localStorage.removeItem(k); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store).catch(() => {});
  await openBoard(page, BASE, "solface");
  await page.evaluate((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
  if (Object.keys(store).length) await page.reload();
  await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-manager-pane]`).first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  /* For the pictures the open question is folded, so the cards under it are in view. */
  if (REAL) { const fold = page.locator(`${L}[data-manager-pane-question] button`, { hasText: "Fold" }).first(); if (await fold.count()) { await fold.click(); await page.waitForTimeout(500); } }
};
try {
  /* 1 to 3: the info line (J's pick A) on every card. */
  await open();
  const read = () => page.locator(`${L}[data-manager-pane]`).evaluateAll((els) => els.map((el) => { const line = el.querySelector("[data-info-line]"); const r = line?.getBoundingClientRect(); return { id: el.getAttribute("data-manager-pane"), keys: Object.fromEntries([...(line?.querySelectorAll("[data-info]") ?? [])].map((x) => [x.getAttribute("data-info"), x.textContent.trim()])), h: r ? Math.round(r.height) : 0, over: line ? line.scrollWidth - line.clientWidth : 0, old: el.querySelectorAll("[data-manager-steps], [data-watch-inline], [data-feed-extras], [data-manager-age]").length, text: el.innerText.replace(/\s+/g, " ") }; }));
  const cards = (await read()).filter((g) => chats.some((c) => c.id === g.id));
  if (REAL) console.log(`      ${cards.length} of ${chats.length} chats are cards (${chats.map((c) => `${c.code}:${c.state}`).join(" ")})`);
  check("2. every chat card has the info line", cards.length >= 2 && cards.every((g) => g.h > 0), JSON.stringify(cards.map((g) => g.h)));
  check("2. it is one line (22 px at most)", cards.every((g) => g.h <= 22), JSON.stringify(cards.map((g) => g.h)));
  check("2. the card no longer says the same facts in a second place (steps ring, watch words, loose row, age mark)", cards.every((g) => g.old === 0), JSON.stringify(cards.map((g) => g.old)));
  if (!REAL) {
    const bn = cards.find((g) => g.id === BENCH.id), as = cards.find((g) => g.id === ASKS.id);
    /* 📟 TICKER (J, 29 Nov): no step count and no age mark; tokens, compactions and the two timers instead. */
    check("2. it carries the context %, tokens, compactions and the timers at once (no steps, no age)", !!bn && !("steps" in bn.keys) && !("age" in bn.keys) && bn.keys.spent === "8.3M" && bn.keys.compacted === "0×" && "timers" in bn.keys && /%$/.test(bn.keys.depth ?? ""), JSON.stringify(bn?.keys));
    check("2. nothing is cut off the line", cards.every((g) => g.over <= 1), JSON.stringify(cards.map((g) => g.over)));
    check("3. no card talks about merging or pushing", !/merge|pushed/i.test(bn?.text ?? "x merge"), (bn?.text ?? "").slice(0, 200));
    check("3. the card that waits on J says its question", /Where should keep and Combine start/.test(as?.text ?? ""), (as?.text ?? "").slice(0, 160));

    /* 1: each new option, ticked, shows on the line. */
    await page.locator("[data-feed-key]").first().click();
    const ticks = await page.locator("[data-feed-tick]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-feed-tick")}:${e.checked ? 1 : 0}`));
    check("1. the checklist lists every option, the new ones unticked", NEW.every((k) => ticks.includes(`${k}:0`)) && SEVEN.every((k) => ticks.includes(`${k}:1`)), ticks.join(" "));
    for (const k of NEW) await page.locator(`[data-feed-tick="${k}"]`).check();
    await page.locator("[data-feed-close]").click();
    await page.waitForTimeout(600);
    const after = await read();
    const shown = { ...after.find((g) => g.id === BENCH.id)?.keys, waited: after.find((g) => g.id === ASKS.id)?.keys.waited };
    /* 📟 TICKER (J, 29 Nov) took these off the line on purpose: left and wrote (the token picture), area and folder (the folder sits with the timers). */
    for (const k of NEW.filter((x) => !["left", "wrote", "area", "folder"].includes(x))) check(`1. ticked, "${k}" shows on a card's line`, typeof shown[k] === "string" && shown[k].length > 0, String(shown[k]));
    await page.evaluate(() => localStorage.removeItem("polio.feeds"));
  }
  await shoot("line");

  /* 4: the model as one small mark, six sets; the effort on hover, a press asks for the next one. */
  for (const set of (ONLY ? ONLY.split(",") : ["p1", "p2", "p3", "p4", "p5", "p6", "q1", "q2", "q3", "q4", "q5", "q6"])) {
    await open({ "polio.modelmark": set, "polio.feeds": JSON.stringify({ model: true }) });
    const marks = await page.locator(`${L}[data-manager-pane] [data-model-mark="${set}"]`).evaluateAll((els) => els.map((el) => ({ w: Math.round(el.getBoundingClientRect().width), fam: el.getAttribute("data-model-family"), title: el.getAttribute("title"), text: el.textContent.trim() })));
    check(`4. marks ${set}: on every chat card, small (20 px at most), no effort drawn`, marks.length >= 2 && marks.every((m) => m.w > 0 && m.w <= 20 && (set === "q3" ? /^[FOSH]$/.test(m.text) : m.text === "")), JSON.stringify(marks.map((m) => `${m.fam} ${m.w}`)));
    if (!REAL && set === "p1") {
      check("4. the effort is on hover", /Fable 5\.2 · medium/.test(marks.find((m) => m.fam === "fable")?.title ?? ""), marks.map((m) => m.title).join(" | "));
      const big = await page.locator(`${pane(BENCH.id)} [data-model-mark] svg`).evaluate((el) => el.getBoundingClientRect().width), small = await page.locator(`${pane(ASKS.id)} [data-model-mark] svg`).evaluate((el) => el.getBoundingClientRect().width);
      check("4. planets: the bigger model is the bigger planet (Fable over Opus)", big > small, `${big} > ${small}`);
      POSTS.length = 0;
      await page.locator(`${pane(BENCH.id)} [data-model-mark]`).click();
      await page.waitForTimeout(700);
      check("4. a press asks for the next effort (medium to high)", (await page.locator(`${pane(BENCH.id)} [data-model-mark]`).getAttribute("data-model-effort")) === "high" && POSTS.some((b) => /high/.test(b)), POSTS.join(" | ").slice(0, 200));
      check("4. the press does not fold or open the card", (await page.locator(pane(BENCH.id)).getAttribute("data-open")) === (cards.find((g) => g.id === BENCH.id) ? "1" : "1"));
      await page.evaluate(() => localStorage.removeItem("polio.manager.models"));
    }
    await shoot(`model-${set}`);
  }
  /* With real rows the stand-in Helper does not serve every file a row names, so page errors are only judged on the stand-ins. */
  if (!REAL) check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
finish();

function finish() {
  const bad = results.filter((x) => !x).length;
  console.log(`\n${results.length - bad}/${results.length} passed`);
  process.exit(bad ? 1 : 0);
}
