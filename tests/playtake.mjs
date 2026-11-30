#!/usr/bin/env node
/**
 * 🎮 PLAYTAKE (J, 29 Nov 2026, P1): "still cant see my hand, and i still have this awful menu when i expected to be put in
 * the exact scenario of hte model i was watching"; on spider_grid_g1: "i started this model stuck in the wall".
 *
 * On J's real takes (LanternLive on this PC; skipped with a note when absent), from the Builder's board:
 *   1. Play on a web-swing take (r6c_f3, held at 1.5 s): no menu; J is in the take at that frame (its place, its speed, on
 *      its web), on his feet (not flying), at 120°, and his arm shows in first person;
 *   2. Play on spider_grid_g1: no menu; J stands clear of every block (feet and head in air, something under him), on his
 *      feet, 3 blocks or more from the spider, facing it;
 *   3. the same for every grid take g1–g9;
 *   4. the cave is a room, not a solid block: the spider's own middle is in air;
 *   5. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/playtake.mjs http://localhost:3276
 *
 * Covers: src/features/playtest/PlayStage.ts, src/features/playtest/Playtest.tsx, src/features/playtest/takes.ts, src/features/models/ViewBar.tsx
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3276").replace(/\/$/, "");
const LL = "C:/Users/Josh/Documents/LanternLive/";
const FILES = { webswing_r6c_f3: "movement/webswing/round-6/webswing_r6c_f3.glb", ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`spider_grid_g${n}`, `creatures/spider/grid/spider_grid_g${n}.glb`])) };
const { check, done } = checker();
if (!Object.values(FILES).every((f) => fs.existsSync(LL + f))) { console.log(`SKIP: J's takes are not on this PC (${LL})`); process.exit(0); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/playtake-test/*.glb", (r) => {
  const name = new URL(r.request().url()).pathname.split("/").pop().replace(".glb", "");
  r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(LL + FILES[name]) });
});

/** Where J stands in Play now, measured against the world. */
const stand = () => page.evaluate(() => {
  const s = window.__playtest;
  if (!s) return null;
  const p = s.player, w = s.scene.world, f = (v) => Math.floor(v);
  const [x, y, z] = p.pos;
  const look = [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)];
  const subj = s.watching?.subject ?? null;
  let facing = null, dist = null;
  if (subj) { const d = [subj[0] - x, subj[1] - (y + 1.62), subj[2] - z]; dist = Math.hypot(...d); facing = (d[0] * look[0] + d[1] * look[1] + d[2] * look[2]) / dist; }
  return {
    take: s.take?.name ?? null, pos: p.pos.map((v) => +v.toFixed(2)), flying: p.flying, fly: s.flyOn ?? null,
    feetAir: !w.solid(f(x), f(y + 0.05), f(z)), headAir: !w.solid(f(x), f(y + 1.62), f(z)), under: w.solid(f(x), f(y - 0.5), f(z)),
    over: s.takenOver, watching: s.watching, facing: facing == null ? null : +facing.toFixed(2), dist: dist == null ? null : +dist.toFixed(1),
    subjectAir: subj ? !w.solid(f(subj[0]), f(subj[1]), f(subj[2])) : null,
    menu: !!document.querySelector("[data-playtest-menu]"), arm: !!s.arm && s.arm.visible && s.camera.children.includes(s.arm), fov: Math.round(s.camera.fov),
  };
});
const playOn = async (name, at) => {
  const [id] = await page.evaluate((n) => window.__floatModels.add([{ name: n, url: `/playtake-test/${n}.glb`, ext: "glb" }]), name);
  await page.evaluate((x) => window.__floatModels.takes([x]), id);
  await page.waitForSelector(`[data-split-host="${id}"] [data-model-game]`, { timeout: 90_000 });
  await page.waitForFunction((x) => !!window.__floatModels.timeline(x), id, { timeout: 60_000 }).catch(() => {});
  await page.evaluate(([x, t]) => window.__floatModels.holdAt(x, t), [id, at]);
  await page.locator(`[data-split-host="${id}"] [data-model-game]`).click();
  await page.waitForFunction((n) => window.__playtest?.take?.name === n && (window.__playtest.takenOver || window.__playtest.watching || false), name, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(700);
  return id;
};
const leavePlay = () => page.evaluate(() => document.querySelector("[data-playtest-close]")?.click() ?? window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));

try {
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 60_000 });

  /* 1. The web swing. */
  await playOn("webswing_r6c_f3", 1.5);
  const a = await stand();
  check("1. Play on a web swing: no menu, J in the take at 1.5 s (its place, speed and web), on his feet, 120°, his arm showing",
    !!a && !a.menu && a.take === "webswing_r6c_f3" && !!a.over && Math.abs(a.over.at - 1.5) < 0.05 && a.over.line && Math.hypot(...a.over.vel) > 2 && !a.flying && a.fov >= 105 && a.arm,
    JSON.stringify(a));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/playtake-swing.png" });

  /* 2. Play on a spider grid take, from the board. */
  await page.evaluate(() => { const s = window.__playtest; if (s) { s.flyOn = true; s.player.flying = true; } });
  await page.evaluate(() => { const b = [...document.querySelectorAll("[data-playtest] button")].find((x) => x.getAttribute("data-playtest-close") !== null); b?.click(); });
  await page.waitForTimeout(500);
  await playOn("spider_grid_g1", 2);
  const g = await stand();
  const ok = (r) => !!r && r.feetAir && r.headAir && r.under && !r.flying && r.dist >= 3 && r.facing > 0.8;
  check("2. Play on spider_grid_g1: no menu, J clear of every block, on his feet, 3+ blocks from the spider, facing it", ok(g) && !g.menu && g.arm, JSON.stringify(g));
  await page.screenshot({ path: "C:/Users/Josh/Downloads/Pleo/handovers/open/takeview/playtake-spider.png" });

  /* 3 and 4. Every grid take, through the same start. */
  const rows = [];
  for (let n = 1; n <= 9; n++) {
    const name = `spider_grid_g${n}`;
    await page.evaluate(([u, nm]) => window.__playtest.loadTake(u, nm, 2), [`/playtake-test/${name}.glb`, name]);
    await page.waitForTimeout(200);
    const r = await stand();
    rows.push({ n, ok: ok(r), cave: r?.subjectAir, pos: r?.pos, dist: r?.dist, facing: r?.facing, feet: r?.feetAir, head: r?.headAir, under: r?.under, flying: r?.flying });
  }
  check("3. every grid take g1–g9: J clear of every block, on his feet, 3+ blocks off, facing the spider", rows.every((r) => r.ok), JSON.stringify(rows.filter((r) => !r.ok)));
  check("4. the cave is a room, not a solid block: the spider's middle is in air in every grid take", rows.every((r) => r.cave === true), JSON.stringify(rows.map((r) => r.cave)));
  check("5. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
}
done();
