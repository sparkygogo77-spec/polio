#!/usr/bin/env node
/**
 * 🎬 C131MOVES live: a pistol, a rifle and a sniper played in the real sandbox with real keys: fire, aim, reload while aiming, walk, sprint,
 * from your eyes and from behind, with pictures and the frame rate.
 *   GUNS=1911_a,galil_p4,awm_540 SHOTS=<dir> [RATE=1: only the frame rate] [VIEW=800x480: a smaller page, for a PC that draws on its processor] node tests/c131-gun-moves-live.mjs http://localhost:3960
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3960").replace(/\/$/, ""), ROOT = "C:/Users/Josh/Documents/LanternLive/", SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker(), guns = (process.env.GUNS ?? "1911_a,galil_p4,awm_540").split(",");
const browser = await chromium.launch({ ...(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {}), args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--mute-audio"] });
const ctx = await browser.newContext({ viewport: { width: +(process.env.VIEW?.split("x")[0] ?? 1280), height: +(process.env.VIEW?.split("x")[1] ?? 760) } });
const FEED = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] };
await ctx.route("http://127.0.0.1:47821/**", r => {
  const u = new URL(r.request().url()), headers = { "access-control-allow-origin": new URL(BASE).origin, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = b => r.fulfill({ status: 200, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(b) });
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (r.request().method() === "POST") return json({ ok: true });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const f = u.pathname === "/projects/model" ? path.join(ROOT, u.searchParams.get("path") ?? "") : "";
  return f && fs.existsSync(f) ? r.fulfill({ status: 200, headers: { ...headers, "content-type": "model/gltf-binary" }, body: fs.readFileSync(f) }) : r.fulfill({ status: 404, headers, body: "" });
});
await ctx.route("**/api/lanes", r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, r => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* blank */ } });
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120_000); page.on("pageerror", e => errors.push(e.message));
const wait = ms => page.waitForTimeout(ms), shot = async n => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 82 }).catch(() => console.log("  no picture " + n)); };
const st = (fn, arg) => page.evaluate(([src, a]) => { const id = document.querySelector("[data-float-model]")?.getAttribute("data-float-model"), s = id && window.__floatModels.smart(id); return s ? (0, eval)("(" + src + ")")(s, a) : null; }, [fn.toString(), arg]);
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s; while (Date.now() - t < ms) { s = await read().catch(() => null); if (s && ok(s)) return s; await wait(200); } return s; };
const gun = () => st(s => s.playKit()?.state().gun ?? null);
/* every drawn frame: where the middle of the sights is on the screen, and how long the gun's own work took */
const record = () => st(s => { const g = s.playKit().gun, V = g.eyeAt.constructor; if (!g.__f) { g.__f = g.frame; g.frame = function (c) { const t = performance.now(), r = g.__f(c); g.__log?.push({ at: t, ms: performance.now() - t, clip: g.playing, aim: g.aim, eye: (() => { g.handScene.updateMatrixWorld(true); g.handCam.updateMatrixWorld(true); const p = g.holder.localToWorld(g.eyeAt.clone()).project(g.handCam); return [p.x * innerWidth / 2, p.y * innerHeight / 2]; })() }); return r; }; } g.__log = []; return 1; });
const log = () => st(s => { const g = s.playKit().gun, l = g.__log; g.__log = null; return l; });
const rate = l => { const d = l.slice(1).map((x, i) => x.at - l[i].at).sort((a, b) => a - b), w = l.map(x => x.ms).sort((a, b) => a - b); return { fps: +(1000 * d.length / d.reduce((a, b) => a + b, 0)).toFixed(1), slowest5: +(d[Math.floor(d.length * .95)] ?? 0).toFixed(1), gunMs: +(w.reduce((a, b) => a + b, 0) / w.length).toFixed(3) }; };
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load" });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|charge|skins|hand|anvil)/.test(k)) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.sandbox; }, null, { polling: 500 });
  console.log("  drawn by", await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
  for (const name of guns) {
    const file = `gun_${name}_anim_v1.glb`;
    await page.evaluate(([n, url]) => { window.__floatModels.sandbox([{ name: n, url }]); }, [file, "http://127.0.0.1:47821/projects/model?path=" + encodeURIComponent("exp-anim-v1/" + file)]);
    await until(() => st((s, n) => !!(s.src ?? "").includes(n) && !!s.anvil?.now && s.holdItem(), encodeURIComponent(file)), x => x);
    for (let i = 0; i < 14; i++) { await wait(500); if (!await st(s => !!s.flyer?.on && s.flyer.play)) { await st(s => s.holdItem()); i = Math.max(0, i - 3); } else if (i > 4) break; }
    const g0 = await until(gun, g => g.modelLoaded && g.take.includes(name)); check(`${name}: in the hand`, !!g0?.modelLoaded); if (!g0?.modelLoaded) { await shot(name + "-fail"); continue; }
    if (SHOTS) await page.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }" });
    await wait(1500); await record(); await wait(process.env.RATE ? 4000 : 2500); const still = rate(await log());
    /* fire, reload and move about for the busy frame rate */
    await record(); for (let i = 0; i < 4; i++) { await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); }); await wait(350); } await page.keyboard.down("w"); await page.keyboard.press("r"); await wait(2600); await page.keyboard.up("w");
    console.log(`  ${name} frame rate, resting ${JSON.stringify(still)}, fired, reloaded and walking ${JSON.stringify(rate(await log()))}`);
    if (process.env.RATE) continue;
    await until(gun, g => !g.act && !g.demo, 8000); await wait(500); await shot(name + "-1-idle");
    /* from the hip: a picture as the hand has the magazine, and (a bolt rifle, after its shot) as it has the bolt */
    if (await st(s => s.playKit().gun.works.has("g_fire"))) { await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); }); const b = await until(() => st(s => { const g = s.playKit().gun; return { on: g.onBolt }; }), g => g.on > .6, 15_000); await shot(name + "-1-hip-bolt"); check(`${name}: the hand is on the bolt after a shot`, b.on > .6, String(b.on)); await until(gun, g => !g.act && !g.demo && !/fire/.test(g.clip), 15_000); }
    await st(s => { const g = s.playKit().gun; g.state.mag = Math.max(0, g.state.mag - 2); return 1; }); await page.keyboard.press("r"); { const m = await until(() => st(s => { const g = s.playKit().gun; return { on: g.onMag }; }), g => g.on > .8, 15_000); await shot(name + "-1-hip-mag"); check(`${name}: the hand is on the magazine in a reload`, m.on > .8, String(m.on)); } await until(gun, g => !g.act && !g.demo, 15_000);
    /* aim, then reload without letting go */
    await st(s => s.playKit().gun.aimDown(true)); await until(gun, g => g.aim >= .999, 5000); await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); }); await wait(1900); await shot(name + "-2-aim");
    await record(); await page.keyboard.press("r"); for (const n of [1, 2, 3]) { await wait(450); await shot(`${name}-3-aimed-reload-${n}`); } await until(gun, g => !g.act && !g.demo, 9000);
    const l = (await log()).filter(x => /reload/.test(x.clip)), dx = Math.max(...l.map(x => Math.hypot(x.eye[0] - l[0].eye[0], x.eye[1] - l[0].eye[1])));
    check(`${name}: the sights hold still through a reload while aiming`, l.length >= 8 && l.every(x => x.aim > .99) && dx < 4, `${l.length} frames, moved ${dx.toFixed(1)} px at most`);
    await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); }); for (const n of [1, 2, 3]) { await wait(260); await shot(`${name}-4-after-shot-${n}`); }
    await st(s => s.playKit().gun.aimDown(false)); await wait(900); if (process.env.OUTSIDE) { await st(s => { s.flyer.pitch = 0; }); }
    await page.keyboard.down("Control"); await page.keyboard.down("w"); await wait(1100); await shot(name + "-5-sprint"); await page.keyboard.up("w"); await page.keyboard.up("Control"); await wait(500);
    /* from behind and from the front */
    await page.keyboard.press("F5"); await wait(500);
    const seen = await st(s => s.chargeRig()?.state?.().third ?? null); console.log("  from outside", JSON.stringify(seen)?.slice(0, 460)); await shot(name + "-6-outside-0");
    await st(s => { const k = s.playKit(); k.gun.aimDown(true); }); await wait(700); await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); });
    for (const n of [1, 2]) { await wait(380); await shot(`${name}-6-outside-shot-${n}`); } await wait(900); await page.keyboard.press("r"); for (const n of [1, 2, 3]) { await wait(480); await shot(`${name}-7-outside-reload-${n}`); }
    await until(gun, g => !g.act && !g.demo, 9000); await st(s => s.playKit().gun.aimDown(false)); await page.keyboard.press("F5"); await wait(300);
  }
  /* one round through a pane of glass stood 4 blocks ahead: it shatters whole (REDTESTS, 25 Dec) */
  if (!process.env.RATE) {
    const glass = await st(s => {
      const k = s.playKit(), c = k.ctx; if (!c) return null; s.flyer.pitch = 0;
      const d = c.camera.getWorldDirection(c.eye.clone()), at = c.eye.clone().addScaledVector(d, 4), cell = [Math.floor(at.x), Math.floor(at.y), Math.floor(at.z)];
      window.__cells = []; for (let up = -1; up <= 1; up++) { const q = [cell[0], cell[1] + up, cell[2]]; if (k.edits.place({ at: q, face: [0, 0, 0], kind: "block" }, { kind: "block", id: "glass", colour: "#bfe6f2" }, { x: 1e6, feet: 0, z: 0 })) window.__cells.push(q); }
      return window.__cells.length;
    });
    const there = () => st(s => { const k = s.playKit(); return { left: window.__cells.filter(q => k.edits.own.has(q.join(","))).length, broke: k.gun.shred.broke, holes: k.gun.holes.length, shots: k.state().gun.shots, loaded: k.state().gun.loaded, eye: k.ctx.eye.toArray(), dir: k.ctx.camera.getWorldDirection(k.ctx.eye.clone()).toArray(), cells: window.__cells }; });
    await wait(2500); await shot("glass-1-before"); const g0 = await there(); await st(s => { const k = s.playKit(); k.attack(true); k.attack(false); }); await wait(2500); await shot("glass-2-shot"); const g1 = await there();
    check("one round shatters a whole block of glass", glass > 0 && g1.left < g0.left && g1.broke > g0.broke && g0.loaded - g1.loaded === 1, JSON.stringify([glass, g0, g1]));
  }
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to the end", false, String(e.stack ?? e).slice(0, 500)); await shot("z-fail"); }
await browser.close(); done();
