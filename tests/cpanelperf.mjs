#!/usr/bin/env node
/**
 * ⚡ CPANELPERF: the C-Panel stops taxing the workspace (J, 1 Dec 2026: "opening the C-Panel in the Builder is
 * massively impacting my performance for the viewing in my workspace"). Red on the base, green on the branch:
 *
 *   1. with the pointer off the panel, every molten glide and swell in it (and the coordinator's rim light) is
 *      paused, so the ~200 endless animations stop costing the page a style pass each frame;
 *   2. the pointer over the panel plays them again (the look J chose, moving where he looks);
 *   3. the 2 MB kept copy of the chats is written to localStorage at most once in 40 s with the panel open
 *      (the base wrote it on every 15 s read: a ~390 ms frame each time);
 *   4. main-thread style time with the panel open and the pointer off it stays near the panel-shut figure;
 *   5. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanelperf.mjs http://localhost:3304
 *   (needs a Builder next to Pleo's handovers/lanes.json, so the panel has its chats; prints SKIP otherwise)
 *
 * Covers: src/features/agents/AgentsLeft.tsx (CALM_CSS), src/features/agents/feed.ts (keep, readLanes)
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3304").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch({ headless: true, args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on("pageerror", (e) => errors.push(String(e.message ?? e)));
  await page.addInitScript(() => {
    window.__keeps = 0; window.__counting = false;
    const si = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (window.__counting && k === "polio.lanes.last") window.__keeps++; return si.call(this, k, v); };
  });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.locator("[data-board-tool]").waitFor({ timeout: 60000 });
  const lanes = await page.evaluate(async () => { try { const r = await fetch("/api/lanes"); return !!(await r.json()).feed; } catch { return false; } });
  if (!lanes) { console.log("SKIP: this Builder has no lanes.json beside it, so the C-Panel has no chats"); process.exit(0); }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const styleMs = async (ms) => {
    const get = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value])).RecalcStyleDuration;
    const a = await get(); await page.waitForTimeout(ms); return Math.round(((await get()) - a) * 1000 / (ms / 1000));
  };
  if (await page.locator("[data-agents-left]").count()) { await page.locator("[data-agents-key]").first().click(); await page.waitForTimeout(800); }
  await page.mouse.move(1200, 600);
  await page.waitForTimeout(1500);
  const shut = await styleMs(3000);

  await page.evaluate(() => { window.__counting = true; });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left]").waitFor({ timeout: 15000 });
  await page.mouse.move(1500, 600);
  await page.waitForTimeout(3000);

  const states = () => page.evaluate(() => {
    const out = { running: 0, paused: 0 };
    for (const a of document.getAnimations()) {
      if (!/^(molten-|coord-rim)/.test(a.animationName ?? "")) continue;
      if (!a.effect?.target?.closest?.("[data-agents-left]")) continue;
      out[a.playState === "paused" ? "paused" : "running"]++;
    }
    return out;
  });
  const off = await states();
  check("pointer off the panel: its molten glides and swells are paused", off.paused > 0 && off.running === 0, JSON.stringify(off));
  const open = await styleMs(4000);
  check("style work with the panel open stays near the panel shut", open <= shut + 40, `shut ${shut} ms/s, open ${open} ms/s`);

  const box = await page.locator("[data-agents-left]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 120);
  await page.waitForTimeout(400);
  const on = await states();
  check("pointer over the panel: they play again", on.running > 0 && on.paused === 0, JSON.stringify(on));
  await page.mouse.move(1500, 600);

  await page.waitForTimeout(36000);
  const keeps = await page.evaluate(() => window.__keeps);
  check("the kept copy of the chats is written at most once in 40 s", keeps <= 1, `${keeps} writes`);
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
