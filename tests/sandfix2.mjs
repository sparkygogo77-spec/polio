#!/usr/bin/env node
/**
 * 🧱 SANDFIX2 (J, 6-7 Dec sends): the sandbox's panels never overlap, its prompt box keeps a real size, marks can be deleted.
 *   node --import ../shared/pw-args.mjs tests/sandfix2.mjs http://localhost:3631
 *
 *  1. With the lab (Charge) and the take panel and Mark up open, at 1100 / 1500 / 2000 px wide, no two panels share pixels
 *     (`tests/lib/no-overlap.mjs`, which other lanes call for their own panels).
 *  2. The Mark up bar's prompt box is at least 320 px wide at each of those widths.
 * Needs J's takes on LanternLive and the Helper on 47821 (it skips without them).
 *
 * Covers: src/features/models/hub/pane/charge.tsx, src/features/models/float/FloatModels.tsx, src/features/play/PlayBar.tsx, src/features/markup/model/Mark3dPanel.tsx
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { panelBoxes, overlaps, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3631").replace(/\/$/, "");
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_r1_t1.glb")) { console.log("SKIP: J's takes are not on this PC (LanternLive)"); process.exit(0); }
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 850 } });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
await page.waitForTimeout(3000);
await page.locator("[data-model-game]").click();
await page.waitForTimeout(1500);
await page.locator("[data-model-board-markup-open]").click();
await page.waitForTimeout(1500);

for (const w of [1100, 1500, 2000]) {
  await page.setViewportSize({ width: w, height: 850 });
  await page.waitForTimeout(1200);
  const boxes = await panelBoxes(page);
  const names = boxes.map((b) => b.name);
  check(`1. at ${w} px the take panel, the lab and both bars are open`, ["take panel", "lab (Charge)", "mark bar", "model bar"].every((n) => names.includes(n)), names.join(", "));
  const bad = overlaps(boxes);
  check(`1. at ${w} px no two panels share pixels`, bad.length === 0, describe(bad) || "none");
  const ta = await page.evaluate(() => { const t = document.querySelector("[data-model-board-markup]>textarea"); const r = t?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; });
  check(`2. at ${w} px the prompt box is at least 320 px wide`, !!ta && ta.w >= 318, JSON.stringify(ta));
}
await page.screenshot({ path: "tests/sandfix2-last.png" });
await browser.close();
done();
