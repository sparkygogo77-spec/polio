#!/usr/bin/env node
/**
 * 🧊 CUBEQ (J, 8 Dec 2026 20:47: "the cube in the cpanel is taking me to the top of the chat pane questions that should
 * be within the respective existing chat panes, and they arent opening anything in the workspace"). One check per job:
 *   1. a pane's cube shows that chat's questions inside its own pane (a folded pane unfolds), no list over the panel;
 *      pressed again it shuts them;
 *   2. a pane's cube for a chat with a picture round opens the round in the workspace;
 *   4. 🧊 CUBESWAP (J, 9 Dec: "the question should swap with the one in the c panel by the chat"): the one open in the
 *      workspace leaves only a slot in its pane; opening another swaps them (that one to the workspace, this one back);
 *   3. one way only: the pane's ? button is folded into the cube, and a question pressed in the coordinator's
 *      all-in-one list takes the cube's route (its box in its pane, its round in the workspace).
 *
 *   npx next dev --webpack -p 3689
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/cubeq-cube.mjs http://localhost:3689
 *
 * Fixture feed only; every Helper call is answered here. Covers: src/features/agents/AgentsManager.tsx.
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
const LAB = row(41, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C32.id, area: "Builder" });
const WORDY = row(43, "Wordy", "need", { code: "WORDY", emoji: "📝", runBy: C32.id, area: "Builder" });
const opt = (k) => ({ key: k, label: `Design ${k}`, picture: `pics/design-${k}.svg` });
const round = (id, lane, title, min) => ({ id, lane, title, at: ago(min), options: ["A", "B", "C", "D"].map(opt) });
const q = (id, about, question, min) => ({ id, about, owner: C32.id, askedBy: C32.id, question, why: "", options: [{ key: "A", label: "Yes" }, { key: "B", label: "No" }], askedAt: ago(min), answer: "" });
const ASKS = [
  q("q-lab", "linelab", "📐 LINELAB: is this the right reading of the line?", 42),
  q("q-word", "wordy", "📝 WORDY: keep the short words?", 30),
  q("q-coord", "", "Merge the four green lanes tonight?", 20),
];
const FEED = {
  decisions: ASKS, questions: ASKS, merges: [], checks: [],
  iterations: [round("lab-one", "linelab", "Line designs", 5), round("lab-two", "linelab", "Line colours", 8)],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LAB, WORDY] }],
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="90"><rect width="220" height="90" fill="#ff6fd8"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const L = "[data-agents-left]";
async function open() {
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
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  await page.locator(`${L} [data-manager-pane="${LAB.id}"] [data-qbox]`).first().waitFor({ timeout: 10_000 }).catch(() => {});
  return { ctx, page };
}
const press = (loc) => loc.first().evaluate((e) => e.click());

try {
  const { ctx, page } = await open();
  const wordy = page.locator(`${L} [data-manager-pane="${WORDY.id}"]`);
  const lab = page.locator(`${L} [data-manager-pane="${LAB.id}"]`);
  const slides = () => page.locator("[data-manager-slides]").count();
  const state = async (p) => ({ boxes: await p.locator("[data-qbox]").count(), pressed: await p.locator("[data-manager-cube]").first().getAttribute("aria-pressed"), list: await page.locator("[data-all-in-one]").count() });

  /* ---- job 1: WORDY's cube shuts, then shows its question in its own pane; no list over the panel. */
  const at0 = await state(wordy);
  await press(wordy.locator("[data-manager-cube]")); await page.waitForTimeout(500);
  const at1 = await state(wordy);
  await press(wordy.locator("[data-manager-cube]")); await page.waitForTimeout(500);
  const at2 = await state(wordy);
  if (at2.boxes === 0) { await press(wordy.locator("[data-manager-cube]")); await page.waitForTimeout(600); }
  const own = await wordy.locator('[data-qbox="q-word"]').count();
  const inView = await wordy.locator('[data-qbox="q-word"]').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }).catch(() => false);
  await press(wordy.locator("[data-manager-cube]")); await page.waitForTimeout(400);
  // The first press may open (shown) or shut (already open with this one pinned): one of the two presses opens, the other shuts.
  const [shut, opened] = at1.boxes === 0 ? [at1, at2] : [at2, at1];
  check("job 1: a pane's cube shows that chat's question in its own pane, in view; again shuts it; no list over the panel",
    shut.boxes === 0 && opened.boxes >= 1 && opened.pressed === "true" && shut.pressed === "false" && own === 1 && inView && at1.list === 0 && at2.list === 0,
    JSON.stringify({ at0, at1, at2, own, inView }));

  /* ---- job 2: LINELAB's cube opens its picture round in the workspace, and its boxes in its pane. */
  if (await slides()) { await page.keyboard.press("Escape"); await page.waitForTimeout(300); }
  const before = await slides();
  await press(lab.locator("[data-manager-cube]")); await page.waitForTimeout(900);
  const after = await slides();
  const words = after ? (await page.locator("[data-manager-slides]").first().innerText()).slice(0, 400) : "";
  const labBoxes = await lab.locator("[data-qbox]").count();
  check("job 2: a pane's cube for a picture round opens the round in the workspace",
    after > 0 && /Line designs/.test(words) && labBoxes >= 2 && (await page.locator("[data-all-in-one]").count()) === 0,
    JSON.stringify({ before, after, labBoxes, words: words.slice(0, 80) }));
  /* ---- job 4 (CUBESWAP): the open round is a slot in its pane; opening the other swaps them. */
  const slot = (id) => lab.locator(`[data-qbox="${id}"]`).getAttribute("data-qbox-slot").catch(() => "gone");
  const s1 = { one: await slot("lab-one"), two: await slot("lab-two") };
  await lab.locator('[data-qbox="lab-two"] [data-qbox-lines]').first().evaluate((e) => e.closest("[data-qbox]").click());
  await page.mouse.move(1400, 1100); await page.waitForTimeout(900);
  const s2 = { one: await slot("lab-one"), two: await slot("lab-two") };
  const shows = (await page.locator("[data-manager-slides]").first().innerText().catch(() => "")).slice(0, 200);
  await lab.locator('[data-qbox="lab-two"]').evaluate((e) => e.click()); await page.waitForTimeout(700);
  const s3 = { one: await slot("lab-one"), two: await slot("lab-two"), slides: await slides() };
  check("job 4: the question open in the workspace is only a slot by its chat; opening another swaps them; pressing the slot brings it back",
    s1.one === "1" && s1.two === null && s2.one === null && s2.two === "1" && /Line colours/.test(shows) && s3.one === null && s3.two === null && s3.slides === 0,
    JSON.stringify({ s1, s2, s3, shows: shows.slice(0, 60) }));
  await press(lab.locator("[data-manager-cube]")); await page.waitForTimeout(600);
  await press(lab.locator("[data-manager-cube]")); await page.waitForTimeout(600);
  const shutRound = await slides();

  /* ---- job 3: one way only. No ? beside a pane's cube; the coordinator's list sends a question down the cube's route. */
  const qButtons = await page.locator(`${L} [data-manager-pane] [data-manager-questions]`).count();
  await press(page.locator(`${L} [data-head-asks] [data-manager-cube]`));
  await page.waitForSelector("[data-all-in-one]", { timeout: 8000 }).catch(() => {});
  const listOpen = await page.locator("[data-all-in-one]").count();
  if (listOpen) await page.locator('[data-all-ask="lab-one"]').click();
  await page.waitForTimeout(900);
  const routed = { slides: await slides(), gone: await page.locator("[data-all-in-one]").count(), box: await lab.locator('[data-qbox="lab-one"]').count() };
  check("job 3: the pane's ? is folded into the cube; the coordinator's list routes a question the cube's way",
    qButtons === 0 && shutRound === 0 && listOpen === 1 && routed.slides > 0 && routed.gone === 0 && routed.box === 1,
    JSON.stringify({ qButtons, shutRound, listOpen, ...routed }));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 200));
  await ctx.close();
} finally {
  await browser.close();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
