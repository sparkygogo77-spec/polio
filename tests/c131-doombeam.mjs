#!/usr/bin/env node
/**
 * ☄️ C131DOOMBEAM: Doom's beam bursts what it touches, with J's cross rune.
 *   Sums (no address): contact breaks the same frame, as wide as the ravine; right through a wall; a fast sweep skips nothing;
 *   over the budget the rest comes next frame; two players with the same aims have the same blocks gone after every frame.
 *   With an address, the real sandbox: a house and trees swept by all three beams, frames a second, and the rune button.
 *   node tests/c131-doombeam.mjs
 *   PW_DEV=3940 node --import ../shared/pw-args.mjs tests/c131-doombeam.mjs http://localhost:3940      (SHOTS=<folder>; FPS_ONLY=1: only the numbers)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as THREE from "three";
import { BlockEdits } from "../src/features/play/blocks.ts";

let bad = 0; const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const BASE = process.argv[2]?.replace(/\/$/, ""), FPS_ONLY = !!process.env.FPS_ONLY;

if (!FPS_ONLY) {
  const { BeamCut, cutHalf, isEarth } = await import("../src/features/skins/doom/rend.ts"), { FEELS } = await import("../src/features/skins/doom/feels.ts");
  const ONE = { width: 1, glow: 1, light: 1, ruin: 1, speed: 1, shake: 1 }, half = cutHalf(FEELS[0], ONE);
  ok(half === 1, "Rift cuts three wide");
  ok(isEarth("grass", 3, 4) && !isEarth("oak_planks", 3, 9) && !isEarth("stone", 6, 4) && !isEarth("leaves", 3, 9), "land is the ravine's; planks, trees and placed blocks burst");
  const world = { solid: (x, y) => y < 0, heightAt: () => 0, blockAt: () => "grass" }, eye = new THREE.Vector3(0.5, 4.5, 0.5);
  const scene = () => { const e = new BlockEdits(); for (const z of [-12, -15]) for (let x = -20; x <= 20; x++) for (let y = 0; y < 10; y++) e.own.set(`${x},${y},${z}`, { x, y, z, kind: "oak_planks", colour: "#a07840", placed: true }); return e; };
  const dirAt = (x, z = -11.5) => new THREE.Vector3(x + 0.5, 4.5, z).sub(eye).normalize();
  const player = () => { const e = scene(), cut = new BeamCut(); return { e, cut, frame: (dir, most = 260) => { if (dir) cut.aim(eye, dir, 60); return cut.run(e, world, half, most, (at) => { if (!e.solid(world, ...at)) return false; e.breakAt(world, at, "block", true); return true; }, (t) => (isEarth(t.kind, t.at[1], 0) ? "leave" : "go")); } }; };
  const gone = (p, x, y, z) => !p.e.solid(world, x, y, z);
  { const p = player(); p.frame(dirAt(0)); let all = true, more = false; for (const z of [-12, -15]) for (let x = -1; x <= 1; x++) for (let y = 3; y <= 5; y++) all &&= gone(p, x, y, z); for (const [x, y] of [[2, 4], [-2, 4], [0, 6], [0, 2]]) more ||= gone(p, x, y, -12);
    ok(all, "one frame: three by three gone from the wall and the one behind it"); ok(!more, "and no wider than the ravine"); }
  { let least = 9; for (let i = 0; i < 20; i++) { const p = player(), d = new THREE.Vector3(0.5 - 0.48 + (i % 5) * 0.24, 4.02 + Math.floor(i / 5) * 0.32, -11.5).sub(eye).normalize(); p.frame(d); let n = 0; for (let x = -1; x <= 1; x++) for (let y = 3; y <= 5; y++) if (gone(p, x, y, -12)) n++; least = Math.min(least, n); } ok(least === 9, "wherever in the block the light lands: always the whole three by three", String(least)); }
  { const p = player(); p.frame(dirAt(-14)); p.frame(dirAt(14)); let miss = 0; while (p.cut.lines.length) p.frame(null); for (let x = -14; x <= 14; x++) for (let y = 3; y <= 5; y++) if (!gone(p, x, y, -12)) miss++; ok(miss === 0, "28 blocks swept in one frame: one clean cut, none skipped", String(miss)); }
  { const p = player(); p.frame(dirAt(-14), 40); const n = p.frame(dirAt(14), 40); ok(n < 80 && p.cut.lines.length > 0, "a small budget holds the frame"); for (let i = 0; i < 60 && p.cut.lines.length; i++) p.frame(null, 40); let miss = 0; for (let x = -14; x <= 14; x++) if (!gone(p, x, 4, -12)) miss++; ok(miss === 0, "and the rest follows, none lost"); }
  { const a = player(), b = player(); let same = true; for (let i = 0; i <= 40; i++) { const d = dirAt(Math.sin(i / 5) * 12); a.frame(d); b.frame(d.clone()); same &&= [...a.e.broken].sort().join() === [...b.e.broken].sort().join(); } ok(same && a.e.broken.size > 100, `two players, the same aims: the same ${a.e.broken.size} blocks gone after every frame`); }
  { const p = player(), t0 = performance.now(); for (let i = 0; i <= 60; i++) p.frame(dirAt(Math.sin(i / 6) * 14)); console.log("     a swept frame's breaking takes", ((performance.now() - t0) / 61).toFixed(2), "ms"); }
}

if (BASE) {
  const { chromium } = await import("playwright-core"), { readBoard, seedBoard } = await import("./lib/board.mjs"), SHOTS = process.env.SHOTS; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ timeout: 0 }), page = await browser.newPage({ viewport: { width: 1100, height: 680 } }), errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.route("http://127.0.0.1:47821/**", async (route) => { const q = new URL(route.request().url()); if (q.pathname === "/projects/model") { const p = path.join(os.homedir(), "Documents/LanternLive", q.searchParams.get("path") ?? ""); if (fs.existsSync(p)) return route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: fs.readFileSync(p) }); } await route.abort(); });
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.doom.sigil", "polio.doom.feel.v2"]) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 }); await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 500 }); await page.waitForTimeout(1500);
  const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]), until = async (fn, ms = 150000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(200); } return v; }, shot = async (n, panels = false) => { if (!SHOTS) return; const tag = panels ? null : await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" }); await page.screenshot({ path: `${SHOTS}/${n}.png`, timeout: 90_000 }).catch(() => {}); await tag?.evaluate((t) => t.remove()); };
  const id = await F("sandbox", [{ name: "mammoth_r1_t3", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/mammoth/mammoth_r1_t3.glb"), ext: "glb" }]);
  const st = await until(async () => { const s = await F("sandboxState", id); return s?.mainAt ? s : null; }, 300_000); ok(!!st, "the sandbox opens"); if (!st) { await browser.close(); process.exit(1); }
  await page.waitForTimeout(2000); await page.locator("[data-model-game]:visible").first().evaluate((b) => b.click(), null, { timeout: 120_000 }); await until(() => F("playHand", id));
  /* a plank house (9 by 9, 6 tall, a roof) and four trees behind it, made of the sandbox's own blocks */
  const build = () => page.evaluate(([id, m]) => {
    const k = window.__floatModels.smart(id).playKit(), w = k.ctx.world, taken = (window.__c131 ??= []), far = { x: 1e9, feet: 1e9, z: 1e9 };
    /* flat dry ground no other house stands on, nearest first (the same spots every run) */
    let X = 0, Z = 0, g = 0, found = false;
    for (let r = 24; r < 150 && !found; r += 6) for (let i = 0; i < 24 && !found; i++) { const x = Math.floor(m[0] + Math.cos((i / 24) * 6.283) * r), z = Math.floor(m[m.length - 1] + Math.sin((i / 24) * 6.283) * r) + 12; if (taken.some((t) => Math.abs(t[0] - x) < 26 && Math.abs(t[1] - z) < 32)) continue; let lo = 1e9, hi = -1e9, wet = false; for (let a = -10; a <= 10; a += 2) for (let b = -24; b <= 2; b += 2) { const h = w.heightAt(x + a + 0.5, z + b + 0.5); lo = Math.min(lo, h); hi = Math.max(hi, h); wet ||= w.waterAt(x + a + 0.5, z + b + 0.5) !== null; } if (!wet && hi - lo <= 2) { X = x; Z = z; g = Math.ceil(hi); found = true; } }
    if (!found) return null; taken.push([X, Z]);
    const put = (x, y, z, id, colour) => k.edits.place({ at: [x, y, z], face: [0, 0, 0], dist: 0, kind: "block" }, { id, label: id, kind: "block", colour, top: colour }, far);
    /* a step to stand on, so your eye is always the same height up the wall */
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) for (let y = g - 3; y < g; y++) put(X + x, y, Z + z, "oak_planks", "#9c7b48");
    for (let x = -4; x <= 4; x++) for (let z = -8; z <= 0; z++) for (let y = 0; y < 7; y++) if (y === 6 || Math.abs(x) === 4 || z === -8 || z === 0) put(X + x, g + y, Z - 10 + z, "oak_planks", (x + y + z) % 2 ? "#a88752" : "#9c7b48");
    for (const x of [-9, -5, 5, 9]) { for (let y = 0; y < 6; y++) put(X + x, g + y, Z - 20, "log", "#6b5233"); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = 4; y < 8; y++) if (a || b || y > 5) put(X + x + a, g + y, Z - 20 + b, "leaves", y % 2 ? "#4c8a2a" : "#417a24"); }
    return { X, Z, g, hits: k.edits.own.size };
  }, [id, st.mainAt]);
  const left = (s, z, y) => page.evaluate(([id, s, z, y]) => { const k = window.__floatModels.smart(id).playKit(), w = k.ctx.world, out = []; for (let x = -3; x <= 3; x++) if (k.edits.solid(w, s.X + x, y, s.Z + z)) out.push(x); return out; }, [id, s, z, y]);
  /* sweeps left and right in the page itself, a turn each frame, and times every frame */
  const sweep = (ms, wide) => page.evaluate(([id, ms, wide]) => new Promise((done) => { const F = window.__floatModels, t0 = performance.now(), gaps = []; let was = t0; window.__cost.length = 0; F.playAttack(id, true); const f = () => { const t = performance.now(); gaps.push(t - was); was = t; if (t - t0 > ms) { F.playAttack(id, false); gaps.shift(); const s = [...gaps].sort((a, b) => a - b); const cost = window.__cost.reduce((a, b) => a + b, 0) / gaps.length; return done({ mid: Math.round(s[Math.floor(s.length / 2)] * 10) / 10, cost: Math.round(cost * 100) / 100, fps: Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)), slow: Math.round(s[Math.floor(s.length * 0.95)]), worst: Math.round(s[s.length - 1]) }); } F.playLook(id, Math.sin(((t - t0) / 1000) * 3) * wide, 0); requestAnimationFrame(f); }; requestAnimationFrame(f); }), [id, ms, wide]);
  const equip = (item) => page.evaluate(([id, item]) => { const k = window.__floatModels.smart(id).playKit(); k.hotbar.pick(item); k.equip(k.hotbar.held); return k.hotbar.held.id; }, [id, item]);
  /* the first shot of the visit, at the sky (its light is built then): timed by itself */
  await equip("doom_gauntlet"); await page.waitForTimeout(1500);
  { const r = await page.evaluate((id) => new Promise((done) => { const F = window.__floatModels; let was = performance.now(), worst = 0; const t0 = was; F.playLook(id, 0, 1); F.playAttack(id, true); const f = () => { const t = performance.now(); worst = Math.max(worst, t - was); was = t; if (t - t0 > 2500) { F.playAttack(id, false); return done(Math.round(worst)); } requestAnimationFrame(f); }; requestAnimationFrame(f); }), id); console.log(`FPS first shot: worst frame ${r} ms`); }
  const BEAMS = [["doom_gauntlet", "gauntlet"], ["doom_twin", "twin"], ["doom_air", "air"]];
  /* what the beam's own work costs a frame, apart from how busy this PC is */
  await page.evaluate((id) => { const k = window.__floatModels.smart(id).playKit(); window.__cost = []; for (const o of [k.doom, k.beamLab, k.edits]) { const name = o === k.edits ? "step" : "frame", was = o[name].bind(o); o[name] = (...a) => { const t = performance.now(), r = was(...a); window.__cost.push(performance.now() - t); return r; }; } }, id);
  for (const [item, name] of FPS_ONLY ? [...BEAMS, ...BEAMS] : BEAMS) {
    const s = await build(); ok(!!s, "flat ground for a house"); if (!s) break; ok((await equip(item)) === item, `${name} beam in hand`);
    await F("playPlace", id, s.X + 0.5, s.g + 1.7, s.Z + 0.5, 0, 0); await page.waitForTimeout(1500); if (name === "gauntlet") await shot("before");
    const r = await sweep(4000, 0.34); console.log(`FPS ${name}: ${r.fps} a second, middle frame ${r.mid} ms, the beam's own work ${r.cost} ms a frame, slowest twentieth ${r.slow} ms, worst ${r.worst} ms`);
    await page.waitForTimeout(500); await shot(`house_${name}`);
    if (FPS_ONLY) continue;
    const y = Math.floor((await F("flyState", id)).pos[1]); ok(!(await left(s, -10, y)).length && !(await left(s, -18, y)).length, `${name}: the front and back wall of the house are cut clean across`, JSON.stringify([await left(s, -10, y), await left(s, -18, y)]));
    /* one press on fresh blocks: how long until the first is gone */
    const f = await build(); if (!f) { ok(false, "flat ground for the contact check"); break; } await F("playPlace", id, f.X + 0.5, f.g + 1.7, f.Z + 0.5, 0, 0); await page.waitForTimeout(900); f.eye = Math.floor((await F("flyState", id)).pos[1]);
    const first = await page.evaluate(([id, f]) => new Promise((done) => { const F = window.__floatModels, k = F.smart(id).playKit(); const all = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (k.edits.solid(k.ctx.world, f.X + x, f.eye + y, f.Z - 10)) all.push([f.X + x, f.eye + y, f.Z - 10]); let frames = 0; const t0 = performance.now(); F.playAttack(id, true); const step = () => { frames++; const cells = all.filter((c) => k.edits.solid(k.ctx.world, ...c)); if (cells.length < all.length || frames > 300) return done({ ms: Math.round(performance.now() - t0), frames, of: all.length, left: cells.length, on: k.doom.info().on, reach: k.doom.info().reach, at: k.ctx.eye.toArray() }); requestAnimationFrame(step); }; requestAnimationFrame(step); }), [id, f]);
    ok(first.left === 0 && first.of >= 6, `${name}: the first frame it breaks anything, all ${first.of} blocks of its width are gone (${first.ms} ms from the press, the light's own travel)`, JSON.stringify(first)); await page.waitForTimeout(350); await shot(`contact_${name}`); await F("playAttack", id, false); await page.waitForTimeout(300);
  }
  if (!FPS_ONLY) {
    await equip("doom_gauntlet"); await page.evaluate(() => { localStorage.setItem("polio.sandbox.layout.v1", "icons"); window.dispatchEvent(new Event("polio:pane-layout")); }); await page.waitForTimeout(800);
    await page.locator('[data-sandbox-panel-icon="hand"]').evaluate((b) => b.click()); await page.waitForTimeout(500);
    if (!(await page.locator("[data-doom-rune]").count())) await page.locator("[data-hand-panel] button", { hasText: /beam/i }).first().evaluate((b) => b.click());
    const rune = page.locator("[data-doom-rune]"); ok((await rune.getAttribute("data-doom-rune")) === "0" && /Cross/.test(await rune.innerText()), "the rune starts as J's Cross");
    const px = () => page.evaluate((id) => { const m = window.__floatModels.smart(id).playKit().doom.kit.runes[0].rings[0].material.uniforms.uMap.value.image; const d = m.getContext("2d").getImageData(m.width / 2 + 20, m.height / 2, 1, 1).data[3]; return d; }, id);
    await F("playAttack", id, true); await page.waitForTimeout(500); ok((await px()) > 200, "and is on the hand"); await shot("rune_cross"); await shot("rune_panel", true);
    await rune.evaluate((b) => b.click()); await page.waitForTimeout(200); ok((await px()) < 50, "pressed: another style is on the hand at once"); ok((await page.evaluate(() => localStorage.getItem("polio.doom.sigil"))) === "1", "and it is kept"); await shot("rune_iris");
    await page.locator("[data-doom-rune-cross]").evaluate((b) => b.click()); await page.waitForTimeout(200); ok((await px()) > 200, "back to Cross in one press"); await F("playAttack", id, false);
    const { panelBoxes, overlaps } = await import("./lib/no-overlap.mjs"); const o = overlaps(await panelBoxes(page)).filter((x) => JSON.stringify(x).includes("hand panel")); ok(!o.length, "the panel overlaps nothing", JSON.stringify(o));
    if (SHOTS) for (const [i, n] of [[0, "wrist"], [1, "palm"]]) { const url = await page.evaluate(([id, i]) => window.__floatModels.smart(id).playKit().doom.kit.runes[0].rings[i].material.uniforms.uMap.value.image.toDataURL(), [id, i]); fs.writeFileSync(`${SHOTS}/builder_rune_${n}.png`, Buffer.from(url.split(",")[1], "base64")); }
  }
  ok(!errors.length, "no page errors", errors.slice(0, 3).join(" | ")); await browser.close();
}
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
