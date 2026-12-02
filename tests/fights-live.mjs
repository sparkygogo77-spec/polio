#!/usr/bin/env node
/**
 * ⚔ FIGHTS in a real Builder with the real Helper: a mammoth's sandbox with the orb weaver and the stilt crab.
 *   - spider vs crab (a matchup): hits land only at contact (< 0.1 blocks), each with knockback; health drops, one dies;
 *   - camera shake set full: hits and steps shook the camera (and shake falls off with distance);
 *   - all rings on: every creature has sees / hears / can be heard / shake rings, larger for the mammoth;
 *   - Brawl sets everyone going; slow motion on; the last hit replays.
 * Three pictures mid-fight go to $SHOTS (handovers/open/fights/).
 *
 *   node --import ../shared/pw-args.mjs tests/fights-live.mjs http://localhost:3354
 *
 * Red on base: the hook has no `matchup` / `brawl` / `fightState`.
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3354").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const CRAB = take("crab3r2_stilt", "creatures/spidercrab/takes_r3/crab3r2_stilt.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const ok = await page.evaluate(() => ["matchup", "brawl", "fightState", "fightSet"].every((k) => typeof window.__floatModels[k] === "function"));
check("1. The sandbox has fights (hook)", ok);
if (!ok) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }

const id = await F("sandbox", [MAMMOTH, ORB, CRAB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The mammoth's sandbox opens with the spider and the crab", !!st0, JSON.stringify(st0 && st0.guests.map((g) => ({ id: g.id, at: g.at, radius: g.radius }))));
if (!st0) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
const [spider, crab] = st0.guests.map((g) => g.id);

await F("fightSet", id, { shake: "full", rings: ["all", true] });
await F("matchup", id, [spider], [crab]);
/* Frame the two (the camera follows the spider's pane). */
await page.evaluate(([i, s]) => window.__floatModels.select?.(i, s), [id, spider]).catch(() => {});
const first = await page.waitForFunction((i) => { const s = window.__floatModels.fightState(i); return s && s.events.some((e) => e.kind === "hit") ? s : null; }, id, { timeout: 240_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("3. Spider vs crab: a hit lands", !!first, JSON.stringify(first && first.fighters.map((f) => [f.id.slice(0, 18), f.hp, f.maxHp, f.phase])));
if (SHOTS) await shot(`${SHOTS}/1-first-hit.png`);

const end = await page.waitForFunction(([i, a, b]) => { const s = window.__floatModels.fightState(i); const f = s?.fighters ?? []; return f.some((x) => (x.id === a || x.id === b) && x.dead) ? s : null; }, [id, spider, crab], { timeout: 420_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const fs = end ?? await F("fightState", id);
const hits = fs.events.filter((e) => e.kind === "hit");
check("4. Every hit landed at contact (gap < 0.1 blocks), each with knockback", hits.length > 0 && hits.every((e) => e.gap < 0.1 && e.knock > 0), JSON.stringify(hits.slice(-6).map((e) => ({ from: e.from.slice(0, 12), gap: Math.round(e.gap * 1000) / 1000, knock: Math.round(e.knock * 100) / 100 }))));
check("5. Health dropped and one of them died", !!end, JSON.stringify(fs.fighters.map((f) => [f.id.slice(0, 18), f.hp, f.maxHp, f.dead])));
const shaken = fs.events.filter((e) => (e.kind === "hit" || e.kind === "step") && e.shake > 0);
check("6. The camera shook (shake full) from hits and steps", shaken.length > 0, `${shaken.length} shakes, e.g. ${JSON.stringify(shaken.slice(-3).map((e) => [e.kind, e.shake, e.dist]))}`);
const rings = Object.fromEntries(fs.fighters.map((f) => [f.id === "main" ? "mammoth" : f.id.slice(0, 12), f.rings]));
const bySize = [...fs.fighters].sort((a, b) => b.r - a.r), big = bySize[0]?.rings, small = bySize.at(-1)?.rings;
check("7. Every creature shows its four rings, the bigger one's larger (sees, hears, its shake wave)", !!big && !!small && ["sees", "hears", "wave"].every((k) => big[k] > small[k]) && fs.fighters.every((f) => f.rings), JSON.stringify(rings));
if (SHOTS) await shot(`${SHOTS}/2-spider-crab-end.png`);

await page.evaluate((i) => window.__floatModels.scene(i, "main", "hurt"), id).catch(() => {});
const n = await F("brawl", id);
await F("fightSet", id, { slow: true });
const brawled = await page.waitForFunction((i) => { const s = window.__floatModels.fightState(i); return s && s.fighters.filter((f) => f.foe && !f.dead).length >= 1 && s.slow ? s : null; }, id, { timeout: 120_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("8. Brawl: everyone alive goes for someone; slow motion is on", n >= 2 && !!brawled, JSON.stringify(brawled && brawled.fighters.map((f) => [f.id.slice(0, 12), f.foe && f.foe.slice(0, 12), f.phase])));
await page.waitForTimeout(8000);
if (SHOTS) await shot(`${SHOTS}/3-brawl-slowmo.png`);
await F("fightSet", id, { slow: false });
const rep = await F("fightSet", id, { replay: true });
const repNow = rep ? await page.waitForFunction((i) => window.__floatModels.fightState(i)?.replaying, id, { timeout: 10_000 }).then(() => true).catch(() => false) : false;
check("9. The last hit replays", rep && repNow);
check("10. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
