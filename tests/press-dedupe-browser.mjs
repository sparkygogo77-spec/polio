#!/usr/bin/env node
/**
 * 🧹 DUPEGUARD (J, 30 Dec 2026): one press saves one rating, in a real browser, through the Helper's own press code.
 *   1. 20 fast clicks on one pip never save more than 1 press (a second press on a pip clears it, so it may be none);
 *   2. the pointer dragged over the pips saves nothing;
 *   3. a held key saves 1 press, and the panel left focused stays quiet;
 *   4. a Helper that saves but answers too late: the page sends again, and it is still 1 press;
 *   5. the same model open in two tabs: 1 press, and neither tab keeps sending.
 *
 *   node tests/press-dedupe-browser.mjs http://localhost:3878
 *
 * Covers: src/features/verdict/autoSave.ts, src/features/verdict/drafts.ts, src/features/verdict/verdictStore.ts, helper/server/lanes.ts
 */
import { mkdtempSync, existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { rigGlb } from "./viewer-rig.mjs";
import { pressLanes } from "../helper/server/lanes.ts";

const BASE = (process.argv[2] ?? "http://localhost:3878").replace(/\/$/, ""), HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();
const dir = mkdtempSync(join(tmpdir(), "press-browser-")), file = join(dir, "console-presses.json");
const TAKES = ["clicks", "drag", "held", "slow", "tabs"].map((k) => `pd_gun_${k}`);
const kept = (take) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []).filter((p) => p.kind === "verdict" && p.target === `take:${take}`);
const posts = [];
let late = false;
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] };
const glb = rigGlb({ fps: 24 });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1500, height: 900 } });
const errors = [];
await context.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* none */ } });
await context.route(`${HELPER}/**`, async (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin" };
  const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) }).catch(() => {});
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
  if (method === "POST" && u.pathname === "/lanes/press") {
    const body = r.request().postDataJSON(), res = pressLanes(file, body);
    posts.push(body);
    if (late) { late = false; return; } /* saved, and never answered: the page gives up waiting and sends it again */
    return json(res, res.ok ? 200 : res.status);
  }
  if (method === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body: glb });
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await context.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));

const PIPS = "[data-one-panel-scores], [data-rate-drawer] [data-rate10]";
const pip = (page, n) => page.locator(`[data-one-panel-score="${n}"], [data-rate-drawer] [data-rate-pip="${n}"]`).first();
async function builder() {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 });
  return page;
}
async function view(page, take) {
  await page.evaluate(({ name, url }) => window.__floatModels.view({ name, url, ext: "glb" }), { name: take, url: `${HELPER}/projects/model?project=lanterns&path=${take}.glb` });
  await page.waitForSelector(`[data-rate-drawer], [data-one-panel-rating="take:${take}"]`, { timeout: 60_000 });
  if (!(await page.locator(PIPS).count())) await page.locator("[data-rate-drawer-open]").first().click();
  await page.waitForSelector(PIPS, { timeout: 30_000 });
  await page.waitForTimeout(700);
}

let code = 1;
try {
  const page = await builder();
  const [clicks, drag, held, slow, tabs] = TAKES;

  await view(page, clicks);
  /* The pip clears on a second press, so an odd count ends rated; every click lands well inside the save delay. */
  await pip(page, 9).evaluate((el) => { for (let i = 0; i < 20; i++) el.click(); });
  await page.waitForTimeout(3000);
  const even = kept(clicks).length;
  if (!even) { await pip(page, 9).click(); await page.waitForTimeout(3000); }
  check("1. 20 fast clicks on one pip never save more than 1 press", even <= 1 && kept(clicks).length === 1, JSON.stringify({ even, after: kept(clicks).length }));

  await view(page, drag);
  const from = await pip(page, 2).boundingBox(), to = await pip(page, 9).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 });
  await page.mouse.up();
  await page.waitForTimeout(3000);
  check("2. a drag over the pips saves nothing", kept(drag).length === 0, String(kept(drag).length));

  await view(page, held);
  await pip(page, 6).focus();
  for (let i = 0; i < 20; i++) { await page.keyboard.down("8"); await page.waitForTimeout(30); }
  await page.keyboard.up("8");
  await page.waitForTimeout(9000);
  check("3. a held key saves 1 press, and a focused panel stays quiet", kept(held).length === 1, JSON.stringify(kept(held).map((p) => p.text)));

  await view(page, slow);
  late = true;
  const was = posts.length;
  await pip(page, 7).click();
  for (let i = 0; i < 60 && posts.length < was + 2; i++) await page.waitForTimeout(1000);
  await page.waitForTimeout(2000);
  check("4. saved but answered too late: sent again, still 1 press", posts.length - was >= 2 && kept(slow).length === 1, JSON.stringify({ sent: posts.length - was, kept: kept(slow).length }));

  await view(page, tabs);
  const other = await builder();
  await view(other, tabs);
  const before = posts.length;
  await pip(other, 9).click();
  await other.waitForTimeout(12_000);
  check("5. two tabs on the same model: sent once, saved once", posts.length - before === 1 && kept(tabs).length === 1, JSON.stringify({ sent: posts.length - before, kept: kept(tabs).length }));

  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  code = done();
} catch (e) { console.error(e); } finally { await browser.close(); rmSync(dir, { recursive: true, force: true }); }
process.exit(code ?? 0);
