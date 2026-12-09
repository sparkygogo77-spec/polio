// 🐾 MOBWALK probe: a real sandbox (kraken as the first model, other mobs beside it), what each does over time, pictures.
//   node --import ../shared/pw-args.mjs tests/mobwalk-probe.mjs <base> <shots-dir> [seconds]
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "https://polio-two.vercel.app").replace(/\/$/, "");
const OUT = process.argv[3] ?? "mobwalk-shots";
const SECS = Number(process.argv[4] ?? 40);
mkdirSync(OUT, { recursive: true });
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
console.log("version", (await page.textContent("body")).slice(0, 120));
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const list = [take("kraken_a100", "creatures/kraken/kraken_a100.glb"), take("croc_a100", "creatures/croc/croc_a100.glb"), take("mammoth_r3_t1_a100", "creatures/mammoth/mammoth_r3_t1_a100.glb"), take("megalodon_a100", "creatures/shark/megalodon_a100.glb")];
const id = await F("sandbox", list);
console.log("id", id);
let st0 = null;
for (let i = 0; i < 60 && !st0; i++) {
  await page.waitForTimeout(5000);
  const s = await F("sandboxState", id);
  if (i % 4 === 0) { console.log("wait", i * 5, JSON.stringify(s && { members: s.members, mainAt: s.mainAt, n: s.guests.length })); await page.screenshot({ path: `${OUT}/wait.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 80))); }
  if (s && s.guests.length >= 3 && s.mainAt) st0 = s;
}
if (!st0) { console.log("no sandbox", errors.slice(0, 3)); await browser.close(); process.exit(1); }
console.log("guests", st0.guests.map((g) => g.name).join(", "));
const rows = [];
for (let i = 0; i < SECS * 2; i++) {
  const s = await F("sandboxState", id), life = await F("life", id), main = await F("mainNow", id), gaps = await page.evaluate((i) => window.__floatModels.waterGaps?.(i) ?? null, id);
  rows.push({ t: i / 2, gaps, mainAt: s.mainAt, life: life && { state: life.state, doing: life.doing, at: life.at, heading: life.heading }, main, guests: s.guests.map((g) => ({ name: g.name, state: g.state, doing: g.doing, at: g.at, heading: g.heading, y: g.y, inWater: g.inWater, gap: g.lastGap })) });
  if (i % 20 === 0) await page.screenshot({ path: `${OUT}/t${String(i / 2).padStart(3, "0")}.png`, timeout: 120000 }).catch((e) => console.log("shot", e.message.slice(0, 80)));
  await page.waitForTimeout(500);
}
writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1));
console.log("page errors", errors.slice(0, 3).join(" | ") || "none");
clearTimeout(watchdog); await browser.close();
