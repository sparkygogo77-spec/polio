#!/usr/bin/env node
/**
 * 🪪 CARD: THE CHAT CARDS IN THE AGENTS PANEL SAY LESS AND SAY IT RIGHT (J's Builder marks, 24 Nov 2026, presses
 * 06:13:06 and 06:15:20; brief Pleo/handovers/open/card-brief.md). One check per mark built:
 *
 *   1. the chat's terminal is a box of its own modest height that scrolls (no longer stretched down the column);
 *   2. hovering the chat's name shows a small, short summary card (its job, then how it stands);
 *   3. with no PC read from the Helper, the card shows no "memory ?" bar;
 *   4. no coordinator line inside a chat's card; a coordinator row another coordinator started reads as a chat;
 *   5. the steps and budget numbers say what they count (tool calls; the kit's budget, how far over);
 *   6. End takes the chat off at once (no "End it / Keep it" ask);
 *   7. step lines ("Edited header.md") are in the chat's terminal, not on the card;
 *   9. no "Started 23 Nov by coordinator 25." line;
 *  10. no kind word or kind explainer on the chat's line; the model shows once;
 *  11. no "quiet for 2 h";
 *  13. "compacted N×" when the row carries a count;
 *  12. the coordinator's age sits right after "Chats at once".
 *
 * Part 1, no browser: the pure words (watch/watch.ts, panel/units.ts). Part 2, the Builder with a stand-in Helper.
 *
 *   npx next dev --webpack -p 3165
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/card-chat.mjs http://localhost:3165 [shots-dir]
 *
 * Covers: src/features/agents/watch/, src/features/agents/panel/PanePolish.tsx, panel/units.ts, lanes.ts,
 *         src/features/agents/AgentsManager.tsx (the chat card and the head's age)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------------ part 1: the words */
const W = await import("../src/features/agents/watch/watch.ts");
const U = await import("../src/features/agents/panel/units.ts");
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();

check("4. a coordinator row with no runBy is a coordinator", W.typeOf({ kind: "coordinator", name: "Coordinator 26" }) === "coordinator");
check("4. a coordinator row another coordinator started, with no seat, reads as a chat", W.typeOf({ kind: "coordinator", name: "Coordinator 27", runBy: "local_c26" }) === "chat");
check("4. one started by another but holding a seat stays a coordinator", W.typeOf({ kind: "coordinator", name: "Coordinator 19", runBy: "local_c18", seat: "blue" }) === "coordinator");
check("9. the start line is known", W.isStartLine("Started 23 Nov by coordinator 25.") && W.isStartLine("Started by coordinator 25.") && !W.isStartLine("Started on the header; the four boxes go."));
const T = W.terminalOf({ history: [{ at: ago(60), text: "Started by coordinator 25." }], messages: [], whole: { messages: [{ at: ago(30), text: "**You get:** the header." }], log: [{ at: ago(10), text: "Edited header.md", kind: "edit" }] } });
check("7. the terminal holds messages, timeline and steps, oldest first", T.map((t) => t.kind).join(",") === "timeline,message,step" && T[2].text === "Edited header.md", JSON.stringify(T.map((t) => t.kind)));
const S = W.summaryOf({ name: "HEADER", code: "HEADER", emoji: "🗂️", title: "The four boxes go; Questions, Guides and Pictures become header buttons; folders open in the space to the right of the panel when pressed", note: "Started 23 Nov by coordinator 25.", state: "work", model: "Opus 5.5", effort: "medium", area: "Builder" });
check("2. the summary is short: its job cut under 92 letters, then how it stands", S.job.length <= 92 && S.job.endsWith("…") && S.stand === "working · Builder · Opus 5.5 medium", JSON.stringify(S));
check("13. compactions: the row's count, else the Helper's, else none", W.compactionsOf({ compactions: 2 }, null) === 2 && W.compactionsOf({}, { total: 1, out: 1, calls: 1, at: 1, compactions: 3 }) === 3 && W.compactionsOf({}, null) === null);
const P = U.stepParts({ steps: 156, budget: 120, contextPct: 28.2, contextTokens: 281_628 });
const pt = (f) => P.find((p) => p.field === f)?.title ?? "";
check("5. the steps number says it counts tool calls", /tool calls/.test(pt("steps")) && /failed/.test(pt("steps")), pt("steps"));
check("5. the budget number says it is the kit's and 36 over", /kit's step budget/.test(pt("budget")) && /36 over/.test(pt("budget")), pt("budget"));
check("8. the context number says it is read from its last request, not its steps", /1M window/.test(pt("contextPct")) && /not from its steps/.test(pt("contextPct")), pt("contextPct"));

/* ------------------------------------------------------------------ part 2: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { finish(); }
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C26 = { id: uid(26), name: "Coordinator 26", code: "C26", emoji: "🧭", lane: "coordinator-26", kind: "coordinator", state: "work", model: "Opus 5.5", effort: "medium", lastSeen: ago(11), turns: 1, contextPct: 19, contextTokens: 191_000 };
const LOG = Array.from({ length: 24 }, (_, i) => ({ at: ago(60 - i * 2), text: i === 23 ? "Edited header.md" : `Step ${i + 1}: ran the type check`, kind: i === 23 ? "edit" : "run" }));
const MSGS = Array.from({ length: 6 }, (_, i) => ({ at: ago(70 - i * 9), text: `**You get:** message ${i + 1}, a paragraph long enough to wrap over two lines of the box.` }));
const HEADER = { id: uid(40), name: "HEADER", code: "HEADER", emoji: "🗂️", lane: "header", kind: "lane", runBy: C26.id, state: "work", model: "Opus 5.5", effort: "medium", area: "Builder",
  title: "The four boxes go; Questions, Guides and Pictures become header buttons", note: "Started 23 Nov by coordinator 25.", lastSeen: ago(120), turns: 1,
  steps: 156, budget: 120, contextPct: 28.2, contextTokens: 281_628, compactions: 2, history: [{ at: ago(80), text: "Started by coordinator 25." }], messages: MSGS, log: LOG };
const MERGES = { id: uid(41), name: "Merges chat", code: "MERGE", emoji: "🔀", lane: "merges", kind: "coordinator", runBy: C26.id, state: "work", model: "Opus 5.5", lastSeen: ago(5), turns: 1, note: "Merging the queue." };
const BETA = { id: uid(42), name: "BETA", code: "BETA", emoji: "🅱️", lane: "beta", kind: "lane", runBy: C26.id, state: "work", model: "Fable 5.2", effort: "medium", lastSeen: ago(3), turns: 1, note: "Working on beta.", steps: 10, budget: 120 };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C26, HEADER, MERGES, BETA] }] };

const posts = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  /* An older Helper: no PC read and no watch read, so the card's PC use is unknown ("memory ?" before). */
  if (u.pathname === "/lanes/pc" || u.pathname === "/lanes/watch") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const L = "[data-agents-left] ";
const pane = (id) => `${L}[data-manager-pane="${id}"]`;
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await page.locator(pane(HEADER.id)).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  await shoot("1-shut");
  const H = pane(HEADER.id);

  /* shut card */
  check("3. no \"memory ?\" bar on the card while the PC use is unknown", (await page.locator(`${H} [data-manager-pill]`).count()) === 0 && !(await page.locator(H).innerText()).includes("memory ?"));
  check("4. no coordinator line inside the chat's card", (await page.locator(`${H} [data-watch]`).count()) === 1 && (await page.locator(`${L}[data-manager-pane] [data-watch-type-word="coordinator"]`).count()) === 0);
  check("4. the coordinator row C26 started reads as a chat", (await page.locator(`${pane(MERGES.id)} [data-watch]`).getAttribute("data-watch-type")) === "chat");
  check("7. no step line on the card itself", (await page.locator(`${L}[data-manager-now]`).count()) === 0);
  check("10. no kind word or explainer on the chat's line", (await page.locator(`${H} [data-watch-type-word]`).count()) === 0 && (await page.locator(`${H} [title="The model this runs on, as its row says."]`).count()) === 0);
  const models = { line: await page.locator(`${H} [data-watch-model]`).count(), chip: await page.locator(`${H} [data-manager-chip]`).count(), full: await page.locator(H).getAttribute("data-open") };
  check("10. the model shows once (the watch line names it only while the card has no model chip)", models.full === "1" ? models.line === 0 : models.line === 1, JSON.stringify(models));
  check("11. no \"quiet for\" or \"last step\" on the chat's line", (await page.locator(`${H} [data-watch-live]`).count()) === 0 && !/quiet for/.test(await page.locator(H).innerText()));
  const comp = page.locator(`${H} [data-watch-compactions]`);
  check("13. compacted 2× shows", (await comp.count()) === 1 && (await comp.innerText()).trim() === "compacted 2×");

  /* 12: the head's age after "Chats at once" */
  const head = await page.evaluate(() => { const ic = document.querySelector("[data-agents-left] [data-head-icons]"); const kids = ic ? [...ic.children] : []; const last = kids[kids.length - 1]; return { inIcons: !!ic?.querySelector("[data-manager-age]"), lastIsAge: !!last?.matches("[data-manager-age]"), ages: document.querySelectorAll("[data-agents-left] [data-manager-head] [data-manager-age]").length, text: last?.textContent ?? "" }; });
  check("12. the coordinator's age sits right after the chats-at-once slider, once", head.inIcons && head.lastIsAge && head.ages === 1 && /11m/.test(head.text), JSON.stringify(head));

  /* 2: hover the name */
  await page.locator(`${H} [data-manager-name]`).hover();
  await page.waitForTimeout(250);
  const card = page.locator(`[data-card-hover="${HEADER.id}"]`);
  const cb = await card.boundingBox({ timeout: 3000 }).catch(() => null);
  const ct = cb ? await card.innerText() : "";
  await shoot("2-hover");
  check("2. hovering the name shows the summary card", !!cb && ct.includes("The four boxes go") && ct.includes("working · Builder · Opus 5.5 medium"), ct);
  check("2. it is small and short (three short lines at most, under 241 px wide)", !!cb && cb.width <= 241 && cb.height <= 56, JSON.stringify(cb));
  await page.mouse.move(5, 940);
  await page.waitForTimeout(200);
  check("2. it goes when the mouse leaves", (await card.count()) === 0);

  /* press the card's line: its terminal opens above it (mark 27) */
  const open0 = await page.locator(H).getAttribute("data-open");
  await page.locator(`${H} [data-manager-bar]`).click({ position: { x: 6, y: 10 } });
  await page.waitForTimeout(600);
  console.log("   (card open before the press:", open0, ")");
  await shoot("3-open");
  const term = page.locator(`${H} [data-card-terminal]`);
  const tb = await term.boundingBox({ timeout: 3000 }).catch(() => null);
  const sc = await term.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, top: el.scrollTop, over: getComputedStyle(el).overflowY }), null, { timeout: 3000 }).catch(() => ({}));
  const paneBox = await page.locator(H).boundingBox();
  check("1. the terminal is a box of modest height", !!tb && tb.height <= 172 && tb.height >= 80, JSON.stringify(tb));
  check("1. it scrolls through the chat (more inside than shows), opened at the newest", sc.over === "auto" && sc.sh > sc.ch + 40 && sc.top + sc.ch >= sc.sh - 2, JSON.stringify(sc));
  check("1. the card is not stretched down the column", !!paneBox && paneBox.height < 520, JSON.stringify(paneBox));
  /* The feed's veil hides file names in step lines ("Edited hidden"), so the step is found by its verb, newest last. */
  const lastLine = await term.evaluate((el) => { const l = [...el.querySelectorAll("[data-card-line]")].pop(); return l ? { kind: l.getAttribute("data-card-line"), text: l.textContent } : null; }, null, { timeout: 3000 }).catch(() => null);
  check("7. the step line (\"Edited header.md\") is in the chat's terminal, newest at the foot", lastLine?.kind === "step" && /Edited /.test(lastLine.text), JSON.stringify(lastLine));
  check("9. no start date line on the card", !(await page.locator(H).innerText()).includes("Started 23 Nov by coordinator 25."));
  check("10. open, the model shows once (the model chip), not on the watch line", (await page.locator(`${H} [data-watch-model]`).count()) === 0);
  const st = await page.evaluate((h) => { const g = (f) => document.querySelector(`${h} [data-value-field="${f}"]`)?.getAttribute("title") ?? ""; return { steps: g("steps"), budget: g("budget") }; }, H);
  check("5. the card's steps and budget say what they count", /tool calls/.test(st.steps) && /36 over/.test(st.budget), JSON.stringify(st));

  /* Part 2 (J's 06:00 press, "delete this box entirely"): the chat expanded by a press on its head, as J does it: no
     dark box in it runs down the pane. Every black box inside the expanded card is a modest height and scrolls. */
  await page.locator(`${H} [data-manager-pane-head]`).click();
  await page.waitForTimeout(500);
  if ((await page.locator(H).getAttribute("data-open")) !== "1") { await page.locator(`${H} [data-manager-pane-head]`).click(); await page.waitForTimeout(500); }
  await page.locator(`${H} [data-manager-bar]`).click({ position: { x: 6, y: 10 } });
  await page.waitForTimeout(500);
  await shoot("5-expanded");
  const dark = await page.evaluate((h) => { const p = document.querySelector(h); if (!p) return null; const out = []; for (const el of p.querySelectorAll("*")) { const cs = getComputedStyle(el); if (cs.backgroundColor === "rgb(0, 0, 0)") { const r = el.getBoundingClientRect(); out.push({ tag: el.tagName, h: Math.round(r.height), scroll: cs.overflowY }); } } return { pane: Math.round(p.getBoundingClientRect().height), boxes: out }; }, H);
  const tallest = dark ? Math.max(0, ...dark.boxes.map((b) => b.h)) : -1;
  check("Part 2. expanded from its head, no dark box in the chat runs down the pane (each 180 px or less)", !!dark && dark.boxes.length > 0 && tallest <= 180, JSON.stringify(dark));
  check("Part 2. the expanded chat's terminal scrolls on its own", (await page.locator(`${H} [data-card-terminal]`).evaluate((el) => getComputedStyle(el).overflowY).catch(() => "")) === "auto");

  /* 6: End, at once */
  const B = pane(BETA.id);
  await page.locator(`${B} [data-manager-pane-head]`).click();
  await page.waitForTimeout(400);
  await page.locator(`${B} [data-manager-end]`).click();
  await page.waitForTimeout(400);
  await shoot("4-ended");
  check("6. End takes the chat off at once, with no ask", (await page.locator(B).count()) === 0 && (await page.locator("[data-manager-end-confirm]").count()) === 0);
  check("6. and tells the coordinator (one end press)", posts.some((p) => p.path === "/lanes/press" && p.kind === "end" && p.target === BETA.id), JSON.stringify(posts.slice(-2)));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
finish();

function finish() {
  const bad = results.filter((x) => !x).length;
  console.log(`\n${results.length - bad}/${results.length} passed`);
  process.exit(bad ? 1 : 0);
}
