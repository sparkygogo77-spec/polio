#!/usr/bin/env node
/**
 * 💬 QHUB6 Part 3 (J, 29 Nov ~19:50): a chat's "To look at" is one box per question, stacked, all the same size, each
 * with its options as the slideshow; pointing previews (only while pointing), a press on the picture opens it for good;
 * full controls under each box (letters, Choose, + line, Or type your answer); no Open and no Delete; a sort button.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3274
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/qhub6-stack.mjs http://localhost:3274
 *
 * Red on base (no [data-question-stack]), green on the branch. Covers: src/features/agents/panel/QuestionStack.tsx,
 * src/features/agents/AgentsManager.tsx (CubePage, the stack's onPreview / onOpen / onAnswer).
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3274").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const LINELAB = row(41, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C32.id, area: "Builder" });
const opt = (k, pre) => ({ key: k, label: `Design ${k}`, picture: `pics/${pre}-${k}.svg` });
const FEED = {
  decisions: [{ id: "q-line", order: 1, about: "linelab", question: "How quick may a flip turn speed up?", options: ["A", "B", "C", "D"].map((k) => ({ key: k, label: `Speed ${k}`, gives: `gives ${k}` })), answer: "", asked: ago(12) }],
  iterations: [
    { id: "linelab-new", lane: "linelab", title: "Line designs", at: ago(5), options: ["a", "b", "c"].map((k) => opt(k, "design")) },
    { id: "linelab-older", lane: "linelab", title: "Line colours", at: ago(20), options: ["a", "b"].map((k) => opt(k, "colour")) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LINELAB] }],
};
const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${name === "design" ? "#2456d6" : "#1f9d55"}"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff">${k}</text></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(\w+)-(\w+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.questionSort"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  const L = "[data-agents-left]", STAGE = "[data-board-stage]";
  await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click());
  await page.waitForSelector(`${L} [data-question-stack]`, { timeout: 10_000 }).catch(() => {});

  const st = await page.evaluate((L) => {
    const boxes = [...document.querySelectorAll(`${L} [data-qbox]`)];
    return {
      ids: boxes.map((b) => b.getAttribute("data-qbox")),
      heights: boxes.map((b) => Math.round(b.getBoundingClientRect().height)),
      options: boxes.map((b) => b.querySelectorAll("[data-qbox-option]").length),
      own: boxes.filter((b) => b.querySelector("[data-qbox-own-words]")).length,
      open: document.querySelectorAll(`${L} [data-question-stack] [data-look-open], ${L} [data-question-stack] [data-manager-round-open]`).length,
      del: [...document.querySelectorAll(`${L} [data-question-stack] button`)].filter((b) => /delete/i.test(b.textContent + (b.getAttribute("aria-label") ?? ""))).length,
      oldCard: document.querySelectorAll(`${L} [data-look-stack]`).length,
    };
  }, L);
  check("1. one box per question, stacked, newest first", st.ids.join() === "linelab-new,q-line,linelab-older", st.ids.join());
  check("1. every box the same size", st.heights.length === 3 && Math.max(...st.heights) - Math.min(...st.heights) <= 2, st.heights.join());
  check("2. each box's slideshow is its options", st.options.join() === "3,4,2", st.options.join());
  check("3. full controls under each: Or type your answer on all", st.own === 3);
  check("3. no Open and no Delete button; the old card is gone", st.open === 0 && st.del === 0 && st.oldCard === 0, JSON.stringify(st));
  const words = await page.locator(`${L} [data-qbox="q-line"] [data-qbox-label]`).textContent();
  check("the words question shows what A gives", /Speed A/.test(words ?? "") && /gives A/.test(words ?? ""), words ?? "");

  // Pointing previews; leaving takes it away.
  await page.locator(`${L} [data-qbox="linelab-new"] [data-qbox-frame]`).hover();
  await page.waitForTimeout(700);
  const during = await page.locator(`${STAGE} [data-manager-slide="linelab-new"]`).count();
  await page.mouse.move(1400, 1100);
  await page.waitForTimeout(700);
  const after = await page.locator(`${STAGE} [data-manager-slide="linelab-new"]`).count();
  check("4. pointing previews it, leaving closes it again", during > 0 && after === 0, `during ${during}, after ${after}`);

  // A press on the picture opens it for good.
  await page.locator(`${L} [data-qbox="linelab-new"] [data-qbox-option][data-qbox-pos="mid"]`).click();
  await page.mouse.move(1400, 1100);
  await page.waitForTimeout(700);
  const kept = await page.evaluate(({ L }) => ({ open: document.querySelector(`${L} [data-qbox="linelab-new"]`)?.getAttribute("data-qbox-open"), swap: !!document.querySelector("[data-swap='linelab-new']") }), { L });
  check("5. a press on the picture opens it and it stays", kept.open === "1" && kept.swap, JSON.stringify(kept));
  await page.locator(`${L} [data-qbox="linelab-new"] [data-qbox-option][data-qbox-pos="mid"]`).click({ force: true }).catch(() => {});

  // Sort by chat and back.
  const sort = page.locator(`${L} [data-question-sort-key]`);
  await sort.click();
  check("6. the sort button switches to by chat", (await page.locator(`${L} [data-question-stack]`).getAttribute("data-question-sort")) === "chat");
  await sort.click();

  // Own words on the words question answer it.
  await page.locator(`${L} [data-qbox="q-line"] [data-qbox-own-words]`).fill("between B and C");
  await page.locator(`${L} [data-qbox="q-line"] [data-qbox-own] button[type=submit]`).click();
  await page.waitForTimeout(1200);
  check("7. typing an answer sends it", posts.some((p) => JSON.stringify(p).includes("between B and C")), JSON.stringify(posts.slice(-2)));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
