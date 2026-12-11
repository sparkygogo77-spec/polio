#!/usr/bin/env node
/**
 * 🧩 CPANELLEFT (J, 8 Dec: "make the map fil the whole box or make the box shrink only to the generated map"), in the real
 * sandbox: the "Who rules here" map's box is ground right to its edges and corners, at the start and a zoom step in.
 *   node tests/cpanelleft-map.mjs [base, default http://localhost:3308]   (needs the Helper on 47821 for the model)
 * Red on base: the world sat small in the middle of the box with a dark border round it.
 */
import { chromium } from "playwright-core";
import sharp from "sharp";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3308").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.minimap.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* The Builder may open on Home first: leave it until the model view is up. */
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 });
await page.waitForTimeout(1500);

const MAMMOTH = { name: "mammoth_r3_t1_a100p", url: H + encodeURIComponent("creatures/mammoth/mammoth_r3_t1_a100p.glb"), ext: "glb" };
await page.evaluate((m) => window.__floatModels.sandbox([m]), MAMMOTH);
const svg = await page.waitForSelector("[data-minimap-map] [data-minimap-blocks]", { timeout: 300_000 }).then(() => page.$("[data-minimap-map]")).catch(() => null);
check("0. The sandbox opens with its map and the ground drawn", !!svg);
if (!svg) { clearTimeout(watchdog); await browser.close(); done(); }
await page.waitForTimeout(2500);

/** The share of the box's rim (2 px in, all the way round, corners included) that is ground, not the dark backing. */
async function rim(name) {
  const buf = await svg.screenshot({ animations: "disabled" });
  if (SHOTS) await sharp(buf).toFile(`${SHOTS}/${name}.png`);
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => { const o = (y * info.width + x) * info.channels; return data[o] + data[o + 1] + data[o + 2]; };
  let lit = 0, all = 0;
  const W = info.width, Hh = info.height, e = 3;
  for (let i = e; i < W - e; i += 2) for (const y of [e, Hh - 1 - e]) { all++; if (at(i, y) > 120) lit++; }
  for (let j = e; j < Hh - e; j += 2) for (const x of [e, W - 1 - e]) { all++; if (at(x, j) > 120) lit++; }
  const corners = [[e + 2, e + 2], [W - e - 3, e + 2], [e + 2, Hh - e - 3], [W - e - 3, Hh - e - 3]].map(([x, y]) => at(x, y));
  return { share: lit / all, corners };
}
const a = await rim("map-start");
check("1. At the start the ground reaches every edge and corner of the box (no dark border)", a.share > 0.97 && a.corners.every((c) => c > 120), JSON.stringify(a));
await page.click("[data-minimap-zoom-in]");
await page.waitForTimeout(800);
const b = await rim("map-zoom2");
check("2. A zoom step in still fills the box", b.share > 0.97 && b.corners.every((c) => c > 120), JSON.stringify(b));
const you = await page.$eval("[data-minimap-you]", (g) => g.getAttribute("transform"));
check("3. Your arrow is on the map", /translate\(\s*[\d.]+ [\d.]+\)/.test(you ?? ""), you);

clearTimeout(watchdog);
await browser.close();
done();
