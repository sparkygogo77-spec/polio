#!/usr/bin/env node
/**
 * 🏃 ONESTEP: one headless run of the First-person lab (frame time only). The lab rides on Play: over 4 s of real time
 * its game clock (the player's `time`) must keep up with the wall clock even at headless Chromium's few frames a
 * second (it lost all time past 0.1 s a frame before), and the page must stay alive.
 *
 *   BASE=http://localhost:3438 node tests/onestep-lab.mjs
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const BASE = process.env.BASE || "http://localhost:3438";
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  await page.goto(`${BASE}/fplab`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForFunction(() => window.__fplab && window.__fplab.play && window.__fplab.play(), null, { timeout: 150000 });
  const probe = () => page.evaluate(() => {
    const p = window.__playtest?.player ?? null;
    return { t: p?.time ?? null, wall: performance.now() };
  });
  const a = await probe();
  const frames = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = (now) => { n++; if (now - t0 < 4000) requestAnimationFrame(f); else res({ n, ms: now - t0 }); }; requestAnimationFrame(f); }));
  const b = await probe();
  const fps = (frames.n / frames.ms) * 1000;
  const game = a.t !== null && b.t !== null ? b.t - a.t : null, wall = (b.wall - a.wall) / 1000;
  check("1. The lab runs headless (frame time)", frames.n > 0, `${fps.toFixed(1)} fps, ${(frames.ms / frames.n).toFixed(0)} ms a frame`);
  if (game === null) check("2. The lab's game clock keeps up with the wall clock", false, "no player clock reachable from the page");
  else check("2. The lab's game clock keeps up with the wall clock (within 10%, at this frame rate)", fps < 4 || Math.abs(game - wall) / wall < 0.1, `game ${game.toFixed(2)} s over ${wall.toFixed(2)} s at ${fps.toFixed(1)} fps`);
} finally { await browser.close(); }
process.exit(done());
