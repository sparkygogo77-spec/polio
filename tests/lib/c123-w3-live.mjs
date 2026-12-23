/** 🧯 C123 wave 3 in a real browser, with a stand-in Helper (nothing reaches J's own). Called by tests/c123-wave3-perf.mjs when BASE is set. */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE, HELPER = "http://127.0.0.1:47821", PIC = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
let bad = 0;
const ok = async (name, f) => { try { await f(); console.log(`PASS ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${String(e?.message ?? e).split("\n").slice(0, 10).join("\n     ")}`); } };
const at = (i) => new Date(Date.now() - 60_000 * (i + 1)).toISOString();
const chat = { id: "local_00000123-0000-4000-8000-000000000000", name: "Coordinator 123", code: "C123", lane: "coordinator-123", state: "work", kind: "coordinator", lastSeen: at(0), turns: 1, emoji: "🧭", status: "Working" };
const round = (id, i, extra) => ({ id, title: `Round ${id}`, lane: "coordinator-123", at: at(i), createdAt: at(i), updatedAt: at(i), options: ["a", "b"].map((key) => ({ key, label: key, picture: `open/${id}-${key}.png` })), ...extra });
const OPEN = 65, OLD = 313;
const FEED = { updated: at(0), lanes: [], decisions: [], merges: [], checks: [], questions: [], rounds: [], iterations: [...Array.from({ length: OPEN }, (_, i) => round(`open${i}`, i)), ...Array.from({ length: OLD }, (_, i) => round(`old${i}`, OPEN + i, { chosen: "a" }))], coordinators: [{ id: chat.id, name: chat.name, code: "C123", chats: [chat] }] };

const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
await ctx.grantPermissions(["local-network-access"], { origin: new URL(BASE).origin }).catch(() => {});
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
let silent = false; const held = new Set(); let most = 0;
await ctx.route(`${HELPER}/**`, async (r) => {
  const u = new URL(r.request().url()), json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (silent) { held.add(r.request()); most = Math.max(most, held.size); return; /* never answered */ }
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors, body: "" });
  if (r.request().method() === "POST") return json({ ok: true });
  if (/\.png$/.test(u.pathname)) return r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: PIC });
  if (u.pathname === "/health") return json({ helper: true, paired: true, doors: [], started: 1 });
  if (u.pathname === "/lanes") return json({ ok: true, feed: FEED, beats: [], now: Date.now() });
  return json({ ok: false });
});
await ctx.route("**/api/lanes", (r) => (silent ? r.abort() : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) })));
await ctx.route("**/api/lanes/file/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PIC }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* no storage */ } });
const page = await ctx.newPage(), errors = [], orb = [];
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("requestfailed", (q) => { held.delete(q); if (/fonts\.g/.test(q.url())) orb.push(`${q.failure()?.errorText} ${q.url()}`); });
const P = "[data-agents-left] ", count = (s) => page.locator(P + s).count();
const asks = "[data-cpage-ask]", old = "[data-cpage-rerate-round]";
try {
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 280_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]"); }, null, { timeout: 200_000, polling: 500 });
  if (!(await count("[data-cpage-key]"))) await page.locator("[data-agents-key]").first().click();
  await page.locator(P + '[data-cpage-key="questions"]').first().click();
  await page.locator(P + asks).first().waitFor();
  await ok("L1. Questions draws 40 rows, its count says them all, Load more brings the rest", async () => {
    assert.equal(await count(asks), 40);
    const more = page.locator(P + '[data-cpage-more="questions"]');
    assert.equal((await more.innerText()).trim(), `Load more (${OPEN - 40} left)`);
    await more.click(); assert.equal(await count(asks), OPEN); assert.equal(await more.count(), 0);
  });
  await ok("L2. Rate again says 313, draws 40, then 80", async () => {
    const all = () => page.evaluate((s) => document.querySelector(s).querySelectorAll("*").length, P + "[data-cpage-rerate]");
    await page.locator(P + "[data-cpage-rerate-head]").click();
    assert.equal(await page.locator(P + "[data-cpage-rerate]").getAttribute("data-cpage-rerate"), String(OLD));
    assert.equal(await count(old), 40); console.log(`     ${await all()} elements, ${await count("[data-cpage-rerate] img")} pictures`);
    const more = page.locator(P + '[data-cpage-more="rerate"]');
    assert.equal((await more.innerText()).trim(), `Load more (${OLD - 40} left)`);
    await more.click(); assert.equal(await count(old), 80); assert.match(await more.innerText(), /233 left/);
  });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/c123-w3-questions.png` });
  await ok("L3. a silent Helper does not pile reads up", async () => {
    held.clear(); silent = true; most = 0; await page.waitForTimeout(14_000);
    const by = {}; for (const q of held) { const k = new URL(q.url()).pathname; by[k] = (by[k] ?? 0) + 1; }
    console.log(`     most at once ${most}: ${JSON.stringify(by)}`);
    for (const [k, v] of Object.entries(by)) assert.ok(v <= 2, `${k} has ${v} on their way`);
  });
  await ok("L4. no font was refused, and no page error", () => { assert.deepEqual(orb, []); assert.deepEqual(errors, []); });
} catch (e) { bad++; console.log("FAIL the walk stopped:", String(e?.message ?? e).slice(0, 600)); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/c123-w3-failed.png` }).catch(() => {}); }
await browser.close();
process.exit(bad ? 1 : 0);
