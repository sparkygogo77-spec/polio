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
  const sets = await page.evaluate(() => document.querySelectorAll("[data-hub-animations] [data-hub-anim-group]").length);
  if (helper) check("5. Animations lists one card per animal (🗃 ANIMGROUP: sets live inside)", sets >= 5, String(sets));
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
    /* 🏠 HUB 5 (J, 1 Dec): the shark opens in the workspace (not the whole page), in its ocean, shaded, with the Behaviour pane. */
    await page.click("[data-hub-scene='creature:shark']");
    const id = await page.waitForFunction(() => { const l = window.__floatModels?.list?.() ?? []; const m = l.find((x) => /megalodon|shark/i.test(x.name)); return m && window.__floatModels.world(m.id) ? m.id : null; }, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null);
    const w = id ? await page.evaluate((i) => window.__floatModels.world(i), id) : null;
    const box = id ? await page.evaluate((i) => { const r = document.querySelector(`[data-float-model="${i}"]`)?.getBoundingClientRect(); return r ? { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight } : null; }, id) : null;
    check("6d. The shark opens in the workspace's model window, not the whole page, no Creatures room", !!id && !!box && box.h < box.vh * 0.95 && !(await page.locator("[data-home-layer]").count()) && !(await page.evaluate(() => !!window.__creatures || !!document.querySelector("[data-hub-sandbox]"))), JSON.stringify(box));
    check("6e. In its ocean, under the sea surface, the person beside it, only the shark (no props)", !!w?.on && w.look[1] < 0 && w.person.length === 3 && w.props.length === 0, JSON.stringify(w && { look: w.look, person: w.person, props: w.props, under: w.under, clips: w.clips.length }));
    const pane = await page.evaluate((i) => { const p = document.querySelector(`[data-float-model="${i}"] [data-behaviour-pane]`); const r = p?.getBoundingClientRect(), m = document.querySelector(`[data-float-model="${i}"]`)?.getBoundingClientRect(); return p && r && m ? { animals: p.querySelectorAll("[data-behaviour-animal]").length, now: p.querySelector("[data-behaviour-now]")?.textContent ?? "", clips: p.querySelectorAll("[data-behaviour-clip]").length, topRight: r.right > m.right - 30 && r.top < m.top + 60 } : null; }, id);
    check("6f. A Behaviour pane top right: one section for the shark, what it is doing in plain words, its clips", !!pane && pane.animals === 1 && pane.topRight && /Doing now: /.test(pane.now) && pane.clips >= 5, JSON.stringify(pane));
    const a1 = await page.evaluate((i) => window.__floatModels.world(i), id);
    await page.waitForTimeout(3000);
    const a2 = await page.evaluate((i) => window.__floatModels.world(i), id);
    const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    check("6g. As it swims, the camera follows it (same distance, the shark moved)", dist(a1.look, a2.look) > 0.5 && Math.abs(dist(a1.camera, a1.look) - dist(a2.camera, a2.look)) < 7.5 /* 🎬 SIMSTUDIO 2: the camera keeps still through sway (a dead zone up to 6 blocks) */, JSON.stringify({ moved: dist(a1.look, a2.look).toFixed(1), before: dist(a1.camera, a1.look).toFixed(1), after: dist(a2.camera, a2.look).toFixed(1) }));
    await page.click(`[data-float-model="${id}"] [data-behaviour-clip="mega_swim_fast"]`);
    await page.waitForTimeout(2000);
    const fast = await page.evaluate((i) => window.__floatModels.world(i), id);
    check("6g2. A press on a clip in the pane plays only that clip", fast.clips.filter((c) => c.running).map((c) => c.name).join() === "mega_swim_fast", fast.clips.filter((c) => c.running).map((c) => c.name).join());
    const moves = await page.evaluate((i) => window.__floatModels.moves(i), id);
    check("6h. The pane measures the swim's speed as it plays", (moves.mega_swim?.speed ?? 0) > 0.2 && (moves.mega_swim_fast?.speed ?? 0) > (moves.mega_swim?.speed ?? 0), JSON.stringify(moves));
    await page.click(`[data-float-model="${id}"] [data-behaviour-fold-all]`);
    const folded = await page.evaluate((i) => document.querySelectorAll(`[data-float-model="${i}"] [data-behaviour-animal][data-open]`).length, id);
    await page.click(`[data-float-model="${id}"] [data-behaviour-toggle]`);
    const reopened = await page.evaluate((i) => document.querySelectorAll(`[data-float-model="${i}"] [data-behaviour-animal][data-open]`).length, id);
    check("6i. Fold all folds every animal; each opens again on its own", folded === 0 && reopened === 1, `${folded} then ${reopened}`);
    if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/shark-workspace.png`, timeout: 90_000, animations: "disabled", caret: "hide" }).catch(() => {}); }
    check("6j. No full-page scene is left anywhere", !(await page.locator("[data-hub-sandbox],[data-sim-box]").count()));
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
    await page.click("[data-hub-project='mod:lanterns']");
    await page.waitForSelector("[data-hub-mod]", { timeout: 10_000 });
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
