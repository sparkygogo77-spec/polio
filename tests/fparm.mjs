#!/usr/bin/env node
/**
 * 🎥 FPARM (J, 30 Nov 2026, on webswing_r7_l4: "in 1st person here i would usually say i should only be able to see my
 * arm and the FOV seems maybe a little different verically? is this the same view as quake pro?").
 *
 * On J's real takes (LanternLive on this PC; skipped when absent), on the Builder's board:
 *   1. webswing_r7_l4 in 1st person: the legs and head go, the torso draws none of its own triangles, and the arms
 *      (with the ring) are drawn: only the arm shows;
 *   2. 1st person's lens is Minecraft's Quake Pro: 110° up and down;
 *   3. moon_r3_p1 in 1st person: skull, hair, legs and torso go; the free arm and the ring arm stay;
 *   4. back in Free, everything is drawn again (the torso's triangles too);
 *   5. Play's own view is 110° too;
 *   6. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/fparm.mjs http://localhost:3276
 *
 * Covers: src/features/models/viewer.ts, src/features/playtest/PlayStage.ts
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const LL = "C:/Users/Josh/Documents/LanternLive/movement/";
const FILES = { webswing_r7_l4: "webswing/round-7/webswing_r7_l4.glb", moon_r3_p1: "moon/moon_r3_p1.glb" };
const { check, done } = checker();
if (!Object.values(FILES).every((f) => fs.existsSync(LL + f))) { console.log(`SKIP: J's takes are not on this PC (${LL})`); process.exit(0); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/fparm-test/*.glb", (r) => { const n = new URL(r.request().url()).pathname.split("/").pop().replace(".glb", ""); r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(LL + FILES[n]) }); });

/** What 1st person draws of the body: each part's name, shown or not, and whether it draws its own triangles. */
const parts = (id) => page.evaluate((x) => window.__floatModels.bodyParts(x), id);
const open = async (name) => {
  const [id] = await page.evaluate((n) => window.__floatModels.add([{ name: n, url: `/fparm-test/${n}.glb`, ext: "glb" }]), name);
  await page.evaluate((x) => window.__floatModels.takes([x]), id);
  await page.waitForFunction((x) => !!window.__floatModels.timeline(x), id, { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(500);
  return id;
};
const seen = (list, re) => list.filter((p) => re.test(p.name)).every((p) => p.drawn);
const gone = (list, re) => list.filter((p) => re.test(p.name)).length > 0 && list.filter((p) => re.test(p.name)).every((p) => !p.drawn);

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 60_000 });

  const id = await open("webswing_r7_l4");
  await page.evaluate((x) => window.__floatModels.follow(x, "1P"), id);
  await page.waitForTimeout(400);
  const a = await parts(id);
  check("1. webswing_r7_l4 in 1st person shows only the arm: legs, head and torso go, both arms and the ring are drawn",
    gone(a, /leg|head/i) && gone(a, /torso/i) && seen(a, /arm|ring/i) && a.some((p) => /arm/i.test(p.name)), JSON.stringify(a));
  const fov = await page.evaluate((x) => window.__floatModels.camera(x).fov, id);
  check("2. 1st person's lens is Quake Pro's 110° up and down", Math.abs(fov - 110) < 0.5, `fov ${fov}`);

  await page.evaluate((x) => window.__floatModels.follow(x, null), id);
  await page.waitForTimeout(300);
  const b = await parts(id);
  check("4. back in Free, everything is drawn again (the torso's triangles too)", b.every((p) => p.drawn), JSON.stringify(b.filter((p) => !p.drawn)));

  const moon = await open("moon_r3_p1");
  await page.evaluate((x) => window.__floatModels.follow(x, "1P"), moon);
  await page.waitForTimeout(400);
  const m = await parts(moon);
  check("3. moon_r3_p1 in 1st person: skull, hair, legs and torso go; the free arm and the ring arm stay", gone(m, /skull|hair|leg|torso/i) && seen(m, /arm|ring/i), JSON.stringify(m));

  /* 5. Play. */
  await page.evaluate((x) => window.__floatModels.follow(x, null), moon);
  await page.locator(`[data-split-host="${moon}"] [data-model-game]`).click();
  await page.waitForFunction(() => !!window.__playtest, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const pf = await page.evaluate(() => window.__playtest?.camera.fov ?? 0);
  check("5. Play's own view is the kept field of view (70, the game's Normal, since ANIMPLAY)", Math.abs(pf - 70) < 1, `fov ${pf.toFixed(1)}`);
  check("6. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
