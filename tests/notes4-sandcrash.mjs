#!/usr/bin/env node
/**
 * 📝 NOTES4: J (11 Dec 08:09): "marking up drawing in the sandbox and then clicking the prompt in the console is crashing my
 * builder" (a theropod in the sandbox world, Mark models, Draw, then the C-Panel's line).
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notes4-sandcrash.mjs http://localhost:3313 [shots]
 * Needs J's takes on LanternLive and the Helper on 47821 (it skips without them).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3313").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const FILE = "creatures/theropods/theropod_t2_carnotaurus.glb";
if (!fs.existsSync(`C:/Users/Josh/Documents/LanternLive/${FILE}`)) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
const errors = [], consoleErr = [];
page.on("pageerror", (e) => errors.push(String(e.stack ?? e.message).slice(0, 900)));
page.on("console", (m) => { if (m.type() === "error") consoleErr.push(m.text().slice(0, 600)); });
const shoot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
/* Reads pass to the real Helper (models, lists, J's feed); anything that writes gets a quiet stand-in (no posts reach J's chats). */
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url());
  const cors = { "access-control-allow-origin": "*" };
  if (route.request().method() === "GET" && !/\/(events|stream)/.test(u.pathname)) {
    try {
      const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
      return route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", ...cors }, body: Buffer.from(await r.arrayBuffer()) });
    } catch { return route.abort(); }
  }
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ helper: true, paired: true }) });
  if (u.pathname === "/lanes") return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ feed: { coordinators: [] }, beats: [], now: Date.now() }) });
  return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ok: true }) });
});
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { try { localStorage.setItem("polio.helper.seen", "1"); for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate((f) => window.__floatModels.sandbox([{ name: "theropod_t2_carnotaurus", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent(f), ext: "glb" }]), FILE);
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const game = page.locator("[data-model-game]");
  /* Free (J's picture): no Play */ void game;
  await page.locator("[data-model-board-markup-open]").first().click();
  await page.waitForTimeout(1500);
  const pen = page.locator('[data-sandselect-mode="draw"]');
  if (await pen.count() && (await pen.first().getAttribute("aria-pressed")) !== "true") { await pen.first().click(); await page.waitForTimeout(400); }
  const c = await page.locator("[data-float-canvas] canvas").first().boundingBox();
  const x = c.x + c.width * 0.45, y = c.y + c.height * 0.4;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let k = 1; k <= 16; k++) await page.mouse.move(x + 50 * Math.cos(k / 2.5), y + 30 * Math.sin(k / 2.5), { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(1200);
  await shoot("1-drawn");
  const marks = await page.locator("[data-mark-words-3d]").count();
  check("S0. the stroke made a mark", marks >= 1, String(marks));
  /* Open the C-Panel and press its line. */
  const key = page.locator("[data-agents-key]").first();
  if (await key.count()) { await key.click(); await page.waitForTimeout(2500); }
  const line = page.locator("[data-terminal-line]").first();
  await line.waitFor({ timeout: 60_000 });
  const before = errors.length;
  await line.click();
  await page.waitForTimeout(2500);
  await page.keyboard.type("look here");
  await page.waitForTimeout(1500);
  await shoot("2-line-pressed");
  const alive = await page.locator("[data-terminal-line]").count();
  check("S1. pressing the C-Panel line after drawing in the sandbox keeps the Builder up", alive > 0 && errors.length === before, JSON.stringify({ alive, errors: errors.slice(before), consoleErr: consoleErr.slice(-4) }));
} catch (e) {
  check("ran", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  console.log("page errors:", JSON.stringify(errors.slice(0, 4)));
  await shoot("3-end");
  await browser.close();
  done();
}
