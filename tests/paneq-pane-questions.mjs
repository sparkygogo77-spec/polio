#!/usr/bin/env node
/**
 * ❓ PANEQ (J, 8 Dec 02:03 and 02:09): each chat's questions sit in its own pane, no Questions page and no sort; the box
 * has no head row, "+ line" or "Mark answered"; Send and Scrap are icons beside a terminal line at its foot; the
 * top-right ⋯ has Background = Nebula / Off / Plain.
 *
 *   npx next dev --webpack -p 3653
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/paneq-pane-questions.mjs http://localhost:3653
 *
 * Fixture feed only; every Helper call is answered here. Covers: src/features/agents/panel/QuestionStack.tsx,
 * src/features/agents/AgentsManager.tsx, src/core/shell/TopBar.tsx, src/core/ui-state/backdrop.ts, src/features/studio/Workspace.tsx.
 */
import { existsSync, mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3653").replace(/\/$/, "");
const SHOTS = process.env.PANEQ_SHOTS ?? "";
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const LAB = row(41, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C32.id, area: "Builder" });
const opt = (k) => ({ key: k, label: `Design ${k}`, picture: `pics/design-${k}.svg` });
const round = (id, lane, title, min) => ({ id, lane, title, at: ago(min), options: ["A", "B", "C", "D"].map(opt) });
const FEED = {
  decisions: [], merges: [], checks: [],
  iterations: [round("lab-one", "linelab", "Line designs", 5), round("co-one", "coordinator-32", "Spear designs", 8)],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LAB] }],
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#2456d6"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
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
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: lanes });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: lanes }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* none */ } addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  const L = "[data-agents-left]";
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  const pane = page.locator(`${L} [data-manager-pane="${LAB.id}"]`);
  await pane.locator("[data-qbox]").first().waitFor({ timeout: 8_000 }).catch(() => {});
  const box = pane.locator('[data-qbox="lab-one"]');
  check("1. the chat's question is in its own pane, with no press", (await box.count()) === 1);
  check("2. the coordinator's own question is in its pane at the top", (await page.locator(`${L} [data-coord-asks] [data-qbox="co-one"]`).count()) === 1);
  const gone = await page.locator(`${L} [data-qbox-head], ${L} [data-qbox-line], ${L} [data-qbox-mark], ${L} [data-question-sort-key]`).count();
  check("3. no head row, + line, Mark answered or sort", (await box.count()) === 1 && gone === 0, `left ${gone}`);
  if (await box.count()) {
    const at = await box.evaluate((el) => {
      const r = (s) => el.querySelector(s)?.getBoundingClientRect(), b = el.getBoundingClientRect(), t = r("[data-qbox-terminal]"), s = r("[data-qbox-choose]"), x = r("[data-qbox-scrap]");
      return t && s && x ? { beside: s.left >= t.right - 1 && x.left >= s.right - 1 && Math.abs(s.top - t.top) < 4, foot: b.bottom - t.bottom < 16, words: el.querySelector("[data-qbox-scrap]").textContent.trim() + el.querySelector("[data-qbox-choose]").textContent.trim() } : null;
    });
    check("4. Send and Scrap are icons right of a terminal line at the box's foot", !!at && at.beside && at.foot && at.words === "", JSON.stringify(at));
    await box.locator('[data-qbox-option="B"]').click();
    if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.locator(L).screenshot({ path: `${SHOTS}/panel.png` }); }
    await box.locator('[data-qbox-choose="B"]').click();
    await page.waitForTimeout(800);
    check("5. the send icon sends the pick", posts.some((p) => p.target === "lab-one" && p.option === "B"), JSON.stringify(posts.slice(-2)).slice(0, 160));
  } else { check("4. icons at the foot", false); check("5. send", false); }
  await page.locator(`${L} [data-manager-cube]`).first().evaluate((e) => e.click());
  await page.waitForTimeout(500);
  check("6. the cube opens no Questions page", (await page.locator(`${L} [data-manager-cube-page]`).count()) === 0);

  await page.locator("[data-topbar-more-toggle]").click();
  const off = page.locator('[data-backdrop="off"]');
  if (await off.count()) {
    await off.click();
    await page.waitForTimeout(400);
    const bg = await page.evaluate(() => ({ ground: [...document.querySelectorAll("[data-workspace-ground]")].map((e) => e.getAttribute("data-workspace-ground")), col: getComputedStyle(document.querySelector("[data-agents-left] [data-manager-column]")).backgroundColor }));
    check("7. Background Off: a still ground, the column the same colour", bg.ground.length > 0 && bg.ground.every((g) => g === "flat") && bg.col === "rgb(7, 6, 11)", JSON.stringify(bg));
    await page.locator('[data-backdrop="nebula"]').click();
    await page.waitForTimeout(400);
    check("8. Nebula brings the sky back", (await page.locator("[data-ground-clouds]").count()) > 0);
  } else { check("7. Background in the ⋯", false); check("8. Nebula back", false); }
  check("9. no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
} finally {
  await browser.close();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
