#!/usr/bin/env node
/**
 * 🎛 SANDGUN live (J, 15-16 Dec 2026: "first thing i want to see when openign a question is the gun in my hand and using it with a
 * checklist of whats new", "I want to be in control of the middle one", "swap the attachments off my hand in real time", "rate each
 * part"): a gun round opens in your hand, you drive it, the laser is a dot, parts come off and back, a light lights at night, each
 * part takes a rating, the reticle menu, the corner boxes. The feed is a stand-in: no answer reaches J's questions.
 *
 *   PW_DEV=3861 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/sandgun-live.mjs http://localhost:3861
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3861").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", HANDOVERS = path.resolve("../handovers"), SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(process.env.LANES ?? path.join(HANDOVERS, "lanes.json"), "utf8").replace(/^\uFEFF/, ""));
const want = ["gunrefine-attach-2-anim", "gunrefine-fiveseven-3"];
/* one stand-in coordinator with the rounds' chats: the Questions page lists rounds under their chats */
const now = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000086-0000-4000-8000-000000000000", name: "Coordinator 86", lane: "coordinator-86", code: "C86", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: now, turns: 3 };
const chats = [...new Set(want.map((id) => all.iterations.find((x) => x.id === id)?.lane).filter(Boolean))].map((l, i) => ({ id: `local_${String(i).padStart(8, "0")}-0000-4000-8000-000000000001`, lane: l, name: l, code: l.toUpperCase(), emoji: "🧩", kind: "lane", state: "need", runBy: C.id, lastSeen: now, turns: 2, messages: [{ at: now, text: "A round." }] }));
const FEED = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [{ id: C.id, name: C.name, chats: [C, ...chats] }], merges: [], checks: [], iterations: want.map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; r.options = r.options.slice(0, 3); return r; }) };
const browser = await chromium.launch({ timeout: 0 });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } }), posts = [];
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), m = r.request().method(), headers = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(b) });
  if (m === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (m === "POST") { posts.push(u.pathname); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const file = u.pathname.startsWith("/lanes/file/") ? path.join(HANDOVERS, decodeURIComponent(u.pathname.slice(12)).replace(/^handovers\//, "")) : u.pathname === "/projects/model" ? path.join(LANTERNS, u.searchParams.get("path") ?? "") : "";
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({ status: 200, headers: { ...headers, "content-type": /glb$/.test(file) ? "model/gltf-binary" : /png$/.test(file) ? "image/png" : "image/webp" }, body: fs.readFileSync(file) });
  return r.fulfill({ status: 404, headers, body: "" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* a blank page */ } });
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120_000); page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 84, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
const held = () => page.evaluate(() => { const v = document.querySelector("[data-held-view]"), s = window.__held?.state(); return v && s ? { ...s, ready: v.dataset.heldReady, name: v.dataset.heldView, gun: undefined } : null; });
/** A real press of the mouse, in the middle of a thing nothing covers. */
const press = async (sel) => {
  const e = page.locator(sel).first(); await e.waitFor({ state: "attached" }); await e.scrollIntoViewIfNeeded().catch(() => {});
  const b = await e.boundingBox(); if (!b) return false;
  const free = await page.evaluate(([q, x, y]) => { const a = document.elementFromPoint(x, y), w = document.querySelector(q); return !!a && !!w && (w.contains(a) || a.contains(w)); }, [sel, b.x + b.width / 2, b.y + b.height / 2]);
  if (!free) console.log(`  (${sel} is covered)`);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); return free;
};
/** What a view shows, as a few numbers: it changes when the picture does. */
const look = async (pane) => { const b = await page.locator(`[data-held-pane="${pane}"]`).boundingBox(), buf = await page.screenshot({ clip: { x: b.x + 2, y: b.y + 34, width: b.width - 4, height: b.height - 40 }, type: "png", timeout: 120_000 }); return buf; };
const differ = async (a, b) => { const sharp = (await import("sharp")).default, r = (x) => sharp(x).resize(48, 48, { fit: "fill" }).removeAlpha().raw().toBuffer(), [p, q] = [await r(a), await r(b)]; let n = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 45) n++; return n / (p.length / 3); };

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 900_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|charge|skins)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]") && !!window.__floatModels?.round; }, null, { timeout: 300_000, polling: 1000 });

  /* 1. the Questions page: each held option three ways */
  if (!(await page.locator("[data-agents-left] [data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
  const L = "[data-agents-left] ";
  const ask = async (id) => {
    for (let i = 0; i < 3 && (await page.locator("[data-swap]").count()); i++) { await page.locator("[data-swap-close]").first().click(); await page.waitForTimeout(500); }
    if (!(await page.locator(L + "[data-cpage-key]").count())) { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); }
    await page.locator(L + '[data-cpage-key="questions"]').click(); await page.locator(`${L}[data-cpage-ask="${id}"]`).scrollIntoViewIfNeeded(); await page.locator(`${L}[data-cpage-ask="${id}"] > button`).click();
    await page.locator("[data-swap], [data-swap-open], [data-round-open]").first().waitFor(); await page.waitForTimeout(800);
    if (!(await page.locator("[data-swap]").count())) { if (await page.locator("[data-swap-open]").count()) await page.locator("[data-swap-open]").first().click(); else await page.evaluate(() => document.querySelector("[data-round-open]")?.click()); }
    return until(held, (x) => x.ready === "1" && x.url?.includes(encodeURIComponent(FEED.iterations.find((r) => r.id === id).options[0].glb.split("/LanternLive/")[1])));
  };
  const big = () => page.locator("[data-held-big]").boundingBox();
  /* 1. a gun round: the gun in your hand at once, the big view yours, two corner boxes, what is new on top */
  let s = await ask("gunrefine-attach-2-anim");
  const view = await page.locator("[data-held-view]").boundingBox();
  check("1. A gun round opens in your hand at once (no button pressed)", s?.kind === "gun" && s.panes[0] === "first", JSON.stringify(s?.panes));
  const B = await big(), corners = await page.locator("[data-held-corner]").count();
  check("1b. Yours fills the room; no camera boxes in it (🎛 SANDGUN3, note 165)", B && B.width > view.width * 0.95 && corners === 0 && s.panes.length === 1, JSON.stringify({ B, corners, panes: s.panes }));
  check("1c. A checklist of what is new, its new moves to press", (await page.locator("[data-held-news-move]").count()) >= 2, String(await page.locator("[data-held-news-move]").count()));
  await shot("1-in-your-hand");
  const o1 = describe(overlaps(await panelBoxes(page, [["news", "[data-held-news]"], ["rt", "[data-held-rt-badge]"], ["foot", "[data-held-foot]"]])));
  check("1d. The checklist, the light's badge and the row under them do not overlap", !o1, o1);
  /* 2. you drive: look, aim, fire, walk */
  const mid = { x: B.x + B.width / 2, y: B.y + B.height * 0.62 };
  await page.mouse.move(mid.x, mid.y); await page.mouse.down(); await page.mouse.up();
  s = await until(held, (x) => x.drive);
  check("2. A click takes hold: the tour stops on its idle", s?.drive && !s.touring && s.move === "idle", JSON.stringify({ d: s?.drive, m: s?.move }));
  await page.evaluate(() => window.__held.look(-180, -40)); s = await held();
  check("2b. The mouse looks (left and up)", s.yaw > 0.3 && s.pitch > 0.05, JSON.stringify({ yaw: s.yaw, pitch: s.pitch }));
  await page.evaluate(() => window.__held.look(180, 40));
  await page.mouse.down({ button: "right" }); s = await until(held, (x) => x.aim > 0.95);
  check("2c. The right button aims", s?.aim > 0.95, String(s?.aim)); await shot("2-aimed");
  await page.mouse.down(); await page.mouse.up(); s = await until(held, (x) => x.clip === "g_fire" || x.move === "use", 5000);
  check("2d. The left fires, and it kicks", s?.move === "use" && s.clip === "g_fire", JSON.stringify({ m: s?.move, c: s?.clip }));
  await page.mouse.up({ button: "right" }); s = await until(held, (x) => x.aim < 0.05 && x.move === "idle");
  check("2e. Let go of aim; back to its idle after the shot", s?.aim < 0.05 && s.move === "idle", JSON.stringify({ a: s?.aim, m: s?.move }));
  await page.keyboard.down("w"); await page.waitForTimeout(800); s = await held(); await page.keyboard.up("w");
  check("2f. W walks", s.walk > 0.5 && s.gone > 0.5, JSON.stringify({ w: s.walk, g: s.gone }));
  await page.keyboard.press("r"); s = await until(held, (x) => x.move === "reload", 3000);
  check("2g. R reloads", s?.move === "reload");
  /* Esc lets go of the mouse (the browser's own): the row's buttons take presses again */
  await page.evaluate(() => document.exitPointerLock?.()); await page.waitForTimeout(300);
  /* 3. the laser is a dot, no beam; attachments come off and back at once */
  s = await held();
  check("3. A laser's dot lands where you look (no beam drawn)", s.laser && Array.isArray(s.dot), JSON.stringify(s.dot));
  await shot("3-laser-dot");
  check("3b. Its slot on the row", (await page.locator('[data-held-part="side"]').count()) === 1);
  await press('[data-held-part="side"]'); s = await until(held, (x) => x.hidden.includes("side"), 5000);
  check("3c. A press takes the laser off the gun in your hand, no reload", s?.hidden.includes("side") && !s.laser && s.url?.includes("on_laser3_b"), JSON.stringify({ h: s?.hidden, l: s?.laser }));
  await press('[data-held-part="side"]'); s = await until(held, (x) => !x.hidden.includes("side"), 5000);
  check("3d. And back on", s && !s.hidden.includes("side") && s.laser);
  /* 4. the light: night comes on, the light lights */
  await page.locator("[data-held-room]").focus();
  /* the third option (C) is the light */
  for (let i = 0; i < 4 && !(await held())?.url?.includes("on_light2_b"); i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(900); }
  s = await until(held, (x) => x.url?.includes("on_light2_b") && x.ready === "1");
  check("4. The light option: night by itself, its light on", s?.night && s.lamp, JSON.stringify({ n: s?.night, l: s?.lamp, u: s?.url }));
  await page.waitForTimeout(1200); await shot("4-light-at-night");
  /* 5. rate each part */
  await press("[data-held-rate]"); s = await until(held, (x) => x.panes[0] === "alone" && x.tags.length >= 3);
  await page.waitForFunction((n) => document.querySelectorAll("[data-held-tag]").length === n, s?.tags.length ?? 0, { timeout: 5000 }).catch(() => {}); /* the boxes follow on the next tick */
  check("5. Rating: the gun by itself comes big, a box on each part", s?.tags.length >= 3 && (await page.locator("[data-held-tag]").count()) === s.tags.length, JSON.stringify({ tags: s?.tags, boxes: await page.locator("[data-held-tag]").count() }));
  const o5 = describe(overlaps(await panelBoxes(page, [...(await page.locator("[data-held-tag]").evaluateAll((els) => els.map((e) => e.getAttribute("data-held-tag")))).map((p) => [p, `[data-held-tag="${p}"]`])])));
  check("5b. The part boxes never sit on each other", !o5, o5);
  await shot("5-rate-parts");
  const first = s.tags[0]; await press(`[data-held-tag-open="${first}"]`); await press(`[data-held-tag="${first}"] [data-held-tag-score="8"]`);
  const kept = await page.evaluate((p) => { const v = JSON.parse(localStorage.getItem("polio.rounds.rates.v1") ?? "{}"); return Object.values(v).some((r) => r.parts?.[p] === 8); }, first);
  check(`5c. ${first} rated 8: kept with the option's rating (it goes with the round)`, kept);
  await press("[data-held-rate]");
  /* 6. icons, skins row folds, reticle menu */
  check("6. Moves are icons (no words on them)", (await page.locator("[data-held-move]").evaluateAll((els) => els.every((e) => !e.textContent.trim()))));
  check("6b. The skins row is folded away until asked", (await page.locator("[data-held-skins]").count()) === 0);
  await press("[data-held-skins-open]"); check("6c. And opens", (await page.locator("[data-held-skin]").count()) >= 2);
  await press("[data-held-reticle-open]"); await press('[data-reticle="chevron"]');
  check("6d. The reticle menu: many designs, one press changes yours", (await page.locator("[data-reticle]").count()) >= 20 && (await page.locator('[data-held-reticle="chevron"]').count()) === 1);
  await shot("6-reticle-menu"); await press("[data-held-reticle-open]");
  /* 7. 🎛 SANDGUN3: a box's press lights its part blue, in and out; no strings; the score goes with the part */
  await press("[data-held-rate]"); await until(held, (x) => x.tags.length >= 3); await page.waitForTimeout(400);
  check("7. No strings from the boxes (note 166)", (await page.locator("[data-held-tag-lines]").count()) === 0);
  const part0 = (await held()).tags[0]; await press(`[data-held-tag-open="${part0}"]`); s = await held();
  check(`7b. A press on ${part0}'s box lights that part blue on the gun (note 169)`, s.lit === part0 && s.shells > 0, JSON.stringify({ lit: s.lit, shells: s.shells }));
  await shot("7-lit");
  await press(`[data-held-tag-open="${part0}"]`); s = await held(); check("7c. Pressed again, the light goes", s.lit === "" && s.shells === 0, JSON.stringify({ lit: s.lit }));
  const crossed = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("polio.held.partRates.v1") ?? "{}")).length);
  check("7d. The part rated in 5c is kept by what it is made of (for other options and rounds)", crossed >= 1, String(crossed));
  /* the box beside its part, not in a column at the edge */
  const near = await page.evaluate(() => { const t = window.__held.tags(), out = []; for (const x of t) { const e = document.querySelector(`[data-held-tag="${x.part}"]`); if (!e) continue; const b = e.getBoundingClientRect(), v = document.querySelector("[data-held-big]").getBoundingClientRect(); out.push(Math.min(Math.abs(b.left - v.left - x.x), Math.abs(b.right - v.left - x.x))); } return out; });
  check("7e. Each box floats beside its own part (within 90 px)", near.length >= 3 && near.every((d) => d < 90), JSON.stringify(near));
  await press("[data-held-rate]");
  /* 7f. the light J asked for, and its sign */
  await press("[data-held-rt]"); s = await until(held, (x) => x.rt, 5000);
  check("7f. RT turns the ray-traced look on, and the view says so (notes 166, 208)", s?.rt && (await page.getAttribute("[data-held-rt-badge]", "data-held-rt-badge")) === "1", JSON.stringify({ rt: s?.rt }));
  await shot("7f-rt");
  await press("[data-held-rt]"); s = await until(held, (x) => !x.rt, 5000); check("7g. And off", s && !s.rt);
  /* 7h. the gun's own numbers inside the view */
  await press("[data-held-tune-open]"); check("7h. The gun's numbers open in the view: six (note 169)", (await page.locator("[data-gun-tune-row]").count()) === 6);
  const ot = describe(overlaps(await panelBoxes(page, [["tune", "[data-gun-tune]"], ["foot", "[data-held-foot]"], ["rt", "[data-held-rt-badge]"]])));
  check("7i. It sits on nothing", !ot, ot);
  await press("[data-held-tune-close]".replace("held-tune-close", "gun-tune-close"));
  /* 7j. the Builder's world, walked with WASD (note 168) */
  s = await held(); const me0 = s.me;
  check("7j. The view stands in the Builder's own generated world", s.world > 0, String(s.world));
  await page.locator("[data-held-room]").focus(); await page.keyboard.down("d"); await page.waitForTimeout(700); await page.keyboard.up("d"); s = await held();
  check("7k. D steps to the side", Math.hypot(s.me[0] - me0[0], s.me[2] - me0[2]) > 0.5, JSON.stringify({ me0, me: s.me }));
  /* 8. the five-seveN: same arm size as the 1911 */
  const arm1 = (await held()).hand;
  s = await ask("gunrefine-fiveseven-3");
  check("8. The five-seveN opens in your hand too; no page errors", s?.kind === "gun" && s.panes[0] === "first" && !errors.length, errors.slice(0, 2).join(" | "));
  await page.waitForTimeout(1500); await shot("8-fiveseven");
  console.log(`  (gun scale: 1911 ${arm1}, five-seveN ${(await held()).hand}; the arm is the same skin arm)`);

  /* 🎛 SANDGUN2 9. a newly picked gun is looked over first: the hand brings it up and turns it, then it rests ready */
  const R = FEED.iterations.find((r) => r.id === "gunrefine-fiveseven-3"), n = R.options.length;
  await page.locator("[data-held-room]").focus();
  await page.keyboard.press("q");
  s = await until(held, (x) => x.ready === "1" && (x.turn?.yaw ?? 0) > 45, 15_000);
  check("9. A newly picked gun: the hand lifts it and turns its side to you (inspect), wrist and gun as one", s && s.turn.lift > 0.5 && s.turn.yaw > 45 && s.ok, JSON.stringify(s?.turn));
  await shot("9-inspect");
  s = await until(held, (x) => x.move === "idle" && !x.turn?.lift, 15_000);
  check("9b. Then it rests on its idle, ready to use; a click still takes hold", s?.move === "idle" && !s.drive, JSON.stringify({ m: s?.move, d: s?.drive }));
  /* 10. the round's options fill a hotbar; Q takes the next */
  const slots = await page.locator("[data-held-slot]").count();
  check("10. The round's options are a hotbar in your view", slots === n, `${slots} of ${n}`);
  const on1 = await page.locator('[data-held-slot][data-held-slot-on="1"]').getAttribute("data-held-slot"), url1 = (await held()).url;
  await page.locator("[data-held-room]").focus(); await page.keyboard.press("q");
  s = await until(held, (x) => x.url !== url1 && x.ready === "1", 30_000);
  const on2 = await page.locator('[data-held-slot][data-held-slot-on="1"]').getAttribute("data-held-slot");
  check("10b. Q puts the next one in your hand", s?.url !== url1 && on2 !== on1, JSON.stringify({ on1, on2 }));
  const k0 = await page.locator("[data-held-slot]").first().getAttribute("data-held-slot"), u0 = s.url; await press(`[data-held-slot="${k0}"]`); s = await until(held, (x) => x.ready === "1" && x.url !== u0, 30_000);
  const onNow = await page.locator('[data-held-slot][data-held-slot-on="1"]').getAttribute("data-held-slot").catch(() => null);
  check("10c. A click on a slot takes that one", onNow === k0, JSON.stringify({ k0, onNow, moved: s?.url !== u0 }));
  const ob = describe(overlaps(await panelBoxes(page, [["hotbar", "[data-held-hotbar]"], ["rt", "[data-held-rt-badge]"], ["foot", "[data-held-foot]"], ["hint", "[data-held-hint]"]])));
  check("10d. The hotbar sits on nothing", !ob, ob);
  await shot("10-hotbar");
  /* 11. the kick: as heavy as the gun's numbers; the view pushed out and back, the walk slowed */
  await until(held, (x) => x.move === "idle", 15_000);
  const Bb = await big(); await page.mouse.move(Bb.x + Bb.width / 2, Bb.y + Bb.height * 0.62); await page.mouse.down(); await page.mouse.up();
  await until(held, (x) => x.drive);
  const fov0 = (await until(held, (x) => Math.abs(x.fov - 110) < 0.05 && x.aim < 0.01, 5000))?.fov ?? 0; /* at rest first */
  check("11a. The view's lens is the game's (110°, Quake Pro) (note 166: \"make sure the cameras look 1 to 1 in the game\")", Math.abs(fov0 - 110) < 0.05, String(fov0));
  await page.mouse.down(); await page.mouse.up();
  s = await until(held, (x) => x.fov > fov0 * 1.01 || x.kick > 0.2, 3000);
  check("11. A shot kicks by the gun's own numbers and pushes the view out", s && s.heavy > 0.3 && s.kick !== 0 && s.slow > 0, JSON.stringify({ heavy: s?.heavy, fov: s?.fov, fov0, kick: s?.kick, slow: s?.slow }));
  s = await until(held, (x) => Math.abs(x.fov - fov0) < 0.05 && x.slow < 0.01, 4000);
  check("11b. And back within a second", s && Math.abs(s.fov - fov0) < 0.05, JSON.stringify({ fov: s?.fov, fov0 }));
  await page.evaluate(() => document.exitPointerLock?.());
  /* 12. a silencer on: its own muffled recording (set S) */
  let can = null;
  for (let i = 0; i < n && !can; i++) { s = await held(); if (s.silenced) can = s; else { await page.locator("[data-held-room]").focus(); await page.keyboard.press("q"); await until(held, (x) => x.url !== s.url && x.ready === "1", 30_000); } }
  check("12. A gun with a silencer on plays the silenced set S", can && can.set === "S", JSON.stringify({ url: can?.url, set: can?.set }));
  check("12b. No page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to its end", false, e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)); await shot("stopped"); }
await browser.close();
done();
