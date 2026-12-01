#!/usr/bin/env node
/**
 * 🕳 SIMROOM (J, 1 Dec 2026): the Creatures room opens only inside the workspace (the coordinator console and the rest of
 * the page stay seen and usable), holds only the round it was opened on, and Esc takes it back to what was there.
 *
 *   node --import ../shared/pw-args.mjs tests/simroom.mjs [http://localhost:3294]
 *   SHOTS=<folder> saves the docked room.
 *
 * With no URL only the round maths runs (no server). With a URL and the Helper on: Lanterns → the spider "in its scene".
 * Red on base: the room fills the whole window over the console ([data-hub-sandbox] is the full window), the stock
 * spider is in it, and there is no [data-creatures-round].
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { roundOf } from "../src/features/creatures/room.ts";

const { check, done } = checker();
const series = [
  { name: "anims/webswing_z", takes: [{ name: "webswing_z_z1", glb: "anims/webswing_z_z1.glb" }, { name: "webswing_z_z2", glb: "anims/webswing_z_z2.glb" }, { name: "webswing_z_z3", glb: null }] },
  { name: "anims/spider_walk", takes: [{ name: "spider_walk", glb: "anims/spider_walk.glb" }] },
];
const r = roundOf(series, "webswing_z_z2", (p) => `/m/${p}`);
check("1. A take's round is its series' takes with a .glb, the take first, nothing from other rounds",
  r?.name === "webswing_z" && r.models.map((m) => m.name).join(",") === "webswing_z_z2,webswing_z_z1" && r.models[0].url === "/m/anims/webswing_z_z2.glb", JSON.stringify(r));
check("2. A take in no round gives none (the room offers the library as before)", roundOf(series, "nope", (p) => p) === null);

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (BASE) {
  const { chromium } = await import("playwright-core");
  const SHOTS = process.env.SHOTS ?? "";
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    try {
      const res = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
      await route.fulfill({ status: res.status, headers: { "content-type": res.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await res.arrayBuffer()) });
    } catch { await route.abort(); }
  });
  try {
    await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 180_000 });
    await page.click("[data-hub-project='mod:lanterns']");
    await page.waitForSelector("[data-hub-scene='creature:spider']:not([disabled])", { timeout: 60_000 });
    await page.click("[data-hub-scene='creature:spider']");
    await page.waitForSelector("[data-creatures-docked]", { timeout: 60_000 });
    await page.waitForFunction(() => window.__creatures && !/loading/.test(document.querySelector("[data-hub-sandbox-note]")?.textContent ?? "loading"), null, { timeout: 90_000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const s = await page.evaluate(() => {
      const box = document.querySelector("[data-hub-sandbox]").getBoundingClientRect();
      const pane = document.querySelector("[data-studio-scroll]").getBoundingClientRect();
      const below = parseFloat(getComputedStyle(document.querySelector("[data-studio-scroll]")).getPropertyValue("--console-h")) || 0;
      /* The console band under the workspace is reachable: points across it hit the page, not the room. */
      const y = pane.top + pane.height - below / 2;
      const pts = below ? [0.2, 0.35, 0.5, 0.65, 0.8].map((f) => document.elementFromPoint(pane.left + pane.width * f, y)) : [];
      const top = document.elementFromPoint(window.innerWidth / 2, 20);
      return {
        box: [box.left, box.top, box.width, box.height].map(Math.round), want: [pane.left, pane.top, pane.width, pane.height - below].map(Math.round), win: [innerWidth, innerHeight],
        consoleFree: pts.filter((e) => e && !e.closest("[data-hub-sandbox]")).length, consolePts: pts.length,
        headerFree: !!top && !top.closest("[data-hub-sandbox]"),
        round: document.querySelector("[data-creatures-round]")?.getAttribute("data-creatures-round") ?? null,
        creatures: window.__creatures?.world.creatures.length, models: window.__creatures?.stage.models.map((m) => m.name) ?? [],
      };
    });
    check("3. The room sits in the workspace's box, not the whole window", s.box.every((v, i) => Math.abs(v - s.want[i]) <= 2) && (s.box[3] < s.win[1] - 100), JSON.stringify({ box: s.box, want: s.want, win: s.win }));
    check("4. The coordinator console and the top bar stay seen and usable", s.consolePts > 0 && s.consoleFree >= s.consolePts - 1 && s.headerFree, JSON.stringify({ free: s.consoleFree, of: s.consolePts, header: s.headerFree }));
    check("5. Only the round is in the room: the spider's model, no stock spider, the Round chip", !!s.round && s.creatures === 0 && s.models.length <= 1, JSON.stringify({ round: s.round, creatures: s.creatures, models: s.models }));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/docked.png` }); }
    const cv = await page.waitForFunction(() => { const w = window.__creatures; return w && /^cave-/.test(w.world.course.id) && w.stage.models.length ? { course: w.world.course.id, models: w.stage.models.map((m) => m.name), boxes: w.world.boxes.length } : null; }, null, { timeout: 60_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
    check("5c. The room opens in the big generated cave, the round's model standing in it", !!cv && cv.boxes > 1000 && cv.models.length === 1, JSON.stringify(cv));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/cave.png` }); }
    await page.click("[data-creatures-newcave]");
    const nc = await page.waitForFunction((was) => { const w = window.__creatures; return w.world.course.id !== was && w.stage.models.length ? { course: w.world.course.id, models: w.stage.models.length, seed: document.querySelector("[data-creatures-seed]")?.value } : null; }, cv?.course ?? "", { timeout: 30_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
    check("5d. New cave: another seed, another cave, the model taken along, the seed shown", !!nc && /^cave-\d+$/.test(nc.course) && nc.course === `cave-${nc.seed}` && nc.models === 1, JSON.stringify(nc));
    const panel = async () => page.evaluate(() => !!document.querySelector("[data-creatures-rail],[data-creatures-icons],[data-creatures-tabs],[data-creatures-cards]"));
    const before = await panel();
    await page.click("[data-creatures-panel-toggle]");
    const folded = await panel();
    await page.click("[data-creatures-panel-toggle]");
    check("5b. The control panel folds away and comes back (Controls)", before && !folded && (await panel()), JSON.stringify({ before, folded }));
    await page.mouse.move(800, 400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    check("6. Esc closes the room back to the Lanterns page", !(await page.locator("[data-hub-sandbox]").count()) && (await page.locator("[data-hub-mod]").count()) === 1);
    check("7. No page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
  }
}
done();
