#!/usr/bin/env node
/**
 * 🌪 PLAYFEEL2, live: the play lab runs the game's feel. Opens Play (the play lab, /fplab), then: the feel is ticking, a slam
 * posted widens and nods the real camera, flying fast draws wind streaks over the view, and Feel Off (the switch under
 * the view slider) stops it all. No page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/playfeel2-live.mjs http://localhost:3650
 *
 * Covers: src/features/playtest/PlayStage.ts, src/features/playtest/feel/index.ts, src/features/playtest/feel/FeelSwitch.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const { check: check0, done } = checker();
const check = (ok, name) => check0(name, ok === true);
const BASE = (process.argv[2] ?? "http://localhost:3650").replace(/\/$/, "");
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`${BASE}/fplab`, { waitUntil: "load", timeout: 300_000 });
await page.evaluate(() => localStorage.removeItem("polio.feel.comfort.v1"));
await page.waitForFunction(() => !!window.__playtest, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const r0 = await page.evaluate(() => window.__playtest.feelReadout());
check(r0.clock > 0 && r0.missing.length === 0, `the feel ticks in Play (${r0.clock} ticks, no unknown events)`);

const slam = await page.evaluate(async () => {
  const st = window.__playtest, F = st.feel.feel, base = st.camera.fov;
  F.post("slam", 1);
  // Two game ticks in (the slam's ease-in is one tick), whatever the frame rate.
  for (let i = 0; i < 3; i++) { F.tick(); await new Promise((r) => requestAnimationFrame(() => r())); }
  return { base, ...st.feelReadout() };
});
check(slam.live.includes("slam") && slam.viewFov > slam.base * 1.01 && Math.abs(slam.pitch) > 0.5,
  `a slam widens the real view (${slam.base.toFixed(1)}° → ${slam.viewFov.toFixed(1)}°) and nods it (${slam.pitch}°)`);

const wind = await page.evaluate(async () => {
  const st = window.__playtest, F = st.feel.feel;
  for (let i = 0; i < 30; i++) { F.tick(); F.windTick(1.2); }
  /* Along the view, so the streaks radiate from the middle of the screen (heading sideways sends most off it). */
  const e = st.camera.matrixWorld.elements;
  st.player.vel = [-24 * e[8], -24 * e[9], -24 * e[10]];
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(() => r()));
  return st.feelReadout();
});
check(wind.streak > 0.5 && wind.streaksDrawn > 5, `flying at ~24 b/s draws wind streaks over the view (${wind.streaksDrawn} lines, strength ${wind.streak})`);

await page.keyboard.press("Escape").catch(() => {});
await page.evaluate(() => document.querySelector("[data-feel-switch] [data-feel-comfort=off]")?.click());
const off = await page.evaluate(async () => {
  const st = window.__playtest, F = st.feel.feel;
  F.clear(); F.post("slam", 1); F.tick(); F.tick();
  await new Promise((r) => requestAnimationFrame(() => r()));
  return { ...st.feelReadout(), kept: localStorage.getItem("polio.feel.comfort.v1") };
});
check(off.live.length === 0 && off.pitch === 0 && off.kept === "off", "Feel Off (motion comfort): a slam is not felt, and the choice is kept");
await page.evaluate(() => localStorage.removeItem("polio.feel.comfort.v1"));
check(errors.length === 0, `no page errors${errors.length ? `: ${errors[0]}` : ""}`);
await browser.close();
done();
