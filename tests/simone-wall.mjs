#!/usr/bin/env node
/**
 * 🎬 SIMONE part 4 in a real Builder with the real Helper (J's mark on crab2_r2_biomech, 1 Dec 20:30: "the wall shatter
 * should be instant on collision with the crab, blowing and knocking the blocks away"): the crab is put in through the
 * model pane's picker; its stone wall stands until the crab touches it, then blocks fly at once and settle; when the
 * loop starts over the wall stands again. 1100x640.
 *
 *   node --import ../shared/pw-args.mjs tests/simone-wall.mjs http://localhost:3320
 *
 * Red on base: `__floatModels.shatter` does not exist, the blocks only do what the file bakes.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3320").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 280 s"); void browser.close(); process.exit(1); }, 280_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});

try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 200_000 });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.click("[data-hub-scene='creature:shark']", { timeout: 30_000 });
  const shark = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => /megalodon|shark|mega/i.test(x.name)); return m ? m.id : null; }, null, { timeout: 120_000 }).then((h) => h.jsonValue());
  await page.click(`[data-float-model="${shark}"] [data-sim-swap]`);
  const tile = page.locator("[data-sim-swap-to*='crab2_r2_biomech'][data-sim-swap-to$='.glb']").first();
  const has = (await tile.count()) > 0;
  check("1. The picker offers the biomech crab", has);
  if (has) {
    await tile.click();
    const id = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => /crab2_r2_biomech/i.test(x.name)); return m && window.__floatModels.shatter?.(m.id)?.blocks ? m.id : null; }, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null);
    check("2. The crab loads with its wall's loose blocks found", !!id);
    if (id) {
      const S = () => page.evaluate((i) => ({ s: window.__floatModels.shatter(i), t: window.__floatModels.timeline(i) }), id);
      const clipBtn = page.locator(`[data-float-model="${id}"] :is([data-pane-clip='crab_crush_stone_wall'], [data-behaviour-clip='crab_crush_stone_wall'])`).first();
      if (!(await clipBtn.count())) console.log("  FAIL  pane has no crush clip: " + JSON.stringify(await page.evaluate((i) => { const p = document.querySelector(`[data-float-model="${i}"] [data-model-pane]`); return p ? [...p.querySelectorAll('[data-pane-clip],[data-behaviour-clip],[data-behaviour-animal]')].map((e) => e.outerHTML.slice(0, 80)) : 'no pane'; }, id)));
      await clipBtn.click({ timeout: 10_000 });
      const solo = await page.evaluate((i) => window.__floatModels.timeline(i), id);
      check("2b. The pane's Clips list plays the wall crush on its own", Math.abs((solo?.duration ?? 0) - 11.96) < 0.1, JSON.stringify(solo));
      const first = await S();
      await page.evaluate((i) => window.__floatModels.holdAt(i, 0.2), id);
      const atStart = await S();
      /* Step the clip by hand (headless Play runs at ~2 fps): 0.1 s steps, playing, so the flight runs too. */
      const seen = [];
      const dur = atStart.t?.duration ?? 20;
      for (let t = 0.2; t < Math.min(dur - 0.2, 14); t += 0.25) {
        await page.evaluate(([i, s]) => window.__floatModels.holdAt(i, s), [id, t]);
        seen.push({ t: Math.round(t * 100) / 100, ...(await S()).s });
      }
      const firstFree = seen.find((x) => x.free > 0);
      check("3. The wall stands before the crab reaches it", atStart.s.free === 0 && (firstFree ? firstFree.t > 1 : false), JSON.stringify({ blocks: first.s.blocks, dur, firstFree, start: atStart.s }));
      const most = Math.max(...seen.map((x) => x.free));
      check("4. Once touched, blocks are knocked off (several, not one)", most >= 3, JSON.stringify(seen.filter((_, k) => k % 6 === 0).map((x) => `${x.t}:${x.free}/${x.gap} ${x.near}`).join(" ")));
      /* Play on for real: the thrown blocks fly and settle. */
      await page.evaluate(([i, s]) => { window.__floatModels.holdAt(i, s); }, [id, (firstFree?.t ?? 7) + 0.3]);
      await page.evaluate((i) => { const st = window.__floatModels; st.holdAt(i, st.timeline(i).time); }, id);
      await page.locator(`[data-float-model="${id}"] [data-model-play-toggle]`).first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(2500);
      const flying = await S();
      await page.screenshot({ path: "../handovers/open/simone/round-2/crab-wall-burst.png" });
      check("5. The thrown blocks fly and then settle", flying.s.free >= 3, JSON.stringify(flying));
      await page.evaluate((i) => window.__floatModels.holdAt(i, 0.1), id);
      const again = await S();
      check("6. Back to the start, the wall stands again", again.s.free === 0, JSON.stringify(again.s));
      const pane = await page.locator(`[data-float-model="${id}"] [data-pane-shatter]`).count();
      check("7. The pane shows 'Blocks burst on touch' for this model", pane === 1);
    }
  }
  check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  clearTimeout(watchdog);
  await browser.close();
}
done();
