#!/usr/bin/env node
/**
 * 💍 ITEMFIX live (J, 15 Dec 2026: "it thinks my gold blcok is nesting, and my rings are for some reason letting villagers
 * be because they ate? they should only be items and should be viewed only in my hand and it should be droppable and
 * viewable in the 3d view off the ground with the view in the background lets polish teh anvil guys forge animations").
 *
 * His sandbox again: the gold block as the view's model, two of his rings, a second block and a wolf (the one creature).
 *   1. Neither the blocks nor the rings get a mind, a hunger, a creature's clip or a line; the wolf still does.
 *   2. A ring is in your hand in first person, and on your fist from behind (F5); never standing in the world alone.
 *   3. Q drops it: it lands and lies on the ground; walking onto it picks it up.
 *   4. A dropped item opens in 3D off the ground (turn, zoom) while the sandbox keeps running.
 *   5. A block stands square in its cell, one block big, still, and you cannot walk into it.
 *   6. The smith's blows land on the work, with sparks and a glow, and his hammer arm never jumps.
 * A picture of each with SHOTS=<dir>.
 *
 *   PW_DEV=3846 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/itemfix-live.mjs http://localhost:3846
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3846").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(120_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
/* a quiet feed: no round arriving mid-test takes the view (they open on arrival, by design) */
const feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] };
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed }) }));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (route.request().method() === "POST") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: '{"ok":true}' });
  const p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? path.join(LANTERNS, p) : "";
  if (file && fs.existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
  return route.abort();
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|anvil)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.sandbox; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(150); } return s; };
const src = (p) => ({ name: p.split("/").pop().replace(/\.glb$/, ""), ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}` });
const GOLD_A = src("textures/lightlab/models/gold_block_A.glb"), GOLD_B = src("textures/lightlab/models/gold_block_B.glb");
const RING = src("creatures/ringten/ringten_photo.glb"), RING2 = src("creatures/ringten/ringten_big.glb"), WOLF = src("creatures/wolf/wolf_r1.glb");
/* the stage itself, inside the page */
const S = (fn, arg) => page.evaluate(([id, fn, arg]) => { const st = window.__floatModels.smart(id); return st ? (0, eval)(`(${fn})`)(st, arg) : null; }, [id, fn.toString(), arg ?? null]);

const id = await F("sandbox", [GOLD_A, RING, RING2, GOLD_B, WOLF]);
const loaded = await until(() => S((st) => ({ world: !!st.world, guests: st.guests.map((g) => g.name), shelf: st.anvil?.shelf.map((x) => x.name) ?? [] })), (x) => x.world && x.guests.length >= 2 && x.shelf.length >= 2, 300_000);
check("0. The sandbox opens: the block in the middle, the rings on the shelf, the block and the wolf in the world", !!loaded?.world && loaded.shelf.some((n) => /ringten/.test(n)), JSON.stringify(loaded));
await page.waitForTimeout(4000);

/* 1 */
const minds = await S((st) => {
  const out = { mainItem: st.mainIsItem(), mainBlock: st.mainIsBlock(), life: !!st.life, guests: [] };
  for (const g of st.guests) out.guests.push({ name: g.name, item: g.item, block: g.block, smart: !!g.smart, says: g.thinks(), made: (g.clips ?? []).map((c) => c.name).filter((n) => /^made_|eat|sleep|walk/i.test(n)), auto: g.auto });
  return out;
});
const things = minds?.guests.filter((g) => /gold|ring/i.test(g.name)) ?? [], wolf = minds?.guests.find((g) => /wolf/i.test(g.name));
check("1. No mind for a block or a ring: no hunger, no creature clip, no line; the wolf still has one",
  !!minds && minds.mainItem && minds.mainBlock && !minds.life && !minds.guests.some((g) => /ring/i.test(g.name)) && things.length >= 1 && things.every((g) => g.item && !g.smart && !g.says && !g.made.length && !g.auto) && !!wolf && !wolf.item && wolf.auto,
  JSON.stringify(minds));
await shot("1-no-minds");

/* 5 */
const cells = async () => S((st) => ({ main: st.root ? [st.root.position.x, st.root.position.y, st.root.position.z].map((v) => Math.round(v * 1000) / 1000) : null, cells: st.blockCells(), guests: st.guests.filter((g) => g.block).map((g) => [g.base.x, g.base.y, g.base.z, g.size].map((v) => Math.round(v * 1000) / 1000)) }));
const c0 = await cells(); await page.waitForTimeout(3000); const c1 = await cells();
const square = (v) => Math.abs(v - Math.floor(v) - 0.5) < 0.02;
check("5. A block stands square in its cell and stays still", !!c0 && JSON.stringify(c0.main) === JSON.stringify(c1.main) && JSON.stringify(c0.guests) === JSON.stringify(c1.guests) && c1.guests.every((g) => square(g[0]) && square(g[2])) && c1.cells.length >= 1, JSON.stringify({ c0, c1 }));

/* Play */
await F("fly", id, "walk");
await page.waitForTimeout(1500);
const cell = c1.cells[0];
await F("playPlace", id, cell[0] + 0.5, cell[1] + 1.62, cell[2] + 0.5, 0, 0);
await page.waitForTimeout(1200);
const out = await S((st, c) => { const P = st.flyer.player; return { x: P.x, z: P.z, feet: P.y - 1.62, inside: Math.floor(P.x) === c[0] && Math.floor(P.z) === c[2] && Math.floor(P.y - 1.62 + 0.05) === c[1] }; }, cell);
check("5b. The block is solid: walked into its cell you are pushed out or stand on it", !!out && !out.inside, JSON.stringify({ out, cell }));
await shot("5-block");

/* 2 */
const ringId = await S((st) => { const r = st.anvil.shelf.find((x) => /ringten_photo/.test(x.url)); return r?.id ?? null; });
await S((st, rid) => { void st.anvil.show(rid); }, ringId);
await until(() => S((st) => st.anvil.now?.name ?? null), (n) => n === "ringten_photo", 60_000);
await S((st) => st.anvil.forge.finish?.(false));
await S((st) => { st.followId = "main"; st.holdItem(); });
const handNow = () => S((st) => { const k = st.playKit(); return k ? { held: k.hotbar.held.id, kind: k.hotbar.held.kind, worn: k.holdsWorn(), loaded: !!k.worn?.hands?.item?.root, holding: st.holding?.id ?? null, onAnvil: st.anvil.holder.visible, playing: st.playState().playing, forge: st.anvil.forge.state().busy } : null; });
await until(handNow, (x) => x.loaded, 90_000);
await S((st) => { st.wakeFights?.(); st.rest?.(false); });
await page.waitForTimeout(1500);
const hand = await handNow();
check("2. The ring is in your hand in first person, worn on the fist, and not out in the world", !!hand && hand.kind === "ring" && hand.worn && hand.loaded && !hand.onAnvil, JSON.stringify(hand));
await page.waitForTimeout(800); await shot("2-first-person");
await page.keyboard.press("F5");
const third = await until(() => F("charge", id), (x) => x?.third?.you?.holds, 60_000);
check("2b. F5: the ring on your fist from behind", !!third?.third?.you?.holds && third.third.you.kind === "ring", JSON.stringify(third?.third ?? null));
await page.waitForTimeout(800); await shot("2b-third-person");
await page.keyboard.press("F5"); await page.keyboard.press("F5");
await page.waitForTimeout(500);

/* 3 */
const before = await S((st) => { const P = st.flyer.player; return [P.x, P.y, P.z]; });
await page.keyboard.press("KeyQ");
const fell = await until(() => S((st) => { const a = st.anvil; return { ground: a.ground ? a.ground.toArray() : null, state: a.state, y: a.holder.position.y, shown: a.holder.visible, held: st.playKit()?.hotbar.held.kind, top: a.group.position.y + 1 }; }), (x) => x.ground && x.state === "lying", 30_000);
check("3. Q: it leaves your hand, falls and lies on the ground (not on the anvil)", !!fell?.ground && fell.state === "lying" && fell.shown && fell.held === "hand" && Math.abs(fell.y - fell.ground[1]) < 0.3, JSON.stringify(fell));
await shot("3-dropped");

/* 4 */
const t0 = await S((st) => st.mixClock?.() ?? st.clock?.elapsedTime ?? performance.now());
const lift = await S((st) => { const ok = st.anvil.lift(); st.anvil.spin(80, 20); st.anvil.zoom(0.8); return ok; });
const right = await S((st) => ({ near: st.camera.position.distanceTo(st.anvil.holder.position), follow: st.follow ?? null }));
await page.waitForTimeout(1500);
const up = await S((st) => { const a = st.anvil; return { state: a.state, over: a.holder.position.y - (a.ground?.y ?? 0), groundY: a.ground?.y ?? null, paused: st.paused, wolf: st.guests.find((g) => /wolf/i.test(g.name))?.mixer.time ?? null, dist: st.camera.position.distanceTo(st.controls.target), near: st.camera.position.distanceTo(a.holder.position), follow: st.follow ?? null, flyFollow: st.flyFollow ?? null, fly: !!st.flyer?.on, followId: st.followId, view: st.forgeView ?? !!a.forge.view }; });
await page.waitForTimeout(1200);
const wolfLater = await S((st) => st.guests.find((g) => /wolf/i.test(g.name))?.mixer.time ?? null);
check("4. Looked over: it lifts off the ground, turns and comes near, and the sandbox runs on behind it", lift && up?.state === "up" && up.over > 0.2 && up.over < 0.8 && !up.paused && up.near < 3 && wolfLater !== null && up.wolf !== null && wolfLater > up.wolf, JSON.stringify({ up, right, wolfLater }));
await shot("4-look-over");
await S((st) => st.anvil.leave());
await until(() => S((st) => st.anvil.state), (s) => s === "lying", 20_000);

/* 3b: pick it up */
await page.waitForTimeout(1000);
const g = await S((st) => st.anvil.ground?.toArray() ?? null);
await F("playPlace", id, g[0] + 0.1, g[1] + 1.62, g[2] + 0.1, 0, 0);
const back = await until(() => S((st) => ({ ground: !!st.anvil.ground, held: st.playKit()?.hotbar.held.kind, holding: st.holding?.id ?? null })), (x) => !x.ground && x.held === "ring", 20_000);
check("3b. Walk onto it and it is in your hand again", !!back && !back.ground && back.held === "ring", JSON.stringify({ back, g, before }));
await shot("3b-picked-up");

/* 6 */
await F("land", id, false).catch(() => {});
await page.waitForTimeout(800);
await page.evaluate(() => localStorage.removeItem("polio.anvil.seen.v1"));
await S((st) => { st.anvil.forge.finish?.(false); st.anvil.clear(); });
await S((st, rid) => { void st.anvil.show(rid); }, await S((st) => st.anvil.shelf.find((x) => /ringten_big/.test(x.url))?.id ?? null));
await until(() => S((st) => st.anvil.now?.name ?? null), (n) => n === "ringten_big", 60_000);
/* every frame, in the page: how far in his hammer arm is (a pop is a change faster than its own easing) */
await S((st) => { const log = (window.__armLog = []); let last = performance.now(); const tick = () => { const now = performance.now(), f = st.anvil?.forge?.state(); if (f) log.push({ dt: (now - last) / 1000, arm: f.arm, step: f.step }); last = now; if (log.length < 4000 && !window.__armStop) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
await S((st) => st.anvil.forge.again());
/* the picture: the smith at his anvil, from the side */
await page.waitForTimeout(300);
await S((st) => { const own = st.anvil.forge.own.position, s = st.anvil.forge.home; const m = [(own.x + s.x) / 2, own.y + 1, (own.z + s.z) / 2], side = [own.z - s.z, 0, s.x - own.x], l = Math.hypot(side[0], side[2]) || 1; st.setViewAt([m[0] + (side[0] / l) * 2.6, m[1] + 0.9, m[2] + (side[2] / l) * 2.6], m); });
const arms = [], misses = [];
let glowSeen = 0, sparks = 0;
const forged = await until(() => S((st) => { const f = st.anvil.forge.state(); return { busy: f.busy, step: f.step, strikes: f.strikes, miss: f.miss, glow: f.glow, arm: f.arm, sparks: st.anvil.forge.sparks?.mesh.visible ?? false }; }), (x) => { if (x.arm !== undefined) arms.push(x.arm); if (x.miss !== null && x.step === "strike") misses.push(x.miss); glowSeen = Math.max(glowSeen, x.glow ?? 0); if (x.sparks) sparks++; return x.step === "strike" && x.strikes >= 2; }, 120_000);
await page.waitForTimeout(150); await shot("6-forge-strike");
const rest = await until(() => S((st) => st.anvil.forge.state()), (x) => { if (x.arm !== undefined) arms.push(x.arm); if (x.miss !== null && x.step === "strike") misses.push(x.miss); glowSeen = Math.max(glowSeen, x.glow ?? 0); return !x.busy || x.step === "carry"; }, 120_000);
const armLog = await page.evaluate(() => { window.__armStop = true; return window.__armLog; });
let jump = 0; for (let i = 1; i < armLog.length; i++) jump = Math.max(jump, Math.abs(armLog[i].arm - armLog[i - 1].arm) - (1 - Math.exp(-armLog[i].dt * 9)));
const last = misses.at(-1);
check("6. The smith's blows land on the work (head within a few pixels), with sparks and a glow; his hammer arm eases in and out",
  !!forged && forged.strikes >= 2 && last !== undefined && misses.every((m) => m < 0.08) && glowSeen > 0.2 && sparks > 0 && jump < 0.03 && arms.some((a) => a > 0.9) && (rest?.arm ?? 1) < 0.9,
  JSON.stringify({ aim: rest?.aim, strikes: forged?.strikes, misses: [...new Set(misses)].slice(-4), glowSeen, sparks, jump, armsMax: Math.max(...arms), armEnd: rest?.arm }));

check("7. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
done();
