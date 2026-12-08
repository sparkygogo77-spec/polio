#!/usr/bin/env node
/**
 * 🔁 HUBLOOPS (J, 7 Dec 2026: "the loops in the grid also arent looping theyre more like 1 to 2 position with the last
 * one still visible"; "make it so the loops doesnt reset when you move off of it so it stays frozen where you last
 * hovered it"; on the C1-C4 keys: "already made my choice this shouldnt be here").
 *
 *   BASE=http://localhost:3662 node tests/hubloops.mjs     (a dev server, and J's Helper for the model files)
 *
 * Red on base: the hover fades the still's pose into the idle, the still shows under the player, leaving resets it,
 * and Home has four layout keys.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = process.env.BASE ?? "http://localhost:3662";
const HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();
const browser = await chromium.launch({ args: (process.env.CHROMIUM_ARGS ?? "--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist").split(" ") });
try {
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  /* The real Helper's files, read only: every write is answered here. */
  await page.route(`${HELPER}/**`, async (route) => {
    const req = route.request();
    const cors = { "access-control-allow-origin": BASE, "access-control-allow-headers": "*", "access-control-allow-credentials": "true" };
    if (req.method() !== "GET") return route.fulfill({ status: 200, headers: cors, body: "{}" });
    try {
      const r = await route.fetch({ headers: { ...req.headers(), origin: "https://polio-two.vercel.app" }, timeout: 60_000 });
      await route.fulfill({ response: r, headers: { ...r.headers(), ...cors } });
    } catch { await route.abort().catch(() => {}); }
  });
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-home-layer]", { timeout: 120_000 });
  check("1. Home has no C1-C4 keys", (await page.locator("[data-home-layout]").count()) === 0);

  await page.waitForFunction(() => window.__hubMod, null, { timeout: 60_000 });
  await page.evaluate(() => window.__hubMod.open("lanterns"));
  const card = page.locator('[data-hub-model="creature:titanoboa"]');
  await card.waitFor({ timeout: 90_000 });
  await card.scrollIntoViewIfNeeded();
  await card.locator('[data-hub-pic="pose"]').waitFor({ timeout: 90_000 });
  const pic = card.locator("[data-hub-model-open]");
  const away = () => page.mouse.move(5, 5);
  const over = async () => { const b = await pic.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); };
  const frame = () => card.locator("canvas[data-card-player-canvas]").evaluate((c) => new Promise((res) => requestAnimationFrame(() => res(c.toDataURL()))));

  await over();
  await card.locator('[data-card-player="on"]').waitFor({ timeout: 90_000 });
  await page.waitForTimeout(1200);
  const clip = await card.locator("[data-card-player]").getAttribute("data-card-clip");
  check("2. A hover keeps the still's own clip (no fade into another pose)", clip === "", `clip "${clip}"`);
  check("3. While it plays the still is hidden", !(await card.locator('[data-hub-pic="pose"]').isVisible()));

  await away();
  const frozen = card.locator("[data-card-frozen] img");
  await frozen.waitFor({ timeout: 5000 }).catch(() => {});
  const a = (await frozen.count()) ? await frozen.getAttribute("src") : null;
  await page.waitForTimeout(800);
  const b = (await frozen.count()) ? await frozen.getAttribute("src") : null;
  check("4. Moving off leaves the card frozen on its last frame", !!a && a === b && !(await card.locator("canvas").count()) && !(await card.locator('[data-hub-pic="pose"]').isVisible()));
  if (process.env.SHOTS) await card.screenshot({ path: `${process.env.SHOTS}/frozen.png` });

  await over();
  await card.locator('[data-card-player="on"]').waitFor({ timeout: 30_000 });
  const seen = new Set();
  for (let i = 0; i < 8; i++) { seen.add(await frame()); await page.waitForTimeout(500); }
  check("5. Hovered again it goes on moving through many poses", seen.size >= 5, `${seen.size} different frames of 8`);
  check("6. One model on the card while playing", !(await card.locator('[data-hub-pic="pose"]').isVisible()) && !(await card.locator("[data-card-frozen]").count()));
  if (process.env.SHOTS) await card.screenshot({ path: `${process.env.SHOTS}/playing.png` });
} finally {
  await browser.close();
  done();
}
