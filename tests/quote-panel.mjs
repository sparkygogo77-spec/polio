#!/usr/bin/env node
/**
 * QUOTE (J, 2026-11-15; Pleo/handovers/open/quote-brief.md): the left panel connects honestly, and J comments on
 * parts of a chat's text.
 *
 *   A1 the panel never says the helper isn't answering before the first read of the chats returns ("Reading the chats…");
 *   A2 a browser the Helper's frame calls unpaired gets the Pair strip; Pair brings the pair screen into view; paired, it goes;
 *   A3 Chrome's block has its own words; green means this browser can send;
 *   B1 selecting words shows one Comment button; two Comments and Send deliver exactly `> quote` then the comment, to the
 *      chat each came from, one message per chat; the draft survives a reload;
 *   B2 a failed send keeps the draft and says why (not paired);
 *   C  the numbers line keeps value and unit together, carries its field, switches percent and tokens (remembered);
 *      a row without the fields is unchanged.
 *
 * The Helper is faked with Playwright routes: nothing reaches J's running Helper (127.0.0.1:47821).
 *
 *   npx next dev --webpack -p 3106     (or a build of this branch)
 *   node tests/quote-panel.mjs http://127.0.0.1:3106
 *
 * Covers: src/features/agents/panel/connect.ts, src/features/agents/panel/quote.ts, src/features/agents/panel/QuoteComposer.tsx, src/features/agents/panel/ValueUnit.tsx, src/features/agents/panel/units.ts, src/features/agents/panel/MessageVoid.tsx, src/features/agents/panel/MockPage.tsx, src/features/agents/AgentsLeft.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/feed.ts, src/features/agents/manager.ts, helper/dock/dock.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createJiti } from "jiti";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = (process.argv[2] ?? "http://127.0.0.1:3106").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---------------------------------------------------------------- the pure part */
const jiti = createJiti(import.meta.url, { alias: { "@": join(here, "..", "src") } });
let Q = null, V = null, C = null, M = null, F = null;
try {
  Q = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "quote.ts"));
  V = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "units.ts"));
  C = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "connect.ts"));
  M = await jiti.import(join(here, "..", "src", "features", "agents", "manager.ts"));
  F = await jiti.import(join(here, "..", "src", "features", "agents", "panel", "fixture.ts"));
} catch (e) { check("the pure parts load", false, String(e).slice(0, 200)); }

if (Q && V && C && M) {
  const items = [
    { id: "1", chat: "a", name: "A", quote: "first words", note: "my comment" },
    { id: "2", chat: "b", name: "B", quote: "two\nlines", note: "" },
    { id: "3", chat: "a", name: "A", quote: "later words", note: "second" },
  ];
  const ms = Q.messagesOf(items);
  check("B one message per chat, its quotes in J's order: `> quote` then the comment", JSON.stringify(ms.map((m) => [m.chat, m.text])) === JSON.stringify([["a", "> first words\nmy comment\n\n> later words\nsecond"], ["b", "> two\n> lines"]]), JSON.stringify(ms.map((m) => m.text)));
  check("B a selection is tidied (spaces closed up, blank lines gone)", Q.tidyQuote("  a   b \n\n  c ") === "a b\nc");
  check("A before a read comes back the words are 'Reading the chats…', never 'isn't answering'", C.emptyWords({ asked: false, helperState: "off", access: "unknown", reached: false }) === C.READING_WORDS && C.emptyWords({ asked: true, helperState: "off", access: "unknown", reached: false }).includes("isn't answering"));
  check("A Chrome's block has its own words", C.emptyWords({ asked: true, helperState: "off", access: "denied", reached: false }) === C.BLOCKED_WORDS && C.BLOCKED_WORDS.includes("Local network access, Allow"));
  check("A green (can send) needs the frame here paired, not only /health", C.canSend("paired", { frame: "live", refused: false }) && !C.canSend("paired", { frame: "unknown", refused: false }) && !C.canSend("paired", { frame: "pair", refused: false }) && !C.canSend("paired", { frame: "live", refused: true }));
  const rows = [{ steps: 52, budget: 40, contextPct: 63 }, { steps: 7 }, { contextPct: 12.4 }, { steps: 3, budget: 0, contextPct: 9, contextTokens: 90_000 }];
  check("C the parts read as the old words for every kind of row", rows.every((r) => V.partsText(V.stepParts(r)) === M.stepsOf(r).words), rows.map((r) => V.partsText(V.stepParts(r))).join(" | "));
  check("C a row without the fields gives no parts and no ring", V.stepParts({}).length === 0 && M.stepsOf({}) === null);
  const p = V.stepParts({ steps: 52, budget: 40, contextPct: 63, contextTokens: 630_000 }, "tokens");
  const fields = p.filter((x) => x.kind === "value").map((x) => `${x.field}=${x.shown}`);
  check("C values carry their field; tokens show as 630k / 1M", JSON.stringify(fields) === JSON.stringify(["steps=52", "budget=40", "contextTokens=630k / 1M"]), fields.join(","));
  check("C the window is the nearest sensible one", V.windowOf(131_000, 13.1) === 1_000_000 && V.windowOf(126_000, 63) === 200_000 && V.windowOf(10, 0) === null);
}

/* ---------------------------------------------------------------- the page */
const raw = F ? JSON.parse(JSON.stringify(F.FIXTURE_RAW)) : null;
const other = raw?.coordinators[0].chats.find((x) => x.id !== F.FIXTURE_COORD_ID && x.state === "work" && !x.archived) ?? null;
if (other) Object.assign(other, { steps: 52, budget: 40, contextPct: 63, contextTokens: 630_000 });
const plain = raw?.coordinators[0].chats.find((x) => x.id !== F?.FIXTURE_COORD_ID && x !== other && !x.archived && typeof x.steps !== "number" && typeof x.contextPct !== "number") ?? null;

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(AT && existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];

/** The fake Helper. `pair`: what its frame says of this browser. `press`: how POST /lanes/press answers. */
async function fake(ctx, opts) {
  const origin = new URL(BASE).origin;
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  await ctx.route("**/api/lanes**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.route(`${HELPER}/**`, async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes") { opts.lanesAsked = Date.now(); await new Promise((res) => setTimeout(res, opts.lanesDelay ?? 0)); opts.lanesAt = Date.now(); return json({ feed: raw, beats: [], now: Date.now() }); }
    if (u.pathname === "/lanes/pc") return json({ ok: false }, 404);
    if (method === "POST" && u.pathname === "/lanes/press") {
      const b = JSON.parse(r.request().postData() ?? "{}");
      opts.posts.push(b);
      return opts.press === "refuse" ? json({ ok: false, error: "not paired" }, 401) : json({ ok: true, kind: b.kind, target: b.target });
    }
    if (u.pathname === "/dock") return r.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><title>dock stub</title><body data-stub><p>pair with your PC first</p><script>parent.postMessage({ source: "polio-dock", kind: "pair-state", state: ${JSON.stringify(opts.pair)} }, "*");</script>` });
    return json({ ok: false }, 404);
  });
}
const waitFor = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true).catch(() => false);
const url = (collapsed = true) => `${BASE}/showcase/agents-panel?only=left&h=760${collapsed ? "" : "&collapsed=0"}`;
/** Select the words `text` inside the first element matching `sel`, as a drag would. */
const select = (page, sel, text) => page.evaluate(({ sel, text }) => {
  const els = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length > 0); if (!els.length) return false;
  for (const el of els) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const at = n.textContent.indexOf(text);
    if (at < 0) continue;
    const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + text.length);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true;
  }
  }
  return false;
}, { sel, text });

try {
  /* ---- A1, A2, B1: paired Helper, an unpaired browser, a slow first read. */
  const o = { pair: "pair", press: "ok", posts: [], lanesDelay: 1800 };
  const ctx = await browser.newContext({ viewport: { width: 900, height: 820 } });
  await fake(ctx, o);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url(), { waitUntil: "commit", timeout: 180_000 });
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    const s = await page.evaluate(() => document.querySelector("[data-mock-left]") ? (document.querySelector("[data-agents-left]")?.innerText ?? "") : "").catch(() => "");
    if (s.includes("isn't answering")) seen.add("wrong");
    if (s.includes("Reading the chats")) seen.add("reading");
    if (await page.locator("[data-message-void] [data-void-text]").count().catch(() => 0)) { seen.add("lines"); break; }
    await page.waitForTimeout(80);
  }
  check("A1 before the first read returns the panel says 'Reading the chats…', never 'isn't answering'", seen.has("reading") && !seen.has("wrong") && seen.has("lines"), [...seen].join(","));
  check("A1 the chats are asked for at once when the panel opens (not after a slow tick)", !!o.lanesAsked && o.lanesAsked - t0 < 15_000, `${o.lanesAsked ? o.lanesAsked - t0 : "never"} ms`);

  const strip = await waitFor(page, () => !!document.querySelector("[data-agents-pair-strip]"));
  check("A2 an unpaired browser gets one strip: 'This browser is not paired with your PC' with Pair", strip && (await page.locator("[data-agents-pair-strip]").count()) === 1 && (await page.locator("[data-agents-pair-strip]").innerText()).includes("This browser is not paired with your PC"));
  check("A2 before Pair the Helper's page is out of sight", (await page.getAttribute("[data-agents-ask-frame]", "data-agents-ask-frame")) === "hidden");
  await page.click("[data-agents-pair]");
  const box = await page.evaluate(() => { const r = document.querySelector("[data-agents-ask-frame]")?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height), state: document.querySelector("[data-agents-ask-frame]").getAttribute("data-agents-ask-frame") } : null; });
  const inFrame = page.frames().find((f) => f.url().startsWith(`${HELPER}/dock`));
  const pairText = inFrame ? await inFrame.evaluate(() => document.body.innerText).catch(() => "") : "";
  check("A2 Pair brings the Helper's pair screen into view in the panel", box?.state === "shown" && box.w > 200 && box.h > 150 && pairText.includes("pair with your PC first"), JSON.stringify(box));
  await inFrame?.evaluate(() => parent.postMessage({ source: "polio-dock", kind: "pair-state", state: "live" }, "*"));
  const away = await waitFor(page, () => !document.querySelector("[data-agents-pair-strip]") && document.querySelector("[data-agents-ask-frame]")?.getAttribute("data-agents-ask-frame") === "hidden", null, 5000);
  check("A2 paired, the strip and the pair screen go away", away);

  /* B1: two Comments in the void, then one from another chat in Every chat after a reload. */
  const coordRow = raw.coordinators[0].chats.find((x) => x.id === F.FIXTURE_COORD_ID);
  const q1 = "nobody is working yet", q2 = "the board refits beside it";
  check("B1 the words are in the void", await select(page, "[data-message-void]", q1));
  const btn = await waitFor(page, () => document.querySelectorAll("[data-quote-comment]").length === 1, null, 5000);
  check("B1 selecting words shows one small Comment button at the selection", btn && (await page.getAttribute("[data-quote-comment]", "data-quote-comment")) === F.FIXTURE_COORD_ID && (await page.locator("[data-note-box], [data-quote-pin]").count()) === 0);
  await page.click("[data-quote-comment]");
  await page.fill(`[data-quote-note]`, "first comment");
  await select(page, "[data-message-void]", q2);
  await waitFor(page, () => !!document.querySelector("[data-quote-comment]"), null, 5000);
  await page.click("[data-quote-comment]");
  await page.locator("[data-quote-note]").nth(1).fill("second comment");
  check("B1 two quotes in the one draft, each on a > line", (await page.locator("[data-quote-item]").count()) === 2 && (await page.locator("[data-quote-text]").first().innerText()) === `> ${q1}`);
  await page.waitForTimeout(150);
  await page.goto(url(false), { waitUntil: "load", timeout: 120_000 });
  const kept = await waitFor(page, () => document.querySelectorAll("[data-quote-item]").length === 2, null, 30000);
  check("B1 the draft survives a reload", kept && (await page.locator("[data-quote-note]").first().inputValue()) === "first comment");

  /* C in the page: the pane with the fields. */
  const vSel = other ? `[data-manager-pane="${other.id}"] [data-value-field="contextPct"]` : "";
  const vis = (sel) => page.locator(sel).filter({ visible: true }).first();
  const hasV = other ? await vis(vSel).waitFor({ timeout: 30000 }).then(() => true, () => false) : false;
  if (hasV) {
    const v = await vis(vSel).evaluate((e) => ({ text: e.textContent, ws: getComputedStyle(e).whiteSpace, value: e.getAttribute("data-value"), line: e.closest("[data-manager-steps]")?.textContent }));
    check("C the context value keeps its % (no break inside) and carries its field", v.text === "63%" && v.ws === "nowrap" && v.value === "63" && v.line.includes("52/40 steps · 63% context"), JSON.stringify(v));
    const fields = await page.$$eval(`[data-manager-pane="${other.id}"] [data-manager-steps] [data-value-field]`, (els) => els.map((e) => e.getAttribute("data-value-field")));
    check("C steps and budget are values too", JSON.stringify(fields) === JSON.stringify(["steps", "budget", "contextPct"]), fields.join(","));
    await vis(vSel).evaluate((e) => e.scrollIntoView({ block: "center" }));
    const hit = await vis(vSel).evaluate((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return top === e || e.contains(top) ? "ok" : `${top?.tagName} ${JSON.stringify(r)} bar ${JSON.stringify(document.querySelector("[data-app-topbar]")?.getBoundingClientRect())}`; });
    check("C the context value is free to press (nothing over it)", hit === "ok", hit);
    await vis(vSel).click({ timeout: 5000 });
    const tok = await vis(`[data-manager-pane="${other.id}"] [data-value-field="contextTokens"]`).textContent({ timeout: 5000 }).catch(() => null);
    check("C pressing it shows tokens of the whole window", tok === "630k / 1M", String(tok));
    if (plain) check("C a row without the fields looks as today (no numbers line)", (await page.locator(`[data-manager-pane="${plain.id}"] [data-manager-steps]`).count()) === 0);
  } else check("C the pane with the numbers draws", false, other?.id ?? "no chat");

  /* B1: a quote from a chat's own pane in Every chat. */
  const lineSel = other ? `[data-manager-pane="${other.id}"] [data-manager-line]` : "";
  const paneText = other ? await vis(lineSel).textContent({ timeout: 5000 }).catch(() => "") : "";
  const q3 = paneText.split(/\s+/).slice(0, 4).join(" ");
  const sel3 = q3 && await select(page, lineSel, q3);
  const btn3 = sel3 && await waitFor(page, (id) => document.querySelector("[data-quote-comment]")?.getAttribute("data-quote-comment") === id, other.id, 5000);
  check("B1 in Every chat a chat's own words can be quoted", !!btn3, q3 + " " + await page.evaluate(() => { const s = getSelection(); const n = s.anchorNode; const el = n?.nodeType === 1 ? n : n?.parentElement; return JSON.stringify({ t: s.toString(), us: el && getComputedStyle(el).userSelect, pane: el?.closest("[data-manager-pane]")?.getAttribute("data-manager-pane"), btn: document.querySelectorAll("[data-quote-comment]").length }); }));
  if (btn3) { await page.click("[data-quote-comment]"); await page.locator("[data-quote-note]").nth(2).fill("third comment"); }
  await page.click("[data-quote-send]");
  const gone = await waitFor(page, () => !document.querySelector("[data-quote-item]"), null, 10000);
  const toCoord = o.posts.find((p) => p.target === F.FIXTURE_COORD_ID), toOther = o.posts.find((p) => p.target === other?.id);
  check("B1 Send delivers exactly `> quote` then the comment, in J's order, to the chat it came from", toCoord?.kind === "say" && toCoord.text === `> ${q1}\nfirst comment\n\n> ${q2}\nsecond comment`, JSON.stringify(toCoord?.text));
  check("B1 a draft with quotes from two chats sends one message to each, through the say press", o.posts.length === 2 && toOther?.kind === "say" && toOther.text === `> ${q3}\nthird comment`, JSON.stringify(o.posts.map((p) => [p.kind, p.target])));
  check("B1 sent, the draft is empty", gone);
  await ctx.close();

  /* ---- B2: a send refused (401) keeps the draft, says why, and shows the Pair strip. */
  const o2 = { pair: "live", press: "refuse", posts: [] };
  const ctx2 = await browser.newContext({ viewport: { width: 900, height: 820 } });
  await fake(ctx2, o2);
  const p2 = await ctx2.newPage();
  p2.on("pageerror", (e) => errors.push(String(e)));
  await p2.goto(url(), { waitUntil: "load", timeout: 120_000 });
  await p2.locator("[data-message-void] [data-void-text]").first().waitFor({ timeout: 60_000 });
  check("A2 a browser whose frame is paired gets no strip", await waitFor(p2, () => document.querySelector("[data-agents-ask-frame]") && !document.querySelector("[data-agents-pair-strip]"), null, 5000));
  await select(p2, "[data-message-void]", q1);
  await waitFor(p2, () => !!document.querySelector("[data-quote-comment]"), null, 5000);
  await p2.click("[data-quote-comment]");
  await p2.fill("[data-quote-note]", "kept?");
  await p2.click("[data-quote-send]");
  const said = await waitFor(p2, () => (document.querySelector("[data-quote-says]")?.textContent ?? "").includes("Kept in the draft"), null, 10000);
  check("B2 a failed send keeps the draft and says why (not paired)", said && (await p2.locator("[data-quote-item]").count()) === 1 && (await p2.locator("[data-quote-says]").innerText()).includes("not paired") && o2.posts.length === 1, await p2.locator("[data-quote-says]").innerText().catch(() => ""));
  check("B2 a refused send shows the Pair strip", await waitFor(p2, () => !!document.querySelector("[data-agents-pair-strip]"), null, 3000));
  await ctx2.close();
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e).slice(0, 300));
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
