#!/usr/bin/env node
/**
 * 🧰 HELPERKIT follow-up (J, 22 Nov 2026: "the helper install should actually be always available in the builder as
 * its way of connecting to your claude so put it as the option whenever the helper is not connected").
 *
 *   1. Helper not answering: the Agents panel's "not answering" row itself offers Install the Helper (seen without
 *      opening Set up the helper), and it downloads the installer for this Builder's commit.
 *   2. Helper answering: the offer is gone.
 *   3. The chats board's "helper isn't answering" words carry the same part.
 *
 * Red on base: no [data-install-helper] anywhere; the download sits only inside the folded steps.
 *
 *   node tests/install-helper-offer.mjs <base-url>
 * Covers: src/features/agents/connect/InstallHelper.tsx, src/features/agents/AgentsLeft.tsx, src/features/agents/LanesBoard.tsx
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const BASE = (process.argv[2] ?? "http://localhost:3133").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const HELPER = "http://127.0.0.1:47821";
const C1 = { id: "local_00000001-0000-4000-8000-000000000000", name: "Coordinator 1", code: "C1", state: "work", kind: "coordinator", lane: "coordinator-1", lastSeen: new Date().toISOString() };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C1] }] };

const { chromium } = createRequire(import.meta.url)("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
async function open(healthy) {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, (r) => {
    if (!healthy) return r.abort();
    const u = new URL(r.request().url()), cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: false });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return json({ ok: true });
  });
  await ctx.route("**/api/lanes", (r) => (healthy ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }) : r.fulfill({ status: 404, body: "" })));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 180_000 });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 120_000 });
  if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left]").first().waitFor({ timeout: 30_000 }).catch(() => {});
  return { ctx, page };
}
try {
  const off = await open(false);
  const row = off.page.locator("[data-agents-setup]").first();
  await row.waitFor({ timeout: 60_000 }).catch(() => {});
  const offer = row.locator('[data-install-helper="panel"]');
  await offer.waitFor({ timeout: 15_000 }).catch(() => {});
  const seen = await offer.evaluate((a) => ({ href: a.getAttribute("href"), dl: a.hasAttribute("download"), words: a.textContent.trim(), folded: !!a.closest("details"), box: a.getBoundingClientRect().width > 0 && a.getBoundingClientRect().height > 0 })).catch(() => null);
  check("1: with the Helper not answering, the row itself offers Install the Helper, outside the folded steps", !!seen && seen.box && !seen.folded && /Install the Helper/.test(seen.words), JSON.stringify(seen));
  check("1: it is the installer download for this Builder", seen?.href === "/api/helper/installer" && seen.dl === true);
  const file = seen ? await fetch(`${BASE}${seen.href}`) : null;
  const version = await fetch(`${BASE}/api/version`).then((r) => r.json()).catch(() => ({}));
  check("1: and the file comes down, naming the commit", !!file && file.status === 200 && /Polio Helper Setup\.cmd/.test(file.headers.get("content-disposition") ?? "") && (await file.text()).includes(`at commit ${version.commit}`), `HTTP ${file?.status}`);
  await off.ctx.close();

  const on = await open(true);
  await on.page.waitForFunction(() => !document.querySelector("[data-agents-setup]"), null, { timeout: 60_000 }).catch(() => {});
  await on.page.waitForTimeout(800);
  check("2: with the Helper answering (paired or not), the offer is gone", (await on.page.locator("[data-install-helper]").count()) === 0 && (await on.page.locator("[data-agents-setup]").count()) === 0, `offers ${await on.page.locator("[data-install-helper]").count()}`);
  await on.ctx.close();
} finally { await browser.close(); }
const board = readFileSync(new URL("../src/features/agents/LanesBoard.tsx", import.meta.url), "utf8");
check("3: the chats board's not-answering words carry the same part", /isn't answering[^\n]*\n[^\n]*<InstallHelper where="board"/.test(board));
const p = results.filter(Boolean).length;
console.log(`\n${p}/${results.length} passed`);
process.exit(p === results.length ? 0 : 1);
