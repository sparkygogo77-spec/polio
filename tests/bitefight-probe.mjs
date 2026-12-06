#!/usr/bin/env node
/**
 * 🐊 BITEFIGHT probe (the handover's gap table): each mob as the sandbox's own model, its widest body opening while it
 * lives for `secs` seconds, the stitch off (as before) and on.
 *   node --import ../shared/pw-args.mjs tests/bitefight-probe.mjs http://localhost:3443 [secs] [only]
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3443").replace(/\/$/, "");
const SECS = Number(process.argv[3] ?? 20), ONLY = process.argv[4] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const MODELS = [["croc", "creatures/croc/croc_r1_t1.glb"], ["megalodon", "creatures/shark/megalodon_r3_t4.glb"], ["kraken", "creatures/kraken/kraken_t1.glb"], ["crab", "creatures/spidercrab/crab2_spidercrab.glb"]].filter(([n]) => !ONLY || n === ONLY);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try { const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } }); await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) }); } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => { window.__home?.leave?.(); globalThis.__polioBodyPairs = true; });
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
for (const [sp, path] of MODELS) {
  const id = await F("sandbox", [{ name: path.split("/").pop().replace(/\.glb$/, ""), url: H + encodeURIComponent(path), ext: "glb" }]);
  const ok = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && window.__floatModels.standing(i) && window.__floatModels.bodyGaps(i)?.main ? true : null; }, id, { timeout: 300_000, polling: 1000 }).catch(() => null);
  if (!ok) { console.log(sp, "did not open"); continue; }
  const row = [sp];
  for (const off of [true, false]) {
    await page.evaluate((o) => { globalThis.__polioNoStitch = o; }, off);
    let worst = { gap: 0, at: "" }, n = 0, pairs = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < SECS * 1000) {
      await page.waitForTimeout(250);
      const g = (await F("bodyGaps", id))?.main; n++;
      if (g) { pairs = g.pairs; if (g.gap > worst.gap) worst = { ...g, doing: (await F("life", id))?.doing }; }
    }
    row.push(`${off ? "before" : "after"} ${worst.gap.toFixed(3)} ${worst.at} ${worst.doing ?? ""} (${n} looks, ${pairs} joints)`);
  }
  console.log(row.join(" | "));
}
console.log("page errors", errors.length, errors.slice(0, 2).join(" | "));
await browser.close();
