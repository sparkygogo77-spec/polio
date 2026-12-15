#!/usr/bin/env node
/**
 * 🌍 ONEWORLD phase 1 in a real Builder with the real Helper: a mammoth's sandbox with the orb weaver and the stilt crab.
 *   - Held opens in THIS sandbox's world (first person, the one player walking on it), not Play's old world; the
 *     creatures are there and keep living;
 *   - the player stands on the world's ground (eyes 1.62 over it); Space twice flies, twice again walks;
 *   - Held again lands; from Held, Old world opens the old Held (the lab's panel) until J retires it.
 * Run with the graphics-card args (FABLEVIEW): CHROMIUM_ARGS="--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist".
 *
 *   node --import ../shared/pw-args.mjs tests/oneworld-live.mjs http://localhost:3377
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3377").replace(/\/$/, "");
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
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 }); /* Home opens on every Builder load: leave it once it is there */
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const CRAB = take("crab3r2_stilt", "creatures/spidercrab/takes_r3/crab3r2_stilt.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const id = await F("sandbox", [MAMMOTH, ORB, CRAB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The mammoth's sandbox opens with the spider and the crab", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
await page.waitForTimeout(2500);

/* Held: first person in this world. */
const held = page.locator("[data-model-follow=held]:visible").first();
await held.click();
await page.waitForTimeout(1500);
const fs1 = await F("flyState", id);
const old1 = await page.locator("[data-playtest-close], [data-playtest-lab]").count();
const mark1 = await held.getAttribute("data-model-held");
if (SHOTS) await shot(`${SHOTS}/1-held-in-sandbox.png`);
check("2. Held opens in THIS sandbox's world (the one player walking), not Play's old world", !!fs1?.on && fs1.mode === "walk" && fs1.hand === true && old1 === 0 && mark1 === "sandbox", `on ${fs1?.on} mode ${fs1?.mode} hand ${fs1?.hand} old ${old1} mark ${mark1}`);

/* The creatures are there and go on living. */
const at0 = (await F("sandboxState", id)).guests.map((g) => g.at);
await F("flyKeys", id, ["KeyW"]);
await page.waitForTimeout(5000);
await F("flyKeys", id, []);
await page.waitForTimeout(1200);
const st1 = await F("sandboxState", id);
const at1 = st1.guests.map((g) => g.at);
const crept = Math.max(...at0.map((a, i) => (a && at1[i] ? dist(a, at1[i]) : 0)));
check("3. In Held the creatures are there and keep living", st1.guests.length === st0.guests.length && crept > 0.2, `guests ${st1.guests.length}, furthest moved ${crept.toFixed(2)}`);
const fs2 = await F("flyState", id);
const ground = fs2.ground;
check("4. Held walks: it moved and stands on the ground (eyes 1.62 over the world's ground)", fs2.moved > 1 && fs2.onGround && ground !== null && (fs2.swimming || Math.abs(fs2.pos[1] - (ground + 1.62)) < 0.02), `moved ${fs2.moved}, y ${fs2.pos[1]}, ground ${ground}, swim ${fs2.swimming}`);

/* Space twice flies, twice again walks (the one player's double-Space). */
const box = await page.locator("canvas:visible").first().boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
const tap = () => page.evaluate(() => { window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " " })); window.dispatchEvent(new KeyboardEvent("keyup", { code: "Space", key: " " })); });
await tap(); await tap();
const m1 = (await F("flyState", id)).mode;
await page.waitForTimeout(500);
await tap(); await tap();
const m2 = (await F("flyState", id)).mode;
check("5. Space twice flies, twice again walks", m1 === "fly" && m2 === "walk", `${m1} then ${m2}`);

/* Held again lands; Old world (from Held) opens the old Held. */
await held.click();
await page.waitForTimeout(500);
const fs3 = await F("flyState", id);
check("6. Held again lands (the orbit view back)", !!fs3 && !fs3.on);
await held.click();
await page.waitForTimeout(800);
/* 🪟 SANDFACE2: Old world is retired (J, 13 Dec: "remove this"); its key is gone from Held. */
check("7. Old world is gone: no key opens Play's own block world", (await page.locator("[data-model-old-world]").count()) === 0);
check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
