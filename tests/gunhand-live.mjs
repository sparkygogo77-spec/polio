#!/usr/bin/env node
/**
 * GUNS=a,b: only those rounds; THINGS=lantern or ring: B on those instead (each best in a run of its own).
 * 🔫 GUNHAND live: plays with three guns in a real Builder: Mark up holds them still, a part is picked in the hand, its look
 * changes there, it reloads, floats before your eyes, and a head comes apart.
 *   PW_DEV=3817 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/gunhand-live.mjs http://localhost:3817
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3817").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", HANDOVERS = path.resolve("../handovers"), SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(process.env.LANES ?? path.join(HANDOVERS, "lanes.json"), "utf8").replace(/^\uFEFF/, ""));
const want = ["gundepth-1", "blockset-an94-1", "gun1911b-1"];
const FEED = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: want.map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; r.options = r.options.slice(0, 3); return r; }) };
const browser = await chromium.launch({ timeout: 0 });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } }), posts = [];
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), m = r.request().method(), headers = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(b) });
  if (m === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (m === "POST") { posts.push(u.pathname); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const file = u.pathname.startsWith("/lanes/file/") ? path.join(HANDOVERS, decodeURIComponent(u.pathname.slice(12)).replace(/^handovers\//, "")) : u.pathname === "/projects/model" ? path.join(LANTERNS, (u.searchParams.get("path") ?? "").replace(/^(guns|things)\//, "")) : "";
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({ status: 200, headers: { ...headers, "content-type": /glb$/.test(file) ? "model/gltf-binary" : /png$/.test(file) ? "image/png" : "image/webp" }, body: fs.readFileSync(file) });
  return r.fulfill({ status: 404, headers, body: "" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* a blank page */ } });
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(180_000); page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 84, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 180_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
/** A real press of the mouse, in the middle of a thing nothing covers. */
const press = async (sel) => {
  const e = page.locator(sel).first(); await e.waitFor({ state: "attached" }); await e.scrollIntoViewIfNeeded().catch(() => {});
  const b = await e.boundingBox(); if (!b) return false;
  const free = await page.evaluate(([q, x, y]) => { const a = document.elementFromPoint(x, y), w = document.querySelector(q); return !!a && !!w && (w.contains(a) || a.contains(w)); }, [sel, b.x + b.width / 2, b.y + b.height / 2]);
  if (!free) console.log(`  (${sel} is covered)`);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); return free;
};

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|charge|skins|hand|anvil)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]") && !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });

  const st = (fn, arg) => page.evaluate(([src, a]) => { const id = document.querySelector("[data-float-model]")?.getAttribute("data-float-model"), s = id && window.__floatModels.smart(id); return s ? (0, eval)("(" + src + ")")(s, a) : null; }, [fn.toString(), arg]);
  const gun = () => st((s) => s.playKit()?.state().gun ?? null);
  /* the sandbox on that gun, then what the Play key does */
  const hold = async (id) => {
    const glb = all.iterations.find((x) => x.id === id).options[0].glb.split("/LanternLive/")[1].replace(/\.glb$/, ".baked.glb"), file = fs.existsSync(path.join(LANTERNS, glb)) ? glb : glb.replace(".baked", "");
    await page.evaluate(([name, url]) => { window.__floatModels.sandbox([{ name, url }]); }, ["gun_" + path.basename(file), "http://127.0.0.1:47821/projects/model?path=" + encodeURIComponent("guns/" + file)]);
    await until(() => st((s, n) => !!(s.src ?? "").includes(n) && !!s.anvil?.now && s.holdItem(), encodeURIComponent(path.basename(file))), (x) => x, 400_000);
    /* a swap of the sandbox still settling puts him back on the ground view: taken in hand again */
    for (let i = 0; i < 20; i++) { await page.waitForTimeout(700); const on = await st((s) => !!s.flyer?.on && s.flyer.play); if (!on) { await st((s) => s.holdItem()); i = Math.max(0, i - 4); } else if (i > 5) break; }
    return until(gun, (g) => g.modelLoaded && g.take.includes(path.basename(file, ".glb")), 120_000);
  };
  const guns = process.env.GUNS?.split(",").filter(Boolean) ?? want;
  for (const [n, id] of guns.entries()) {
    const T = (x) => `${id}: ${x}`, g0 = await hold(id);
    check(T("in your hand, in Play"), !!g0?.modelLoaded, g0?.take); if (!g0?.modelLoaded) continue;
    await page.waitForTimeout(2500); await shot(`${n}-0-play`);
    /* 2: the fist stays on the grip while it breathes */
    const gap = []; for (let i = 0; i < 8; i++) { gap.push(await st((s) => { const g = s.playKit().gun, f = g.follow.now(g.fit.grip).applyMatrix4(g.holder.matrix); return g.right.group.position.distanceTo(f); })); await page.waitForTimeout(160); }
    check(T("the fist and the gun breathe together"), Math.max(...gap) - Math.min(...gap) < 1e-3, (Math.max(...gap) - Math.min(...gap)).toExponential(1));
    /* 3: the reload */
    await st((s) => { s.playKit().gun.playMove("g_reload"); });
    for (const at of [0.25, 0.6, 1.1, 1.6]) { await st((s, at) => { const g = s.playKit().gun; s.paused = false; window.__t = at; }, at); await until(() => st((s) => { const g = s.playKit().gun, a = g.actions.get("g_reload"); if (a.time >= window.__t) { s.paused = true; return true; } return false; }), (x) => x, 6000); await page.waitForTimeout(150); await shot(`${n}-1-reload-${at}`); } await st((s) => { s.paused = false; });
    await until(gun, (g) => !g.act && !g.demo, 8000); if (process.env.ONLY === "reload") continue;
    /* 1: Mark up freezes it, mid fire */
    await st((s) => { s.playKit().key("KeyT"); }); await page.waitForTimeout(500); await page.keyboard.press("2"); await page.waitForTimeout(1200);
    const pose = () => st((s) => { const g = s.playKit().gun, o = []; g.handScene.updateMatrixWorld(true); g.handScene.traverse((x) => { if (!x.name.startsWith("__")) o.push(...x.matrixWorld.elements.map((v) => v.toFixed(5))); }); s.camera.updateMatrixWorld(); o.push(...s.camera.matrixWorld.elements.map((v) => v.toFixed(5))); return { p: s.paused, o: o.join() }; });
    const a = await pose(); await page.waitForTimeout(1500); const b = await pose();
    check(T("2 (Mark up) holds hand, gun and eye still"), a?.p && a.o === b?.o && a.o.length > 400, String(a?.p));
    /* 4: Select in the hand */
    const spot = await st((s) => { const g = s.playKit().gun, r = s.renderer.domElement.getBoundingClientRect(), out = []; g.model.traverse((m) => { if (!m.isMesh || !/slide|root|barrel/.test(m.name)) return; const n = m.geometry.attributes.position.count; for (let k = 1; k < 6; k++) { const i = Math.floor((n * k) / 6), v = m.getVertexPosition(i, g.mid.clone()), w = m.getVertexPosition(Math.min(n - 1, i + 2), g.mid.clone()); v.add(w).multiplyScalar(0.5).applyMatrix4(m.matrixWorld).project(g.handCam); out.push([r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]); } }); return out; });
    let tip = "", words = []; const lit = () => page.evaluate(() => window.__floatModels.selectLit?.() ?? document.querySelector("[data-select-tip]")?.textContent ?? "");
    const read = () => st((s) => { let m = null; s.playKit().gun.handScene.traverse((x) => { if (x.name === "__held_glow") m = x.geometry.attributes.position.count / 3; }); return { tris: m }; });
    await page.waitForFunction(() => !!document.querySelector("[data-sandselect]"), null, { timeout: 60_000 }).catch(() => {});
    if (process.env.DEBUG) console.log("  select:", JSON.stringify(await page.evaluate((q) => ({ on: !!document.querySelector("[data-sandselect]"), bar: [...document.querySelectorAll("[data-markup-bar] button, [data-model-board-markup] button, [data-select-mode]")].slice(0, 12).map((b) => b.textContent || b.title), at: q.slice(0, 4).map(([x, y]) => [Math.round(x), Math.round(y), document.elementFromPoint(x, y)?.outerHTML.slice(0, 90), window.__sandselect?.hover(x, y)?.map((r) => r.what).slice(0, 7)]) }), spot ?? [])));
    for (const [x, y] of spot ?? []) { await page.mouse.move(x, y); await page.waitForTimeout(300); tip = (await read())?.tris; if (tip) { const seen = [tip]; for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(250); seen.push((await read())?.tris); } words = seen; break; } }
    check(T("Select lights a face of the gun first, then bigger with the wheel"), words.length && words[0] < words[1] && words.at(-1) > words[1] && words.every((v, i) => !i || v >= words[i - 1]), words.join(" > ") + " triangles " + JSON.stringify(await lit()).slice(0, 80)); await shot(`${n}-2-select`);
    await page.evaluate(() => {}); await page.keyboard.press("Escape"); await page.waitForTimeout(600); if (await st((s) => s.paused)) { await page.keyboard.press("Escape"); await page.waitForTimeout(600); }
    check(T("Mark up away: it goes on"), (await st((s) => s.paused)) === false);
    /* 6, 7: settings on the thing in the hand */
    await page.locator("canvas").first().hover().catch(() => {}); await page.keyboard.press("b"); await page.waitForTimeout(600);
    check(T("B brings its settings, at the side"), (await page.locator('[data-hand-open="gun"]').count()) === 1);
    const look = () => st((s) => { let o = null; s.playKit().gun.model.traverse((m) => { const t = [].concat(m.material ?? [])[0]; if (!o && m.isMesh && /slide|root/.test(m.name) && t) o = { r: +t.roughness.toFixed(3), c: t.color.getHexString() }; }); return o; });
    const l0 = await look(); await press('[data-hand-design="gold"]'); await page.waitForTimeout(500); const l1 = await look();
    const sl = page.locator('[data-hand-knob="shine"]').first(); await sl.focus(); for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(400); const l2 = await look();
    check(T("A look and its shine change the gun in the hand"), l0.c !== l1.c && l2.r > l1.r, JSON.stringify([l0, l1, l2])); await shot(`${n}-3-settings`);
    const over = await page.evaluate(() => { const b = document.querySelector("[data-hand-panel]").getBoundingClientRect(), h = document.querySelector("[data-hand-panel]").parentElement.getBoundingClientRect(); return { share: (b.width * b.height) / (h.width * h.height), left: (b.left - h.left) / h.width, over: b.right > h.right + 1 || b.bottom > h.bottom + 1 }; });
    check(T("It is small, at the side, inside the view"), over.share < 0.2 && over.left > 0.5 && !over.over, JSON.stringify(over));
    if (n === 0) { const o = overlaps(await panelBoxes(page, [["hand panel", "[data-hand-panel]"], ["hotbar", "[data-play-hotbar]"], ["mode line", "[data-model-play-mode]"], ["rounds", "[data-sandrounds-bar]"]])); check(T("It covers nothing: hotbar, mode line"), !o.length, describe(o)); }
    /* 8: look it over */
    await press("[data-hand-look]"); const up = await until(gun, (g) => g.over >= 0.99, 8000); if (!(up?.over > 0.5)) { check(T("It floats before your eyes"), false, JSON.stringify(up?.over)); await shot(`${n}-4-fail`); continue; } const arms = await st((s) => { const g = s.playKit().gun; return [g.right, g.left].every((x) => x.group.children.every((c) => c === x.hand || !c.visible)); });
    const y0 = await st((s) => s.playKit().lookOver.yaw), vb = await page.locator("[data-hand-over]").boundingBox();
    await page.mouse.move(vb.x + vb.width * 0.4, vb.y + vb.height * 0.4); await page.mouse.down(); await page.mouse.move(vb.x + vb.width * 0.4 + 70, vb.y + vb.height * 0.4 + 30, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(700);
    check(T("It floats before your eyes, the arms out of the view, and a drag turns it"), arms && (await st((s) => s.playKit().lookOver.yaw)) > y0 + 20); await shot(`${n}-4-over`);
    await press("[data-hand-look]"); await until(gun, (g) => g.over === 0, 60000); check(T("One press puts it back"), (await gun()).over === 0);
    /* 5: every move in the hand */
    await press('[data-hand-cat="moves"]'); await page.waitForTimeout(300); await press('[data-hand-move="g_reload_empty"]'); const m = await until(gun, (g) => g.clip === "g_reload_empty", 4000);
    check(T("A move pressed plays in the hand"), m?.clip === "g_reload_empty"); await until(gun, (g) => !g.act && !g.demo, 8000); if (n === 0) await shot("0-5-moves");
    await page.keyboard.press("b"); await page.waitForTimeout(400);
    /* 10: a head apart */
    if (n === 0 || !(await st((s) => s.guests.length))) await page.evaluate(() => window.__floatModels.sandboxAdd({ name: "zombie_A.glb", url: "http://127.0.0.1:47821/projects/model?path=" + encodeURIComponent("creatures/zombie/zombie_A.glb") }));
    await until(() => st((s) => s.guests.length), (x) => x > 0, 120_000); await page.waitForTimeout(2500);
    const aim = () => st((s) => { const g = s.guests[0], f = s.flyer; if (g.status.dead) return "dead"; let h = null; g.root.updateMatrixWorld(true); g.root.traverse((o) => { if (!h && /head/i.test(o.name)) h = o; }); const V = s.camera.position.constructor, p0 = 0; const p = h.getWorldPosition(new V()); p.y += 0.12; const e = s.camera.position, d = p.clone().sub(e), dist = d.length(); f.player.yaw = Math.atan2(-d.x, -d.z); f.player.pitch = Math.asin(d.y / dist); return { dist, name: h.name }; });
    /* five blocks behind you, clear of the anvil and the smith */
    await st((s) => { const g = s.guests[0], p = s.flyer.player, y = p.yaw; g.base.x = p.x + Math.sin(y) * 5; g.base.z = p.z + Math.cos(y) * 5; g.mind.held = true; }); await page.waitForTimeout(900);
    let shots = 0, w = null, info = null; const was = (await gun()).wounds.bursts;
    await st((s) => { s.playKit().gun.aimDown(true); });
    for (; shots < 24; shots++) { info = await aim(); if (info === "dead") break; await page.waitForTimeout(140); await aim(); await page.waitForTimeout(60); await st((s) => { const k = s.playKit(); k.attack(true); k.attack(false); }); await page.waitForTimeout(260); w = (await gun()); if (w.wounds.bursts > was) { await shot(`${n}-6-head`); break; } if (!w.loaded) { await st((s) => { s.playKit().key("KeyR"); }); await page.waitForTimeout(3200); await st((s) => { s.playKit().gun.aimDown(true); }); } }
    check(T("Its head comes apart in blocks"), w?.wounds.bursts > was && w.wounds.loose >= 30 && w.wounds.loose <= 160, JSON.stringify({ shots, info, w: w?.wounds, hits: w?.hits, last: w?.lastHit })); await page.waitForTimeout(900); await shot(`${n}-7-after`);
    await st((s) => { s.playKit().gun.aimDown(false); for (const g of [...s.guests]) g.status.dead = true; });
    /* 9, 11 */
    const tried = await page.evaluate(() => [...document.querySelectorAll("[data-hand-try]")].map((e) => [e.dataset.handTry, e.dataset.tried, +getComputedStyle(e).opacity]));
    check(T("What was tried is crossed off and stays"), tried.length >= 9 && ["fire", "aim", "inspect", "freeze"].every((x) => tried.find((q) => q[0] === x)?.[1] === "1"), tried.map((x) => x.slice(0, 2).join("")).join());
    check(T("The rounds show once, inside the view"), await page.evaluate(() => { const e = [...document.querySelectorAll("[data-gun-ammo]")], b = e[0]?.getBoundingClientRect(); return e.length === 1 && b.left > 0 && b.right < innerWidth; }));
    if (n === 0) for (const s of ["arc", "strip", "rail"]) { await page.evaluate((v) => { localStorage.setItem("polio.hand.shape.v1", JSON.stringify(v)); window.__hand?.setShape(v); }, s); await page.keyboard.press("b"); await page.waitForTimeout(700); await shot("panel-" + s); await page.keyboard.press("b"); await page.waitForTimeout(300); }
  }
  /* B on a lantern and a ring: the thing in the hand changes */
  for (const [name, id] of [["lantern", "lanternpolish-classic-lantern-1"], ["ring", "ringmodels-2"]].filter((x) => (process.env.THINGS ?? "").split(",").includes(x[0]))) {
    const rel = all.iterations.find((x) => x.id === id).options[0].glb.split("/LanternLive/")[1];
    await page.evaluate(([n, url]) => { window.__floatModels.sandbox([{ name: n, url }]); }, [name + "_" + path.basename(rel), "http://127.0.0.1:47821/projects/model?path=" + encodeURIComponent("things/" + rel)]);
    const ok = await until(() => st((s, n) => !!(s.src ?? "").includes(n) && !!s.anvil?.now && s.holdItem(), encodeURIComponent(path.basename(rel))), (x) => x, 150_000); await page.waitForTimeout(6000);
    if (!ok) console.log("  now:", JSON.stringify(await st((s) => ({ src: s.src, anvil: s.anvil?.now?.id ?? null, follow: s.followId ?? null, kit: s.playKit()?.itemNow()?.name ?? null }))));
    const col = () => st((s) => { const k = s.playKit(), i = k?.itemNow(), o = []; if (!i) return null; for (const r of [i.root, ...(s.chargeRig()?.itemRoots() ?? [])]) r?.traverse((m) => { const t = [].concat(m.material ?? [])[0]; if (m.isMesh && t?.isMeshStandardMaterial) o.push(t.color.getHexString()); }); return { name: i.name, o: o.join() }; });
    const c0 = await col(); await page.keyboard.press("b"); await page.waitForTimeout(700); const up = await page.locator('[data-hand-open="gun"]').count(); if (up) await press('[data-hand-design="gold"]'); await page.waitForTimeout(1500); const c1 = await col();
    check(`${name}: B brings its settings and they change it`, ok && up === 1 && c0?.o.length > 0 && c0.o !== c1?.o, JSON.stringify({ ok, up, n: c0?.name, a: c0?.o.slice(0, 20), b: c1?.o.slice(0, 20) })); await shot("t-" + name); await page.keyboard.press("b");
  }
  /* the Zombies mode: its heads come apart too */
  if ((process.env.THINGS ?? "").split(",").includes("zombies")) {
    if (!(await st((s) => !!s.world))) await hold("gundepth-1");
    await st((s) => { if (s.flyer?.on) s.land(); }); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector("[data-zombies-toggle]").click()); await until(() => page.evaluate(() => !!window.__zombies), (x) => x, 20_000); await page.evaluate(() => window.__zombies.tune({ gameSpeed: 4 }));
    const w = await until(() => page.evaluate(() => { window.__zombies.reload(); window.__zombies.shoot(0, "head"); return null; }).then(() => st((s) => { const m = s.zombieMode; return m ? { ...m.wounds.info(), headless: m.zs.filter((z) => !z.fig.head.visible).length } : null; })), (x) => x.bursts > 0, 120_000);
    check("Zombies mode: a head shot that kills takes the head apart", w?.bursts > 0 && w.loose > 30 && w.loose <= 160, JSON.stringify(w)); await shot("t-zombies");
  }
  check("No page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) { check("the test ran to its end", false, String(e.stack ?? e).slice(0, 600)); await shot("z-fail"); }
await browser.close();
done();
