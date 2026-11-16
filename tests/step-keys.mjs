#!/usr/bin/env node
/**
 * 🔢 STEPKEYS (J, 2026-11-15: "the indicator should just let it be known, while also including context usage"):
 * a chat's steps, step budget and context reach the Builder.
 *
 * The Pleo hooks write `steps`, `budget`, `contextTokens` and `contextPct` onto each chat's row in lanes.json.
 * The Helper served only the keys in CHAT_KEYS, so they never reached the Builder's pane.
 *
 *   1. the Helper's answer (readLanes on a real file) carries the four, as plain numbers; anything else is null;
 *   2. the Builder's feed (readFeed) keeps them;
 *   3. the pane's words: steps against budget and context, amber past the budget; a row without them gets nothing;
 *   4. (with a URL) in the Builder, the Helper's own answer drawn: the ring on the pane with them, none on the other.
 *
 *   node tests/step-keys.mjs                          (1 to 3)
 *   npx next dev --webpack -p 3105
 *   node tests/step-keys.mjs http://localhost:3105    (1 to 4; localhost: Next dev serves its chunks only there)
 *
 * Covers: helper/server/lanes.ts, src/features/agents/lanes.ts, src/features/agents/manager.ts, src/features/agents/AgentsManager.tsx
 */
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ? process.argv[2].replace(/\/$/, "") : null;
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C = row(11, "Coordinator 11", "work", { kind: "coordinator", lane: "coordinator-11", code: "PIONEER", emoji: "🧽" });
const WITH = row(21, "Steps", "work", { code: "STEPKEYS", emoji: "🔢", runBy: C.id, area: "Builder", steps: 52, budget: 40, contextTokens: 126800, contextPct: 63.4, pid: 4242 });
const PLAIN = row(22, "Plain", "work", { code: "PLAIN", emoji: "⬜", runBy: C.id, area: "Builder" });
const ODD = row(23, "Odd", "work", { code: "ODD", runBy: C.id, steps: "52", budget: { n: 40 }, contextTokens: Infinity, contextPct: -3 });
const RAW = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, WITH, PLAIN, ODD] }] };

const H = await import("../helper/server/lanes.ts");
const L = await import("../src/features/agents/lanes.ts");
const M = await import("../src/features/agents/manager.ts");

/* 1. the Helper, from a real lanes.json */
const dir = mkdtempSync(join(tmpdir(), "step-keys-"));
mkdirSync(join(dir, "lanes"));
writeFileSync(join(dir, "lanes.json"), JSON.stringify(RAW, null, 2));
const served = H.readLanes({ file: join(dir, "lanes.json"), beats: join(dir, "lanes") });
rmSync(dir, { recursive: true, force: true });
/* Through JSON, as the Builder gets it over the wire. */
const feed = JSON.parse(JSON.stringify(served.feed));
const chat = (f, id) => f?.coordinators?.[0]?.chats?.find((x) => x.id === id);
const w = chat(feed, WITH.id), p = chat(feed, PLAIN.id), o = chat(feed, ODD.id);
check("1: the Helper's answer carries steps, budget, contextTokens and contextPct", w?.steps === 52 && w?.budget === 40 && w?.contextTokens === 126800 && w?.contextPct === 63.4, JSON.stringify(w && { steps: w.steps, budget: w.budget, contextTokens: w.contextTokens, contextPct: w.contextPct }));
check("1: still nothing else off the row (no pid)", w && !("pid" in w));
check("1: a row without them is served as before (none of the four keys)", !!p && ["steps", "budget", "contextTokens", "contextPct"].every((k) => !(k in p)), JSON.stringify(p));
check("1: anything not a plain number is served as null", o?.steps === null && o?.budget === null && o?.contextTokens === null && o?.contextPct === null, JSON.stringify(o && { steps: o.steps, budget: o.budget, contextTokens: o.contextTokens, contextPct: o.contextPct }));

/* 2. the Builder's feed */
const read = L.readFeed(feed);
const rw = read?.coordinators?.[0]?.chats?.find((x) => x.id === WITH.id), rp = read?.coordinators?.[0]?.chats?.find((x) => x.id === PLAIN.id), ro = read?.coordinators?.[0]?.chats?.find((x) => x.id === ODD.id);
check("2: the Builder's feed keeps the four", rw?.steps === 52 && rw?.budget === 40 && rw?.contextTokens === 126800 && rw?.contextPct === 63.4, JSON.stringify(rw && { steps: rw.steps, budget: rw.budget, contextTokens: rw.contextTokens, contextPct: rw.contextPct }));
check("2: nulls and a row without them carry none", !!rp && !!ro && ["steps", "budget", "contextTokens", "contextPct"].every((k) => !(k in rp) && !(k in ro)));

/* 3. the pane's words */
const sw = M.stepsOf(rw);
check("3: steps against the budget and the context, amber past the budget", sw?.words === "52/40 steps · 63% context" && sw.over === true, JSON.stringify(sw));
check("3: a row without them shows nothing new", M.stepsOf(rp) === null && M.stepsOf(ro) === null);

/* 4. in the Builder, the Helper's own answer drawn */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  const errors = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    const body = JSON.stringify({ feed, beats: [], now: Date.now() });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: typeof b === "string" ? b : JSON.stringify(b) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") return json({ ok: true });
      if (u.pathname === "/lanes") return json(body);
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack ?? "").split("\n").slice(1, 3).join(" ")}`));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    await page.locator("[data-agents-left]").waitFor({ timeout: 60_000 });
    /* Extended, so every chat's pane shows. */
    if (await page.locator("[data-agents-left] [data-message-void]").count()) await page.locator("[data-docked-collapse]").click();
    await page.waitForSelector(`[data-manager-pane="${WITH.id}"]`, { timeout: 15_000 }).catch(() => {});
    const ring = page.locator(`[data-manager-pane="${WITH.id}"] [data-manager-steps]`);
    const tone = await ring.getAttribute("data-manager-steps").catch(() => null);
    const words = (await ring.textContent().catch(() => "")) ?? "";
    check("4: the pane shows 52/40 steps · 63% context, amber past the budget", tone === "over" && words.includes("52/40 steps · 63% context") && (await ring.getAttribute("data-manager-context")) === "63", `${tone} "${words}"`);
    check("4: the pane without them shows no ring", (await page.locator(`[data-manager-pane="${PLAIN.id}"]`).count()) === 1 && (await page.locator(`[data-manager-pane="${PLAIN.id}"] [data-manager-steps]`).count()) === 0);
    await ctx.close();
  } catch (e) {
    check("the Builder run finished", false, String(e?.stack ?? e).slice(0, 400));
  } finally {
    await browser.close();
  }
  check("4: no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
}

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
