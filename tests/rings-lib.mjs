/**
 * 💍 RINGS: what the four rings-*.mjs tests share. A made feed (coordinator 25 and its chats) behind a stand-in
 * Helper, the Builder opened on a saved board with the coordinator's panel and its Orbit showing.
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

export const HELPER = "http://127.0.0.1:47821";
export const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
export const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
export const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
export const C25 = row(25, "Coordinator 25", "park", { kind: "coordinator", lane: "coordinator-25", code: "C25", emoji: "🧭", colour: "green", hidden: true });
export const feedOf = (chats, decisions = []) => ({ decisions, merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, ...chats] }] });

export function checker() {
  const results = [];
  const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
  const done = () => { const bad = results.filter((r) => !r).length; console.log(`\n${results.length - bad}/${results.length} passed`); return bad ? 1 : 0; };
  return { check, done };
}

/** The Builder at `base` with `feed` as what the Helper answers, the coordinator's panel open and the Orbit drawn. */
export async function openOrbit(base, feed, { reducedMotion = "no-preference" } = {}) {
  const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
  const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, reducedMotion });
  const origin = new URL(base).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, base, "solface");
  const show = async () => {
    await page.locator("[data-agents-key]").click({ timeout: 150_000 });
    return page.locator("[data-manager-orbs] [data-orrery]").waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  };
  const shown = await show();
  await page.waitForTimeout(800);
  return { browser, page, errors, shown, show };
}

export const ringsOf = (page) => page.$$eval("[data-manager-orbs] [data-orrery-ring]", (els) => els.map((e) => ({
  id: e.getAttribute("data-orrery-ring"), r: Number(e.getAttribute("data-r")), r0: Number(e.getAttribute("data-r0")), quiet: Number(e.getAttribute("data-quiet")),
  fade: Number(e.getAttribute("data-fade")), shown: e.getAttribute("data-shown") === "1",
})));
export const panesOf = (page) => page.$$eval("[data-manager-pane]", (els) => els.map((e) => e.getAttribute("data-manager-pane")).filter((id) => /^local_/.test(id ?? "")));
export const drawsOf = (page) => page.evaluate(() => window.__lanesBoard?.draws ?? -1);
export const pressRing = async (page, id) => { await page.locator(`[data-manager-orbs] [data-orrery-ring-name="${id}"]`).click({ force: true }); await page.waitForTimeout(350); };
