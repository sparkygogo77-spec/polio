#!/usr/bin/env node
/**
 * 🧭 SANDUI (J, 11 Dec 2026): the sandbox's right-click menu, Builder pages as pop-ups inside the sandbox, new things
 * teleporting in from their feet up, the cloak.
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/sandui.mjs http://localhost:3316
 *
 * A (no server):
 *  1. the kept state reads back safely (bad or missing parts fall back; new models come in by default);
 *  2. a pop-up opens inside the sandbox, smaller than it, and stays inside it when dragged or sized past its edges;
 *  3. the coordinator's note for a placed button names its icon, colour, words, target and place;
 *  4. the teleport cut starts under the feet and ends over the head; chips go out as "About:" lines.
 * B (the Builder's sandbox; skips without J's takes):
 *  5. a right-click that stays put on the world opens the sandbox's menu about the thing under it (not the Builder's wheel);
 *  6. + makes it the bigger thing it is part of;
 *  7. Recolour paints exactly those blocks;
 *  8. Mention puts a chip in the sandbox prompt (and opens its panel);
 *  9. on the creature: its own items; Cloak takes it out of view from the feet up and Come back brings it back;
 * 10. Pick something to mention…: a click on the world makes a second chip;
 * 11. 🪟 Interfaces opens New mob as a pop-up over the sandbox (not the whole of it), saying where it lives;
 * 12. its ⤓ grip dragged into the world makes it the sandbox's own;
 * 13. Questions: the Builder's one first; dropped in, the sandbox's own lists a round's takes and Bring in teleports one in;
 * 14. Place a button: placed, the coordinator told (the press is caught here), dragged, kept, and a press opens its interface;
 * 15. a model a chat makes while the sandbox is open comes in by itself, built from its feet up;
 * 16. no sandbox panel covers another (🧱 no-overlap list, placed buttons on it).
 * Red on base: no hub/sandui.
 *
 * Covers: src/features/hub/sandui/*, src/features/models/float/FloatModels.tsx, src/features/models/stage/guests.ts, src/features/hub/BehaviourPane.tsx, src/features/hub/pane/PaneLayout.tsx
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const has = fs.existsSync(new URL("src/features/hub/sandui/SandUi.tsx", ROOT));
check("0. the sandbox has its own menu and interfaces (hub/sandui)", has);
if (!has) process.exit(done());

const S = await import(new URL("src/features/hub/sandui/sandStore.ts", ROOT).href);
const B = await import(new URL("src/features/hub/sandui/beam.ts", ROOT).href);
const M = await import(new URL("src/features/hub/sandui/mentions.ts", ROOT).href);

const bad = S.readSaved('{"windows":[{"id":"mob","x":"no"},{"nope":1}],"buttons":[{"id":"b1","to":"mob","x":7,"y":-2}],"own":["questions",3]}');
check("1. kept state reads back safely (bad parts fall back; new models come in by default)",
  bad.windows.length === 1 && bad.windows[0].x === 80 && bad.windows[0].owner === "builder" && bad.buttons[0].x === 1 && bad.buttons[0].y === 0 && bad.own.join() === "questions" && bad.newIn === true && S.readSaved(null).newIn === true && S.readSaved("{bad").windows.length === 0,
  JSON.stringify(bad));
const box = { w: 1200, h: 700 };
const a = S.placeNew([], box, { w: 760, h: 620 });
const past = S.fitWindow({ x: 1100, y: 650, w: 2000, h: 2000 }, box);
check("2. a pop-up opens inside the sandbox and smaller than it, and stays inside when dragged or sized past it",
  a.w < box.w && a.h < box.h && a.x >= 8 && a.y >= 8 && a.x + a.w <= box.w - 8 && a.y + a.h <= box.h - 8 && past.x + past.w <= box.w - 8 && past.y + past.h <= box.h - 8 && past.w === box.w - 16,
  `${JSON.stringify(a)} ${JSON.stringify(past)}`);
const note = S.buttonNote({ id: "b9", to: "mob", label: "Mobs", icon: "🧪", colour: "#7bd389", x: 0.25, y: 0.6, told: false, at: "" }, "🧬 New mob", "1200×700 px box");
check("3. the coordinator's note for a placed button names it all", /make for good next turn/.test(note) && note.includes("🧪") && note.includes("#7bd389") && note.includes('"Mobs"') && note.includes("New mob") && note.includes("25% across, 60% down"), note);
const lines = M.mentionLines([{ id: "1", what: "the birch tree", kind: "tree", size: "60 blocks", where: "12, 64, -3", seen: { at: [1.2, 70, 9], look: [12, 64, -3] } }]);
check("4. the teleport cut starts under the feet and ends over the head; chips go out as About: lines",
  B.cutAt(0, 2, 0) < 0 && B.cutAt(0, 2, 1) > 2 && B.cutAt(0, 2, 0.5) > 0.9 && B.cutAt(0, 2, 0.5) < 1.1 && lines === "About: the birch tree (60 blocks) at 12, 64, -3, seen from 1, 70, 9 looking at 12, 64, -3", lines);

/* ------------------------------------------------------------------------------------------- B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
const LIVE = "C:/Users/Josh/Documents/LanternLive/creatures/croc/";
if (!fs.existsSync(LIVE + "croc_r1_t1.glb") || !fs.existsSync(LIVE + "croc_r3_t3.glb")) { console.log("B SKIP: J's takes are not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const { panelBoxes, overlaps, SANDBOX_PANELS } = await import("./lib/no-overlap.mjs");
const HELPER = "http://127.0.0.1:47821";
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
/* WebGL draws on the processor in test browsers: every step waits longer; buttons are pressed in the page (no wait on frames) */
page.setDefaultTimeout(180_000);
const press = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error("not there: " + s); e.click ? e.click() : e.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, sel);
const tap = async (sel) => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const presses = [];
const errs = [];
page.on("pageerror", (e) => { if (errs.length < 6) errs.push(e.message.slice(0, 300)); });
page.on("console", (m) => { if (m.type() === "error" && errs.length < 6) errs.push("console: " + m.text().slice(0, 300)); });
/* a model a chat "makes" while the sandbox is open: hidden from the Helper's list until step 15 */
const NEW = "creatures/croc/croc_r3_t3.glb";
let hideNew = true;
const ROUND = { id: "sandui-test-round", lane: "sandui", title: "SANDUI test: two croc takes", pick: "", chosen: "", sets: [], at: new Date().toISOString(),
  options: [{ key: "a", label: "croc r2", glb: `${LIVE}croc_r2_t1.glb`, model: "croc_r2_t1" }, { key: "b", label: "croc r3", glb: `${LIVE}croc_r3_t1.glb`, model: "croc_r3_t1" }] };
/* the feed with the test round first, whichever server gives it (the Builder's /api/lanes or the Helper's /lanes) */
await page.route(/\/api\/lanes(\?.*)?$/, async (route) => { try { const r = await route.fetch(); const j = await r.json(); if (j?.feed) j.feed.iterations = [ROUND, ...(j.feed.iterations ?? []).filter((x) => x.id !== ROUND.id)]; await route.fulfill({ response: r, json: j }); } catch { await route.continue(); } });
await page.route(`${HELPER}/**`, async (route) => {
  const req = route.request(), url = new URL(req.url());
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  /* nothing from this test reaches the coordinator: every press and answer is caught here */
  if (req.method() === "POST" && /^\/(lanes\/(press|answer)|mobmaker)/.test(url.pathname)) { presses.push({ path: url.pathname, body: req.postDataJSON?.() ?? req.postData() }); return route.fulfill({ status: 200, headers: cors, body: '{"ok":true,"at":"t"}' }); }
  try {
    const r = await fetch(req.url(), { method: req.method(), headers: { Origin: "https://polio-two.vercel.app" } });
    let body = Buffer.from(await r.arrayBuffer());
    if (url.pathname === "/lanes" && r.ok) { const j = JSON.parse(body.toString()); j.feed.iterations = [ROUND, ...(j.feed.iterations ?? []).filter((x) => x.id !== ROUND.id)]; body = Buffer.from(JSON.stringify(j)); }
    /* once shown, it is as new as a chat's model: made now */
    if (url.pathname === "/projects/models" && r.ok && !hideNew) { const j = JSON.parse(body.toString()); for (const p of j.projects ?? []) for (const g of p.groups ?? []) for (const m of g.models) if (String(m.path).toLowerCase().startsWith(NEW.replace(/.glb$/, ""))) m.at = Date.now(); body = Buffer.from(JSON.stringify(j)); }
    if (url.pathname === "/projects/models" && r.ok && hideNew) { const j = JSON.parse(body.toString()); for (const p of j.projects ?? []) for (const g of p.groups ?? []) g.models = g.models.filter((m) => !String(m.path).toLowerCase().startsWith(NEW.replace(/\.glb$/, ""))); body = Buffer.from(JSON.stringify(j)); }
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body });
  } catch { await route.abort(); }
});
/* pictures only when asked for (SHOTS=<folder>), never into the repo */
const shot = (n) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }).catch(() => {}) : null);
try {
  /* the server may still be starting when the browser queue lets this test through: try for up to 4 minutes */
  for (let t = Date.now(); ; ) { try { await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 }); break; } catch (e) { if (Date.now() - t > 240_000) throw e; await page.waitForTimeout(3000); } }
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1", "polio.sandbox.ui.v1", "polio.sandbox.mentions.v1", "polio.sandbox.questions.aside.v1"]) localStorage.removeItem(k); for (const k of Object.keys(localStorage)) if (/^polio\.draft\.sandbox:/.test(k)) localStorage.removeItem(k); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForFunction(() => !!window.__sandui, null, { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(3000);
  /* the right-hand panels are icons: open none, so the view is wide */
  const cv = await page.locator("[data-float-canvas] canvas").first().boundingBox({ timeout: 60_000 }).catch(() => null);
  if (!cv) { await page.screenshot({ path: "C:/Users/Josh/Downloads/New folder/handovers/open/sandui/round-1/nocanvas.png" }).catch(() => {}); console.log("NO CANVAS", JSON.stringify(errs), await page.evaluate(() => JSON.stringify(window.__floatModels?.sandboxState?.("x") ?? null)).catch(() => "")); }
  const clear = ([x, y]) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && e.tagName === "CANVAS"; }, [x, y]);
  let wx = 0, wy = 0, world = null;
  for (const [fx, fy] of [[0.35, 0.8], [0.25, 0.75], [0.45, 0.85], [0.3, 0.65], [0.55, 0.8], [0.2, 0.6], [0.6, 0.7]]) {
    const x = cv.x + cv.width * fx, y = cv.y + cv.height * fy;
    if (!(await clear([x, y]))) continue;
    const f = await page.evaluate(([x, y]) => window.__sandui?.find(x, y), [x, y]);
    if (f && !f.member && f.rungs.length > 1) { wx = x; wy = y; world = f; break; }
  }
  const menuOf = () => page.evaluate(() => { const m = document.querySelector("[data-sandui-menu]"); return m ? { kind: m.getAttribute("data-sandui-menu"), what: m.getAttribute("data-sandui-what"), head: m.querySelector("[data-sandui-menu-head]")?.textContent ?? "", items: [...m.querySelectorAll("[data-shard]")].map((b) => b.getAttribute("data-shard")), wheel: !!document.querySelector("[data-rightmenu]") } : null; });
  await page.mouse.click(wx, wy, { button: "right" });
  await page.waitForTimeout(400);
  const m1 = await menuOf();
  check("5. a right-click on the world opens the sandbox's menu about the thing under it (not the Builder's wheel)",
    !!world && m1?.what === world.rungs[0].what && !m1.wheel && ["select", "colour", "held", "prompt", "open", "place"].every((k) => m1.items.includes(k)), `${JSON.stringify(m1)} | ${world?.rungs.map((r) => r.what).join(" < ")}`);
  await shot("menu");
  await press("[data-sandui-bigger]");
  await page.waitForTimeout(200);
  const m2 = await menuOf();
  check("6. + makes it the bigger thing it is part of", m2?.what === world?.rungs[1]?.what && /2 of/.test(m2.head), `${m2?.what} | ${m2?.head}`);
  await press('[data-shard="colour"]'); await page.waitForTimeout(300);
  await press('[data-sandui-swatch="#ff4d6d"]');
  await page.waitForTimeout(300);
  const coats = await page.evaluate(() => window.__sandui.coats());
  check("7. Recolour paints exactly those blocks (a coat over them)", coats === 1 && !(await menuOf()), `coats ${coats}`);

  await page.mouse.click(wx, wy, { button: "right" });
  await page.waitForTimeout(300);
  await press('[data-shard="prompt"]'); await page.waitForTimeout(300); await press('[data-shard="mention"]');
  await page.waitForTimeout(500);
  const chips1 = await page.locator("[data-sandbox-mention]").count();
  /* the prompt's panel is open (in any panel layout): the chip is on screen */
  const takeOpen = await page.locator("[data-sandbox-mention]").first().isVisible().catch(() => false);
  check("8. Mention puts a chip in the sandbox prompt and opens its panel", chips1 === 1 && takeOpen, `chips ${chips1}, chip on screen ${takeOpen}`);
  /* the take panel stays open: close it so the view is wide again */
  await page.evaluate(() => document.querySelector('[data-sandbox-panel-close="take"]')?.click());
  await page.waitForTimeout(300);

  const alive = async (at) => { if (!(await page.evaluate(() => !!window.__sandui))) { console.log("SANDUI GONE at", at, JSON.stringify(errs), await page.evaluate(() => ({ url: location.pathname, sandui: !!document.querySelector("[data-sandui]"), float: document.querySelectorAll("[data-float-model]").length, view: window.__floatModels ? "yes" : "no" })).then(JSON.stringify)); await page.screenshot({ path: "C:/Users/Josh/Downloads/New folder/handovers/open/sandui/round-1/gone.png" }).catch(() => {}); } };
  await alive("after 8");
  let body = null, bx = 0, by = 0;
  for (let gy = 0.25; gy <= 0.8 && !body; gy += 0.05) for (let gx = 0.2; gx <= 0.8 && !body; gx += 0.05) {
    const x = cv.x + cv.width * gx, y = cv.y + cv.height * gy;
    if (!(await clear([x, y]))) continue;
    const f = await page.evaluate(([x, y]) => window.__sandui?.find(x, y), [x, y]);
    if (f?.member === "main") { await page.mouse.click(x, y, { button: "right" }); await page.waitForTimeout(300); const m = await menuOf(); if (m && ["creature", "part"].includes(m.kind)) { body = f; bx = x; by = y; } else await page.keyboard.press("Escape"); }
  }
  if (!body) console.log("NO BODY under the pointer");
  await press('[data-shard="creature"]').catch(() => {}); await page.waitForTimeout(300);
  const m3 = await menuOf();
  await alive("creature menu");
  await press('[data-shard="cloak"]').catch(() => {});
  await page.waitForTimeout(1600);
  const gone = await page.evaluate(() => window.__sandui.cloaked("main"));
  await shot("cloak");
  /* cloaked, it is still where it stands: its menu offers Come back */
  let m4 = null;
  for (let gy = 0.25; gy <= 0.8 && !(m4 && ["creature", "part"].includes(m4.kind)); gy += 0.05) for (let gx = 0.2; gx <= 0.8 && !(m4 && ["creature", "part"].includes(m4.kind)); gx += 0.05) {
    const x = cv.x + cv.width * gx, y = cv.y + cv.height * gy;
    if (!(await clear([x, y]))) continue;
    const f = await page.evaluate(([x, y]) => window.__sandui?.find(x, y), [x, y]);
    if (f?.member !== "main") continue;
    await page.mouse.click(x, y, { button: "right" }); await page.waitForTimeout(300);
    m4 = await menuOf();
    if (!m4 || !["creature", "part"].includes(m4.kind)) await page.keyboard.press("Escape");
  }
  await press('[data-shard="creature"]').catch(() => {}); await page.waitForTimeout(300);
  const label = await page.locator('[data-shard="cloak"]').getAttribute("aria-label").catch(() => "");
  await press('[data-shard="cloak"]').catch(() => {});
  await page.waitForTimeout(1600);
  const backNow = await page.evaluate(() => window.__sandui.cloaked("main"));
  check("9. on the creature: its own items (Look, Its panel, Cloak); Cloak takes it out of view from the feet up, Come back returns it",
    !!m3 && ["look", "panel", "cloak"].every((k) => m3.items.includes(k)) && !m3.items.includes("out") && gone === true && m4?.kind !== "none" && /Come back/.test(label ?? "") && backNow === false, `${JSON.stringify(m3)} | cloaked ${gone} | ${label} → ${backNow}`);

  await page.mouse.click(wx, wy, { button: "right" });
  await page.waitForTimeout(300);
  await press('[data-shard="prompt"]'); await page.waitForTimeout(300); await press('[data-shard="pick"]');
  await page.waitForTimeout(300);
  const pickOn = await page.locator("[data-sandui-picking]").count();
  /* where step 8 pointed, one size bigger (the wheel): a thing not mentioned yet */
  const px = wx, py = wy;
  await page.mouse.move(px, py); await page.waitForTimeout(800); await page.mouse.wheel(0, 120); await page.waitForTimeout(800);
  await page.mouse.click(px, py);
  await page.waitForTimeout(500);
  const chips2 = await page.locator("[data-sandbox-mention]").count();
  check("10. Pick something to mention…: the pointer picks, a click on the world makes a second chip", pickOn === 1 && chips2 === 2 && !(await page.locator("[data-sandui-picking]").count()), `picking ${pickOn}, chips ${chips2}`);
  await page.evaluate(() => document.querySelector('[data-sandbox-panel-close="take"]')?.click());

  await press("[data-sandui-foot-interfaces]");
  await page.waitForTimeout(300);
  const mapHid = !(await page.locator("[data-minimap]").count());
  await press('[data-sandui-open="mob"]');
  await page.waitForSelector('[data-sandui-window="mob"] input', { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const win = await page.evaluate(() => { const w = document.querySelector('[data-sandui-window="mob"]'), b = document.querySelector("[data-float-model]"); if (!w || !b) return null; const r = w.getBoundingClientRect(), o = b.getBoundingClientRect(); return { owner: w.getAttribute("data-owner"), where: w.querySelector("[data-sandui-where]")?.textContent, inside: r.left >= o.left && r.right <= o.right && r.top >= o.top && r.bottom <= o.bottom, share: (r.width * r.height) / (o.width * o.height), console: !!w.querySelector("input, textarea") }; });
  check("11. 🪟 Interfaces opens New mob as a pop-up over the sandbox (inside it, not the whole of it), saying where it lives",
    mapHid && win?.owner === "builder" && /In the Builder/.test(win.where ?? "") && win.inside && win.share < 0.75 && win.console, JSON.stringify({ mapHid, ...win }));
  await shot("mob");
  const grip = await page.locator('[data-sandui-drop-in="mob"]').boundingBox();
  const wbox = await page.locator('[data-sandui-window="mob"]').boundingBox();
  /* into the world: left of the pop-up, low in the view */
  const tx = Math.max(cv.x + 40, wbox.x - 60), ty = cv.y + cv.height * 0.9;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(tx, ty, { steps: 12 });
  const ghost = await page.locator("[data-sandui-drop-ghost]").getAttribute("data-sandui-drop-ghost").catch(() => null);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const own = await page.locator('[data-sandui-window="mob"]').getAttribute("data-owner");
  check("12. its ⤓ grip dragged into the world makes it the sandbox's own", ghost === "over" && own === "sandbox", `ghost ${ghost}, owner ${own}`);
  await press('[data-sandui-window-close="mob"]');

  await press("[data-sandui-foot-interfaces]");
  await press('[data-sandui-open="questions"]');
  await page.waitForSelector('[data-sandui-builder-questions], [data-sandui-window="questions"] p', { timeout: 120_000 }).catch(() => {});
  const bq = await page.evaluate(() => { const w = document.querySelector('[data-sandui-window="questions"]'); return w ? { owner: w.getAttribute("data-owner"), builder: !!w.querySelector("[data-sandui-builder-questions]"), text: w.textContent.slice(0, 140) } : null; });
  await press('[data-sandui-drop-in="questions"]');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-sandui-question]')].some((x) => x.textContent.includes('SANDUI test: two croc takes')), null, { timeout: 120_000 }).catch(() => {});
  const sq = await page.evaluate(() => { const w = document.querySelector('[data-sandui-window="questions"]'); const all = w ? [...w.querySelectorAll("[data-sandui-question]")] : []; const takes = w ? [...w.querySelectorAll('[data-sandq-take^="sandui-test-round:"]')] : []; return w ? { owner: w.getAttribute("data-owner"), sand: !!w.querySelector("[data-sandui-sand-questions]"), takes: takes.map((t) => t.getAttribute("data-sandui-take")), verdicts: w.querySelectorAll('[data-sandq-tick^="sandui-test-round:"]').length, ids: all.map((x) => x.getAttribute("data-sandui-question")).slice(0, 12) } : null; });
  const g0 = await page.evaluate(() => window.__sandui.guests().length), b0 = await page.evaluate(() => window.__sandui.beams());
  await press('[data-sandui-take="croc_r2_t1"]').catch(() => {});
  await page.waitForFunction((n) => window.__sandui.guests().length > n, g0, { timeout: 180_000, polling: 500 }).catch(() => {});
  await page.waitForTimeout(400);
  const g1 = await page.evaluate(() => window.__sandui.guests().length), b1 = await page.evaluate(() => window.__sandui.beams());
  const looks = await page.locator('[data-sandui-look="croc_r2_t1"]').count();
  check("13. Questions: the Builder's first; dropped in, the sandbox's own lists the round's takes; Bring in teleports one in",
    bq?.owner === "builder" && sq?.owner === "sandbox" && sq.sand && sq.takes.join() === "croc_r2_t1,croc_r3_t1" && sq.verdicts === 2 && g1 === g0 + 1 && b1 === b0 + 1 && looks >= 1,
    `${JSON.stringify(bq)} | ${JSON.stringify(sq)} | guests ${g0}→${g1} beams ${b0}→${b1} look ${looks}`);
  await shot("questions");
  await press('[data-sandui-window-close="questions"]');

  await press("[data-sandui-foot-interfaces]");
  await press("[data-sandui-place-open]");
  await press('[data-sandui-place-icon="🧪"]');
  await press('[data-sandui-place-colour="#7bd389"]');
  await page.fill("[data-sandui-place-label]", "Mobs");
  const p0 = presses.length;
  await press("[data-sandui-place-go]");
  await page.waitForTimeout(800);
  const placed = page.locator("[data-sandui-placed]").first();
  const pb0 = await placed.boundingBox();
  const told = await placed.getAttribute("data-told");
  const said = presses.slice(p0).find((p) => /Sandbox button placed/.test(p.body?.text ?? ""));
  await page.mouse.move(pb0.x + pb0.width / 2, pb0.y + pb0.height / 2);
  await page.mouse.down(); await page.mouse.move(pb0.x + pb0.width / 2 - 140, pb0.y + pb0.height / 2 + 40, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const pb1 = await placed.boundingBox();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.sandbox.ui.v1") ?? "{}").buttons ?? []);
  await placed.click();
  await page.waitForTimeout(1500);
  const opened = await page.locator('[data-sandui-window="mob"]').count();
  check("14. Place a button: placed, the coordinator told (caught here), dragged, kept, and a press opens what it goes to",
    !!pb0 && told === "" && !!said && said.body.target === "coordinator" && Math.abs(pb1.x - (pb0.x - 140)) < 4 && kept.length === 1 && kept[0].icon === "🧪" && kept[0].colour === "#7bd389" && kept[0].told === true && opened === 1,
    `told ${told} | ${said ? said.body.text.split("\n")[1] : "no press"} | ${pb0?.x}→${pb1?.x} | kept ${JSON.stringify(kept)} | opened ${opened}`);
  await shot("placed");
  await press('[data-sandui-window-close="mob"]');

  const g2 = await page.evaluate(() => window.__sandui.guests().length), b2 = await page.evaluate(() => window.__sandui.beams());
  hideNew = false;
  await page.waitForFunction((n) => window.__sandui.guests().length > n, g2, { timeout: 180_000, polling: 500 }).catch(() => {});
  await page.waitForTimeout(500);
  const g3 = await page.evaluate(() => window.__sandui.guests().length), b3 = await page.evaluate(() => window.__sandui.beams());
  const saidNew = await page.locator("[data-sandui-said]").textContent().catch(() => "");
  check("15. a model a chat makes while the sandbox is open comes in by itself, built from its feet up", g3 === g2 + 1 && b3 === b2 + 1, `guests ${g2}→${g3} beams ${b2}→${b3} | ${saidNew}`);
  await shot("newin");

  const boxes = await panelBoxes(page, SANDBOX_PANELS);
  const bads = overlaps(boxes);
  check("16. no sandbox panel covers another (placed buttons on the 🧱 list)", bads.length === 0 && boxes.some((b) => b.name === "placed button"), JSON.stringify(bads));
} finally {
  await browser.close();
}
process.exit(done());
