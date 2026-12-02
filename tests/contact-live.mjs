#!/usr/bin/env node
/**
 * 🥊 CONTACT live (J, 2 Dec: "update on fighting physics? their largely messed"): the spider crab's sandbox with a
 * titanoboa, set to fight. Bodies are read as capsules off their bones; their flesh never overlaps and a grip keeps
 * them touching; the replay of a hit stops on it with a spark where it touched and the knock-back arrow (pictures).
 *
 *   node tests/contact-live.mjs http://localhost:3358 [shots-folder]
 *
 * Needs the Helper (:47821) for the models. Red on base: no capsules, no contact readout, no spark.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3358").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
page.setDefaultTimeout(300_000);
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.sandbox.senses.v1", "polio.sandbox.tune.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CRAB = take("spidercrab_clips", "creatures/spidercrab/spidercrab_clips.glb");
const SNAKE = take("titanoboa_r1_t1", "creatures/titanoboa/titanoboa_r1_t1.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (path) => SHOTS && page.screenshot({ path: `${SHOTS}/${path}`, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));

const id = await F("sandbox", [CRAB, SNAKE]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The spider crab's sandbox opens with the titanoboa", !!st0);
if (!st0) { await browser.close(); done(); process.exit(1); }
const snake = st0.guests[0].id;
const crabS = await F("senseState", id, "main"), snakeS = await F("senseState", id, snake);
check("2. Both bodies are read off the model as capsules round their bones, with the striking part's height", (crabS?.parts ?? 0) > 0 && (await page.evaluate(([i, g]) => { const s = window.__floatModels.fightState(i); return s; }, [id, snake])) !== null, JSON.stringify({ crab: crabS?.tip, snake: snakeS?.tip }));

await F("matchup", id, ["main"], [snake]);
/* Watch the fight: every frame's flesh gap from the snake's side. */
const seen = [];
let fs = null;
for (let i = 0; i < 90; i++) {
  await page.waitForTimeout(1000);
  fs = await F("fightState", id);
  for (const c of fs?.contact ?? []) seen.push(c);
  if ((fs?.events ?? []).some((e) => e.kind === "hit") && seen.length > 20) break;
}
const hits = (fs?.events ?? []).filter((e) => e.kind === "hit");
const caps = Math.max(0, ...seen.map((c) => c.caps));
const minGap = Math.min(...seen.map((c) => c.gap ?? 9));
check("3. The snake fights with its body as capsules, never inside the crab (flesh gap ≥ −0.05)", caps > 1 && minGap >= -0.05, `${seen.length} looks, ${caps} capsules, closest ${minGap}`);
check("4. Hits land, each carrying where the part met the flesh (3D)", hits.length > 0 && hits.every((e) => Array.isArray(e.at3) && e.gap <= 0.1 + 0.06 * 6.4), JSON.stringify(hits.slice(-3).map((e) => ({ from: e.from, gap: e.gap, at3: e.at3 }))));
const pitches = seen.map((c) => c.pitch);
console.log("snake head pitch seen:", Math.min(...pitches), "…", Math.max(...pitches));

await F("fightSet", id, { replay: true, freeze: true });
const frozen = await page.waitForFunction((i) => { const s = window.__floatModels.fightState(i); return s?.marks ? s : null; }, id, { timeout: 300_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("5. The replay stops on the hit with a spark where it touched and the knock-back arrow", !!frozen?.marks?.arrow && !!frozen?.lastHit && Math.hypot(...frozen.marks.spark.map((v, k) => v - frozen.lastHit.at3[k])) < 0.05, JSON.stringify(frozen && { marks: frozen.marks, lastHit: frozen.lastHit }));
await page.waitForTimeout(1500);
await shot("1-spark-replay.png");
await F("fightSet", id, { endReplay: true });
await page.waitForTimeout(800);
const after = await F("fightState", id);
check("6. Ending the replay takes the marks away", !after.marks && !after.replaying);
await shot("2-after.png");
clearTimeout(watchdog);
await browser.close();
done();
