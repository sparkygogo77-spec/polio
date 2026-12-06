#!/usr/bin/env node
/**
 * 🧹 SANDFIX: the orb spider at several sizes in the sandbox: does it circle, does it sink into the ground or the pond?
 * Every 500 ms for 30 s it reads the model's root height over the ground, its heading and spot; prints the path summary
 * (distance walked, total turning, turning per block) and the lowest root height (negative = sunk).
 *
 *   node --import ../shared/pw-args.mjs tests/sandfix-spider.mjs http://localhost:3444 [size,size,...] [shotsDir]
 */
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3444").replace(/\/$/, "");
const SIZES = (process.argv[3] ?? "1,3,6").split(",").map(Number);
const SHOTS = process.argv[4] ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const FILE = process.env.MODEL ?? "creatures/spider/orb/spider_orb.glb";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const turn = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
for (const size of SIZES) {
  const name = FILE.split("/").pop().replace(/\.glb$/, "");
  const id = await F("sandbox", [{ name, url: H + encodeURIComponent(FILE), ext: "glb" }]);
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && window.__floatModels.standing(i) ? s : null; }, id, { timeout: 300_000, polling: 1000 });
  await F("pause", id, false);
  await F("sightSize", id, "main", size);
  await page.waitForTimeout(2000);
  const rows = [];
  for (let k = 0; k < 60; k++) {
    await page.waitForTimeout(500);
    const s = await F("standing", id), f = await F("feet", id), gp = await F("contacts", id);
    rows.push({ gap: gp?.main ?? null, over: s.main.over, h: s.main.heading, at: s.main.at, st: s.main.state, swims: s.swims, feet: f?.main ?? null });
  }
  let dist = 0, turned = 0, lowest = 99, moved = 0;
  for (let i = 1; i < rows.length; i++) { const d = Math.hypot(rows[i].at[0] - rows[i - 1].at[0], rows[i].at[1] - rows[i - 1].at[1]); dist += d; turned += Math.abs(turn(rows[i].h, rows[i - 1].h)); if (d > 0.05) moved++; }
  for (const r of rows) if (r.over !== null) lowest = Math.min(lowest, r.over);
  const gaps = rows.map((r) => r.gap).filter((x) => x !== null); console.log("  contact gap (0 = on the ground, negative = sunk): min", Math.min(...gaps), "max", Math.max(...gaps));
  const states = [...new Set(rows.map((r) => r.st))].join("/");
  const net = Math.hypot(rows.at(-1).at[0] - rows[0].at[0], rows.at(-1).at[1] - rows[0].at[1]);
  console.log(`size ${size}: walked ${dist.toFixed(1)} blocks (net ${net.toFixed(1)}), turned ${turned.toFixed(1)} rad, moving in ${moved}/59 samples, lowest root over ground ${lowest}, feet ${rows.map((r) => r.feet).filter((x) => x !== null).reduce((m, x) => Math.min(m, x), 99)}, states ${states}, swims ${rows[0].swims}`);
  console.log("  over:", rows.filter((_, i) => i % 6 === 0).map((r) => r.over).join(" "), "| heading:", rows.filter((_, i) => i % 6 === 0).map((r) => r.h).join(" "));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spider-${size}.png` });
}
console.log("errors", errors.slice(0, 3));
await browser.close();
