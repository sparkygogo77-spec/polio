#!/usr/bin/env node
/**
 * 🧊 CUBESWAP steady (J, 9 Dec 2026: "my c panel keeps jumping a round when im trying to interact with multiple questions
 * at once it shouldnt shake so much thats a design flaw"). Five open things in one pane (four questions and a picture
 * round). With the pointer kept on them: answer two, open a third (the round, to the workspace). Every other one stays
 * where it was on screen, within 1 px; the answered ones fade in place; once the pointer leaves they go.
 *
 *   npx next dev --webpack -p 3689
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/cubeq-steady.mjs http://localhost:3689
 *
 * Fixture feed only. Covers: src/features/agents/panel/QuestionStack.tsx, src/features/agents/AgentsManager.tsx.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3689").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const ST = row(44, "Steady", "need", { code: "STEADY", emoji: "🪨", runBy: C32.id, area: "Builder" });
const q = (id, question, min) => ({ id, about: "steady", owner: C32.id, askedBy: C32.id, question, why: "", options: [{ key: "A", label: "Yes" }, { key: "B", label: "No" }], askedAt: ago(min), answer: "" });
const ASKS = [q("s1", "Keep the stone path?", 10), q("s2", "Use the darker moss?", 20), q("s3", "Add a second bridge?", 30), q("s4", "Slow the river down?", 40)];
const FEED = {
  decisions: ASKS, questions: ASKS, merges: [], checks: [],
  iterations: [{ id: "s5", lane: "steady", title: "Rock shapes", at: ago(50), options: ["A", "B"].map((k) => ({ key: k, label: `Rock ${k}`, picture: `pics/rock-${k}.svg` })) }],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, ST] }],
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
  await pane.locator('[data-qbox="s5"]').waitFor({ timeout: 15_000 });
  await pane.locator('[data-qbox="s1"]').scrollIntoViewIfNeeded();
  const tops = () => page.evaluate(() => Object.fromEntries(["s1", "s2", "s3", "s4", "s5"].map((id) => {
    const el = document.querySelector(`[data-agents-left] [data-qbox="${id}"]`) ?? document.querySelector(`[data-agents-left] [data-qbox-gone="${id}"]`);
    return [id, el ? Math.round(el.getBoundingClientRect().top * 10) / 10 : null];
  })));
  const box = (id) => pane.locator(`[data-qbox="${id}"]`);
  const before = await tops();
  // Answer s1 and s2 with real pointer presses (the pointer stays on the questions), then open the round s5.
  for (const id of ["s1", "s2"]) {
    await box(id).locator("[data-qbox-option]").first().click();
    await box(id).locator("[data-qbox-choose]").click();
    await page.waitForTimeout(700);
  }
  await box("s5").evaluate((e) => e.click()); // the pointer stays on s2, inside the questions
  await page.waitForTimeout(900);
  const after = await tops();
  const gone = await pane.locator("[data-qbox-gone]").count();
  const slot = await box("s5").getAttribute("data-qbox-slot").catch(() => null);
  const workspace = await page.locator("[data-manager-slides]").count();
  const moved = ["s3", "s4", "s5"].map((id) => ({ id, d: before[id] === null || after[id] === null ? 999 : Math.abs(after[id] - before[id]) }));
  const spots = ["s1", "s2"].map((id) => ({ id, d: before[id] === null || after[id] === null ? 999 : Math.abs(after[id] - before[id]) }));
  check("answering two and opening a third moves no other question (within 1 px); answered ones fade in place",
    moved.every((m) => m.d <= 1) && spots.every((m) => m.d <= 1) && gone === 2 && slot === "1" && workspace > 0,
    JSON.stringify({ before, after, gone, slot, workspace }));
  // Pointer leaves the panel: the answered spots go.
  await page.mouse.move(1400, 1100); await page.waitForTimeout(700);
  const left = { gone: await pane.locator("[data-qbox-gone]").count(), boxes: await pane.locator("[data-qbox]").count() };
  check("once the pointer leaves, the answered ones are gone", left.gone === 0 && left.boxes === 3, JSON.stringify(left));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
  await ctx.close();
} finally {
  await browser.close();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
