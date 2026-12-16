#!/usr/bin/env node
/**
 * ♊ NEONLEAD: the Builder's Neon row, pictured from the live round already made (handovers/open/neonlead/live/round.json and
 * its logs) and the Send all requests waiting, in a temp copy. Nothing is sent to Gemini. Also checks the row has its own
 * pixels in the 🍌 panel at two widths (no overlap). Throwaway picture tool, not in the suite.
 *   PW_DEV=3873 node --import ../shared/pw-args.mjs tests/neonlead-shot.mjs http://localhost:3873
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const BASE = process.argv[2]?.replace(/\/$/, "");
const REAL = resolve(process.cwd(), ".."), LIVE = join(REAL, "handovers", "open", "neonlead", "live");
const { round } = JSON.parse(readFileSync(join(LIVE, "round.json"), "utf8"));
const pleo = mkdtempSync(join(tmpdir(), "neonshot-"));
const H = join(pleo, "handovers");
mkdirSync(join(pleo, "agents", "neon", "log"), { recursive: true }); mkdirSync(H, { recursive: true });
for (const w of ["prompt", "answer"]) copyFileSync(join(LIVE, `${round.id}.${w}.md`), join(pleo, "agents", "neon", "log", `${round.id}.${w}.md`));
writeFileSync(join(pleo, "agents", "neon", "state.json"), JSON.stringify({ cursor: "2026-12-16T17:44:08.664Z", day: round.at.slice(0, 10), roundsToday: 2, last: round, rounds: [round] }));
writeFileSync(join(pleo, "agents", "neon", "settings.json"), JSON.stringify({ on: true, chatUrl: round.chatUrl, roundsInChat: 2 }));
writeFileSync(join(pleo, "agents", "neon", "ratings.json"), "[]");
writeFileSync(join(H, "lanes.json"), JSON.stringify({ coordinators: [] }));
writeFileSync(join(H, "console-presses.json"), JSON.stringify([{ at: "2026-12-16T19:00:00Z", kind: "note", note: "a newer note" }]));
mkdirSync(join(pleo, "agents", "ext", "nano", "waiting"), { recursive: true });
for (const [i, t] of ["Real-gun reference: M16A2 rifle", "Nine ring designs", "Kit icons round 5: A · Little crew"].entries()) writeFileSync(join(pleo, "agents", "ext", "nano", "waiting", `nano--s${i}.json`), JSON.stringify({ prompt: `Make ${t}.`, title: t, from: "GUNREFINE2" }));
const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts");
const ORIGIN = new URL(BASE).origin;
const h = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: ORIGIN,
  lanes: { file: join(H, "lanes.json"), beats: join(pleo, "beats") }, ext: { env: {}, home: join(pleo, "home"), nano: { openPage: async () => { throw new Error("no Gemini in a picture run"); }, env: {} } } });
const call = (method, path, body) => new Promise((res, rej) => { const data = body ? Buffer.from(body) : null; const r = request({ host: "127.0.0.1", port: h.port, method, path, headers: { host: `127.0.0.1:${h.port}`, origin: ORIGIN, ...(data ? { "content-type": "application/json", "content-length": String(data.length) } : {}) } }, (x) => { const p = []; x.on("data", (c) => p.push(c)); x.on("end", () => res({ status: x.statusCode, buf: Buffer.concat(p), type: x.headers["content-type"] })); }); r.on("error", rej); if (data) r.write(data); r.end(); });
let fails = 0;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  const cors = { "access-control-allow-origin": ORIGIN, vary: "Origin" }, FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
  await ctx.route("http://127.0.0.1:47821/**", async (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/ext")) { const got = await call(method, u.pathname + u.search, r.request().postData() ?? undefined); return r.fulfill({ status: got.status, headers: { ...cors, "content-type": got.type ?? "application/json" }, body: got.buf }); }
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return json({ ok: true });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage(); page.setDefaultTimeout(90_000);
  const { openBoard } = await import("./lib/board.mjs");
  await openBoard(page, BASE, "solface");
  await page.addStyleTag({ content: "[data-home-layer]{display:none!important}" });
  await page.locator("[data-agents-key]").click();
  await page.locator("[data-ext-nano-chip]").first().click();
  await page.locator("[data-neon-open]").click();
  await page.locator("[data-neon-sent]").first().waitFor({ timeout: 20_000 });
  await page.locator("[data-neon-sent]").first().locator("summary").click();
  await page.locator("[data-neon-review-open]").click();
  await page.locator("[data-neon-review-row] pre").first().waitFor();
  await page.waitForTimeout(800);
  const OUT = join(REAL, "handovers", "open", "neonlead", "live");
  await page.locator("[data-nano-panel]").screenshot({ path: join(OUT, "4-builder.png") });
  for (const w of [1500, 900]) {
    await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(500);
    const bad = await page.evaluate(() => { const kids = [...document.querySelectorAll("[data-nano-main] > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0); for (let i = 1; i < kids.length; i++) if (kids[i].top < kids[i - 1].bottom - 1) return `row ${i} overlaps row ${i - 1}`; return ""; });
    const sendAll = await page.locator("[data-gemini-send-all='3']").isVisible();
    console.log(`${bad || !sendAll ? "FAIL" : "PASS"} at ${w}px: the Neon row and the waiting list each have their own pixels; Send all 3 shows ${bad}`);
    if (bad || !sendAll) fails++;
  }
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.locator("[data-gemini-waiting]").screenshot({ path: join(OUT, "5-send-all.png") });
  console.log("pictures 4-builder.png, 5-send-all.png");
} catch (e) { fails++; console.log(`FAIL ${e.message}`); } finally { await browser.close(); await h.close(); }
process.exit(fails ? 1 : 0);
