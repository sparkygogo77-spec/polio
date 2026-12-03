#!/usr/bin/env node
/**
 * ✋ PLAYHAND in a real Builder with the real Helper: a mammoth's sandbox with the orb weaver, then Play.
 *   - the hotbar's ten slots show; the lantern under test is in your hand; key 1 moves to the next item;
 *   - walking bobs the hand; turning sways it and swings the lantern; double-tap W sprints and widens the view;
 *     Space twice flies and double-tap W flies fast (wider still);
 *   - holding the left button on the block looked at cracks it and breaks it (a drop pops out and comes to you);
 *     with a block in hand the right button places one;
 *   - a swing in reach of the spider hits it;
 *   - key 2 is Mark up: the sandbox holds still and the Builder's Mark up opens over it;
 *   - no page errors.
 * Run with the graphics-card args: CHROMIUM_ARGS="--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist".
 *
 *   node --import ../shared/pw-args.mjs tests/playhand-live.mjs http://localhost:3387
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3387").replace(/\/$/, "");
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
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const key = (code, type = "keydown") => page.evaluate(([c, t]) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c })), [code, type]);
const tapKey = async (code) => { await key(code); await key(code, "keyup"); };
/* Two quick taps in one go (a slow page would stretch two calls past the double-tap window); `hold` keeps the second down. */
const twice = (code, hold = false) => page.evaluate(([c, h]) => { const k = (t) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: c })); k("keydown"); k("keyup"); k("keydown"); if (!h) k("keyup"); }, [code, hold]);
const until = async (fn, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(300); } return v; };

const id = await F("sandbox", [MAMMOTH, ORB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("1. The mammoth's sandbox opens with the spider", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
await page.waitForTimeout(2000);

/* Play. */
await page.locator("[data-model-game]:visible").first().click();
const h0 = await until(() => F("playHand", id));
const slots = await page.locator("[data-play-hotbar] [data-play-slot]").count();
const lit = await until(async () => (await F("playHand", id))?.lanternLoaded, 30000);
check("2. Play shows the hotbar's ten slots (1..0) and the lantern under test in your hand", slots === 10 && h0?.item === "dark_lantern" && !!lit && (await F("playState", id))?.arm === true, `slots ${slots} item ${h0?.item} lantern loaded ${lit}`);
if (SHOTS) await shot(`${SHOTS}/1-play-hand.png`);
await page.waitForTimeout(1500);
const la = (await F("playHand", id))?.lanternAt;
const hand = (await F("playState", id))?.hand;
const barInfo = await page.evaluate(() => { const b = document.querySelector("[data-play-hotbar] [data-play-slot='5']"); if (!b) return { seen: false, why: "none" }; const r = b.getBoundingClientRect(), h = b.closest("[data-play-hotbar]").parentElement.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { seen: !!top?.closest("[data-play-hotbar]"), why: `slot ${Math.round(r.left)},${Math.round(r.top)} host ${Math.round(h.top)}..${Math.round(h.bottom)} win ${innerHeight} over ${top?.tagName}.${String(top?.className).slice(0, 40)}` }; });
const barSeen = barInfo.seen;
if (SHOTS) await shot(`${SHOTS}/1b-lantern.png`);
check("2b. On screen: the lantern lower left, the arm lower right, the hotbar not covered", !!la && la.x[1] < 0 && la.x[0] > -1 && la.y[0] < 0 && la.y[0] > -1.05 && !!hand && hand.fist[0] > 0.2 && hand.fist[1] < 0 && barSeen, `lantern ${JSON.stringify(la)} fist ${hand?.fist} bar ${JSON.stringify(barInfo)}`);

/* Walk: the hand bobs. */
await F("flyKeys", id, ["KeyW"]);
const bobbed = await until(async () => { const h = await F("playHand", id); return h && h.walk > 0.5 && h.bob > 0.02 ? h : null; }, 15000);
await F("flyKeys", id, []);
check("3. Walking bobs the hand (the game's bob, with the walked distance)", !!bobbed, `walk ${bobbed?.walk} bob ${bobbed?.bob}`);

/* Turn: sway and the lantern swings. */
let swayMax = 0, lanternMax = 0;
for (let i = 0; i < 8; i++) { await F("playTurn", id, 120, 0); await page.waitForTimeout(150); const h = await F("playHand", id); swayMax = Math.max(swayMax, Math.abs(h.sway[1])); lanternMax = Math.max(lanternMax, Math.abs(h.lantern[1])); }
check("4. Turning sways the hand and swings the lantern on its handle", swayMax > 0.001 && lanternMax > 0.01, `sway ${swayMax} lantern ${lanternMax}`);

/* Sprint: double-tap W. */
const fov0 = (await F("playHand", id)).fov;
await twice("KeyW", true);
const ran = await until(async () => { const h = await F("playHand", id); return h?.sprinting && h.fov > fov0 * 1.1 ? h : null; }, 15000);
await key("KeyW", "keyup");
const after = await until(async () => { const h = await F("playHand", id); return h && !h.sprinting && h.fov < fov0 * 1.02 ? h : null; }, 15000);
check("5. Double-tap W sprints and the view widens (eased); letting go ends it", !!ran && !!after, `fov ${fov0} → ${ran?.fov} → ${after?.fov}`);

/* Fly fast: Space twice, then double-tap W. */
await twice("Space");
await until(async () => (await F("flyState", id))?.mode === "fly", 5000);
const pos0 = (await F("flyState", id)).pos;
await twice("KeyW", true);
const fast = await until(async () => { const h = await F("playHand", id); return h?.fastFly && h.fov > fov0 * 1.2 ? h : null; }, 15000);
await page.waitForTimeout(1500);
await key("KeyW", "keyup");
const pos1 = (await F("flyState", id)).pos;
check("6. Space twice flies; double-tap W flies fast, the view wider still", !!fast && Math.hypot(pos1[0] - pos0[0], pos1[2] - pos0[2]) > 5, `fov ${fast?.fov} moved ${Math.hypot(pos1[0] - pos0[0], pos1[2] - pos0[2]).toFixed(1)}`);
await twice("Space");
await until(async () => { const s = await F("flyState", id); return s?.mode === "walk" && s.onGround; }, 15000);

/* Break: look down at the ground ahead and hold the left button. */
await F("playLook", id, 0, -1.0);
const aimed = await until(async () => (await F("playHand", id))?.aim, 8000);
await F("playAttack", id, true);
const cracking = await until(async () => { const h = await F("playHand", id); return h?.breaking && h.breaking.t > 0 ? h : null; }, 8000);
if (SHOTS && cracking) await shot(`${SHOTS}/2-cracking.png`);
const broke = await until(async () => { const h = await F("playHand", id); return h?.broken > 0 ? h : null; }, 40000);
await F("playAttack", id, false);
check("7. Holding the left button on the block looked at cracks it, then breaks it", !!aimed && !!cracking && !!broke && broke.swings > 1, `aim ${JSON.stringify(aimed?.aim ?? aimed)} cracking ${cracking?.breaking?.t} broken ${broke?.broken} swings ${broke?.swings}`);
let picked = await until(async () => (await F("playHand", id))?.picked > 0, 6000);
/* A plant on top breaks at once and drops nothing: dig the block under it. */
for (let i = 0; i < 3 && !picked; i++) {
  await F("playAttack", id, true);
  await until(async () => (await F("playHand", id))?.broken > (broke?.broken ?? 0) + i, 40000);
  await F("playAttack", id, false);
  picked = await until(async () => (await F("playHand", id))?.picked > 0, 8000);
}
check("8. The broken block drops and comes to you", !!picked);

/* Key 1 to a block, place it. */
let item = (await F("playHand", id)).item, n = 0;
while (!(await F("playHand", id)).placeable && n++ < 8) await tapKey("Digit1");
item = (await F("playHand", id)).item;
await F("playLook", id, 0, -0.9);
await page.waitForTimeout(800);
const placed = await F("playUse", id);
const h2 = await until(async () => { const h = await F("playHand", id); return h?.placed > 0 ? h : null; }, 5000);
if (SHOTS) await shot(`${SHOTS}/3-placed.png`);
check("9. Key 1 moves to the next item (a block); the right button places it", item !== "dark_lantern" && placed && !!h2, `item ${item} placed ${h2?.placed}`);

/* Hit the spider. */
const g = (await F("sandboxState", id)).guests[0];
const hp0 = g.status?.hp;
const fs = await F("flyState", id);
const dx = g.at[0] - fs.pos[0], dz = g.at[2] - fs.pos[2], dd = Math.hypot(dx, dz) || 1;
const stand = [g.at[0] - (dx / dd) * 1.6, g.at[2] - (dz / dd) * 1.6];
let hit = null;
for (let i = 0; i < 6 && !hit; i++) {
  const gg = (await F("sandboxState", id)).guests[0];
  const yaw = Math.atan2(-(gg.at[0] - stand[0]), -(gg.at[2] - stand[1]));
  await F("playPlace", id, stand[0], (gg.at[1] ?? fs.pos[1] - 1.62) + 1.62, stand[1], yaw, -0.35);
  await page.waitForTimeout(500);
  await F("playAttack", id, true); await page.waitForTimeout(300); await F("playAttack", id, false);
  hit = await until(async () => { const h = await F("playHand", id); return h?.hits > 0 ? h : null; }, 2000);
}
const hp1 = (await F("sandboxState", id)).guests[0].status?.hp;
check("10. A swing in reach of the spider hits it", !!hit, `hits ${hit?.hits} hp ${hp0} → ${hp1} spider at ${g.at}`);

/* Key 2: Mark up. */
await tapKey("Digit2");
const marking = await until(async () => page.evaluate(() => !!document.querySelector("[data-markup-layer]")), 8000);
if (SHOTS) await shot(`${SHOTS}/4-markup.png`);
check("11. Key 2 is Mark up: the Builder's Mark up opens over the held sandbox", !!marking);

check("12. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
