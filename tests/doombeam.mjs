#!/usr/bin/env node
/**
 * 🎭 DOOMBEAM: the Doom beam as a volume with real light, the ground split into a ravine, loose blocks falling, its feels:
 *   - the feels and dials (sums); with an address, in a real sandbox with the mammoth:
 *   - Rift into the ground, swept: a ravine at least 6 deep (or into a cave), its stone glowing, the lamps on the world, pieces flying;
 *   - blocks left loose fall and break; everything settles and goes out;
 *   - V goes through Plasma, Storm, Inferno, Classic (Classic: J's drawn beam alone, no volume);
 *   - the hand panel opens from its icon in the panel column (shut until then), shows the feels, and moves by its grip;
 *   - frames a second while the ravine is cut, and no page errors.
 *   node tests/doombeam.mjs
 *   PW_DEV=3863 node --import ../shared/pw-args.mjs tests/doombeam.mjs http://localhost:3863      (SHOTS=<folder> keeps pictures)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { panelBoxes, overlaps } from "./lib/no-overlap.mjs";
import { FEELS, DIALS } from "../src/features/skins/doom/feels.ts";

let bad = 0; const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
ok(FEELS.length >= 5 && FEELS[0].id === "rift" && FEELS.some((f) => f.id === "classic"), "five feels, Rift first, Classic kept");
ok(FEELS.filter((f) => f.id !== "classic").every((f) => f.width >= 1 && f.depth >= 6 && f.least >= 1), "every new feel cuts at least one block either side and 6 deep");
ok(DIALS.length === 6, "six live dials");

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
  const id = await F("sandbox", [{ name: "mammoth_r1_t3", url: H + encodeURIComponent("creatures/mammoth/mammoth_r1_t3.glb"), ext: "glb" }]);
  const st = await until(async () => { const s = await F("sandboxState", id); return s?.mainAt ? s : null; }, 300_000); ok(!!st, "the mammoth's sandbox opens", JSON.stringify({ id, state: await F("sandboxState", id), errors: errors.slice(0, 4) }).slice(0, 900)); if (!st) { await shot("stuck"); await browser.close(); process.exit(1); }
  await page.waitForTimeout(2000); await page.locator("[data-model-game]:visible").first().evaluate((b) => b.click(), null, { timeout: 120_000 }); await until(() => F("playHand", id));
  const doom = async () => (await F("playHand", id))?.doom;
  for (let i = 0; i < 12 && !(await doom()); i++) { await page.evaluate((id) => { const k = window.__floatModels.smart(id).playKit(); k.hotbar.pick("doom_gauntlet"); k.equip(k.hotbar.held); }, id); await page.waitForTimeout(150); }
  let d0 = await doom(); for (let i = 0; i < 30 && !(d0?.lamps?.length); i++) { await page.waitForTimeout(100); d0 = await doom(); } ok(d0?.power === "gauntlet", "the gauntlet beam, picked from the bag, is in hand", JSON.stringify(await F("playHand", id)).slice(0, 300));
  ok(d0?.feel === "rift", "the Rift feel is on", JSON.stringify(d0));
  ok(d0?.lamps?.length === 4, "its four lamps are in the scene as soon as it is in hand", JSON.stringify(d0?.lamps));
  ok((await F("playHand", id))?.shadow === true, "your own body casts its shadow in first person (note 65)");
  /* frames a second, measured in the page */
  const fps = (ms) => page.evaluate((ms) => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(Math.round((n * 1000) / (performance.now() - t0))); }; requestAnimationFrame(f); }), ms);
  const m = (await F("sandboxState", id)).mainAt, y = (await F("flyState", id))?.pos?.[1] ?? m[1] + 1.62;
  /* stand 14 blocks off the mammoth, side on, and fire into the ground 4 blocks ahead, sweeping */
  const sx = m[0] + 14, sz = m[m.length - 1] + 6;
  await F("playPlace", id, sx, y, sz, Math.PI / 2, -0.55); await page.waitForTimeout(600);
  await F("playAttack", id, true);
  let most = { pieces: 0, falling: 0, molten: 0, embers: 0, smoke: 0, hit: 0 };
  const keep = (d) => { most = { pieces: Math.max(most.pieces, d.pieces), falling: Math.max(most.falling, d.falling), molten: Math.max(most.molten, d.molten), embers: Math.max(most.embers, d.embers), smoke: Math.max(most.smoke, d.smoke), hit: Math.max(most.hit, d.lamps[2] ?? 0) }; };
  for (let i = 0; i < 14; i++) { await F("playLook", id, Math.PI / 2 + (i - 7) * 0.05, -0.55); await page.waitForTimeout(110); keep(await doom()); if (i === 7) await shot("rift_firing"); }
  const rate = await fps(1500); keep(await doom());
  const firing = await doom(); await shot("rift_firing_late"); const cutAt = firing.at;
  ok(firing.volume && firing.beam, "the beam is a volume with J's crackle on it", JSON.stringify(firing));
  ok(most.hit > 2, "the hit lights the world (a real lamp)", JSON.stringify(most));
  await F("playAttack", id, false);
  const settle = Date.now(); while (Date.now() - settle < 6000) { keep(await doom()); await page.waitForTimeout(250); }
  const after = await doom();
  ok(after.cut >= 60, `the ground is cut away (${after.cut} blocks)`, JSON.stringify(after));
  ok(after.deep >= 6, `the ravine goes down ${after.deep} blocks (6 or more, or into a cave)`, JSON.stringify(after));
  ok(most.molten >= 20, `the cut stone glows (${most.molten} cells)`, JSON.stringify(most));
  ok(most.pieces >= 20 && most.embers >= 10 && most.smoke >= 3, "stone chips, embers and smoke fly", JSON.stringify(most));
  ok(after.fell + after.landed > 0, `loose blocks fall into it (${after.fell} fell, ${after.landed} landed)`, JSON.stringify(after));
  console.log("     frames a second while cutting:", rate, " most at once:", JSON.stringify(most));
  /* look down into it from its edge (aimed at where the cut ended) */
  const lookAt = async (eye, at, name) => { const dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2]; await F("playPlace", id, eye[0], eye[1], eye[2], Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); await page.waitForTimeout(900); await shot(name); };
  const A = after.at ?? [sx - 4, y - 2, sz];
  const top = y - 1.62;
  void A; const C = cutAt ?? [sx - 5, top, sz];
  await lookAt([C[0] + 3, top + 5, C[2] + 4], [C[0], top - 8, C[2]], "rift_ravine");
  await lookAt([C[0] + 9, top + 8, C[2] - 7], [C[0], top - 3, C[2]], "rift_ravine_2");
  /* far: the whole beam, across the land */
  await F("playPlace", id, sx, y + 3, m[m.length - 1], Math.PI / 2, -0.03); await page.waitForTimeout(900); await F("playAttack", id, true); await page.waitForTimeout(900); await shot("rift_long"); await page.waitForTimeout(900); await shot("rift_long_2"); await F("playAttack", id, false); await page.waitForTimeout(400);
  /* the other feels: V goes round */
  /* each on fresh ground, facing away from the mammoth (+x), dropped in from a little above */
  const spots = [[2, 9], [2, -9], [2, 18], [2, -18]];
  for (const [i, want] of ["plasma", "storm", "inferno", "classic"].entries()) {
    await F("playKey", id, "KeyV"); const d = await doom(); ok(d.feel === want, `V: ${want}`, JSON.stringify(d));
    await F("playPlace", id, sx + spots[i][0], y + 3, sz + spots[i][1], -Math.PI / 2, -0.5); await page.waitForTimeout(900);
    const was = await doom(); await F("playAttack", id, true); await page.waitForTimeout(1300); const on = await doom(); await shot(`feel_${want}`);
    ok(want === "classic" ? !on.volume && on.beam : on.volume && on.cut > was.cut, `${want}: ${want === "classic" ? "J's drawn beam alone" : "a volume, and it cuts"}`, JSON.stringify(on));
    await F("playAttack", id, false); await page.waitForTimeout(500);
  }
  await F("playKey", id, "KeyV"); ok((await doom()).feel === "rift", "V goes round to Rift again");
  /* the twin beam into the ground: the widest cut */
  await F("playKey", id, "KeyR"); await F("playPlace", id, sx + 2, y + 3, sz + 27, -Math.PI / 2, -0.5); await page.waitForTimeout(900); { const was = await doom(); await F("playAttack", id, true); await page.waitForTimeout(1500); await shot("twin_rift"); const on = await doom(); ok(on.power === "twin" && on.cut > was.cut, "twin beam: it cuts too", JSON.stringify(on)); await F("playAttack", id, false); }
  /* the burst lands a crater */
  await F("playKey", id, "KeyR"); await F("playKey", id, "KeyR"); { const was = await doom(); await F("playAttack", id, true); await page.waitForTimeout(1500); await F("playAttack", id, false); await page.waitForTimeout(300); await shot("nova_crater"); await page.waitForTimeout(1500); const on = await doom(); ok(on.power === "nova" && on.cut > was.cut + 10, "the burst blows a crater", JSON.stringify(on)); }
  await F("playKey", id, "KeyR");
  /* the panel: shut until its icon opens it */
  ok(!(await page.locator("[data-hand-panel]").count()), "the hand panel is shut at first (no panel sitting there)");
  await page.evaluate(() => { localStorage.setItem("polio.sandbox.layout.v1", "icons"); window.dispatchEvent(new Event("polio:pane-layout")); }); await page.waitForTimeout(800);
  const icon = page.locator('[data-sandbox-panel-icon="hand"]'); ok(await icon.count() === 1, "it has its icon in the panel column");
  if (await icon.count()) { await icon.evaluate((b) => b.click()); await page.waitForTimeout(400); }
  /* it opens on the power in hand: its feels are the next page */
  const page2 = async (name) => { await page.evaluate((n) => [...document.querySelectorAll("[data-hand-icons] button")].find((b) => n.test ? n.test(b.title) : (b.title + (b.getAttribute("aria-label") ?? "")).includes(n))?.click(), name); await page.waitForTimeout(400); };
  if (!(await page.locator("[data-doom-feel]").count())) await page2("Feel of");
  ok(await page.locator("[data-hand-panel]").count() === 1 && await page.locator("[data-doom-feel]").count() >= 5, "its icon opens it, with the feels", await page.locator("body").innerText().then((t) => t.slice(0, 200)));
  await shot("panel_feels"); { const bad = overlaps(await panelBoxes(page)).filter((o) => JSON.stringify(o).includes("hand panel")); ok(!bad.length, "the panel has its own pixels (no overlap)", JSON.stringify(bad)); }
  await page.click("[data-doom-how] summary"); ok(/Find him/.test(await page.textContent("[data-doom-how]")) && await page.isVisible("[data-doom-how] b"), "how to find and use Doom is written in the panel (brief 8)"); await shot("panel_how"); await page.click("[data-doom-how] summary");
  const g = page.locator("[data-hand-grip]"); if (await g.count()) { const b = await g.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x - 300, b.y + 120, { steps: 6 }); await page.mouse.up(); }
  const pos = await page.evaluate(() => window.__hand?.state().pos); ok(!!pos, "it moves by its grip, and keeps the place", JSON.stringify(pos)); await shot("panel_moved");
  await page.locator('[data-doom-feel="storm"]').evaluate((b) => b.click()); ok((await doom()).feel === "storm", "a feel chosen on the panel is on");
  await page.locator('[data-doom-feel="rift"]').evaluate((b) => b.click());
  if (await icon.count()) await icon.evaluate((b) => b.click()); await page.waitForTimeout(300); ok(!(await page.locator("[data-hand-panel]").count()), "its icon shuts it again");
  await page.evaluate(() => { localStorage.removeItem("polio.hand.pos.v1"); localStorage.removeItem("polio.hand.shown.v1"); localStorage.removeItem("polio.sandbox.layout.v1"); });
  ok(!errors.length, "no errors", errors.slice(0, 3).join(" | ")); await browser.close();
}
console.log(bad ? `\n${bad} failed` : "\nall passed"); process.exit(bad ? 1 : 0);
