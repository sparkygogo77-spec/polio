// 🎥 SANDCAM live: the sandbox camera never inside a body, a block or under the world; 1st person at the eyes; Play walks.
//   node --import ../shared/pw-args.mjs tests/sandcam-live.mjs http://localhost:3732
// With J's own Godzilla (the first model, a 41-block giant) and croc from the Helper's folder on this PC (Documents/
// LanternLive), else the dark lantern stands in for both (then only the checks that need no creature run hard).
// Every view button (Free, 1st, 3rd back, 3rd front, Fly, Held, Play), a zoom out, drag and zoom in, and 1st person on the
// croc (its pane open) are measured with the stage's own check: the camera's place against every creature's body
// capsules, the world's blocks and trees, and the ground; and whether the creature is in the picture.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3732").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const LIVE = join(homedir(), "Documents", "LanternLive");
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1200 s"); void browser.close(); process.exit(1); }, 1_200_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
page.on("pageerror", (e) => { errors.push(e.message); if (errors.length < 4) console.log("page error:", (e.stack || e.message).split("\n").slice(0, 6).join(" | ")); });
const lantern = readFileSync(new URL("../public/models/dark_lantern.glb", import.meta.url));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url());
  const p = u.searchParams.get("path") ?? "";
  const file = p ? join(LIVE, ...p.split("/")) : "";
  if (p.endsWith(".glb")) return route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: file && existsSync(file) ? readFileSync(file) : lantern });
  /* reads go to the Helper (the model list); nothing is written to it from a test */
  if (route.request().method() !== "GET") return route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: "{\"ok\":true}" });
  try {
    const r = await fetch(u.href, { headers: { Origin: "https://polio-two.vercel.app" }, signal: AbortSignal.timeout(20_000) });
    return route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { return route.abort(); }
});
const real = existsSync(join(LIVE, "creatures", "godzilla", "godzilla_d02_t5.glb"));
console.log(real ? "J's Godzilla and croc from Documents/LanternLive" : "no LanternLive folder: the dark lantern stands in");
for (let i = 0; ; i++) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (i > 20) throw e; console.log("server not up yet, again in 15 s"); await page.waitForTimeout(15_000); } }
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* the Builder mounts its model views once Home is left (Home may come up after the first call: ask again) */
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 2000 }).catch(async (e) => { await page.screenshot({ path: `${SHOTS || "."}/00-no-builder.png` }).catch(() => {}); throw e; });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = (name) => SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 90_000 }).catch(() => {}) : null;
const wait = (ms) => page.waitForTimeout(ms);
const id = await F("sandbox", [take("godzilla_d02_t5", "creatures/godzilla/godzilla_d02_t5.glb"), take("croc_r3_t1", "creatures/croc/croc_r3_t1.glb")]);
try { await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return !!(s && s.mainAt && s.members.length >= 1 && window.__floatModels.camCheck(i)); }, id, { timeout: 400_000, polling: 1000 }); } catch (e) { await shot("00-stuck"); console.log("sandbox not ready:", JSON.stringify(await F("sandboxState", id).catch(() => null))); throw e; }
await wait(4000);
const C = () => F("camCheck", id);
const press = async (sel) => { const b = page.locator(sel).first(); await b.evaluate((e) => e.click()); await wait(2500); };
const clear = (c) => !!c && !c.inBody && !c.inBlock && c.above > 0;
const say = (c) => JSON.stringify({ cam: c?.camera, at: c?.target, body: c?.inBody, block: c?.inBlock, above: c?.above, seen: c?.seen });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mid = (eyes) => eyes ? [0, 1, 2].map((i) => eyes.reduce((s, e) => s + e[i], 0) / eyes.length) : null;

/* 1. Free, as the sandbox opens */
await press("[data-model-follow=free]");
const free = await C();
check("1. Free: the camera in open air (no body, no block, above the ground) with Godzilla in the picture", clear(free) && free.seen, say(free));
await shot("01-free");

/* 2-4. The game cameras on the first model */
const views = {};
for (const [n, code] of [[2, "1P"], [3, "3P-BACK"], [4, "3P-FRONT"]]) {
  await press(`[data-model-follow="${code}"]`);
  const c = await C();
  views[code] = c;
  if (code === "1P") {
    const e = mid(c.eyes);
    check(`${n}. 1st: the camera at Godzilla's eyes (within half a block), not under the ground or in a block`, !!e && dist(c.camera, e) < 0.5 && !c.inBlock && c.above > 0, `${say(c)} eyes ${JSON.stringify(e)}`);
  } else check(`${n}. ${code === "3P-BACK" ? "3rd back" : "3rd front"}: open air, Godzilla in the picture`, clear(c) && c.seen, say(c));
  await shot(`0${n}-${code}`);
}
const apart = Math.min(dist(views["1P"].camera, views["3P-BACK"].camera), dist(views["1P"].camera, views["3P-FRONT"].camera), dist(views["3P-BACK"].camera, views["3P-FRONT"].camera));
check("5. 1st, 3rd back and 3rd front are different places (over 3 blocks apart)", apart > 3, `closest two ${apart.toFixed(2)} blocks apart`);
/* 1st person looks ahead, not down at its own chest */
await press('[data-model-follow="1P"]');
const look1 = await F("pose", id);
check("6. 1st person looks ahead (not straight down at its own body)", !!look1 && look1.d[1] > -0.6, `look ${JSON.stringify(look1?.d?.map((v) => Math.round(v * 100) / 100))}`);

/* 7. Zoom out, drag down hard, zoom in (run 1's camera under the world) */
await press("[data-model-follow=free]");
const box = await page.locator("canvas").first().boundingBox();
const cx = box.x + box.width * 0.45, cy = box.y + box.height * 0.5;
await page.mouse.move(cx, cy);
for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 400); await wait(120); }
await page.mouse.down(); await page.mouse.move(cx, cy - 400, { steps: 12 }); await page.mouse.up();
await wait(800);
for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, -400); await wait(100); }
await wait(1500);
const zin = await C();
check("7. Zoom out, drag, zoom all the way in: never under the world, in a block or a body", clear(zin), say(zin));
await shot("07-zoomin");
/* and dragged to look up from below */
await page.mouse.down(); await page.mouse.move(cx, cy + 500, { steps: 12 }); await page.mouse.up();
await wait(1500);
const low = await C();
check("8. Dragged to look from below: still above the ground and out of every block", clear(low), say(low));

/* 9. Fly starts in open air (it starts where the camera is) */
await press("[data-model-fly]");
const fly = await C();
check("9. Fly: starts in open air (no block, no body, above the ground)", clear(fly) && fly.flying, say(fly));
await shot("09-fly");
await press("[data-model-fly]");

/* 10. Held: in open air */
await press("[data-model-follow=held]");
const held = await C();
check("10. Held: in open air (no block, no body, above the ground)", clear(held), say(held));
await shot("10-held");
await press("[data-model-follow=held]");

/* 11. Play walks: W held with the real keyboard moves the player */
await press("[data-model-follow=free]");
await F("fly", id, "walk");
/* on dry land: the spot the world keeps for its person (a lake swims slowly) */
const person = (await F("world", id))?.person;
if (person) await F("playPlace", id, person[0] + 1.5, person[1] + 1.62 + 0.2, person[2] + 1.5, 0, 0);
/* it falls to the ground first (a headless browser draws a few frames a second: game time runs slow) */
for (let i = 0; i < 60; i++) { const f = await F("flyState", id); if (f?.onGround) break; await wait(1000); }
await wait(500);
const a = await F("flyState", id);
const canvas = page.locator("canvas").first();
await canvas.click({ position: { x: box.width * 0.45, y: box.height * 0.5 } }).catch(() => {});
/* W with Space held, as a player crosses the land (a one-block step stops a walk without a jump) */
await page.keyboard.down("KeyW"); await page.keyboard.down("Space"); await wait(6000); await page.keyboard.up("Space"); await page.keyboard.up("KeyW"); await wait(300);
const b = await F("flyState", id);
const walked = a && b ? Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) : 0;
check("11. Play: on the ground, W (with Space) held 6 s on the real keyboard walks the player (over 2 blocks)", walked > 2 && a.onGround, `walked ${walked.toFixed(2)} from ${JSON.stringify(a?.pos)} to ${JSON.stringify(b?.pos)}, swimming ${a?.swimming}, on ground ${a?.onGround}`);
const play = await C();
check("12. Play: the eye is in open air", !play.inBlock && play.above > 0, say(play));
await F("land", id);
await wait(1000);

/* 13. 1st person on the croc (its pane open): at the croc's eyes */
const members = (await F("sandboxState", id)).members;
await F("sandboxSelect", members[0]);
await wait(2000);
await press('[data-model-follow="1P"]');
const croc = await C();
const ce = mid(croc.eyes);
check("13. With the croc's pane open, 1st is at the croc's eyes (not Godzilla's)", croc.followId === members[0] && !!ce && dist(croc.camera, ce) < 0.5 && dist(croc.camera, views["1P"].camera) > 2, `${say(croc)} follows ${croc.followId} eyes ${JSON.stringify(ce)}`);
await shot("13-croc-1P");
await press('[data-model-follow="3P-BACK"]');
const crocBack = await C();
check("14. Croc's 3rd back: open air, the croc in the picture", clear(crocBack) && crocBack.seen, say(crocBack));
await shot("14-croc-3P-BACK");

/* 15. Watch Free for 20 s: in no frame sampled is the camera inside anything */
await press("[data-model-follow=free]");
let bad = null;
for (let i = 0; i < 20; i++) { const c = await C(); if (!clear(c)) { bad = c; break; } await wait(1000); }
check("15. Free, watched 20 s while they live: never inside a body, a block or under the world", !bad, bad ? say(bad) : "every second clear");

check("16. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
