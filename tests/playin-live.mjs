#!/usr/bin/env node
/**
 * 🦅 PLAYIN in a real Builder with the real Helper: a mammoth's sandbox with the orb weaver and the stilt crab.
 *   - the Fly button pops out at exactly the sandbox camera (< 0.01 m, < 1°);
 *   - flying forward moves the camera while the creatures keep moving and a fight goes on;
 *   - F (pointer over the view) lands: the orbit is back, the camera where you are; Back returns to the start view;
 *   - Play in the sandbox walks in this sandbox (same creatures), Play's old block world is not loaded.
 * Pictures before / after the pop-out go to $SHOTS.
 *
 *   node --import ../shared/pw-args.mjs tests/playin-live.mjs http://localhost:3356
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3356").replace(/\/$/, "");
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
const ok = await page.evaluate(() => ["fly", "land", "flyState", "pose", "flyKeys"].every((k) => typeof window.__floatModels[k] === "function"));
check("1. The sandbox can fly (hook)", ok);
if (!ok) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }

const id = await F("sandbox", [MAMMOTH, ORB, CRAB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The mammoth's sandbox opens with the spider and the crab", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
const [spider, crab] = st0.guests.map((g) => g.id);
await page.waitForTimeout(3000);
/* J 03:03: "I want to see where on the ground im pinging for the mob to travel to, other mobs should try to get there too". */
const sent = await F("ping", id, spider, st0.mainAt[0] + 15, st0.mainAt[2] + 15);
const mark = await F("pingState", id);
check("2b. Sending a creature marks the spot on the ground and the others head there too", sent >= 2 && !!mark, `set off ${sent}, marker ${JSON.stringify(mark)}`);

const angle = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const before = await F("pose", id);
if (SHOTS) await shot(`${SHOTS}/1-sandbox-view.png`);
const flyBtn = page.locator("[data-model-fly]:visible").first();
await flyBtn.click();
await page.waitForTimeout(400);
const after = await F("pose", id);
const fs1 = await F("flyState", id);
if (SHOTS) await shot(`${SHOTS}/2-popped-out-flying.png`);
check("3. Fly pops out at exactly the sandbox camera (< 0.01 m, < 1°)", !!fs1?.on && fs1.mode === "fly" && dist(before.p, after.p) < 0.01 && angle(before.d, after.d) < 1, `off ${dist(before.p, after.p).toFixed(4)} m, turn ${angle(before.d, after.d).toFixed(3)}°`);

/* A fight while flying: they keep living. */
await F("matchup", id, [spider], [crab]);
const at0 = (await F("sandboxState", id)).guests.map((g) => g.at);
await F("flyKeys", id, ["KeyW", "Space"]);
await page.waitForTimeout(8000);
await F("flyKeys", id, []);
const fs2 = await F("flyState", id);
const at1 = (await F("sandboxState", id)).guests.map((g) => g.at);
const crept = Math.max(...at0.map((a, i) => (a && at1[i] ? dist(a, at1[i]) : 0)));
check("4. Flying moves the camera", fs2.moved > 1, `moved ${fs2.moved} blocks`);
check("5. The creatures keep moving while you fly", crept > 0.2, `furthest guest moved ${crept.toFixed(2)}`);
const fight = await F("fightState", id);
check("6. The fight goes on while flying (sides set, fighters with foes)", !!fight && fight.fighters.some((f) => f.foe), JSON.stringify(fight?.fighters.map((f) => [f.id.slice(0, 12), f.hp, f.foe ? "foe" : "-"])));

/* F with the pointer over the view lands where you are. */
const box = await page.locator("canvas:visible").first().boundingBox();
const flown = await F("pose", id);
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
/* Read in the same moment as the key: after it the sandbox camera goes on following its creature, as before flight. */
const landed = await page.evaluate((i) => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF", key: "f" })); return window.__floatModels.pose(i); }, id);
const fs3 = await F("flyState", id);
check("7. F lands: flight off, the orbit view back where you are", !!fs3 && !fs3.on && dist(flown.p, landed.p) < 0.05 && landed.fov === 40, `off ${dist(flown.p, landed.p).toFixed(3)} fov ${landed.fov}`);
await flyBtn.click();
await F("flyKeys", id, ["KeyD"]);
await page.waitForTimeout(1500);
await F("flyKeys", id, []);
const p2 = await F("pose", id);
const back = await page.evaluate((i) => { const b = [...document.querySelectorAll("[data-model-fly-back]")].find((e) => e.offsetParent); b?.click(); return window.__floatModels.pose(i); }, id);
check("8. Back returns to the view flight started from", dist(back.p, landed.p) < 0.05 && dist(p2.p, landed.p) > 0.5, `back off ${dist(back.p, landed.p).toFixed(3)}`);

/* J 19:54: "dont force far away mobs to render": fly far, the creatures are not drawn but go on; back, drawn again. */
await flyBtn.click();
await F("flyKeys", id, ["KeyW", "Space"], 400);
await page.waitForFunction((i) => (window.__floatModels.farState(i)?.hidden.length ?? 0) >= 2, id, { timeout: 120_000, polling: 500 }).catch(() => {});
await F("flyKeys", id, []);
const farAway = await F("farState", id);
await page.evaluate(() => { const b = [...document.querySelectorAll("[data-model-fly-back]")].find((e) => e.offsetParent); b?.click(); });
await page.waitForTimeout(1500);
const nearAgain = await F("farState", id);
check("8b. Far away creatures are not drawn (they go on living); back near, drawn again", farAway.hidden.length >= 2 && nearAgain.hidden.length === 0, `far ${JSON.stringify(farAway)} near ${JSON.stringify(nearAgain)}`);

/* Play in the sandbox: walk in this world, Play's old block world not loaded. */
await page.locator("[data-model-game]:visible").first().click();
await page.waitForTimeout(3000);
const fs4 = await F("flyState", id);
const st4 = await F("sandboxState", id);
const old = await page.locator("[data-playtest-close]").count();
check("9. Play walks in THIS sandbox (same creatures), the old saved world not loaded", fs4?.on && fs4.mode === "walk" && st4.guests.length === st0.guests.length && old === 0, `mode ${fs4?.mode} ground ${fs4?.onGround} guests ${st4.guests.length} old ${old}`);
if (SHOTS) await shot(`${SHOTS}/3-walking-in-sandbox.png`);
await F("land", id);
check("10. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
