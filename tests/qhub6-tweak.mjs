#!/usr/bin/env node
/**
 * 💬 QHUB6 Part 5 (coordinator 52, three bugs that lost J's answers):
 *   1. a pick snaps back to the first option a few seconds later (fruitpick-1, homepage-1: "dragging my selection … back
 *      to the first option after like 3 seconds"): the big view re-followed the first wanted option on every feed read;
 *   2. a Tweak was not saved as the answer (hubview-1: "i already answered this question with a tweak why am i still
 *      seeing it"): it went to `ask`; now it is the answer and the question leaves;
 *   3. Tweak works from the workspace: the big view's Tweak, and the model view's Tweak on a question's take.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3274
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/qhub6-tweak.mjs http://localhost:3274
 * Stand-in feed (no real presses); it changes on every read, as the real one does. Red on base, green on the branch.
 * Covers: RoundSwap.tsx (want, tweak), AgentsManager.tsx (useAskAnswer), QuestionRow.tsx (TakeTweak), askRow.ts.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3274").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C52 = row(52, "Coordinator 52", "work", { kind: "coordinator", lane: "coordinator-52", code: "C52", seat: "green" });
const FRUIT = row(41, "Fruitpick", "need", { code: "FRUITPICK", emoji: "🍓", runBy: C52.id, area: "Builder" });
const pic = (k) => ({ key: k, label: `Look ${k}`, picture: `pics/fruit-${k}.svg` });
const take = (k) => ({ key: k, label: `Take ${k}`, glb: `C:/Users/Josh/Documents/LanternLive/test/qtake_${k.toLowerCase()}.glb`, model: `qtake_${k.toLowerCase()}`, picture: `pics/take-${k}.svg` });
const FEED = {
  updated: ago(0),
  decisions: [
    { id: "fruit-q", order: 1, about: "fruitpick", askedBy: "fruitpick", question: "Which fruit look?", multi: true, options: ["A", "B", "C", "D"].map(pic), answer: "", asked: ago(10) },
  ],
  iterations: [
    { id: "take-q", lane: "fruitpick", title: "Which take?", at: ago(3), options: ["P1", "P2"].map(take) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C52, FRUIT] }],
};
let reads = 0;
const feedNow = () => { reads++; FEED.updated = new Date().toISOString(); return { feed: FEED, beats: [], now: Date.now() }; };
const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#2456d6"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff">${k}</text></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/-(\w+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "?") }); };
  const answer = (body) => {
    try {
      const b = JSON.parse(body || "{}");
      const d = FEED.decisions.find((x) => x.id === b.id);
      if (d && typeof b.answer === "string") { d.answer = b.answer; d.answeredAt = new Date().toISOString(); }
      if (d && typeof b.ask === "string") d.ask = b.ask;
    } catch { /* not JSON */ }
  };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const body = r.request().postData() ?? ""; posts.push({ path: u.pathname, body }); if (u.pathname === "/lanes/answer") answer(body); return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json(feedNow());
    if (u.pathname.startsWith("/projects/model")) return r.fulfill({ status: 404, headers: cors, body: "no model in the test" });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(feedNow()) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 120_000 });
  await page.locator("[data-agents-key]").click();
  /* The cards sit under the coordinator's newest message: open its terminal. */
  await page.waitForSelector('[data-chat-question="fruit-q"]', { state: 'attached', timeout: 30_000 });
  if (!(await page.locator('[data-chat-question="fruit-q"]').isVisible())) await page.locator('[data-agents-left] [data-terminal-toggle]').first().click();
  await page.waitForSelector('[data-chat-question="fruit-q"]', { timeout: 15_000 });

  /* 1. Open the picture question big, press C, and wait through several feed reads. */
  await page.locator('[data-chat-question="fruit-q"] [data-chat-question-title]').click();
  await page.waitForSelector('[data-swap="fruit-q"]', { timeout: 15_000 });
  await page.locator('[data-swap="fruit-q"] [data-swap-letter="C"]').click();
  const r0 = reads;
  await page.waitForTimeout(9000);
  const shown = await page.locator('[data-swap="fruit-q"]').getAttribute("data-swap-shown").catch(() => null);
  check("1. a pick stays put through the feed's re-reads", shown === "C", `shown ${shown} after ${reads - r0} feed reads`);

  /* 2 + 3. Tweak C from the workspace (the big view): saved as the answer; the question leaves. */
  await page.locator('[data-swap="fruit-q"] [data-swap-letter="C"]').click().catch(() => {});
  await page.locator('[data-swap="fruit-q"] [data-swap-tweak]').click();
  await page.locator('[data-swap="fruit-q"] [data-swap-tweak-words]').fill("rounder, warmer red");
  await page.locator('[data-swap="fruit-q"] [data-swap-tweak-send]').click();
  await page.waitForTimeout(2500);
  const saved = posts.filter((p) => p.path === "/lanes/answer").map((p) => JSON.parse(p.body)).find((b) => b.id === "fruit-q");
  check("2. a Tweak is saved as the question's answer, naming the option", !!saved && /^Tweak C \(Look C\): rounder, warmer red$/.test(saved.answer ?? ""), JSON.stringify(saved ?? posts.slice(-2)));
  const gone = await page.evaluate(() => ({ card: !!document.querySelector('[data-chat-question="fruit-q"]'), swap: !!document.querySelector('[data-swap="fruit-q"]') }));
  check("2. the tweaked question leaves the panel and the workspace", !gone.card && !gone.swap, JSON.stringify(gone));

  /* 3. The model view's Tweak on a question's take. */
  await page.waitForSelector('[data-chat-question="take-q"]', { timeout: 15_000 });
  await page.locator('[data-chat-question="take-q"] [data-chat-question-letter="P2"]').hover();
  await page.waitForSelector('[data-model-take-tweak-open]', { timeout: 15_000 }).catch(() => {});
  const tw = page.locator("[data-model-take-tweak-open]");
  check("3. the model view has a Tweak for the take in view", (await tw.count()) > 0 && /Tweak P2/.test((await tw.first().textContent()) ?? ""), `${await tw.count()} tweak keys`);
  if (await tw.count()) {
    await tw.first().click();
    await page.locator("[data-model-take-tweak-words]").fill("land softer");
    await page.locator("[data-model-take-tweak-send]").click();
    await page.waitForTimeout(1500);
    const note = posts.filter((p) => p.path === "/lanes/press").map((p) => JSON.parse(p.body)).find((b) => b.target === "take-q");
    check("3. its words reach the round's chat, naming the take", !!note && /^Tweak P2 \(Take P2\): land softer$/.test(note.text ?? ""), JSON.stringify(note ?? null));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 600)); }
finally { await browser.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
