#!/usr/bin/env node
/**
 * 👀 LOOKCURSOR (J, 3 Dec 2026: "the models seem to look at me ? instead make them look at the cursor unless i give
 * them a destination then let them look where they want randomly and dont consider my camera at all").
 * A real Builder with the real Helper: a mammoth's sandbox with the orb weaver and the stilt crab.
 *   - the pointer over the view: every creature not in a fight looks at the ground spot under it, never the camera;
 *   - the heads turn with it (pointer at the left of the view, then the right: a head turns);
 *   - a creature you send somewhere looks where it wants (its own looks) while the others keep the pointer;
 *   - the pointer off the view: they all look where they want.
 * Red on base: no gaze hook (the selected creature looked at the camera).
 * Run with the graphics-card args (FABLEVIEW): CHROMIUM_ARGS="--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist".
 *
 *   node --import ../shared/pw-args.mjs tests/lookcursor-live.mjs http://localhost:3377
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
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const CRAB = take("crab3r2_stilt", "creatures/spidercrab/takes_r3/crab3r2_stilt.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));

const has = await page.evaluate(() => typeof window.__floatModels.gaze === "function");
check("1. The sandbox reports where each creature looks (gaze hook)", has);
if (!has) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }

const id = await F("sandbox", [MAMMOTH, ORB, CRAB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("2. The mammoth's sandbox opens with the spider and the crab", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
await page.waitForTimeout(2500);

const box = await page.locator("canvas:visible").first().boundingBox();
const at = (fx, fy) => page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 4 });

/* the pointer over the view, on the ground */
await at(0.12, 0.72);
await page.waitForTimeout(1500);
const g1 = await F("gaze", id);
const cam = (await F("pose", id)).p;
const calm = g1.looks.filter((l) => l.look !== "foe");
check("3. Every creature not in a fight looks at the ground spot under the pointer", !!g1.cursor && calm.length >= 2 && calm.every((l) => l.look === "cursor" && dist(l.at, [g1.cursor[0], g1.cursor[1] + 0.5, g1.cursor[2]]) < 0.01), JSON.stringify(g1.looks.map((l) => [l.id.slice(0, 14), l.look])));
check("4. None of them looks at the camera", g1.looks.every((l) => !l.at || dist(l.at, cam) > 3), `camera ${cam.map((v) => v.toFixed(1))}, spot ${g1.cursor}`);
if (SHOTS) await shot(`${SHOTS}/1-look-left.png`);

/* the heads follow it: left of the view, then right */
const yawL = g1.looks.map((l) => l.yaw);
await at(0.42, 0.72);
await page.waitForTimeout(2000);
const g2 = await F("gaze", id);
const turned = g2.looks.map((l, i) => (l.yaw !== null && yawL[i] !== null ? Math.abs(l.yaw - yawL[i]) : 0));
check("5. The heads turn with the pointer (left of the view, then right)", dist(g1.cursor, g2.cursor) > 3 && Math.max(...turned) > 0.1, `spot moved ${dist(g1.cursor, g2.cursor).toFixed(1)}, head turns ${turned.map((t) => t.toFixed(2)).join(" ")}`);
if (SHOTS) await shot(`${SHOTS}/2-look-right.png`);

/* a destination: that one looks where it wants, the others keep the pointer */
const sent = st0.guests[0].id;
const ok = await F("walkTo", id, sent, st0.mainAt[0] + 18, st0.mainAt[2] - 12);
await page.waitForTimeout(800);
const g3 = await F("gaze", id);
const one = g3.looks.find((l) => l.id === sent), rest = g3.looks.filter((l) => l.id !== sent && l.look !== "foe");
check("6. A creature sent somewhere looks where it wants; the others keep looking at the pointer", ok && one?.look === "own" && one.free && rest.length >= 1 && rest.every((l) => l.look === "cursor"), JSON.stringify(g3.looks.map((l) => [l.id.slice(0, 14), l.look, l.free])));

/* the pointer off the view */
await page.mouse.move(5, 5);
await page.waitForTimeout(800);
const g4 = await F("gaze", id);
check("7. The pointer off the view: they all look where they want", g4.cursor === null && g4.looks.every((l) => l.look !== "cursor"), JSON.stringify(g4.looks.map((l) => l.look)));
check("8. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
