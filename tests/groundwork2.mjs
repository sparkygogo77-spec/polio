#!/usr/bin/env node
/**
 * ⚡ GROUNDWORK2 (15 Dec 2026): one press of "Start a coordinator" starts one.
 *
 * GROUNDWORK put a busy flag on New coordinator's start(): a second press while
 * the first is being saved does nothing. This is its mouse test: a stand-in
 * Helper answers the save slowly, the real mouse double-clicks Start, then
 * clicks it three more times while the first save is still out. Exactly one
 * new-coordinator press may reach the Helper; once the save is back, the
 * button works again.
 *
 * And the C-Panel's ages tick together (useClock, one shared clock per pace): with twelve chats on show the
 * page commits about once a second while awake, not once per row (16 a second with J's chats before), and every
 * row's info line still redraws each second.
 *
 *   node --import ../shared/pw-args.mjs tests/groundwork2.mjs http://localhost:3811
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3811").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SLOW = 1500;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const C9 = { id: "local_00000009-0000-4000-8000-000000000000", name: "Coordinator 9", lane: "coordinator", state: "work", kind: "coordinator", code: "PIONEER", emoji: "🧽", turns: 2, model: "Opus 5.5", effort: "medium", lastSeen: ago(1), note: "Steering.", messages: [{ at: ago(3), text: "Hello." }] };
const LANES = Array.from({ length: 12 }, (_, i) => ({ id: `local_000000${String(20 + i)}-0000-4000-8000-000000000000`, name: `Lane ${i + 1}`, lane: `lane-${i + 1}`, state: "work", kind: "lane", code: `LANE${i + 1}`, emoji: "🎛️", turns: 1, model: "Opus 5.5", effort: "medium", runBy: C9.id, lastSeen: ago(2 + i), note: "Working.", history: [{ at: ago(30), text: "Started.", public: true }] }));
/* The chats arrive a few at a time, as J's do (each read of the feed brings more): rows that mount apart used to keep clocks out of step. */
let grownFrom = 0;
const FEED = () => ({ decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c-all", name: "Coordinator 9", chats: [C9, ...LANES.slice(0, grownFrom ? Math.min(12, 2 + Math.floor((Date.now() - grownFrom) / 1600)) : 2)] }] });
const SECS = 6;

/* Before React loads: per commit, how many info lines rendered (a fiber met again from the last tree was not touched). */
const INIT = () => {
  const p = (window.__gw2 = { on: false, commits: 0, info: 0, started: 0 });
  let before = new WeakSet();
  /* `up`: a named component above already redrew in this commit. An info line that redrew with no such parent started the commit itself (its clock). */
  let starts = false;
  const walk = (f, now, live, up) => { while (f) { now.add(f); const t = live && !before.has(f); const named = typeof f.type === "function" || typeof f.type?.render === "function"; const did = t && named && (!f.alternate || (f.flags & 1) !== 0);
    if (did && f.type?.name === "InfoLine") { p.info++; if (!up) starts = true; }
    if (f.child) walk(f.child, now, t, named ? did || up : up); f = f.sibling; } };
  /* Each renderer gets its own id: the page's React DOM, and react-three-fiber's own for every 3D canvas. */
  const names = new Map(); let ids = 0;
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject(r) { ids += 1; names.set(ids, r?.rendererPackageName ?? "?"); return ids; }, onCommitFiberRoot(_id, root) {
    if (names.get(_id) !== "react-dom") { if (p.on) p.other = (p.other ?? 0) + 1; return; }
    /* The dev server's own overlay (Next's badge, in a shadow root) is not the Builder. */
    const c = root.containerInfo; if (c && c !== document && (c.getRootNode?.() instanceof ShadowRoot || c.closest?.("nextjs-portal") || !document.body.contains(c) || c.parentNode instanceof ShadowRoot)) return;
    const now = new WeakSet(); const on = p.on; const was = p.info; starts = false;
    try { walk(root.current.child, now, true, false); } catch { /* mid-change */ }
    before = now; if (on) { p.commits++; if (starts) p.started++; } else p.info = was;
  }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onScheduleFiberRoot() {}, checkDCE() {}, isDisabled: false };
};

const presses = [];
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
let step = "open", page;
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    /* A stand-in Helper holds /drive/next open, as the real one does (GROUNDWORK's lesson). */
    if (u.pathname === "/drive/next") { await new Promise((res) => setTimeout(res, 20_000)); return json({}).catch(() => {}); }
    if (method === "POST") {
      const b = JSON.parse(r.request().postData() ?? "{}");
      if (u.pathname === "/lanes/press") { presses.push({ kind: b.kind, t: Date.now() }); await new Promise((res) => setTimeout(res, SLOW)); }
      return json({ ok: true, kind: b.kind, target: b.target, at: Date.now() }).catch(() => {});
    }
    if (u.pathname === "/lanes") return json({ feed: FEED(), beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>dock stub</title><body>dock" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED(), beats: [], now: Date.now() }) }));
  await ctx.addInitScript(INIT);
  page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  step = "dock button"; await page.locator("[data-agents-button]").first().click();
  /* The dock opens docked now; the whole-screen manager (where New coordinator sits) has no button of its own (MARKUP4's key). */
  step = "manager open"; await page.waitForFunction(() => typeof window.__agents?.openManager === "function"); await page.evaluate(() => window.__agents.openManager());
  await page.locator("[data-agents-manager]").waitFor({ timeout: 30_000 });
  step = "ages";
  grownFrom = Date.now();
  await page.waitForFunction(() => document.querySelectorAll("[data-info-line]").length >= 12, null, { timeout: 60_000 });
  await page.waitForTimeout(2000);
  const lines = await page.locator("[data-info-line]").count();
  await page.evaluate(() => { const p = window.__gw2; p.commits = p.info = p.started = 0; p.on = true; });
  for (let i = 0; i < SECS; i++) { await page.mouse.move(1200 + (i % 2) * 9, 120); await page.waitForTimeout(1000); }
  const r = await page.evaluate(() => { const p = window.__gw2; p.on = false; return { commits: p.commits, info: p.info, started: p.started }; });
  const rate = r.started / SECS, each = lines ? r.info / lines : 0;
  check(`with ${lines} info lines on show, their ages start about one commit a second, not one per line`, lines >= 10 && rate <= 1.5, `${rate.toFixed(1)} commits/s started by info lines, ${(r.commits / SECS).toFixed(1)} commits/s in all`);
  check("every info line still redraws each second (its age ticks)", each >= SECS - 1, `${each.toFixed(1)} redraws each in ${SECS} s`);
  step = "start button"; const start = page.locator("[data-manager-new-coord-start]");
  await start.waitFor({ timeout: 30_000 });
  await page.locator("[data-manager-new-coord-text]").click();
  await page.keyboard.type("One only");
  await start.scrollIntoViewIfNeeded();
  const b = await start.boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.dblclick(x, y);
  await page.waitForTimeout(150);
  const greyed = await start.evaluate((e) => ({ disabled: e.disabled, opacity: getComputedStyle(e).opacity }));
  for (let i = 0; i < 3; i++) { await page.mouse.click(x, y); await page.waitForTimeout(60); }
  await page.waitForTimeout(SLOW + 800);
  const first = presses.filter((p) => p.kind === "new-coordinator").length;
  check("a double click and three more clicks while saving send one press", first === 1, `${first} presses`);
  check("while it saves, Start is greyed and pressing it does nothing", greyed.disabled === true && Number(greyed.opacity) < 1, JSON.stringify(greyed));
  const back = await start.evaluate((e) => !e.disabled);
  await page.locator("[data-manager-new-coord-text]").click();
  await page.keyboard.type("A second one");
  await start.click(); /* the naming card a save opens may sit over the old spot */
  await page.waitForTimeout(SLOW + 800);
  const second = presses.filter((p) => p.kind === "new-coordinator").length;
  check("once saved, Start works again: a later click saves a second press", back && second === 2, `${second} presses, enabled ${back}`);
  check("no page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to its end", false, `at ${step}: ${String(e.message).split("\n")[0]}`); if (process.env.SHOT) await page?.screenshot({ path: process.env.SHOT }).catch(() => {}); }
await browser.close();
const bad = results.filter((r) => !r).length;
console.log(bad ? `\n${bad} FAILED — ${results.length - bad}/${results.length}` : `\nall good — ${results.length}/${results.length}`);
process.exit(bad ? 1 : 0);
