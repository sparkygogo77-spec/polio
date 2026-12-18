#!/usr/bin/env node
/**
 * 🔫 GUN1911B in a real Builder: a sandbox, Play, key 1 to the 1911, then fire it in first person.
 *   - the take's model loads into the hand with its clips; the hand pass draws it (the ammo counter shows 9 / 32);
 *   - a pull: the fire clip, the shot's sound, the flash and its light on the world, smoke, a spent case flying out,
 *     the view kicking up and settling, and the bullet landing on the ground (sparks, dust, a bullet hole);
 *   - the ninth shot locks the slide back (the empty clip); a pull then only clicks; R is the empty reload (8 / 24);
 *   - the right button aims down the sights (the view narrows); T inspects;
 *   - no page errors.
 *   node --import ../shared/pw-args.mjs tests/gun1911b-live.mjs http://localhost:3911
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

const BASE = (process.argv[2] ?? "http://localhost:3911").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch({args:["--enable-gpu","--use-angle=d3d11","--ignore-gpu-blocklist"]});
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
/* The creature comes the way the Helper serves it; with no Helper on, straight from LanternLive on disk. */
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const LL = `${homedir()}/Documents/LanternLive/`;
await page.context().grantPermissions(["local-network-access"],{origin:new URL(BASE).origin});
await page.route("**/*", r => ["GET","HEAD","OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort());
await page.route("http://127.0.0.1:47821/**", async (route) => {
  if (route.request().method() !== "GET") return route.abort();
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    return route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { /* no Helper */ }
  const p = new URL(route.request().url()).searchParams.get("path");
  if (p && existsSync(LL + p)) return route.fulfill({ status: 200, headers: { "content-type": p.endsWith(".json") ? "application/json" : "model/gltf-binary", "access-control-allow-origin": "*" }, body: readFileSync(LL + p) });
  return route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
/* Home may mount after the page loads: leave it (again) until the model view's hooks are there. */
const ready = await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 }).then(() => true, () => false);
if (!ready) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/0-not-ready.png` }).catch(() => {});
  console.log("page:", (await page.evaluate(() => document.body.innerText.slice(0, 400)).catch(() => "")).replace(/\s+/g, " "), "errors:", errors.slice(0, 3).join(" | "));
  check("0. The Builder's model view is ready", false);
  clearTimeout(watchdog); await browser.close(); process.exit(done());
}
await page.waitForTimeout(1500);
const shot = (path) => page.screenshot({ path, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const until = async (fn, ms = 20000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(250); } return v; };
const gun = async () => (await F("playHand", id))?.gun ?? null;

const MAMMOTH = "creatures/mammoth/mammoth_r3_t1_a100.glb";
const id = await F("sandbox", [{ name: "mammoth_r3_t1_a100", url: H + encodeURIComponent(MAMMOTH), ext: "glb" }]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 180_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
if (!st0 && SHOTS) await page.screenshot({ path: `${SHOTS}/0-no-sandbox.png` }).catch(() => {});
check("1. A sandbox opens", !!st0, st0 ? "" : `id ${id} state ${JSON.stringify(await F("sandboxState", id).catch((e) => String(e)))} errors ${errors.slice(0, 2).join(" | ")}`);
if (!st0) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }
await page.waitForTimeout(1500);
/* Play (what the Play button does in a sandbox: walk in it from here). */
await F("fly", id, "walk");
const ph = await until(() => F("playHand", id), 30000);
if (!ph && SHOTS) await page.screenshot({ path: `${SHOTS}/0-no-play.png` }).catch(() => {});
for (let i = 0; i < 12 && (await F("playHand", id))?.item !== "gun1911b_D"; i++) { await F("playSlot", id, 0); await page.waitForTimeout(150); }
const g0 = await until(async () => { const g = await gun(); return g?.modelLoaded ? g : null; }, 60000);
await page.waitForTimeout(800);
const ammoText = await page.locator("[data-gun-ammo]").textContent().catch(() => "");
const name = await page.locator("[data-play-item-name]").textContent().catch(() => "");
check("2. Key 1 reaches the 1911 (take D): its model and clips load into the hand; 9 / 32 on screen and on the bar", !!g0 && g0.take === "D" && g0.clips.includes("g_fire") && g0.loaded === 9 && /9\s*\/\s*32/.test(ammoText ?? "") && /1911/.test(name ?? ""), `${JSON.stringify(g0)} hud "${ammoText}" bar "${name}"`);
if (SHOTS) await shot(`${SHOTS}/1-hip.png`);
/* Turn to the middle of the mammoth and fire: the first shot hits it. */
// Place the camera a fixed distance from the moving target, clear of hills.
// Give the view a frame to adopt that pose before pressing the trigger.
const {pose,at} = await page.evaluate(async i=>{
  const api=window.__floatModels, target=()=>api.playHand(i)?.gun?.targets?.find(t=>t.id==="main")?.at;
  const [a,b,c]=target();
  api.playPlace(i,a,b,c+5,0,0);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const pose=api.pose(i),at=target(),[x,y,z]=at.map((v,k)=>v-pose.p[k]);
  api.playLook(i,Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)));
  await new Promise(r=>requestAnimationFrame(r));
  api.playAttack(i,true);
  return {pose,at};
},id);
const g1 = await until(async () => { const g = await gun(); return g && g.shots === 1 && g.flash && g.kick > 0.05 ? g : null; }, 4000);
if (SHOTS) await shot(`${SHOTS}/2-flash.png`);
await F("playAttack", id, false);
check("3. A pull fires: the fire clip, the shot sound, the flash and its light on the world, the view kicks", !!g1 && g1.clip === "g_fire" && g1.light > 0 && g1.sounds.includes("shot"), JSON.stringify(g1 ?? (await gun())));
const g1b = await until(async () => { const g = await gun(); return g && g.cases >= 1 && g.hits >= 1 ? g : null; }, 8000);
// A deflected impact must leave a dent and apply zero damage. A penetrating hit
// still has the original positive damage requirement.
const stopped=g1b?.wounds.stopped-g0.wounds.stopped;
const validHit=stopped===1 ? g1b.lastHit?.damage===0 && g1b.wounds.holes>g0.wounds.holes :
  stopped===0 && g1b?.lastHit?.damage>=25 && g1b.lastHit.damage<=40;
check("4. A spent case flies and the mammoth takes distance damage or stops the hit with its hide", !!g1b && g1b.lastHit?.id === "main" && validHit, JSON.stringify(await gun().then((g) => g && { stopped, hits: g.hits, impacts: g.impacts, lastHit: g.lastHit, targets: g.targets, cases: g.cases, fx: g.fx })) + ` aimed ${JSON.stringify({ pose: pose?.p, at })}`);
await page.waitForTimeout(700);
/* Look down at the ground ahead and fire: sparks, dust and a hole. */
await F("playLook", id, 0, -1.1);
await page.waitForTimeout(500);
await F("playAttack", id, true); await F("playAttack", id, false);
const g2 = await until(async () => { const g = await gun(); return g && g.impacts >= 1 && g.holes >= 1 ? g : null; }, 4000);
if (SHOTS) await shot(`${SHOTS}/2b-ground.png`);
check("4b. On the ground: sparks, dust and a bullet hole", !!g2, JSON.stringify(await gun()));
const settled = await until(async () => { const g = await gun(); return g && Math.abs(g.kick) < 0.02 && g.act === null ? g : null; }, 4000);
check("5. The kick settles and the gun goes back to idle with 7 left", !!settled && settled.loaded === 7 && settled.clip === "g_idle", JSON.stringify(settled));
for (let i = 0; i < 7; i++) { await F("playAttack", id, true); await F("playAttack", id, false); await page.waitForTimeout(260); }
const g3 = await until(async () => { const g = await gun(); return g && g.slideLocked && g.clip === "g_empty" ? g : null; }, 4000);
await F("playAttack", id, true); await F("playAttack", id, false);
const g4 = await until(async () => { const g = await gun(); return g && g.sounds.includes("dry_click") ? g : null; }, 2000);
check("6. The ninth shot locks the slide back; a pull then only clicks", !!g3 && g3.loaded === 0 && g3.shots === 9 && !!g4, JSON.stringify(g4 ?? g3 ?? (await gun())));
if (SHOTS) await shot(`${SHOTS}/3-empty.png`);
await F("playKey", id, "KeyR");
const r0 = await until(async () => { const g = await gun(); return g && g.clip === "g_reload_empty" ? g : null; }, 2000);
if (SHOTS) { await page.waitForTimeout(700); await shot(`${SHOTS}/4-reload.png`); }
/* (the numbers move when the magazine goes in and the slide drops; a slow page may still be finishing the clip) */
const r1 = await until(async () => { const g = await gun(); return g && g.loaded === 8 && !g.slideLocked ? g : null; }, 20000);
check("7. R: the empty reload plays (magazine out and in, the slide drops): 8 / 24", !!r0 && !!r1 && r1.reserve === 24 && !r1.slideLocked && /8\s*\/\s*24/.test((await page.locator("[data-gun-ammo]").textContent()) ?? ""), JSON.stringify(r1 ?? (await gun())));
const fov0 = (await F("playHand", id))?.fov ?? 0;
await F("playAim", id, true);
const a1 = await until(async () => { const h = await F("playHand", id); return h?.gun?.aim > 0.99 && h.fov < fov0 * 0.9 ? h : null; }, 12000);
if (SHOTS) await shot(`${SHOTS}/5-aim.png`);
await F("playAim", id, false);
const a2 = await until(async () => { const h = await F("playHand", id); return h?.gun?.aim === 0 ? h : null; }, 12000);
check("8. The right button aims down the sights (the view narrows) and letting go brings it back", !!a1 && !!a2, `fov ${fov0} → ${a1?.fov} → ${a2?.fov}`);
await F("playKey", id, "KeyT");
const ins = await until(async () => { const g = await gun(); return g?.clip === "g_inspect" ? g : null; }, 2000);
check("9. T looks the gun over (the inspect clip)", !!ins);
check("10. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
