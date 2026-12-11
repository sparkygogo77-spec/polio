#!/usr/bin/env node
/**
 * 🗂 ENVSPACES in a browser: Builder → Environments opens with its first workspace ("a spider and some villagers"),
 * generates the world, says it holds everything asked for, draws it in 3D (4 villagers walking, the spider figure under
 * the village in the cut); a new workspace with other words ("two creepers in a jungle") makes a jungle with two
 * creepers; the panels never overlap at 1400 and 900 wide. Pictures go to the folder given as the second argument.
 *
 *   node tests/envspaces-page.mjs http://localhost:3738 ../handovers/open/envspaces/round-1
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { ENV_PANELS, describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = process.argv[2] || "http://localhost:3738", SHOTS = process.argv[3] || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const errs = [];
  /* pictures are for J, not the verdict: a busy PC can stall them on fonts */
  const shot = async (n) => { if (!SHOTS) return; try { await page.screenshot({ path: join(SHOTS, n), timeout: 90000 }); } catch (e) { console.log(`     (no picture ${n}: ${String(e).split("\n")[0]})`); } };
  /* a cold dev server can time out other features' chunks (ChunkLoadError … timeout): that is the server, not this page */
  page.on("pageerror", (e) => { if (!/ChunkLoadError[\s\S]*timeout/.test(String(e))) errs.push(String(e)); });
  await page.goto(`${BASE}/builder/environments?full=1`, { waitUntil: "load", timeout: 180000 });
  await page.waitForSelector('[data-env-panel="holds"]', { timeout: 180000 });
  ok(await page.getAttribute('[data-env-panel="holds"]', "data-env-held") === "all", "the first workspace's world holds everything asked for");
  ok((await page.textContent('[data-env-hold="spider"]'))?.includes("under the village well"), `spider: ${await page.textContent('[data-env-hold="spider"]')}`);
  ok((await page.textContent('[data-env-hold="villager"]'))?.includes("4 villagers"), `villagers: ${await page.textContent('[data-env-hold="villager"]')}`);
  await page.waitForFunction(() => document.querySelector("[data-env-view] canvas"), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => document.querySelector("[data-env-view]").__env?.state());
  ok(st && st.cut && st.figures >= 1 && st.walkers >= 1 && st.spiderUnder && st.calls > 0, `3D: ${JSON.stringify(st)}`);
  for (const w of [1400, 900]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(400);
    const bad = overlaps(await panelBoxes(page, ENV_PANELS));
    ok(!bad.length, `no panels overlap at ${w} wide ${describe(bad)}`);
  }
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.waitForTimeout(600);
  await shot("1-village-spider-cut.png");
  await page.click('[data-env-cut="whole"]');
  await page.waitForTimeout(2000);
  await shot("2-village-whole.png");
  await page.click('[data-env-cut="cut"]');

  await page.click("[data-env-new]");
  await page.fill("[data-env-words]", "two creepers in a jungle");
  await page.click("[data-env-generate]");
  await page.waitForFunction(() => document.querySelector('[data-env-hold="creeper"]'), null, { timeout: 60000 });
  ok((await page.textContent('[data-env-hold="creeper"]'))?.includes("2 creepers"), `creepers: ${await page.textContent('[data-env-hold="creeper"]')}`);
  ok((await page.textContent('[data-env-panel="holds"]'))?.includes("jungle"), "the world is a jungle");
  ok(await page.locator("[data-env-ws]").count() === 2, "two workspaces in the list");
  await page.waitForTimeout(2000);
  await shot("3-jungle-creepers.png");
  await page.reload({ waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector("[data-env-ws]", { timeout: 60000 });
  ok(await page.locator("[data-env-ws]").count() === 2, "workspaces are kept after a reload");
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(" | ")}`);
} finally { await browser.close(); }
console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
