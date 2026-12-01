#!/usr/bin/env node
/**
 * 🏠 HUB brief item 2 (J, 30 Nov 2026): a press on Lanterns in My projects opens its page in Home: his models turning
 * on a ring, then Models (one per creature, each animation one press away), Animations, Sounds, Behaviour, Menus,
 * Website and Graphics. A press on a model opens it in the Model view.
 *
 *   node --import ../shared/pw-args.mjs tests/hub-mod.mjs http://localhost:3280
 *   SHOTS=<folder> saves the Models and Animations sections.
 *
 * Reads the real Helper (it answers only the live Builder's origin, so the test carries the page's requests to it with
 * that origin). With no Helper it still checks the page and the three creature tiles.
 * Red on base: there is no [data-hub-project] to press.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3280").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});

try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-mod]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(2500);

  const head = await page.evaluate(() => ({
    page: !!document.querySelector("[data-hub-mod='lanterns']"),
    tierGone: !document.querySelector("[data-hub-projects]"),
    orbit: !!document.querySelector("[data-hub-orbit]"),
    sections: [...document.querySelectorAll("[data-hub-section]")].map((e) => e.getAttribute("data-hub-section")),
  }));
  check("1. Lanterns opens its own page inside Home, with the ring of models", head.page && head.tierGone && head.orbit, JSON.stringify(head));
  check("2. Its sections: Models, Animations, Sounds, Behaviour, Menus, Website, Graphics", head.sections.join(",") === "models,animations,questions,feed,sounds,behaviour,menus,website,graphics", head.sections.join(","));

  const models = await page.evaluate(() => [...document.querySelectorAll("[data-hub-model]")].map((e) => ({ id: e.getAttribute("data-hub-model"), anims: e.querySelectorAll("[data-hub-anim]").length })));
  const spiders = models.filter((m) => m.id === "creature:spider");
  check("3. Spider, shark and mammoth are model tiles; the spider is one tile", ["spider", "shark", "mammoth"].every((c) => models.some((m) => m.id === `creature:${c}`)) && spiders.length === 1, models.slice(0, 6).map((m) => `${m.id}(${m.anims})`).join(", "));
  const helper = await page.evaluate(() => fetch("http://127.0.0.1:47821/health").then((r) => r.ok, () => false));
  if (helper) check("4. With the Helper: the spider's animations are one press away on its tile", (spiders[0]?.anims ?? 0) >= 3, String(spiders[0]?.anims));
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.waitForTimeout(3000); await page.locator("[data-home-layer]").screenshot({ path: `${SHOTS}/models.png` }); }

  await page.click("[data-hub-section='animations']");
  await page.waitForTimeout(500);
  const sets = await page.evaluate(() => document.querySelectorAll("[data-hub-animations] [data-hub-anim]").length);
  if (helper) check("5. Animations lists the move sets and the creatures' sets", sets >= 5, String(sets));
  if (SHOTS) { await page.waitForTimeout(2500); await page.locator("[data-home-layer]").screenshot({ path: `${SHOTS}/animations.png` }); }

  await page.click("[data-hub-section='sounds']");
  const slot = await page.evaluate(() => !!document.querySelector("[data-hub-slot='sounds'] [data-hub-slot-start]"));
  check("6. Sounds (no studio yet) is a slot with one press to start", slot);

  await page.click("[data-hub-section='questions']");
  await page.waitForSelector("[data-hub-questions]", { timeout: 10_000 }).catch(() => {});
  const qs = await page.evaluate(() => !!document.querySelector("[data-hub-questions]"));
  check("6b. Questions is a section of the project (its own feed)", qs);
  await page.click("[data-hub-section='models']");
  const states = await page.evaluate(() => [...document.querySelectorAll("[data-hub-model='creature:spider'] [data-hub-state]")].map((e) => e.getAttribute("data-hub-state")));
  check("6c. The spider's states (sleeping, attacking, travelling) are rows on its one tile", ["sleep", "attack", "travel"].every((x) => states.includes(x)) && (await page.locator("[data-hub-model='creature:spidercrab']").count()) === 1, states.join(","));
  if (helper) {
    await page.click("[data-hub-scene='creature:spider']");
    await page.waitForSelector("[data-hub-sandbox]", { timeout: 10_000 }).catch(() => {});
    const sb = await page.waitForFunction(() => { const w = window.__creatures; const n = document.querySelector("[data-hub-sandbox-note]")?.textContent ?? ""; return w && n && !/loading/.test(n) ? { scene: document.querySelector("[data-hub-sandbox]").getAttribute("data-scene"), course: w.world.course?.id, note: document.querySelector("[data-hub-sandbox-note]")?.textContent } : null; }, null, { timeout: 60_000 }).then((h) => h.jsonValue()).catch(() => null);
    await page.waitForTimeout(4000);
    const note = await page.evaluate(() => document.querySelector("[data-hub-sandbox-note]")?.textContent ?? "");
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/scene.png` });
    check("6d. In its scene: the spider opens in the Creatures room, in the cave tunnel, its model loaded", sb?.scene === "tunnel" && (sb?.course === "tunnel" || /^cave-/.test(sb?.course ?? "")) /* 🕳 SIMROOM: the room then moves it into the big cave */ && !/did not load/.test(note), JSON.stringify(sb) + " " + note);
    await page.click("[data-creatures-close]");
    await page.waitForTimeout(500);
    check("6e. Closing the scene goes back to the Lanterns page", !(await page.locator("[data-hub-sandbox]").count()) && (await page.locator("[data-hub-mod]").count()) === 1);
    await page.click("[data-hub-scene='creature:shark']");
    const sim = await page.waitForFunction(() => window.__simBox?.loaded || window.__simBox?.error ? window.__simBox : null, null, { timeout: 90_000 }).then((h) => h.jsonValue()).catch(() => null);
    check("6f. The shark opens in its simulation box: the ocean scene, only the shark (no Creatures room), under the sea surface", !!sim?.loaded && sim.env && !(await page.evaluate(() => !!window.__creatures)) && sim.look[1] < 0 && (sim.props ?? []).length === 0, JSON.stringify(sim && { env: sim.env, look: sim.look, err: sim.error, person: sim.person, props: sim.props }));
    const bar = await page.evaluate(() => ({ now: document.querySelector("[data-sim-now]")?.textContent ?? "", clips: document.querySelectorAll("[data-sim-clip]").length }));
    check("6g. A clip bar names what is playing in plain words", bar.clips >= 5 && /^Playing: Swimming/.test(bar.now), JSON.stringify(bar));
    await page.click("[data-sim-clip='mega_swim_fast']");
    const a = await page.evaluate(() => ({ look: window.__simBox.look, cam: window.__simBox.cam }));
    await page.waitForTimeout(2500);
    const b = await page.evaluate(() => ({ look: window.__simBox.look, cam: window.__simBox.cam, clip: window.__simBox.clip }));
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    check("6h. A swim that moves the shark: the camera follows it (same distance to it, the shark moved)", b.clip === "mega_swim_fast" && dist(a.look, b.look) > 1 && Math.abs(dist(a.cam, a.look) - dist(b.cam, b.look)) < 1.5, JSON.stringify({ moved: dist(a.look, b.look).toFixed(1), before: dist(a.cam, a.look).toFixed(1), after: dist(b.cam, b.look).toFixed(1) }));
    await page.click("[data-sim-play]");
    const paused = await page.evaluate(() => window.__simBox.playing === false && document.querySelector("[data-sim-play]")?.getAttribute("aria-pressed") === "false");
    check("6i. Pause stops the clip", paused);
    await page.click("[data-sim-play]");
    if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/shark-sim.png` }); }
    await page.click("[data-sim-close]");
    await page.waitForTimeout(400);
    check("6j. Closing the box goes back to Lanterns", !(await page.locator("[data-hub-sandbox]").count()));
  }

  if (helper) {
    await page.click("[data-hub-section='models']");
    await page.click("[data-hub-model-open='creature:spider']");
    await page.waitForTimeout(1500);
    const opened = await page.evaluate(() => ({ home: !!document.querySelector("[data-home-layer]"), url: location.pathname, models: window.__floatModels ? document.querySelectorAll("[data-float-model],[data-model-focus-stage]").length : -1 }));
    check("7. A press on the spider leaves Home and opens it in the Model view", !opened.home && opened.models > 0, JSON.stringify(opened));
  }
  check("8. No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();
