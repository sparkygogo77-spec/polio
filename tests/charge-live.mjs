// 🏮 CHARGE live: Play in a sandbox, charge the lantern, the pane, the over-shoulder view.
//   node --import ../shared/pw-args.mjs tests/charge-live.mjs http://localhost:3420
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3420").replace(/\/$/, "");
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
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const key = (code, type = "keydown") => page.evaluate(([c, t]) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c })), [code, type]);
const tapKey = async (code) => { await key(code); await key(code, "keyup"); };
/* Two quick taps in one go (a slow page would stretch two calls past the double-tap window); `hold` keeps the second down. */
const twice = (code, hold = false) => page.evaluate(([c, h]) => { const k = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c })); k("keydown"); k("keyup"); k("keydown"); if (!h) k("keyup"); }, [code, hold]);
const until = async (fn, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(300); } return v; };

/* This laptop has no creature files: the helper answers for the mammoth and spider get a repo model in their place. */
const id = await F("sandbox", [MAMMOTH, ORB]);
await page.waitForTimeout(1000);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return !!(s && s.mainAt); }, id, { timeout: 300_000, polling: 1000 });
await page.waitForTimeout(2000);
const C = () => F("charge", id);
await page.locator("[data-model-game]:visible").first().click();
const c0 = await until(async () => { const c = await C(); return c?.on ? c : null; }, 90000);
const pane = page.locator("[data-charge-pane]:visible").first();
if ((await pane.locator("[data-charge-fold]").getAttribute("aria-expanded")) === "false") await pane.locator("[data-charge-fold]").click(); /* 🎡 WHEELBACK: shut until pressed */
check("1. Play shows the slim charge pane with its sliders", !!c0 && (await pane.count()) === 1 && (await pane.locator("input[type=range]").count()) >= 15, JSON.stringify(c0));
if (!c0) { await browser.close(); process.exit(1); }
const box = await pane.boundingBox();
check("2. The pane is slim and at the side", !!box && box.width <= 230, JSON.stringify(box));
await until(async () => (await C())?.item?.has, 30000);
/* 🏊 SAMEFEEL3: Play starts with the lantern summoned (floating, as J plays the game); Shift + R puts it in the off hand,
   where these checks (the Play hand returning, the two-button charge) are about. tests/samefeel3-live.mjs does the float. */
if ((await C()).lantern === "float") {
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR", key: "R", shiftKey: true })));
  await until(async () => (await C()).lantern === "hand", 30000);
}
const rest = await C();
check("3. Right button takes the charge", (await F("chargeButton", id, true)) === true);
const mid = await until(async () => { const c = await C(); return c.glow > rest.rest * 2 ? c : null; }, 30000);
check("4. Held: glow and light rise, the lantern is on screen in the hand", !!mid && mid.light > rest.light && mid.shown && mid.item?.shown && mid.item.x > 0 && mid.item.x < 1 && mid.item.y > 0 && mid.item.y < 1, JSON.stringify({ rest: rest.light, mid }));
await F("chargeButton", id, false);
const back = await until(async () => { const c = await C(); return c.mode === "idle" ? c : null; }, 40000);
check("5. Let go: it falls back to rest and your Play hand returns", !!back && !back.shown && back.light < mid.light, JSON.stringify(back));
const set = async (key, v) => { await pane.locator(`[data-charge="${key}"]`).fill(String(v)); await page.waitForTimeout(1200); return C(); };
const wide = await set("reach", 28);
check("6. Reach and glow sliders act at once", wide.reach === 28 && wide.light > back.light, `${back.light} -> ${wide.light}`);
const cv = await page.locator("[data-charge-pane]").first().evaluate((e) => { const c = e.parentElement.querySelector("canvas").getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; });
await page.mouse.move(cv.x, cv.y);
/* 🏊 SAMEFEEL2 (J: "it is NOT how we have it ingame"): the game charges a lantern in hand on left + right held together
   (playtest/controls.ts); right alone does not. */
await page.mouse.down({ button: "right" });
await page.waitForTimeout(1500);
const rightOnly = await C();
await page.mouse.down({ button: "left" });
const byMouse = await until(async () => { const c = await C(); return c.mode === "press" ? c : null; }, 15000);
await page.mouse.up({ button: "left" });
await page.mouse.up({ button: "right" });
const let2 = await until(async () => { const c = await C(); return c.mode !== "press" ? c : null; }, 15000);
check("6b. Right alone does not charge; left + right held charges (the game's control) and letting go releases", rightOnly.mode !== "press" && !!byMouse && !!let2, `right only ${rightOnly.mode}, both ${byMouse?.mode} -> ${let2?.mode}`);
await pane.locator('[data-charge-view="shoulder"]').click();
await page.waitForTimeout(2500);
const a = await C();
await page.waitForTimeout(1500);
const b = await C();
const away = Math.hypot(a.camera[0] - a.player[0], a.camera[2] - a.player[2]);
check("7. Over the shoulder: camera off the player, holding still, lantern on screen", a.view === "shoulder" && a.shown && away > 2 && Math.hypot(a.camera[0] - b.camera[0], a.camera[2] - b.camera[2]) < 0.1 && b.item?.shown && b.item.x > 0 && b.item.x < 1, `away ${away.toFixed(2)} ${JSON.stringify(b)}`);
await pane.locator('[data-charge="model"]').selectOption("dark_lantern_g3");
const g3 = await until(async () => { const c = await C(); return c.model === "dark_lantern_g3" && c.item?.has ? c : null; }, 30000);
check("8. The model picker swaps the lantern", !!g3);
await pane.locator("[data-charge-game]").click();
await page.waitForTimeout(800);
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.charge")));
check("9. Game values resets sliders, keeps model and view, saved", saved?.reach === 14 && saved.model === "dark_lantern_g3" && saved.view === "shoulder", JSON.stringify(saved));
if (SHOTS) await shot(`${SHOTS}/shoulder.png`);
check("10. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
