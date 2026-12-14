#!/usr/bin/env node
/**
 * 🎭 DOOMTEN: the Iron Monarch's remade moves (sums), and with an address, his four powers fired in a real sandbox:
 *   - key 1 brings each power to your hands; R goes to the next one;
 *   - a held beam reaches the animal you look at and hurts it, and breaks the ground it is held on;
 *   - the sphere flies and bursts when you let go; the burst goes off round you and breaks the ground;
 *   - everything goes out again, and the page has no errors.
 *   node tests/doomten.mjs
 *   PW_DEV=3826 node --import ../shared/pw-args.mjs tests/doomten.mjs http://localhost:3826      (SHOTS=<folder> keeps pictures)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CLIPS, solve, unplace } from "../src/features/skins/doom/rig.ts";
import { ITEMS, POWERS, Hotbar } from "../src/features/play/hotbar.ts";

let bad = 0; const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const clip = (n) => CLIPS.find((c) => c.name === n);
{
  const c = clip("mask_off"), at = (t) => { const M = solve(c.pose(t)); return unplace(M.rightArm, M.mask.t); }, a = at(0.6), b = at(1);
  ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05, "once it is off, the mask stays where his hand holds it", JSON.stringify([a, b]));
  ok((c.pose(0.2).mask?.p ?? [0, 0, 0]).every((v) => v === 0), "it does not move before he has hold of it");
}
for (const n of ["mask_off", "hood_down", "hood_up"]) {
  const c = clip(n), N = Math.round(c.seconds * 60); let most = 0, where = "", last = null;
  for (let i = 0; i <= N; i++) { const M = solve(c.pose(i / N)), now = ["rightArm", "leftArm", "hood", "mask", "head"].flatMap((b) => M[b].t); if (last) now.forEach((v, k) => { const d = Math.abs(v - last[k]); if (d > most) { most = d; where = `${i}/${N}`; } }); last = now; }
  ok(most < 1.6, `${n}: no jump from one frame to the next (${most.toFixed(2)} of a pixel at most)`, where);
}
ok(Math.abs(clip("hood_down").pose(1).hood.r[0] + 98) < 0.01 && Math.abs(clip("hood_up").pose(0).hood.r[0] + 98) < 0.01 && Math.abs(clip("hood_up").pose(1).hood.r[0]) < 0.01, "hood up starts where hood down ends");
{ const h = new Hotbar(); h.pick("doom_gauntlet"); const seen = []; for (let i = 0; i < 4; i++) { seen.push(h.held.take); h.nextPower(); } ok(POWERS.every((p) => ITEMS.includes(p)) && seen.join() === "gauntlet,twin,sphere,nova" && h.held.take === "gauntlet", "four powers on key 1, and the next one goes round", seen.join()); }

const BASE = process.argv[2]?.replace(/\/$/, "");
if (BASE) {
  const { chromium } = await import("playwright-core"), { readBoard, seedBoard } = await import("./lib/board.mjs"), SHOTS = process.env.SHOTS;
  const browser = await chromium.launch({ timeout: 0 }), page = await browser.newPage({ viewport: { width: 960, height: 600 } }), errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (/THREE.*(shader|program)/i.test(m.text()) && m.type() === "error") errors.push(m.text().slice(0, 600)); });
  /* a dev server can reload the page when it makes another route: make them all first, and say so if it still does */
  let loads = 0; page.on("load", () => { if (/\/builder/.test(page.url()) && ++loads > 1) console.log(`the page loaded again (${loads})`); }); page.on("console", (m) => { if (/full reload/i.test(m.text())) console.log("dev server:", m.text().slice(0, 300)); });
  await page.route("http://127.0.0.1:47821/**", async (route) => { const q = new URL(route.request().url()); /* the two models come off the disk: a busy Helper dropped one */ if (q.pathname === "/projects/model") { const p = path.join(os.homedir(), "Documents/LanternLive", q.searchParams.get("path") ?? ""); if (fs.existsSync(p)) return route.fulfill({ status: 200, headers: { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" }, body: fs.readFileSync(p) }); } try { const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } }); await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) }); } catch { await route.abort(); } });
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); await seedBoard(page, readBoard("pst")); for (const r of ["/builder", "/api/lanes", "/api/studio/publish", "/api/studio/deploy", "/api/version"]) await fetch(BASE + r).then((x) => x.arrayBuffer()).catch(() => {});
  await page.evaluate(() => { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 }); await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 500 }); await page.waitForTimeout(1500);
  const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=", F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]), until = async (fn, ms = 150000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { v = await fn(); if (v) return v; await page.waitForTimeout(200); } return v; }, shot = (n) => SHOTS && page.screenshot({ path: `${SHOTS}/sandbox_${n}.png`, timeout: 90_000 }).catch(() => {});
  const id = await F("sandbox", [{ name: "mammoth_r1_t3", url: H + encodeURIComponent("creatures/mammoth/mammoth_r1_t3.glb"), ext: "glb" }, { name: "monarch_walker", url: H + encodeURIComponent("skins/monarch_walker.glb"), ext: "glb" }]);
  const st = await until(async () => { const s = await F("sandboxState", id); return s?.mainAt ? s : null; }, 300_000); ok(!!st, "the mammoth's sandbox opens", JSON.stringify({ id, state: await F("sandboxState", id), errors: errors.slice(0, 4) }).slice(0, 900)); if (!st) { await shot("stuck"); await browser.close(); process.exit(1); }
  await page.waitForTimeout(2000); await page.locator("[data-model-game]:visible").first().evaluate((b) => b.click(), null, { timeout: 120_000 }); await until(() => F("playHand", id));
  const doom = async () => (await F("playHand", id))?.doom;
  for (let i = 0; i < 12 && !(await doom()); i++) { await F("playSlot", id, 0); await page.waitForTimeout(150); }
  ok((await doom())?.power === "gauntlet", "key 1 brings the gauntlet beam to your hands", JSON.stringify(await F("playHand", id)).slice(0, 300));
  const body = await F("flyState", id), m = (await F("sandboxState", id)).mainAt, y = body?.pos?.[1] ?? m[1] + 1.62;
  const face = async (far, pitch) => { const at = (await F("sandboxState", id)).mainAt ?? m; await F("playPlace", id, at[0], Math.max(y, at[1] + 1.62), at[at.length - 1] + far, 0, pitch); await page.waitForTimeout(500); };
  for (const [i, power] of ["gauntlet", "twin"].entries()) {
    if (i) await F("playKey", id, "KeyR"); const was = await doom(); ok(was?.power === power, `${power}: in hand`);
    await face(9, 0.02); await F("playAttack", id, true); const hit = await until(async () => { const d = await doom(); return d.struck > was.struck ? d : null; }); await shot(power);
    ok(hit?.beam && hit.runes && hit.on, `${power}: the beam pours out, reaches the mammoth and hurts it`, JSON.stringify(await doom()));
    await F("playLook", id, Math.PI, -0.5); const dug = await until(async () => { const d = await doom(); return d.broke > was.broke ? d : null; }); ok(!!dug, `${power}: held on the ground, it breaks it`, JSON.stringify(await doom())); await shot(`${power}_ground`);
    await F("playAttack", id, false); ok(await until(async () => { const d = await doom(); return !d.beam && d.k === 0; }), `${power}: let go, it goes out`);
  }
  for (const power of ["sphere", "nova"]) {
    await F("playKey", id, "KeyR"); const was = await doom(); ok(was?.power === power, `${power}: in hand`); await face(power === "sphere" ? 11 : 4.5, power === "sphere" ? 0.02 : -0.1);
    await F("playAttack", id, true); await until(async () => (await doom()).charge > 0.9); await shot(`${power}_held`); await F("playAttack", id, false); const off = await until(async () => { const d = await doom(); return d.bursts ? d : null; }); await shot(`${power}_off`);
    ok(off, `${power}: it goes off`, JSON.stringify(await doom())); const end = await until(async () => { const d = await doom(); return !d.bursts && !d.shots && d.k === 0 ? d : null; }); ok(end && end.struck > was.struck, `${power}: what is near is hurt`, JSON.stringify(end)); ok(end && end.broke > was.broke, `${power}: blocks break (${(end?.broke ?? 0) - was.broke})`);
  }
  await F("playSlot", id, 0); ok(!(await doom()), "key 1 goes on to the next thing"); ok(!errors.length, "no errors", errors.slice(0, 3).join(" | ")); await browser.close();
}
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
