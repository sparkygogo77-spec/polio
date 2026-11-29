#!/usr/bin/env node
/**
 * 🧭 WORKSPACE3 (J, 29 Nov 2026: "Workspace stutters"; "it should switch to associated info in the cpanel for everytime
 * theres something in the workspace"): a smooth workspace, and the C-Panel follows what is open.
 *
 *   1. the coordinator rim's light turns as a plain rotation (the graphics card's work), not a repainted gradient
 *   2. a model in the workspace opens the C-Panel's Files on that model's project; shutting the model shuts them
 *   3. the Library opens Files on the project it shows; closing the Library shuts them
 *   4. with Files following a model, a picture round opened takes the workspace: Files shut, the round's chat page shows
 *   5. a question with pictures, opened from its chat's cube, opens its own page in the C-Panel (WORKSPACE2 had no
 *      fixture for this)
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3283
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace3.mjs http://localhost:3283
 *
 * Red on base (1 to 4), green on the branch. Covers: src/core/ui/molten.css (.coord-rim), src/features/agents/workspace.ts,
 * src/features/modlib/at.ts, src/features/modlib/LibraryView.tsx.
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3283").replace(/\/$/, "");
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
  decisions: [{ id: "q-pics", order: 1, about: "linelab", question: "Which line design?", options: ["a", "b", "c"].map((k) => opt(k, "design")), answer: "", asked: ago(3) }],
  iterations: [{ id: "linelab-round", lane: "linelab", title: "Line colours", at: ago(20), options: ["a", "b"].map((k) => opt(k, "colour")) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LINELAB] }],
};
const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${name === "design" ? "#2456d6" : "#1f9d55"}"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff">${k}</text></svg>`;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const m = (path) => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext: "glb", size: 10, at: Date.now() - 86_400_000 });
const MODELS = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 2, groups: [{ name: "lanterns", models: [m("lanterns/relic.glb"), m("lanterns/lamp.glb")] }] }] };

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => { const x = new URL(r.request().url()).pathname.match(/\/(\w+)-(\w+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(x[1], x[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/projects/models") return json(MODELS);
    if (u.pathname === "/projects/preview") return r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PNG });
    if (u.pathname === "/projects/model") return r.fulfill({ status: 404, headers: cors, body: "" });
    if (u.pathname === "/repos") return json({ ok: true, links: [], home: "" });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
  const L = "[data-agents-left]";
  await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
  await page.waitForTimeout(1000);
  const now = () => page.evaluate(() => ({
    files: !!document.querySelector('[data-panel-slot="files"]'),
    at: window.__cpanelFiles?.state().at.join("/") ?? "",
    who: window.__workspace?.who() ?? null,
    page: document.querySelector("[data-agents-left] [data-manager-question]")?.getAttribute("data-manager-question") ?? null,
  }));

  /* 1. the rim's light */
  const rim = await page.evaluate(() => document.getAnimations().filter((a) => a.animationName === "coord-rim-travel").map((a) => ({
    pseudo: a.effect?.pseudoElement ?? "", props: [...new Set((a.effect?.getKeyframes() ?? []).flatMap((k) => Object.keys(k)))].filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k)).join("+"),
  })));
  check("1. the rim's light turns as a rotation, nothing repainted each frame", rim.length > 0 && rim.every((a) => a.props === "transform"), JSON.stringify(rim));

  /* 2. a model in the workspace */
  const id = await page.evaluate((u) => { const f = window.__floatModels; const [id] = f.add([{ name: "relic", url: u }]); f.takes([id]); return id; }, `${HELPER}/projects/model?project=lanterns&path=${encodeURIComponent("lanterns/relic.glb")}`);
  await page.waitForTimeout(900);
  let s = await now();
  check("2. a model in the workspace opens Files on its project", s.who === "model" && s.files && s.at === "models:lanterns", JSON.stringify(s));
  await page.evaluate(() => window.__floatModels.takes([]));
  await page.waitForTimeout(600);
  s = await now();
  check("2. …and shutting the model shuts them", !s.files, JSON.stringify(s));

  /* 3. the Library */
  await page.locator('[data-head-open="library"]').click();
  await page.waitForSelector("[data-lib-tile]", { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(600);
  s = await now();
  check("3. the Library opens Files on the project it shows", s.who === "inbox" && s.files && s.at === "models:lanterns", JSON.stringify(s));
  await page.locator("[data-right-space-close]").click();
  await page.waitForTimeout(600);
  s = await now();
  check("3. …and closing the Library shuts them", !s.files, JSON.stringify(s));

  /* 4. a round over a followed model */
  await page.evaluate((id) => window.__floatModels.takes([id]), id);
  await page.waitForTimeout(700);
  await page.locator('[data-head-open="pictures"]').click();
  await page.waitForSelector('[data-pictures-round="linelab-round"]', { timeout: 10_000 });
  await page.locator('[data-pictures-round="linelab-round"]').click();
  await page.waitForSelector("[data-board-stage]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(800);
  s = await now();
  check("4. a round opened over a model: Files shut, the round holds the workspace", s.who === "round" && !s.files, JSON.stringify(s));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__floatModels.takes([]));
  await page.waitForTimeout(500);

  /* 5. a question with pictures, from its chat's cube (a fresh page: the round left its chat's cube page open) */
  await page.reload({ waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
  await page.waitForTimeout(1000);
  await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click());
  await page.waitForSelector(`${L} [data-qbox="q-pics"]`, { timeout: 10_000 });
  await page.locator(`${L} [data-qbox="q-pics"] [data-qbox-option][data-qbox-pos="mid"]`).click();
  await page.mouse.move(1400, 1100);
  await page.waitForTimeout(900);
  s = await now();
  check("5. a question with pictures opened: its own page shows in the C-Panel", s.page === "q-pics" && !s.files && s.who === "round", JSON.stringify(s));
  const real = errors.filter((e) => !/glb|gltf|fetch|model|404|JSON/i.test(e));
  check("no page errors", real.length === 0, real.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
