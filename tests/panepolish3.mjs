#!/usr/bin/env node
/**
 * 🪟 PANEPOLISH3 (J, 30 Nov 2026 02:44, Builder send: "these three lines in the chat panel should be in the one pane
 * where changing is, no need for duplicate lines"): an open chat pane shows its steps once, in its news line (the
 * Changing ladder); the watch line under the name no longer repeats "On now", the step list or the note about steps.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3287
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/panepolish3.mjs http://localhost:3287 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/watch/WatchLine.tsx, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => { try { return readFileSync(new URL(`../${p}`, import.meta.url), "utf8"); } catch { return ""; } };
const L = await import("../src/features/agents/panel/paneLook.ts").catch(() => null);

/* ---- A. the source ---- */
const w = src("src/features/agents/watch/WatchLine.tsx");
const am = src("src/features/agents/AgentsManager.tsx");
check("A. the watch line can leave the steps to the pane", /steps = true/.test(w) && /\{steps && onNow \?/.test(w) && /\{!steps \? null : newest\.length/.test(w) && /\{steps \? <p data-watch-thinking/.test(w));
check("A. with nothing else to open, it has no ▸", /const press = steps \|\| more/.test(w) && /\{press \? <button type="button" data-watch-press/.test(w));
check("A. the chat pane's watch line leaves its steps to the news line", /<WatchLine [^\n]*open hide=\{hide\} steps=\{false\} \/>/.test(am) && /<PaneNews look=/.test(am));

/* ---- B. the panel ---- */
if (BASE && L) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 2, ...extra });
  const C = row(50, "Coordinator 50", "work", { kind: "coordinator", lane: "coordinator-50", code: "C50", emoji: "🧭", messages: [{ at: ago(4), text: "Four rounds are up for you." }] });
  const steps = (list) => list.map((text, i) => ({ at: ago(list.length * 2 - i * 2), text }));
  const HOME = row(51, "HOMEPAGE", "work", { code: "HOMEPAGE", emoji: "🏠", runBy: C.id, area: "Builder", contextPct: 43, note: "Your home page, rebuilt.",
    history: steps(["Read how the home page is put together", "Found the cause: the hero waits for a font that never loads", "Wrote the red test for the hero", "Changed the hero to draw before its font", "Queued for the lock", "Took a picture of the new hero", "Add after check and rerun on GPU"]) });
  const FRUIT = row(52, "FRUITPICK", "work", { code: "FRUITPICK", emoji: "🍓", runBy: C.id, area: "Builder", contextPct: 27,
    history: steps(["Read how card look G is drawn", "Check heavy lock", "Sketch nine question cards"]) });
  const WORK = row(53, "WORKSPACE3", "park", { code: "WORKSPACE3", emoji: "🧭", runBy: C.id, area: "Builder", contextPct: 41,
    history: steps(["Both runs are queued for the lock (probe first, then test)"]) });
  const MEND = row(54, "MENDMERGE5", "work", { code: "MENDMERGE5", emoji: "🧯", runBy: C.id, area: "Harness", report: "You get: clean merges again." });
  const opts = (tag) => ["a", "b"].map((k) => ({ key: k, label: `${tag} ${k}`, picture: `pics/${tag}-${k}.svg` }));
  const ROUNDS = ["one", "two", "three", "four", "five"].map((t, i) => ({ id: `r-${t}`, lane: [HOME, FRUIT, WORK][i % 3].lane, at: ago(5 + i * 9), title: `Round ${t}`, options: opts(t) }));
  const FEED = { decisions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C, HOME, FRUIT, WORK, MEND] }] };
  const svg = (tag) => `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#243a52"/><circle cx="300" cy="170" r="90" fill="#35c8ff" opacity=".5"/><text x="60" y="340" font-size="70" fill="#fff">${tag}</text></svg>`;
  /* Blue is only ever a beat: a working chat called a tool just now; one the feed calls working with no beat is idle. */
  const BEATS = () => [HOME, FRUIT].map((x) => ({ session: x.id, name: x.lane, at: Date.now() - 5_000 }));
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/([\w-]+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "x") }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-manager-pane]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const P = "[data-agents-left] ";
  const home = `${P}[data-manager-pane="${HOME.id}"]`;
  /* Open HOMEPAGE and FRUITPICK, as in J's picture. */
  for (const id of [HOME.id, FRUIT.id]) {
    const pane = page.locator(`${P}[data-manager-pane="${id}"]`).first();
    if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").first().click();
  }
  await page.waitForTimeout(500);
  const wear = async (key, v) => { await page.evaluate(([k, val]) => { localStorage.setItem(k, val); dispatchEvent(new Event("polio:looks")); }, [key, v]); await page.waitForTimeout(450); };
  const shot = async (name, sel) => { if (!SHOTS) return; const el = page.locator(sel).first(); if (await el.count()) await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const pane = page.locator(home).first();
  if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").first().click();
  await page.waitForTimeout(400);
  const press = pane.locator("[data-watch] [data-watch-press]");
  if (await press.count()) { await press.first().click(); await page.waitForTimeout(300); }
  const seen = await page.evaluate((sel) => { const p = document.querySelector(sel); if (!p) return null; const q = (s) => p.querySelectorAll(s).length; return { onNow: q("[data-watch-on-now]"), lines: q("[data-watch-line]"), thinking: q("[data-watch-thinking]"), steps: p.querySelector("[data-watch]")?.getAttribute("data-watch-steps") ?? null, ladder: q("[data-pane-news]") }; }, home);
  check("B. an open pane shows no On now, step list or steps note under its name", !!seen && seen.onNow === 0 && seen.lines === 0 && seen.thinking === 0 && seen.steps === "0", JSON.stringify(seen));
  check("B. the steps still show once, in the pane's news line", !!seen && seen.ladder >= 1, JSON.stringify(seen));
  await shot("pane", home);
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
