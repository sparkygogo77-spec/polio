// 🐺 PACKHUNT: the wolf pack on a mammoth in a real sandbox, filmed frame by frame on a held clock (a take per style).
//   node --import ../shared/pw-args.mjs tests/packhunt-live.mjs http://localhost:3690
//   SHOTS=<dir> saves the frames; TAKES=again,once,behind,rush,boulder (its own clip, for the rock); SECONDS_EACH=20; LIB=<the creatures folder's parent>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3690").replace(/\/$/, "");
const LIB = process.env.LIB ?? "C:/Users/Josh/Documents/LanternLive/";
const SHOTS = process.env.SHOTS ?? "", TAKES = (process.env.TAKES ?? "again,once").split(","), SECS = Number(process.env.SECONDS_EACH ?? 20);
const STEP = Number(process.env.STEP ?? 84); /* ms a frame: up to 900 on a PC with no graphics card (a frame there takes about a minute) */
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 5_400_000);
const errors = [];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
/* Its turn at the browser has come: whoever runs it starts the server now (READY), and this waits for it. */
if (process.env.READY) writeFileSync(process.env.READY, "1");
for (let i = 0; i < 150; i++) { try { if ((await fetch(`${BASE}/api/version`)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 2000)); }
let now = null;
async function film(style) {
  const page = await browser.newPage({ viewport: { width: 720, height: 460 } });
  page.setDefaultTimeout(300_000);
  page.on("pageerror", (e) => { errors.push(e.message); console.log("page error:", (e.stack ?? e.message).slice(0, 500)); });
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) console.log("at", f.url().slice(0, 120)); });
  now = page;
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    const path = new URL(route.request().url()).searchParams.get("path");
    const open = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (!path?.startsWith("creatures/")) {
      /* Writes are answered here, never sent; reads go to the Helper with the live Builder's origin. */
      if (route.request().method() !== "GET") return route.fulfill({ status: 200, contentType: "application/json", headers: open, body: JSON.stringify({ ok: true }) });
      try { const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" }, signal: AbortSignal.timeout(20_000) }); return await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", ...open }, body: Buffer.from(await r.arrayBuffer()) }); } catch { return route.abort().catch(() => {}); }
    }
    try { await route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: readFileSync(LIB + path) }); } catch { await route.abort(); }
  });
  await page.goto(`${BASE}/api/version`, { waitUntil: "load" });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  /* The sandbox is only there once the home screen is left. */
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { polling: 1000 }).catch(async (e) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}-stuck.png` }); throw e; });
  await page.waitForTimeout(1500);
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
  const take = { name: "mammoth_r2_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/mammoth/mammoth_r2_t1.glb"), ext: "glb" };
  const id = await F("sandbox", [take]);
  await page.waitForFunction((i) => window.__floatModels?.sandboxState(i)?.mainAt, id, { polling: 1000 });
  await page.waitForTimeout(3000);
  await F("shadeLook", id, { on: false }).catch(() => {});
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 60_000);
  const rock = style === "boulder";
  if (rock) await F("playOnly", id, "mammoth_swat_boulder");
  /* Or the sandbox has sent its own by now (ten seconds after the mammoth is there). */
  const sent = rock || await F("pack", id, "main", style) || (await F("mobs", id)).packs.length > 0;
  const dir = SHOTS && `${SHOTS}/${style}`; if (dir) mkdirSync(dir, { recursive: true });
  const box = await page.evaluate(() => { const c = [...document.querySelectorAll("canvas")].map((x) => x.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0], x = Math.max(0, c.x), y = Math.max(0, c.y); return { x, y, width: Math.min(innerWidth, c.right) - x, height: Math.min(innerHeight, c.bottom) - y }; });
  let last = null, at = null; const seen = new Set();
  for (let i = 0; i < (rock ? 7 : SECS) * 1000 / STEP; i++) {
    const m = (await F("fightState", id)).fighters[0], p = m.at;
    at = at ? at.map((v, k) => v + (p[k] - v) * 0.15) : p;
    const R = Math.max(14, m.r * 4.2);
    await F("lookFrom", id, [at[0] + R * 0.8, at[1] + R * 0.5, at[2] + R * 0.75], [at[0], at[1] + m.r * 0.5, at[2]]);
    await page.clock.fastForward(STEP); /* one draw a frame */
    if (dir) await page.screenshot({ path: `${dir}/${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 88, clip: box });
    last = (await F("mobs", id)).packs[0] ?? last;
    for (const w of last?.wolves ?? []) seen.add(w.phase);
  }
  if (rock) { await page.close(); return; }
  if (process.env.SHOT_LAST) await page.screenshot({ path: process.env.SHOT_LAST, type: "jpeg", quality: 85 });
  const what = (last?.notes ?? []).map((n) => n.what), me = (await F("fightState", id)).fighters[0];
  console.log(style, "sent", sent, "r", me.r, "hp", me.hp, "phases", [...seen].join(" "));
  console.log((last?.notes ?? []).map((n) => `${n.t}:${n.id.split(":").pop()}:${n.what}`).join(" "));
  check(`${style}: the pack came, struck and was answered`, sent && what.includes("strike") && (what.includes("bite") || what.includes("thrown")), what.join(" "));
  check(`${style}: the mammoth the sandbox opened on throws one`, what.includes("thrown"), what.join(" "));
  if (dir) writeFileSync(`${dir}/notes.json`, JSON.stringify(last, null, 1));
  await page.close();
}
/* A take that trips is tried once more, in the same turn at the browser. */
for (const style of TAKES) for (let go = 0; go < 3; go++) { try { await film(style); break; } catch (e) { console.log(style, "try", go + 1, e.message.split("\n")[0]); if (SHOTS) await now?.screenshot({ path: `${SHOTS}/stuck-${style}-${go}.png`, timeout: 60_000 }).catch(() => {}); await now?.close().catch(() => {}); if (go === 2) check(`${style} filmed`, false); } }
check("no page error", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog); await browser.close();
done();
