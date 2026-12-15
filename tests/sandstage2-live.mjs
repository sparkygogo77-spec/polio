#!/usr/bin/env node
/** 🎪 SANDSTAGE2 live: a villager's gun comes up with its parts apart, versions step, his house stands as real blocks, a wolf walks into the pond, a fight has its own place, a word question is answered in the sandbox, and the frames are timed. Its feed is a stand-in.
 *   SHOTS=<dir> START_DEV=1 node --import ../shared/pw-args.mjs tests/sandstage2-live.mjs http://localhost:3818 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3818").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const LANES = process.env.LANES ?? path.resolve("../handovers/lanes.json");
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(LANES, "utf8"));
const want = ["gun1911b-1", "gunrefine-attach-2-anim", "crab3-1", "crab3-2", "mobduels-croc_wolf-1", "mobduels-trex_mammoth-1"];
const PIC = all.iterations.filter((r) => (r.options?.length ?? 0) > 1 && r.options.every((o) => !o.glb && !o.model && /\.(png|webp|jpe?g)$/i.test(o.picture ?? ""))).at(-1).id;
const WORDS = all.iterations.find((r) => r.id === PIC);
const feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [...want, PIC].map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; return r; }) };

const browser = await chromium.launch();
if (process.env.START_DEV) {
  const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
  if (!(await up())) {
    const { spawn, spawnSync } = await import("node:child_process");
    const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/sandstage2-${port}.log`), "w");
    const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--webpack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
    spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "SANDSTAGE2", "Builder dev server for tests/sandstage2-live.mjs", port], { cwd: path.resolve("..") });
    process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
    for (let i = 0; i < 150 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
  }
}
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(120_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed }) }));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (route.request().method() === "POST") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: '{"ok":true}' });
  const p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? path.join(LANTERNS, p) : "";
  if (file && fs.existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
  const pic = u.pathname.startsWith("/lanes/file/") ? path.resolve("..", decodeURIComponent(u.pathname.slice(12))) : "";
  if (/\.(png|webp|jpe?g)$/i.test(pic) && fs.existsSync(pic)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": `image/${pic.split(".").pop()}` }, body: fs.readFileSync(pic) });
  return route.abort();
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.sand/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); localStorage.setItem("polio.sandrounds.three.v1", "false"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80, timeout: 120_000 }).catch(() => console.log("  (no picture " + n + ")")); };
const until = async (read, ok, ms = 240_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
const clean = async () => describe(overlaps(await panelBoxes(page)));
const takes = (id) => feed.iterations.find((r) => r.id === id).options.map((o) => ({ name: o.model, ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(o.glb.split("/LanternLive/")[1])}` }));
const el = (q) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; e.click(); return true; }, q);
const id = await F("round", takes("gun1911b-1"));
const R = () => F("roundState", id);
const go = async (name) => { for (let i = 0; i < 8; i++) { const s = await R(); if (s?.id === name) return; await el('[data-sandrounds-ask="1"]'); await page.waitForTimeout(700); } };
const pick = (k) => page.evaluate((k) => document.querySelector("[data-sandrounds]").dispatchEvent(new CustomEvent("sandrounds:pick", { detail: k })), k);
/* frame times over `ms`, as the browser drew them */
const frames = (ms) => page.evaluate((ms) => new Promise((ok) => { const t = []; let last = performance.now(); const end = last + ms; const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); const q = (p) => Math.round(t[Math.min(t.length - 1, Math.floor(t.length * p))]); ok({ n: t.length, fps: Math.round((t.length * 1000) / ms), p50: q(0.5), p95: q(0.95), worst: Math.round(t.at(-1)), long: t.filter((x) => x > 50).length }); } }; requestAnimationFrame(f); }), ms);
const smooth = {};

/* ---- 1. the villagers' gun, up over the anvil with its parts apart */
let s = null;
/* FROM=6: only the word round and the frames (a rerun after a fix) */
if (!process.env.FROM) {
s = await until(R, (x) => x.id === "gun1911b-1" && x.loaded === x.cells, 400_000);
await pick("B");
s = await until(R, (x) => x.cast?.length === 3 && x.cast.every((m) => m.held), 300_000);
check("1. Three villagers hold the gun", s?.cast?.length === 3, JSON.stringify(s?.cast?.map((m) => [m.name, m.mag])));
smooth.villagers = await frames(6000);
let up = null;
for (let i = 0; i < 3 && !up; i++) {
  const at = await page.evaluate(([id, i]) => { const st = window.__floatModels.smart(id), m = st?.rounds?.cast.list[i]?.man, h = m?.held?.pivot; if (!h) return null; const p = h.getWorldPosition(new (h.position.constructor)()); const q = st.toScreen(p); return [Math.round(q.x), Math.round(q.y)]; }, [id, i]);
  if (!at) continue;
  const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at);
  if (top !== "CANVAS") continue;
  await page.mouse.click(at[0], at[1]);
  up = await until(() => page.evaluate((id) => { const a = window.__floatModels.smart(id)?.anvil; return a ? { state: a.state, apart: a.forge.isApart, parts: a.forge.parts.length } : null; }, id), (a) => a.state === "up", 8000);
  if (up?.state !== "up") up = null;
}
check("2. A press on the gun in his hand lifts it over the anvil", up?.state === "up", JSON.stringify(up));
check("3. With parts that come off, they come off: the attachment bench", !!up && (up.parts === 0 || up.apart), JSON.stringify(up));
await page.waitForTimeout(2500); await shot("1-lifted");

/* ---- 1c. a gun whose parts come off: lifted from a hand, they come apart (the attachment bench) */
await go("gunrefine-attach-2-anim"); s = await until(R, (x) => x.id === "gunrefine-attach-2-anim" && x.loaded === x.cells, 300_000);
await pick("A"); s = await until(R, (x) => x.cast?.length === 3 && x.cast.every((m) => m.held), 300_000);
let apart = null;
for (let i = 0; i < 3 && !apart; i++) {
  const at = await page.evaluate(([id, i]) => { const st = window.__floatModels.smart(id), m = st?.rounds?.cast.list[i]?.man, h = m?.held?.pivot; if (!h) return null; const p = h.getWorldPosition(new (h.position.constructor)()); const q = st.toScreen(p); return [Math.round(q.x), Math.round(q.y)]; }, [id, i]);
  if (!at || (await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, at)) !== "CANVAS") continue;
  await page.mouse.click(at[0], at[1]);
  apart = await until(() => page.evaluate((id) => { const a = window.__floatModels.smart(id)?.anvil; return a ? { state: a.state, apart: a.forge.isApart, parts: a.forge.parts.length } : null; }, id), (a) => a.state === "up" && a.parts > 0 && a.apart, 15_000);
  if (!apart?.apart) apart = null;
}
check("3b. A gun with parts: lifted from his hand, its parts come apart", !!apart?.apart && apart.parts > 0, JSON.stringify(apart));
await page.waitForTimeout(2500); await shot("1c-apart");

/* ---- 2. versions step */
await go("crab3-1"); s = await until(R, (x) => x.id === "crab3-1", 200_000);
await el('[data-sandrounds-ver="1"]'); s = await until(R, (x) => x.id === "crab3-2", 60_000);
check("4. The next version steps to it", s?.id === "crab3-2", s?.id);
await el('[data-sandrounds-ver="-1"]'); s = await until(R, (x) => x.id === "crab3-1", 60_000);
check("4b. And back", s?.id === "crab3-1", s?.id); await shot("2-version");

/* ---- 3. his house as real blocks */
const p0 = await F("personState", id);
if (p0) {
  await page.evaluate((id) => { const p = window.__floatModels.smart(id).person; p.needs.left = 30; p.needs.planks = 40; p.needs.food = 20; p.think = 0; }, id);
  const h = await until(() => F("personState", id), (x) => x.built >= 2, 300_000);
  const lit = await page.evaluate((id) => { const st = window.__floatModels.smart(id); let n = 0, shade = 0, under = 0; (st.gen?.group ?? st.scene).traverse((o) => { if (o.userData?.house) { n++; if (o.castShadow && o.receiveShadow) shade++; if (o.parent === st.gen?.group) under++; } }); return { n, shade, under }; }, id);
  check("5. He lays his house: solid blocks", (h?.built ?? 0) >= 2 && h.house.length > 0 && h.house.every(Boolean), JSON.stringify([h?.built, h?.house, h?.doing]));
  check("5b. They are the world's own blocks, in its light and shade", lit.n >= 2 && lit.shade === lit.n && lit.under === lit.n, JSON.stringify(lit));
  await shot("3-house");
} else console.log("  (no person in this sandbox)");

/* ---- 4. the pond: a wolf added walks in */
await go("mobduels-croc_wolf-1"); s = await until(R, (x) => x.id === "mobduels-croc_wolf-1" && x.where === "pond" && x.loaded === 10, 400_000);
check("6. The crocodiles have their pond", s?.where === "pond" && s.loaded === 10, JSON.stringify({ w: s?.where, l: s?.loaded }));
await el("[data-sandrounds-grid]"); await page.waitForTimeout(600); if ((await R()).view !== "grid") await el("[data-sandrounds-grid]");
await F("sandboxAdd", { name: "wolf_r1", url: takes("gun1911b-1")[0].url.replace(/path=.*/, "path=" + encodeURIComponent("creatures/wolf/wolf_r1.glb")) });
{ const read = () => F("sandboxState", id), far = (x) => { const g = x?.guests?.find((q) => /wolf/.test(q.id)); return g?.at ? Math.hypot(g.at[0], g.at[2]) : null; };
  const g0 = far(await until(read, (x) => far(x) > 30, 60_000)); let prev = g0, jump = 0, min = g0; const t = Date.now();
  while (Date.now() - t < 90_000 && min > g0 - 12) { await page.waitForTimeout(400); const d = far(await read()); if (d === null) continue; jump = Math.max(jump, Math.abs(d - prev)); prev = d; min = Math.min(min, d); }
  check("7. A wolf added starts outside and walks in, step by step (never set down)", g0 > 30 && min < g0 - 12 && jump < 6, `${g0} to ${min}, biggest step ${jump.toFixed(1)}`); }
await shot("4-wolf");

/* ---- 5. a fight with a place of its own */
await go("mobduels-trex_mammoth-1"); s = await until(R, (x) => x.id === "mobduels-trex_mammoth-1" && x.loaded === x.cells && x.cells > 0, 400_000);
const pl = await page.evaluate((id) => { const st = window.__floatModels.smart(id); return st?.gen?.place ? { id: st.gen.place.f?.id ?? st.gen.place.id ?? null } : null; }, id);
check("8. The T-rex and mammoth fight in their own place", s?.where === "place" && s.arena === "trex_mammoth" && new Set(s.spots.map((x) => `${x[1]},${x[3]}`)).size === s.cells, JSON.stringify({ w: s?.where, a: s?.arena, l: s?.loaded, pl }));
await el("[data-sandrounds-grid]"); await page.waitForTimeout(600); if ((await R()).view !== "grid") await el("[data-sandrounds-grid]");
await page.waitForTimeout(3000); await shot("5-place");
smooth.place = await frames(6000);
await pick(s.spots[0][0]); await page.waitForTimeout(3500); await shot("5-one");
check("8b. Pressing one goes close to it", (await R()).view === "one");

}
/* ---- 6. a picture round, answered in the sandbox */
await el("[data-sandrounds-close]"); await page.waitForTimeout(2500);
/* ---- 7. smoothness on this PC (the graphics card draws, as on J's), on arrival */
await el("[data-sandrounds-greet]"); s = await until(R, (x) => x.arriving && x.loaded === x.cells, 300_000); await page.waitForTimeout(3000);
smooth.arrival = await frames(8000);
await el("[data-sandrounds-board]"); await page.waitForTimeout(700);
const icons = await page.evaluate((id) => ({ n: document.querySelectorAll("[data-sandrounds-icon]").length, it: !!document.querySelector(`[data-id="${id}"]`), board: !!document.querySelector("[data-sandrounds-board]") }), WORDS.id);
await el(`[data-id="${WORDS.id}"]`); await page.waitForTimeout(1500);
const w = await page.evaluate(() => ({ panel: !!document.querySelector("[data-sandrounds-picture]"), answers: document.querySelectorAll("[data-sandrounds-pic-choose]").length, rail: !!document.querySelector("[data-rate-rail]") }));
if (!w.panel) { console.log("  icons", JSON.stringify(icons)); await shot("6-no-panel"); }
const said = w.panel ? await page.textContent("[data-sandrounds-picture]", { timeout: 5000 }).catch(() => "") : "";
check("9. A picture round opens in the sandbox, rated at the side", w.panel && w.rail && !!said, JSON.stringify(w));
await page.mouse.move(5, 400); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(300);
const k2 = w.panel ? await page.getAttribute("[data-sandrounds-picture]", "data-sandrounds-picture", { timeout: 5000 }).catch(() => null) : null;
check("9b. The arrow steps to the next option", k2 === WORDS.options[1].key, k2);
await page.keyboard.down("Space"); await page.waitForTimeout(300); const k3 = await page.getAttribute("[data-sandrounds-picture]", "data-sandrounds-picture", { timeout: 5000 }).catch(() => null); await page.keyboard.up("Space"); await page.waitForTimeout(300); const k4 = await page.getAttribute("[data-sandrounds-picture]", "data-sandrounds-picture", { timeout: 5000 }).catch(() => null);
check("9c. Space held shows the one before; let go, back", k3 === WORDS.options[0].key && k4 === WORDS.options[1].key, `${k3} ${k4}`);
await shot("6-words");
{ const d = await page.$("[data-sandrounds-pic-drawing]"); if (d) { await d.click(); await page.waitForTimeout(400); check("9e. His drawing shows behind its button", (await page.getAttribute("[data-sandrounds-pic-drawing]", "data-sandrounds-pic-drawing")) === "1"); await shot("6-drawing"); await d.click(); } else console.log("  (this round has no drawing of his)"); }
let o = await clean(); check("9d. It overlaps nothing", !o, o);
await el("[data-sandrounds-pic-close]");

console.log("  frames", JSON.stringify(smooth));
fs.writeFileSync(path.resolve("../handovers/open/sandstage2-frames.json"), JSON.stringify({ at: new Date().toISOString(), ...smooth }, null, 1));
check("10. Smooth: half the frames come within 34 ms (30 a second) in each view", Object.values(smooth).every((x) => x.p50 <= 34), JSON.stringify(smooth));
o = await clean(); check("11. Nothing overlaps", !o, o);
check("No errors on the page", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close(); done();
