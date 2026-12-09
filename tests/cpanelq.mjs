#!/usr/bin/env node
/**
 * 🧩 CPANELQ (J, 9 Dec 2026): the C-Panel's questions and chat panes as J marked them.
 *   - the stop square sits after the newest-message time, only on a running chat; its hover lists the chat's programs
 *     with their memory; the head has no memory chip and no context bar;
 *   - a prepared chat that never started is not a pane (it is a start card);
 *   - a choice reads its label once ("A · Yes" under A reads "Yes"), its words under it, and its hover explains it in
 *     a box right of the C-Panel;
 *   - leaving a question for the workspace keeps its view up;
 *
 *   npx next dev --webpack -p 3711
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/cpanelq.mjs http://localhost:3711
 *
 * Fixture feed only. Covers: src/features/agents/AgentsManager.tsx, panel/{InfoLine,TickerBits,QuestionStack,StripDrop,MessageVoid}.tsx.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3711").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const ST = row(44, "Steady", "need", { code: "STEADY", emoji: "🪨", runBy: C32.id, area: "Builder" });
const IDLE = row(45, "Idle", "done", { files: ["notes.md"], code: "IDLEONE", emoji: "💤", runBy: C32.id, area: "Builder", lastSeen: ago(1) });
const PREP = { ...row(46, "Prepared", "rest", { code: "PREPONE", emoji: "🧩", runBy: C32.id }), id: "pending:PREPONE" };
const q = (id, question, min) => ({ id, about: "steady", owner: C32.id, askedBy: C32.id, question, why: "", options: [{ key: "A", label: "A · Yes", desc: "Keep it as it is and go on with the next part." }, { key: "B", label: "B · No", desc: "Change it first." }], askedAt: ago(min), answer: "" });
const ASKS = [q("s1", "Keep the stone path?", 10), q("s2", "Use the darker moss?", 20), { ...q("i1", "Is the idle one done?", 15), about: "idle" }];
const FEED = {
  decisions: ASKS, questions: ASKS, merges: [], checks: [],
  iterations: [{ id: "s5", lane: "steady", title: "Rock shapes", at: ago(50), options: ["A", "B"].map((k) => ({ key: k, label: `Rock ${k}`, picture: `pics/rock-${k}.svg` })) }],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, ST, IDLE, PREP] }],
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90"><rect width="220" height="90" fill="#8a8"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const L = "[data-agents-left]";
try {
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
  await page.locator("[data-agents-key]").waitFor({ timeout: 120_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  const pane = page.locator(`${L} [data-manager-pane="${ST.id}"]`);
  await pane.locator('[data-qbox="s1"]').waitFor({ timeout: 15_000 });

  // 1. The stop square: after the time on the running chat, none on the idle one; no memory chip or context bar on the head.
  const stop = await page.evaluate(({ st, idle }) => {
    const p = (id) => document.querySelector(`[data-agents-left] [data-manager-pane="${id}"]`);
    const a = p(st), b = p(idle);
    return {
      inEnd: !!a?.querySelector('[data-info="end"] [data-pane-stop]'),
      afterTime: (() => { const end = a?.querySelector('[data-info="end"]'); const kids = end ? [...end.children].map((k) => k.getAttribute("data-info") ?? (k.hasAttribute("data-pane-stop") ? "stop" : "")) : []; return kids.join(","); })(),
      idleStop: b ? b.querySelectorAll("[data-pane-stop]").length : -1, panes: [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].map((e) => e.getAttribute("data-manager-pane")?.slice(-14)),
      ctx: document.querySelectorAll("[data-agents-left] [data-pane-context-key]").length,
      mb: document.querySelectorAll("[data-agents-left] [data-manager-mb]").length,
    };
  }, { st: ST.id, idle: IDLE.id });
  check("the stop square sits after the time on a running chat only; no memory chip or context bar", stop.inEnd && /stop$/.test(stop.afterTime) && stop.idleStop === 0 && stop.ctx === 0 && stop.mb === 0, JSON.stringify(stop));
  await pane.locator("[data-pane-stop]").hover();
  await page.waitForTimeout(250);
  check("hovering the stop square shows the chat's mini task manager", await page.locator("[data-pane-stop-tasks]").count() === 1);
  await page.mouse.move(5, 5);

  // 2. A prepared chat that never started is not a pane.
  check("a prepared chat is not a pane", await page.locator(`${L} [data-manager-pane="pending:PREPONE"]`).count() === 0);

  // 3. Choices read once, with their words; the hover explains one to the right of the C-Panel.
  const opt = pane.locator('[data-qbox="s1"] [data-qbox-option="A"]');
  await opt.scrollIntoViewIfNeeded();
  const label = await opt.locator("[data-qbox-label]").textContent();
  const desc = await opt.locator("[data-qbox-desc]").count();
  check('a choice reads "Yes", not "A A · Yes", with its words under it', label?.trim() === "Yes" && desc === 1, JSON.stringify({ label, desc }));
  await opt.hover();
  await page.waitForTimeout(250);
  const tip = await page.evaluate(() => {
    const t = document.querySelector("[data-qbox-explain]"), col = document.querySelector("[data-agents-left] [data-manager-column]");
    return t && col ? { left: t.getBoundingClientRect().left, colRight: col.getBoundingClientRect().right, words: t.querySelector("[data-qbox-explain-words]")?.textContent ?? "" } : null;
  });
  check("hovering a choice explains it in a box right of the C-Panel", !!tip && tip.left >= tip.colRight && /next part/.test(tip.words), JSON.stringify(tip));

  // 4. Leaving the round's box for the workspace keeps its view up.
  const round = pane.locator('[data-qbox="s5"]');
  await round.scrollIntoViewIfNeeded();
  await round.hover();
  await page.waitForTimeout(600);
  const shown = await page.locator("[data-manager-slides]").count();
  const vp = page.viewportSize();
  await page.mouse.move(vp.width - 200, vp.height / 2, { steps: 8 });
  await page.waitForTimeout(900);
  const kept = await page.locator("[data-manager-slides]").count();
  check("moving off a question into the workspace keeps its view", shown > 0 && kept > 0, JSON.stringify({ shown, kept }));

  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
  await ctx.close();
} finally {
  await browser.close();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
