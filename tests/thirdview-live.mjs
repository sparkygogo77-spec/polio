// 🎥 THIRDVIEW live: Play in a sandbox, F5 to over the right shoulder, the Side slider moves it, a clip plays there,
// and with a block in hand you still stand there.
//   node --import ../shared/pw-args.mjs tests/thirdview-live.mjs http://localhost:3692
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3692").replace(/\/$/, "");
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
    if (route.request().url().includes(".glb")) return await route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: readFileSync(new URL("../public/models/dark_lantern.glb", import.meta.url)) });
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.charge"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const tap = (code) => page.evaluate((c) => { for (const t of ["keydown", "keyup"]) window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c, cancelable: true })); }, code);
const until = async (fn, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(300); } return v; };

const id = await F("sandbox", [MAMMOTH]);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return !!(s && s.mainAt); }, id, { timeout: 300_000, polling: 1000 });
await page.waitForTimeout(1500);
const C = () => F("charge", id);
/* Play's button, or (when the bar hides it) the stage's own walk, the same Play. */
const game = page.locator("[data-model-game]:visible").first();
const btnCount = await page.locator("[data-model-game]").count();
if (await game.isVisible().catch(() => false)) await game.evaluate((e) => e.click());
else {
  console.log(`Play button not visible (${btnCount} in page): entering Play through the stage`);
  if (SHOTS) await shot(`${SHOTS}/no-play-button.png`);
  await F("fly", id, "walk");
}
const c0 = await until(async () => { const c = await C(); return c?.on ? c : null; }, 90000);
if (!c0) { check("0. Play starts with the lantern", false); await browser.close(); process.exit(1); }
const pane = page.locator("[data-charge-pane]:visible").first();
if ((await pane.locator("[data-charge-fold]").getAttribute("aria-expanded")) === "false") await pane.locator("[data-charge-fold]").click(); /* 🎡 WHEELBACK: shut until pressed */

/* Job 1: F5 puts the camera over the right shoulder: right of and behind the body, never centred. */
await tap("F5");
const a = await until(async () => { const c = await C(); return c.third?.on ? c : null; }, 15000);
check("1. F5: over the right shoulder, camera right of and behind the body (never centred)", !!a && a.view === "shoulder" && a.third.at[0] > 0.3 && a.third.at[2] > 1 && Math.abs(a.third.at[0] - a.third.side) < 0.05, JSON.stringify(a?.third));
if (SHOTS && a) await shot(`${SHOTS}/shoulder.png`);

/* Job 2: the Side slider moves it; F5 again is first person. */
await pane.locator('[data-charge="side"]').fill("1.8");
const b = await until(async () => { const c = await C(); return Math.abs(c.third.at[0] - 1.8) < 0.05 ? c : null; }, 15000);
await pane.locator('[data-charge="dist"]').fill("4");
const d = await until(async () => { const c = await C(); return Math.abs(c.third.at[2] - 4) < 0.05 ? c : null; }, 15000);
check("2a. Side and Distance sliders move the camera (offset adjustable)", !!b && !!d, JSON.stringify({ side: b?.third, dist: d?.third }));
await tap("F5");
const fp = await until(async () => { const c = await C(); return c.view === "fp" && !c.third.on ? c : null; }, 15000);
check("2b. F5 again: first person, the camera back on the eye", !!fp && Math.hypot(fp.third.at[0], fp.third.at[2]) < 0.2, JSON.stringify(fp?.third));
check("2c. F5 does not reload the page", await page.evaluate(() => !!window.__floatModels?.view));

/* Job 3: a clip plays over the shoulder and the body's pose moves with it. */
await tap("F5");
await until(async () => (await C()).third?.on, 15000);
const rest = await C();
await pane.locator("[data-charge-play]").evaluate((e) => e.click());
const moving = await until(async () => { const c = await C(); return c.mode === "play" && c.progress > 0.2 ? c : null; }, 30000);
const moved = !!moving && moving.third.shoulder.some((v, i) => Math.abs(v - rest.third.shoulder[i]) > 1);
check("3. A clip plays over the shoulder: the take runs and the shoulder's pose changes", moved && moving.third.on, JSON.stringify({ rest: rest.third.shoulder, now: moving?.third.shoulder, progress: moving?.progress, glow: [rest.glow, moving?.glow] }));
if (SHOTS) await shot(`${SHOTS}/clip.png`);
await pane.locator("[data-charge-play]").evaluate((e) => e.click());

/* Not only the lantern: with a block in hand you are still seen over the shoulder. */
for (let i = 0; i < 6; i++) { const c = await C(); if (c.third?.bare) break; await tap("Digit1"); await page.waitForTimeout(700); }
const bare = await until(async () => { const c = await C(); return c.third?.bare && c.third.on ? c : null; }, 15000);
check("4. With a block in hand the body still shows over the shoulder", !!bare && bare.third.at[0] > 0.3 && bare.third.at[2] > 1, JSON.stringify(bare?.third));
if (SHOTS) await shot(`${SHOTS}/block.png`);
check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
