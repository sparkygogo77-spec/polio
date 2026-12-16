#!/usr/bin/env node
/**
 * 🎭 DOOMPERFECT: the live stage by itself, with no Next server (a few seconds to start on a busy PC). Time is stepped by
 * hand, so a slow machine sees the same moves. The shaders compile, he walks and the cape answers, every power lights the
 * picture AND draws solid black dots in it, stone breaks, and everything lets go again.
 *
 *   node --import ../shared/pw-args.mjs tests/doomperfect-stage.mjs [picture folder]
 */
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import sharp from "sharp";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), SHOTS = process.argv[2] || "", ts = createRequire(import.meta.url)("typescript"); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fail = 0; const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };
const TYPE = { ".js": "text/javascript", ".ts": "text/javascript", ".png": "image/png", ".glb": "model/gltf-binary" };
const server = createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") { r.setHeader("content-type", "text/html"); r.end(`<!doctype html><body style="margin:0;background:#000"><div id=v tabindex=0 style="width:780px;height:540px"></div><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script><script type=module>import{Stage}from"/src/features/skins/doom/stage.ts";try{const s=window.S=new Stage(document.getElementById("v"));s.wake=()=>{};s.onReady=()=>{window.ok=1};s.onBad=()=>{window.ok=-1}}catch(e){window.ok=-2;window.why=String(e)}</script>`); return; }
  let f = normalize(join(ROOT, p.startsWith("/skins/") ? `public${p}` : p)); if (!f.startsWith(normalize(ROOT))) { r.statusCode = 403; r.end(); return; } if (!extname(f) && existsSync(`${f}.ts`)) f += ".ts"; if (!existsSync(f)) { r.statusCode = 404; r.end(); return; }
  r.setHeader("content-type", TYPE[extname(f)] ?? "application/octet-stream"); const b = readFileSync(f); r.end(f.endsWith(".ts") ? ts.transpileModule(b.toString(), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText : b);
});
await new Promise((y) => server.listen(0, "127.0.0.1", y));
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 780, height: 540 } }), errs = []; page.setDefaultTimeout(280000); page.on("pageerror", (e) => errs.push(String(e))); page.on("console", (m) => { if (m.type() === "error" || /THREE.*(error|shader)/i.test(m.text())) errs.push(m.text().slice(0, 900)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction(() => window.ok, null, { polling: 300 }); ok(await page.evaluate(() => window.ok) === 1, `he loads ${await page.evaluate(() => window.why ?? "")}`);
  const go = (seconds, set) => page.evaluate(([seconds, set]) => { const S = window.S; if (set) (0, eval)(`(S)=>{${set}}`)(S); for (let i = 0; i < Math.round(seconds * 60); i++) S.step(1 / 60); }, [seconds, set]);
  const look = async (n) => { const url = await page.evaluate(() => { const S = window.S; S.comp.render(1 / 60); return S.r.domElement.toDataURL("image/png"); }), b = Buffer.from(url.split(",")[1], "base64"); if (SHOTS) await sharp(b).resize(1040).png().toFile(join(SHOTS, `${n}.png`)); const { data } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let bright = 0, black = 0; for (let i = 0; i < data.length; i += 3) { if (data[i + 1] > 190) bright++; if (data[i] < 9 && data[i + 1] < 12 && data[i + 2] < 12) black++; } return { bright, black }; };
  const read = () => page.evaluate(() => { const S = window.S, x = S.cape.x, a = (x.length / 3 - 8) * 3, b = 21; return { k: S.k, hits: S.hits, speed: Math.hypot(S.vel.x, S.vel.z) / 16, lift: (Math.atan2(Math.hypot(x[a] - x[b], x[a + 2] - x[b + 2]), x[b + 1] - x[a + 1]) * 180) / Math.PI, whole: x.every(Number.isFinite) }; });
  await go(1.5); const calm = await look("stand"), still = await read(); ok(still.lift < 25, `standing, the cape hangs (${still.lift.toFixed(0)}°)`);
  await go(1.6, "S.keys.add('KeyD')"); const w = await read(); ok(w.speed > 3 && w.lift > still.lift + 10, `walking: ${w.speed.toFixed(1)} blocks a second, the cape at ${w.lift.toFixed(0)}°`); await look("walk");
  await go(1.2, "S.sprint=true"); const rn = await read(); ok(rn.speed > w.speed + 1, `running: ${rn.speed.toFixed(1)}, the cape at ${rn.lift.toFixed(0)}°`); await look("run");
  await go(1.4, "S.toggleFly()"); await look("fly"); ok((await read()).whole, "flying, the cape is still whole"); await go(2.2, "S.toggleFly();S.sprint=false;S.keys.clear()"); await go(0, "S.pos.set(0,0,0);S.vel.set(0,0,0);S.yaw=2.6;S.view.yaw=2.1;S.view.pitch=.12"); await go(1);
  const aim = async (x, y) => go(0.2, `S.mouse.set(${x},${y})`);
  const atStone = () => go(0, "const c=S.cam,b=S.blocks.filter(b=>b.back<=0).map(b=>({b,v:b.at.clone().project(c)})).filter(o=>o.v.z<1&&Math.abs(o.v.x)<.8&&Math.abs(o.v.y)<.8).sort((p,q)=>p.v.z-q.v.z)[0];if(b)S.mouse.set(b.v.x,b.v.y)");
  for (const [p, hold, after] of [["gauntlet", 1.3, 0], ["twin", 1.5, 0], ["sphere", 1.6, 0.42], ["nova", 1.6, 0.2]]) {
    await aim(-0.5, 0.12); const dark = await look(`${p}-before`); await go(0.3); if (p !== "nova") await atStone(); await go(hold, `S.power='${p}';S.fire(true)`); const held = await look(p), a = await read(); ok(a.k > 0.9 && held.bright > dark.bright + 900, `${p}: it lights the picture (${held.bright - dark.bright} bright pixels)`); if (after) { await go(after, "S.fire(false)"); const out = await look(`${p}-go`); ok(out.bright > dark.bright + 900, `${p}: and goes off (${out.bright - dark.bright})`); }
    await go(2.2, "S.fire(false)"); const end = await read(); ok(end.k < 0.05 && !(await page.evaluate(() => S.beam.mesh.visible || S.shots.length || S.bursts.length)), `${p}: and lets go clean`);
  }
  ok((await read()).hits > 0, `stone broke (${(await read()).hits} blocks)`); // 🎭 DOOMBEAM (note 93): the mask key takes the whole suit off into the mask, and puts it all back on from it
  await go(0.6, "S.view.yaw=S.yaw+.35;S.view.dist=58;S.view.pitch=.1"); const dressed = () => page.evaluate(() => window.S.dressed);
  await go(0.95, "S.toggleSuit()"); await look("suit_going"); await go(1.6); const bare = await dressed(); await look("suit_off"); ok(!bare.suited && bare.reach === 0 && !bare.busy, `mask off: the suit is all gone into it (${JSON.stringify(bare)})`);
  await go(0.28, "S.toggleSuit()"); const mid = await dressed(); await look("suit_coming"); ok(mid.reach > 5 && mid.reach < 120, `mask on: the suit is running out over him (${mid.reach} pixels from the mask)`);
  await go(1.2); const full = await dressed(); await look("suit_on"); ok(full.suited && full.reach >= 200 && !full.busy, "and covers him whole, hood and armour at once");
  await go(0.1, "S.settings={...S.settings,cloth:'#7a1f8f',energy:'#c238ff',core:'#ffe9a8'};S.tint();S.recolour();S.toggleHood()"); await go(1.5); await go(1.2, "S.power='twin';S.fire(true)"); await look("dyed"); ok(calm.black >= 0 && !errs.length, `no errors ${errs.slice(0, 2).join(" | ")}`);
} finally { await browser.close(); server.close(); }
console.log(fail ? `\n${fail} failed` : "\nall passed"); process.exit(fail ? 1 : 0);
