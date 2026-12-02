#!/usr/bin/env node
/**
 * 🗃 ANIMGROUP 2 (J, 2 Dec 2026: "this list is disconnected from the viewer it doesnt open it unless the sandbox is
 * already open"): a press on a take in the coordinator column's Takes by round opens the viewer on that model from Home
 * (no model open before), and Home steps aside so it shows.
 *
 *   node --import ../shared/pw-args.mjs tests/animgroup2.mjs http://localhost:3353
 *   (red on the live site before this branch:  ... tests/animgroup2.mjs https://polio-two.vercel.app)
 * Needs Polio Helper (the rounds and the model files come from it); it is read with the live Builder's origin.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3353").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { method: route.request().method(), headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
try {
  await page.addInitScript(() => { try { localStorage.removeItem("polio.models.pending"); } catch { /* */ } });
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-home-layer]", { timeout: 120_000 });
  await page.waitForFunction(() => typeof window.__agents?.openDock === "function", null, { timeout: 120_000 });
  if (!(await page.locator("[data-agents-docked]").count())) await page.evaluate(() => window.__agents.openDock());
  await page.waitForSelector("[data-head-files]", { timeout: 60_000 });
  await page.locator("[data-head-files]").first().click();
  await page.waitForSelector("[data-cpanel-rounds]", { timeout: 60_000 });
  const before = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), models: window.__floatModels?.list?.().length ?? 0 }));
  /* The first round whose take opens in the model view; unfold rounds until one shows. */
  let take = page.locator("[data-cpanel-round-take][title$='opens in the model view']").first();
  for (const fold of await page.locator("[data-cpanel-round-fold][aria-expanded='false']").all()) {
    if (await take.count()) break;
    await fold.click().catch(() => {});
    await page.waitForTimeout(150);
  }
  const name = ((await take.getAttribute("title")) ?? "").replace(/: opens in the model view$/, "");
  check("0. Takes by round shows a model take, with Home open and no model open yet", !!name && before.home && before.models === 0, `${name} ${JSON.stringify(before)}`);
  await take.click();
  await page.waitForFunction((n) => (window.__floatModels?.list?.() ?? []).length > 0 && !document.querySelector("[data-home-layer]"), name, { timeout: 90_000 }).catch(() => {});
  const after = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), models: (window.__floatModels?.list?.() ?? []).map((m) => m.name), said: document.querySelector("[data-cpanel-files-said]")?.textContent ?? "" }));
  check("1. The press opens the viewer on that model, and Home steps aside so it shows", !after.home && after.models.length === 1, JSON.stringify(after));
} catch (e) {
  check("page run", false, String(e.message).slice(0, 200));
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
process.exit(done());
