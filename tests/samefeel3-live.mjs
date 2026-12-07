// 🏊 SAMEFEEL3 live: in a sandbox's Play, with real mouse buttons and keys (brief item 3: SAMEFEEL2's charge-live was
// never run): swim in the sea, the floating lantern (summoned: right alone charges it, it rises still floating, the ring
// knocks it swinging), Shift + R puts it back in the off hand, where left + right charge it and right alone does not.
//   node --import ../shared/pw-args.mjs tests/samefeel3-live.mjs http://localhost:3647
//   node --import ../shared/pw-args.mjs tests/samefeel3-live.mjs https://polio-two.vercel.app   (the deployed site)
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3647").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1200 s"); void browser.close(); process.exit(1); }, 1_200_000);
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
console.log("version:", (await page.textContent("body")).slice(0, 160));
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); localStorage.removeItem("polio.charge"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const until = async (fn, ms = 30000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(300); } return v; };
const id = await F("sandbox", [take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb")]);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return !!(s && s.mainAt); }, id, { timeout: 300_000, polling: 1000 });
await page.waitForTimeout(2000);
/* A busy page never finishes Playwright's scroll-into-view: press the button through the page. */
await page.locator("[data-model-game]:visible").first().evaluate((b) => b.click());
const C = () => F("charge", id);
const c0 = await until(async () => { const c = await C(); return c?.on && c.item?.has ? c : null; }, 120000);
if (!c0) { check("0. Play holds the lantern", false); await browser.close(); process.exit(done()); }
const cv = await page.locator("[data-charge-pane]").first().evaluate((e) => { const c = e.parentElement.querySelector("canvas").getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; });
await page.mouse.move(cv.x, cv.y);
const shiftR = async () => { await page.keyboard.down("Shift"); await page.keyboard.press("KeyR"); await page.keyboard.up("Shift"); };

/* 1. Swim: find the sea (the lowest ground of a few spots), put the player on the water and let it go. */
{
  let best = null;
  for (const x of [-120, -60, 0, 60, 120]) for (const z of [-120, 0, 120]) {
    await F("playPlace", id, x, 40, z, 0, 0);
    await page.waitForTimeout(250);
    const s = await F("flyState", id);
    if (s?.ground != null && (!best || s.ground < best.g)) best = { x, z, g: s.ground };
  }
  let swim = null;
  if (best && best.g < -1.5) {
    await F("playPlace", id, best.x, 0.6, best.z, 0, 0);
    swim = await until(async () => { const s = await F("flyState", id); return s?.swimming && s.pos[1] < 0 ? s : null; }, 60000);
  }
  check(`1. Swim: dropped on the sea (bed ${best?.g}), it swims and the eyes go under the water`, !!swim, JSON.stringify({ best, swim: swim && { pos: swim.pos, swimming: swim.swimming } }));
  await F("playPlace", id, c0.player[0], c0.player[1] + 1.7, c0.player[2], 0, 0);
  await page.waitForTimeout(1500);
}

/* 2-4. The floating lantern (this branch; the deployed site before the merge holds it in hand). */
const s0 = await C();
const floats = s0.lantern === "float";
check("2. Play starts with the lantern summoned, floating, no arm holding it, at the game's rest spot", floats && !!s0.float?.visible && !s0.float.leftArm && s0.shown && Math.abs(s0.float.p[2] + 1.1) < 0.1 && Math.abs(s0.float.p[0] + 0.48) < 0.1, JSON.stringify(s0.float ?? s0.lantern));
if (floats) {
  await page.mouse.down({ button: "right" });
  const up = await until(async () => { const c = await C(); return c.mode === "press" && c.float?.p[2] < -1.25 ? c : null; }, 90000);
  check("3. Right alone charges it: it rises in front of you, still floating, never in a hand", !!up && !up.float.leftArm && up.float.visible && up.lantern === "float" && up.item?.shown, JSON.stringify(up?.float));
  const knock = await until(async () => { const c = await C(); return Math.abs(c.float?.swing ?? 0) > 3 ? c : null; }, 120000);
  check("4. The ring touches the port: the lantern is knocked swinging on its handle", !!knock, JSON.stringify(knock?.float));
  await page.mouse.up({ button: "right" });
  const rest = await until(async () => { const c = await C(); return c.mode === "idle" ? c : null; }, 60000);
  check("5. Let go: it eases back and stays floating (no swap to a hand)", !!rest && rest.lantern === "float" && rest.shown && !rest.float.leftArm, JSON.stringify(rest?.float));
  await shiftR();
  const inHand = await until(async () => { const c = await C(); return c.lantern === "hand" ? c : null; }, 30000);
  check("6. Shift + R dismisses it: back in the off hand, your Play hand shows", !!inHand && !inHand.shown, JSON.stringify(inHand && { lantern: inHand.lantern, shown: inHand.shown }));
}

/* 7. In hand, the game's two-button charge (SAMEFEEL2 6b, never run before). */
await page.mouse.down({ button: "right" });
await page.waitForTimeout(1500);
const rightOnly = await C();
await page.mouse.down({ button: "left" });
const both = await until(async () => { const c = await C(); return c.mode === "press" ? c : null; }, 20000);
await page.mouse.up({ button: "left" });
await page.mouse.up({ button: "right" });
const let2 = await until(async () => { const c = await C(); return c.mode !== "press" ? c : null; }, 20000);
check("7. Lantern in hand: right alone does not charge, left + right held does, letting go releases", rightOnly.mode !== "press" && !!both && !!let2, `right only ${rightOnly.mode}, both ${both?.mode} -> ${let2?.mode}`);
if (floats) {
  await until(async () => (await C()).mode === "idle", 40000);
  await shiftR();
  const back = await until(async () => { const c = await C(); return c.lantern === "float" && c.appear >= 1 ? c : null; }, 30000);
  check("8. Shift + R summons it again: floats in from further off, whole", !!back && back.float.visible && back.float.size > 0.99, JSON.stringify(back?.float));
}
check("9. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
