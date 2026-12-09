#!/usr/bin/env node
/**
 * ❓ PANEQ2 (J, 8 Dec 2026): questions open where they belong. One check per job:
 *   1. the cube opens the all-in-one list (every question and round, every page, every button); a press on a question
 *      there opens its full view in the workspace;
 *   2. each pane's question button toggles the questions in that pane; no chat name and icon on the line; the box sits
 *      under the status lines; a press on the terminal line opens the question whole, typing shrinks it back;
 *   3. pointing at a question opens its full view, a press keeps it; each question shows its age; the coordinator's own
 *      list is gone from the grid (its lane question sits in the lane's pane);
 *   4. a picture the question names shows inline, at the right, full size;
 *   5. six looks, close to bold (?qlook=q1..q6); PANEQ2_SHOTS=<dir> saves one picture of each for the round.
 *
 *   npx next dev --webpack -p 3672
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/paneq2-questions.mjs http://localhost:3672
 *
 * Fixture feed only; every Helper call is answered here. Covers: src/features/agents/panel/QuestionStack.tsx,
 * src/features/agents/panel/PaneQuestionAll.tsx, src/features/agents/panel/paneQuestionText.ts,
 * src/features/agents/AgentsManager.tsx, src/features/agents/manager.ts.
 */
import { existsSync, mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3672").replace(/\/$/, "");
const SHOTS = process.env.PANEQ2_SHOTS ?? "";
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
/* The coordinator asks about LINELAB, naming a picture: it belongs in LINELAB's pane (job 3), its picture inline (job 4). */
const ASK = { id: "q-read", about: "linelab", owner: C32.id, askedBy: C32.id, question: "📐 LINELAB: is this the right reading of the line? See handovers/open/linelab/shot.png", why: "", options: [{ key: "A", label: "Yes" }, { key: "B", label: "No" }], askedAt: ago(42), answer: "" };
const FEED = {
  decisions: [ASK], questions: [ASK], merges: [], checks: [],
  iterations: [round("lab-one", "linelab", "Line designs", 5)],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LAB] }],
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90"><rect width="220" height="90" fill="#ff6fd8"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const L = "[data-agents-left]";
async function open(look) {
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
  await page.goto(`${BASE}/builder${look ? `?qlook=${look}` : ""}`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  await page.locator(`${L} [data-manager-pane="${LAB.id}"] [data-qbox]`).first().waitFor({ timeout: 10_000 }).catch(() => {});
  return { ctx, page };
}

try {
  const { ctx, page } = await open("");
  const pane = page.locator(`${L} [data-manager-pane="${LAB.id}"]`);
  const ask = pane.locator('[data-qbox="q-read"]');
  const rnd = pane.locator('[data-qbox="lab-one"]');

  /* ---- job 3 (part): the coordinator's own list is gone; its question about LINELAB is in LINELAB's pane; ages show. */
  const coordList = await page.locator(`${L} [data-coord-asks]`).count();
  const ages = await pane.locator("[data-qbox-age]").evaluateAll((els) => els.map((e) => e.getAttribute("data-qbox-age")));
  /* ---- job 2: the line has no chat code in front; the box sits under the status lines; the terminal line opens and shrinks. */
  const ph = (await ask.count()) ? await ask.locator("[data-qbox-own-words]").getAttribute("placeholder") : "";
  const under = (await pane.locator('[data-pane-asks-under="status"] [data-qbox]').count()) >= 2;
  let wideOn = "", wideOff = "";
  if (await ask.count()) {
    await ask.locator("[data-qbox-terminal]").click();
    wideOn = await ask.getAttribute("data-qbox-wide");
    await ask.locator("[data-qbox-own-words]").type("hm");
    wideOff = await ask.getAttribute("data-qbox-wide");
    await ask.locator("[data-qbox-own-words]").fill("");
  }
  const qb = pane.locator("[data-manager-questions]").first();
  const before = await pane.locator("[data-qbox]").count();
  await qb.click(); await page.waitForTimeout(300);
  const hidden = await pane.locator("[data-qbox]").count();
  await qb.click(); await page.waitForTimeout(300);
  const back = await pane.locator("[data-qbox]").count();
  check("job 2: the pane's ? button toggles its questions; no chat name on the line; under the status lines; terminal press opens, typing shrinks",
    before >= 2 && hidden === 0 && back === before && !/LINELAB|📐/.test(ph ?? "") && /^Is this the right reading/.test(ph ?? "") && under && wideOn === "1" && wideOff === "0",
    JSON.stringify({ before, hidden, back, ph, under, wideOn, wideOff }));

  /* ---- job 4: the named picture shows inline, at the right, full size (natural size, up to the box's width). */
  const pic = await ask.locator("[data-qbox-pic] img").first().evaluate((img) => new Promise((ok) => {
    const go = () => { const r = img.getBoundingClientRect(), b = img.closest("[data-qbox]").getBoundingClientRect(); const pad = parseFloat(getComputedStyle(img.closest("[data-qbox]")).paddingRight) || 0; ok({ w: Math.round(r.width), nat: img.naturalWidth, right: Math.round(b.right - pad - r.right), boxW: Math.round(b.width) }); };
    if (img.complete) go(); else img.onload = go;
  })).catch(() => null);
  check("job 4: the picture the question names is inline, right-aligned, at full size",
    !!pic && pic.nat > 0 && Math.abs(pic.right) <= 2 && pic.w >= Math.min(pic.nat, pic.boxW - 40) - 2, JSON.stringify(pic));

  /* ---- job 3: pointing at a question opens its full view in the workspace; leaving closes it; a press keeps it. */
  await rnd.hover(); await page.waitForTimeout(900);
  const onHover = await page.locator("[data-manager-slides]").count();
  await page.mouse.move(1400, 1100); await page.waitForTimeout(600);
  const afterLeave = await page.locator("[data-manager-slides]").count();
  await rnd.locator("[data-qbox-lines]").evaluate((e) => e.parentElement.click());
  await page.mouse.move(1400, 1100); await page.waitForTimeout(700);
  const pinned = await page.locator("[data-manager-slides]").count();
  check("job 3: hover opens the full view, leaving takes it away, a press keeps it; ages show; no coordinator list",
    onHover > 0 && afterLeave === 0 && pinned > 0 && coordList === 0 && ages.includes("42m") && ages.includes("5m"), JSON.stringify({ onHover, afterLeave, pinned, coordList, ages }));
  await rnd.locator("[data-qbox-lines]").evaluate((e) => e.parentElement.click());
  await page.waitForTimeout(400);

  /* ---- job 1: the cube opens the all-in-one list; its question opens its full view; pages and buttons are listed. */
  await pane.locator("[data-manager-cube]").first().evaluate((e) => e.click());
  await page.waitForSelector("[data-all-in-one]", { timeout: 5000 }).catch(() => {});
  await page.waitForSelector("[data-all-page]", { timeout: 15_000 }).catch(() => {});
  const all = { list: await page.locator("[data-all-in-one]").count(), asks: await page.locator("[data-all-ask]").count(), pages: await page.locator("[data-all-page]").count(), buttons: await page.locator("[data-all-button]").count() };
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/all-in-one.png`, clip: { x: 0, y: 0, width: 760, height: 1000 } }); }
  if (all.list) await page.locator('[data-all-ask="lab-one"]').click();
  await page.waitForTimeout(900);
  const opened = { slides: await page.locator("[data-manager-slides]").count(), gone: await page.locator("[data-all-in-one]").count() };
  check("job 1: the cube opens one list of every question, round, page and button; a question there opens its full view",
    all.list === 1 && all.asks >= 2 && all.pages >= 5 && all.buttons >= 5 && opened.slides > 0 && opened.gone === 0, JSON.stringify({ ...all, ...opened }));
  await ctx.close();

  /* ---- job 5: six looks, close to bold. */
  const seen = [];
  for (const look of ["q1", "q2", "q3", "q4", "q5", "q6"]) {
    const o = await open(look);
    const p = o.page.locator(`${L} [data-manager-pane="${LAB.id}"]`);
    seen.push(await p.locator("[data-qbox]").first().getAttribute("data-qbox-look").catch(() => ""));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/${look}.png` }).catch(() => {});
    await o.ctx.close();
  }
  check("job 5: six looks from close to bold, each drawn", seen.join(",") === "q1,q2,q3,q4,q5,q6", seen.join(","));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
} finally {
  await browser.close();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
