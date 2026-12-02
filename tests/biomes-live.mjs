#!/usr/bin/env node
/**
 * 🌳 BIOMES live: the mammoth's sandbox, "Load place" → each spot of the seed's atlas; the place's blocks replace the
 * generated world, the mammoth stands on its ground, mobs live there; a picture per biome group (SHOTS folder).
 *   node --import ../shared/pw-args.mjs tests/biomes-live.mjs http://localhost:3357
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3357").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.sandbox.seed.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [MAMMOTH]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The mammoth's sandbox opens", !!st0);
const sel = await page.waitForSelector("[data-place-select]", { timeout: 120_000 }).catch(() => null);
check("2. The pane has Load place (seeded: seed box, Random, size)", !!sel && (await page.$("[data-place-seed]")) !== null && (await page.$("[data-place-random]")) !== null);
const opts = sel ? await sel.evaluate((s) => [...s.options].map((o) => o.value).filter(Boolean)) : [];
check("3. Every group is a place to load", ["plains", "forest", "jungle", "desert", "savanna", "taiga", "swamp", "steppe", "mountains", "beach", "ocean", "reef", "desert_village", "shipwreck", "big_cave"].every((o) => opts.includes(o)), opts.join(","));
const seen = {};
for (const o of opts) {
  await page.selectOption("[data-place-select]", o);
  const ps = await page.waitForFunction(([i, want]) => { const s = window.__floatModels.place(i); return s && s.id.endsWith(`:${want}`) ? s : null; }, [id, o], { timeout: 60_000, polling: 300 }).then((h) => h.jsonValue()).catch(() => null);
  await page.waitForTimeout(2500);
  const feet = await F("feet", id);
  const p2 = await F("place", id);
  const top = ps ? Object.entries(ps.census).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(", ") : "";
  seen[o] = { ok: !!ps, feet: feet?.main, mobs: (p2?.mobs ?? []).map((m) => `${m.kind}:${m.doing}`), top, calls: ps?.calls };
  console.log(`   ${o}: feet ${feet?.main}, draw calls ${ps?.calls}, mobs ${seen[o].mobs.join(" | ") || "none"}; ${top}`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${o}.png`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
}
check("4. Each place loads in place of the generated world", opts.every((o) => seen[o]?.ok), Object.entries(seen).filter(([, v]) => !v.ok).map(([k]) => k).join(",") || "all");
check("5. The mammoth stands on each land place's ground (feet within 0.6)", ["plains", "forest", "desert", "savanna", "taiga", "steppe"].every((o) => seen[o] && Math.abs(seen[o].feet ?? 9) < 0.6), ["plains", "forest", "desert", "savanna", "taiga", "steppe"].map((o) => `${o} ${seen[o]?.feet}`).join(", "));
check("6. Mobs live in the places (a creeper somewhere, villagers in the village)", Object.values(seen).some((v) => v.mobs.some((m) => m.startsWith("creeper"))) && (seen.desert_village?.mobs ?? []).some((m) => m.startsWith("villager")), (seen.desert_village?.mobs ?? []).join(" | "));
await page.selectOption("[data-place-select]", "");
await page.waitForTimeout(1000);
check("7. 'Generated world' goes back", (await F("place", id)) === null);
check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
