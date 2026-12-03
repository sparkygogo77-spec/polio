#!/usr/bin/env node
/**
 * 🎬 ANIMPLAY in a real Builder with the real Helper: J's scene, the spider crab's reef sandbox with the croc, Play.
 *   - Play is seen through 70° (it kept the orbit camera's 40°); the slider changes it and it is kept;
 *   - your arm comes up from the lower right, in the same place on screen at any field of view;
 *   - rings asked for in the sandbox are not drawn across the view while you play, until asked;
 *   - Esc: cursor mode, the view holds still while the mouse moves; a press on the view looks again; the view says which;
 *   - no label over a creature shows a file name;
 *   - F goes back to free cam.
 * A small picture of the play view goes to $SHOTS.
 *
 *   node --import ../shared/pw-args.mjs tests/animplay-live.mjs http://localhost:3365
 */
import { chromium } from "playwright-core";
import sharp from "sharp";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3365").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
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
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.play.fov.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CRAB = take("crab5_reef", "creatures/spidercrab/takes_r5/crab5_reef.glb");
const CROC = take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const finish = async () => { clearTimeout(watchdog); await browser.close(); process.exit(done()); };
const ok = await page.evaluate(() => ["playState", "playFov", "playRings"].every((k) => typeof window.__floatModels[k] === "function"));
check("1. The sandbox knows Play (hook)", ok);
if (!ok) await finish();

const id = await F("sandbox", [CRAB, CROC]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The crab's reef sandbox opens with the croc", !!st0);
if (!st0) await finish();
await page.waitForTimeout(2500);
/* Rings asked for in the sandbox, and a fight, so the thoughts name each other. */
await F("fightSet", id, { rings: ["all", true] });
await F("matchup", id, ["main"], [st0.guests[0].id]);
await page.waitForTimeout(1500);
const before = await F("playState", id);
check("3. Before Play the rings asked for are drawn", !!before && !before.playing && before.ringsAsked >= 2 && before.ringsShown > 0, JSON.stringify(before));

await page.locator("[data-model-game]:visible").first().click();
await page.waitForFunction((i) => { const s = window.__floatModels.playState(i); return s?.playing && Math.abs(s.fov - 70) < 0.5; }, id, { timeout: 20_000 }).catch(() => {});
await page.waitForTimeout(800);
const p1 = await F("playState", id);
check("4. Play is seen through 70°, the game's own (it was the orbit camera's 40°)", !!p1?.playing && Math.abs(p1.fov - 70) < 0.5, `fov ${p1?.fov}`);
const low = (h) => !!h && h.fist[0] > 0.15 && h.fist[0] < 1 && h.fist[1] < -0.1 && h.fist[1] > -1 && h.root[1] < -1;
check("5. Your arm is there: its fist in the lower right of the view, the arm coming up from under the bottom edge", !!p1?.arm && low(p1.hand), JSON.stringify(p1?.hand));
check("6. The rings asked for are not drawn across the view while you play", p1?.ringsAsked >= 2 && p1?.ringsShown === 0, `asked ${p1?.ringsAsked}, shown ${p1?.ringsShown}`);
if (SHOTS) { const buf = await page.screenshot({ timeout: 90_000, animations: "disabled", caret: "initial" }).catch(() => null); if (buf) await sharp(buf).resize(400).png().toFile(`${SHOTS}/play-70.png`); }

await page.locator("[data-model-play-rings]:visible").first().click();
await page.waitForTimeout(600);
const p2 = await F("playState", id);
check("7. Rings, pressed, shows them while you play", !!p2?.rings && p2.ringsShown > 0, `shown ${p2?.ringsShown}`);
await page.locator("[data-model-play-rings]:visible").first().click();

/* The slider. */
const slider = page.locator("[data-model-play-fov] input:visible").first();
await slider.fill("100");
await page.waitForTimeout(600);
const p3 = await F("playState", id);
const kept = await page.evaluate(() => localStorage.getItem("polio.play.fov.v1"));
const same = !!p3?.hand && !!p1?.hand && Math.hypot(p3.hand.fist[0] - p1.hand.fist[0], p3.hand.fist[1] - p1.hand.fist[1]) < 0.02;
check("8. The slider sets the field of view and it is kept; the hand stays where it was on screen", Math.abs((p3?.fov ?? 0) - 100) < 0.5 && kept === "100" && same, `fov ${p3?.fov}, kept ${kept}, fist ${JSON.stringify(p3?.hand?.fist)} was ${JSON.stringify(p1?.hand?.fist)}`);
await slider.fill("70");

/* Mouse look, then Esc: cursor mode. */
const box = await page.evaluate((i) => { const c = window.__floatModels; void c; const el = document.querySelector("[data-model-play-mode]")?.parentElement?.querySelector("canvas"); const r = el?.getBoundingClientRect(); return r ? { x: r.left + r.width * 0.35, y: r.top + r.height * 0.45 } : null; }, id);
const mode = () => page.evaluate(() => { const d = document.querySelector("[data-model-play-mode]"); const c = d?.parentElement?.querySelector("canvas")?.getBoundingClientRect(), r = d?.getBoundingClientRect(); return d ? { look: d.getAttribute("data-model-play-mode"), text: d.textContent, inView: !!c && !!r && r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom } : null; });
check("9. The view says which mode you are in", !!box && !!(await mode())?.inView, JSON.stringify(await mode()));
if (box) {
  await page.mouse.click(box.x, box.y);
  await page.waitForTimeout(500);
  const m1 = await mode();
  const a = await F("pose", id);
  await page.mouse.move(box.x + 90, box.y + 20, { steps: 4 });
  await page.waitForTimeout(400);
  const b = await F("pose", id);
  const turned = Math.hypot(a.d[0] - b.d[0], a.d[1] - b.d[1], a.d[2] - b.d[2]);
  if (m1?.look === "mouse") check("10. A press on the view takes the mouse: moving it turns the view", turned > 0.01 && /Mouse look/.test(m1.text), `turned ${turned.toFixed(3)}`);
  else console.log(`  (10 skipped: this browser gave no mouse lock; mode "${m1?.look}")`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const m2 = await mode();
  const c = await F("pose", id);
  await page.mouse.move(box.x - 120, box.y + 60, { steps: 5 });
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(100);
  const still = await F("playState", id);
  check("11. Esc: cursor free, said on the view, the sandbox still open and still in Play", m2?.look === "cursor" && /Cursor free/.test(m2.text) && !!still?.playing, JSON.stringify(m2));
  /* The press above was on the view: it takes the mouse back. Free it again and move with no press. */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  if ((await mode())?.look !== "cursor") { await page.keyboard.press("Escape"); await page.waitForTimeout(300); }
  const d = await F("pose", id);
  await page.mouse.move(box.x + 200, box.y - 80, { steps: 6 });
  await page.waitForTimeout(400);
  const e = await F("pose", id);
  const drift = Math.hypot(d.d[0] - e.d[0], d.d[1] - e.d[1], d.d[2] - e.d[2]);
  void c;
  check("12. In cursor mode the view holds still while the mouse moves", (await mode())?.look === "cursor" && drift < 1e-6, `drift ${drift}`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const m3 = await mode();
  check("13. Esc again looks with the mouse again (or a drag where the browser gives no lock)", m3?.look === "mouse" || m3?.look === "drag", JSON.stringify(m3));
}

const tags = await page.evaluate(() => [...document.querySelectorAll("[data-thought]")].map((d) => d.textContent ?? ""));
check("14. No label over a creature shows a file name", tags.length >= 2 && tags.every((t) => !/-glb|_r\d+_t\d+|creatures-/.test(t)), JSON.stringify(tags));

await page.keyboard.press("KeyF");
await page.waitForTimeout(600);
const end = await F("playState", id);
check("15. F goes back to free cam: Play off, the arm gone, the rings back", !!end && !end.flying && !end.arm && end.ringsShown > 0 && (await mode()) === null, JSON.stringify(end));
check("16. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await finish();
