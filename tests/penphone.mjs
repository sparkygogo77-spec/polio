#!/usr/bin/env node
/**
 * ✒️ PENPHONE: the phone as a pad for the sandbox on the PC, and the sandbox on the phone alone, with a stand-in pen.
 *
 *   PW_DEV=3832 node --import ../shared/pw-args.mjs tests/penphone.mjs http://localhost:3832 [shots folder]
 *
 * A real Helper of this branch and the Builder in one browser window, a phone-sized one beside it (127.0.0.1 stands in for
 * the Tailscale address; pen and touch come through the browser's own input, with pressure and lean):
 *  1. the square's address pairs the phone and opens the pad; the PC's picture shows there;
 *  F. fingers only (J's S24+ has no pen layer): draw, rub out, drag a part, undo, turn, the wheel;
 *  2. the pen draws on the phone: a mark, thicker when pressed harder, on the PC;
 *  3. the pen drags a part of the 1911: it moves on the PC, its note says so; a two-finger tap undoes it;
 *  4. one finger turns the view; the side button opens the wheel; no pen: a finger draws;
 *  5. how long a move takes to come back as a picture, measured;
 *  6. notes made alone reach the C-Panel's waiting notes; drawing turned off cuts the phone off;
 *  7. /phone/draw alone: draws, drags, keeps its notes over a reload, fits the phone both ways.
 *
 * Covers: src/features/phone/pen/PhoneHand.tsx, src/features/phone/pen/hands.ts, src/features/phone/pen/AloneSandbox.tsx, helper/server/phonePad.ts, helper/server/phonePage.ts, helper/server/server.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { PhoneLink } from "../helper/server/phone.ts";
import { Pairing } from "../helper/server/pairing.ts";
import { startHelperServer } from "../helper/server/server.ts";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3832").replace(/\/$/, ""), SHOTS = process.argv[3];
let fails = 0;
const check = (what, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${extra !== "" && !ok ? `  (${extra})` : ""}`); };
const tmp = mkdtempSync(join(tmpdir(), "penphone-")), PORT = await new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
writeFileSync(join(tmp, "lanes.json"), "{}");
const link = new PhoneLink({ stateDir: join(tmp, "state"), lanesFile: join(tmp, "lanes.json"), port: PORT, findIp: () => "127.0.0.1", testLoopback: true });
const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
const h = await startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: BASE, phone: link });
const on = await link.setOn(true);
link.setDraw(true);

const browser = await chromium.launch();
const until = async (f, ms = 8000) => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > ms) return null; await new Promise((r) => setTimeout(r, 80)); } };
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
/* the browser's own pen and touch */
const handOf = async (p) => {
  const c = await p.context().newCDPSession(p);
  const pen = (type, x, y, o = {}) => c.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "pen", tiltX: 30, tiltY: 5, button: o.side ? "right" : type === "mouseMoved" && !o.down ? "none" : "left", buttons: type === "mouseReleased" ? 0 : o.side ? 2 : o.down || type === "mousePressed" ? 1 : 0, force: type === "mouseReleased" ? 0 : (o.force ?? 0.5), clickCount: type === "mouseMoved" ? 0 : 1 });
  const line = async (a, b, o = {}) => { await pen("mousePressed", ...a, o); for (let i = 1; i <= 14; i++) { await pen("mouseMoved", a[0] + ((b[0] - a[0]) * i) / 14, a[1] + ((b[1] - a[1]) * i) / 14, { ...o, down: true }); await p.waitForTimeout(12); } await pen("mouseReleased", ...b, o); };
  const touch = (type, pts) => c.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id, radiusX: 4, radiusY: 4 })) });
  const swipe = async (a, b) => { await touch("touchStart", [a]); for (let i = 1; i <= 12; i++) { await touch("touchMove", [[a[0] + ((b[0] - a[0]) * i) / 12, a[1] + ((b[1] - a[1]) * i) / 12]]); await p.waitForTimeout(12); } await touch("touchEnd", []); };
  const tap2 = async (a, b) => { await touch("touchStart", [a, b]); await p.waitForTimeout(40); await touch("touchEnd", []); };
  const hold = async (a, ms) => { await touch("touchStart", [a]); await p.waitForTimeout(ms); await touch("touchEnd", []); };
  return { pen, line, swipe, tap2, hold };
};
const PHONE = { viewport: { width: 412, height: 880 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const errors = [];
try {
  /* ---- the PC */
  const pc = await (await browser.newContext({ viewport: { width: 1500, height: 850 } })).newPage();
  pc.on("pageerror", (e) => errors.push(`pc: ${e}`));
  await pc.addInitScript((port) => {
    localStorage.setItem("polio.phone.draw", "1");
    const real = window.fetch.bind(window);
    window.fetch = (u, o) => { const s = typeof u === "string" ? u : (u?.url ?? String(u)); if (s.startsWith("http://127.0.0.1:47821/phone/")) return real(s.replace(":47821", `:${port}`), o); if (s.startsWith("http://127.0.0.1:47821")) return Promise.reject(new TypeError("no helper in this test")); return real(u, o); };
  }, h.port);
  await pc.goto(`${BASE}/api/version`, { timeout: 300_000 });
  await seedBoard(pc, readBoard("pst"));
  /* a cold dev server may time a piece out and reload the page: opened again until it stays up */
  let id = null;
  for (let i = 0; i < 5 && !id; i++) {
    await pc.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    await pc.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 120_000, polling: 1000 }).catch(() => {});
    await pc.waitForTimeout(3000);
    const got = await pc.evaluate((u) => window.__floatModels.view({ name: "gun1911b_A", url: u, ext: "glb" }), `${BASE}/models/gun1911b_A.glb`).catch(() => null);
    const ready = () => pc.evaluate((k) => window.__floatModels.ready(k), got);
    if (got && (await until(ready, 120_000))) { await pc.waitForTimeout(9000); if (await ready().catch(() => false)) id = got; }
  }
  errors.length = 0;
  check("the 1911 is open on the PC", !!id);
  const gun = () => pc.evaluate((i) => { const st = window.__floatModels.smart(i), r = st.renderer.domElement.getBoundingClientRect(), out = []; st.root.updateMatrixWorld(true); st.root.traverse((o) => { if (!o.isMesh || !o.visible) return; o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(st.controls.target.clone()).applyMatrix4(o.matrixWorld), s = st.toScreen(c.clone()); const inGun = c.clone(); o.parent && st.root.getObjectByName("g_root").worldToLocal(inGun); out.push({ name: o.name, at: inGun.toArray(), x: (s.x - r.left) / r.width, y: (s.y - r.top) / r.height }); }); return { parts: out, eye: st.camera.position.toArray() }; }, id);
  const notes = () => pc.evaluate((i) => window.__floatModels.corrections(i), id);

  /* ---- 1. the phone, from the square */
  const phone = await (await browser.newContext(PHONE)).newPage();
  phone.on("pageerror", (e) => errors.push(`phone: ${e}`));
  await phone.goto(`${on.url}#code=${on.code}`);
  await phone.waitForURL("**/phone/pad", { timeout: 10_000 });
  check("1. the square pairs the phone and opens the pad", true);
  check("1. the PC's picture shows on the phone", !!(await until(() => phone.evaluate(() => document.querySelector("#pic").width > 400 && getComputedStyle(document.querySelector("#say")).display === "none"), 20_000)), await phone.locator("#say").innerText());
  const hand = await handOf(phone);
  const box = await phone.locator("#ink").boundingBox();
  const on1 = (x, y) => [box.x + x * box.width, box.y + y * box.height];

  /* ---- 2. draw */
  /* the view has settled (a busy PC takes a while to lay the gun on its anvil) */
  const steady = async () => { for (let i = 0, was = null; i < 40; i++) { const g = await gun(), s = g.parts.find((p) => p.name === "slide_mesh"); if (was && Math.hypot(s.x - was.x, s.y - was.y) < 0.002) return g; was = s; await pc.waitForTimeout(700); } return gun(); };
  const g0 = await steady();
  const mid = g0.parts.reduce((s, p) => [s[0] + p.x / g0.parts.length, s[1] + p.y / g0.parts.length], [0, 0]);
  /* ---- J's S24+: no pen layer, fingers only, nothing but fingers has touched the glass yet */
  const press = async (k) => { await phone.locator(`[data-pad-key="${k}"]`).click(); await until(() => phone.evaluate((x) => document.querySelector(`[data-pad-key="${x}"]`).getAttribute("aria-pressed") === "true", k)); await phone.waitForTimeout(150); };
  const held = (g) => g.parts.filter((p) => !p.name.startsWith("__"));
  const far = (p, q) => Math.hypot(...p.at.map((v, k) => v - q.at[k]));
  await hand.swipe(on1(mid[0] - .06, mid[1]), on1(mid[0] + .06, mid[1] + .02));
  check("F. one finger draws a note, no key pressed first", !!(await until(async () => (await notes()).length === 1)));
  await press("rub");
  await hand.swipe(on1(mid[0], mid[1] - .12), on1(mid[0], mid[1] + .12));
  check("F. Rub out: a finger across it takes it off", !!(await until(async () => (await notes()).length === 0)));
  await press("move");
  const f0 = await steady(), fs0 = f0.parts.find((p) => p.name === "slide_mesh");
  await hand.swipe(on1(fs0.x, fs0.y), on1(fs0.x + .12, fs0.y - .15));
  await phone.waitForTimeout(1200);
  const f1 = await gun();
  check("F. Move: a finger drags the slide and it stays there, alone", held(f1).filter((p) => far(p, f0.parts.find((q) => q.name === p.name)) > 1e-4).map((p) => p.name).join() === "slide_mesh" && (await notes()).some((c) => /^Move the slide/.test(c.words)));
  await shot(phone, "finger-dragged");
  await hand.tap2(on1(.3, .3), on1(.7, .7));
  check("F. a two-finger tap puts it back", !!(await until(async () => (await notes()).length === 0 && far((await gun()).parts.find((p) => p.name === "slide_mesh"), fs0) < 1e-4)));
  const e0 = (await gun()).eye;
  await press("turn");
  await hand.swipe(on1(.3, .6), on1(.4, .6));
  check("F. Turn: one finger turns the view and leaves no mark", !!(await until(async () => Math.hypot(...(await gun()).eye.map((v, i) => v - e0[i])) > 0.01)) && (await notes()).length === 0);
  await hand.swipe(on1(.4, .6), on1(.3, .6));
  await press("draw");
  await hand.hold(on1(.5, .5), 900);
  check("F. a finger held still opens the wheel, and leaves no mark", !!(await until(() => phone.evaluate(() => document.querySelector("#wheel").classList.contains("on")))) && (await notes()).length === 0);
  await hand.hold(on1(.5, .5), 40);
  check("F. a tap in its middle shuts it", !!(await until(() => phone.evaluate(() => !document.querySelector("#wheel").classList.contains("on")))));
  check("F. every key is a full finger wide", await phone.evaluate(() => [...document.querySelectorAll("#bar > *")].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 43 && r.height >= 44 && r.right <= innerWidth + 1; })));

  const p0 = await steady(), mid2 = p0.parts.reduce((q, p) => [q[0] + p.x / p0.parts.length, q[1] + p.y / p0.parts.length], [0, 0]);
  mid[0] = mid2[0]; mid[1] = mid2[1];
  await hand.line(on1(mid[0] - .06, mid[1]), on1(mid[0] + .06, mid[1] + .02), { force: 0.15 });
  const n1 = await until(async () => { const n = await notes(); return n.length === 1 ? n : null; });
  check("2. a line drawn on the phone is a note on the PC", !!n1);
  const width = () => pc.evaluate((i) => window.__floatModels.smart(i).overlay.children.map((g) => g.children[1].material.linewidth), id);
  const thin = (await width()).at(-1);
  await phone.locator('[data-pad-key="draw"]').click();
  await hand.line(on1(mid[0] - .05, mid[1] - .05), on1(mid[0] + .05, mid[1] - .05), { force: 0.95 });
  await until(async () => (await width()).length === 2);
  const thick = (await width()).at(-1);
  check("2. pressed harder, the line is thicker", thick > thin + 3, `${thin} then ${thick}`);
  check("2. the note carries its part and camera, as the mouse's do", !!n1?.[0]?.strokes?.[0]?.camera && n1[0].strokes[0].parts.length > 0, JSON.stringify(n1?.[0]?.strokes?.[0]?.parts));
  await shot(phone, "pad-drawn"); await shot(pc, "pc-drawn");

  /* ---- 3. drag a part */
  await phone.locator('[data-pad-key="move"]').click();
  await until(() => phone.evaluate(() => document.querySelector('[data-pad-key="move"]').getAttribute("aria-pressed") === "true"));
  await hand.pen("mouseMoved", ...on1(.02, .02)); await phone.waitForTimeout(200);
  const before = await steady(), slide = before.parts.find((p) => p.name === "slide_mesh");
  await hand.line(on1(slide.x, slide.y), on1(slide.x + .12, slide.y - .15));
  await phone.waitForTimeout(1200);
  const after = await until(async () => { const g = await gun(); return g.parts.some((p, i) => Math.hypot(...p.at.map((v, k) => v - before.parts[i].at[k])) > 1e-4) ? g : null; });
  const moved = after ? after.parts.filter((p, i) => !p.name.startsWith("__") && Math.hypot(...p.at.map((v, k) => v - before.parts[i].at[k])) > 1e-4).map((p) => p.name) : [];
  check("3. the pen drags the slide: it moves on the PC and stays, the rest of the gun does not", moved.join() === "slide_mesh", moved.join());
  const mv = (await until(async () => { const n = await notes(); return n.find((c) => /^Move the /.test(c.words)) ? n : null; }))?.at(-1);
  check("3. the drag is a note in words", /^Move the .+: .+(up|right|left|back|forward|down)/.test(mv?.words ?? ""), mv?.words);
  console.log(`     moved: ${moved.join(", ")} · note: ${mv?.words} · phone says: ${await phone.locator("#what").innerText()} · delay ${await phone.locator("#ms").innerText()}`);
  await phone.waitForTimeout(400);
  await shot(phone, "pad-dragged"); await shot(pc, "pc-dragged");
  await hand.tap2(on1(.3, .3), on1(.7, .7));
  check("3. a two-finger tap puts it back", !!(await until(async () => { const g = await gun(); return g.parts.every((p, i) => Math.hypot(...p.at.map((v, k) => v - before.parts[i].at[k])) < 1e-4) && !(await notes()).some((c) => /^Move the /.test(c.words)); })));

  /* ---- 4. fingers, the wheel, no pen */
  await phone.waitForTimeout(700);
  const eye = (await gun()).eye;
  await hand.swipe(on1(.3, .6), on1(.7, .6));
  check("4. one finger turns the view", !!(await until(async () => Math.hypot(...(await gun()).eye.map((v, i) => v - eye[i])) > 0.01)));
  await hand.pen("mousePressed", ...on1(.5, .5), { side: true });
  check("4. the side button held opens the wheel on both", !!(await until(() => phone.evaluate(() => document.querySelector("#wheel").classList.contains("on")))) && !!(await until(async () => (await pc.locator("[data-pen-wheel]").count()) === 1)));
  await shot(phone, "pad-wheel");
  for (let i = 1; i <= 6; i++) await hand.pen("mouseMoved", on1(.5, .5)[0], on1(.5, .5)[1] - i * 10, { side: true, down: true });
  await hand.pen("mouseReleased", on1(.5, .5)[0], on1(.5, .5)[1] - 60, { side: true });
  check("4. up on the wheel is Draw", !!(await until(() => phone.evaluate(() => document.querySelector('[data-pad-key="draw"]').getAttribute("aria-pressed") === "true"))));
  await phone.locator("#words").fill("finer cross hatch here");
  check("4. words typed on the phone are the note's words", !!(await until(async () => (await notes()).some((c) => c.words === "finer cross hatch here"))));

  /* ---- 5. how long it takes */
  await phone.waitForTimeout(700);
  await hand.swipe(on1(.3, .6), on1(.6, .62)); await hand.swipe(on1(.6, .6), on1(.3, .62));
  await phone.waitForTimeout(500);
  /* one way: from the finger's event on the phone to the PC's view having turned (both pages read this PC's clock) */
  await pc.evaluate((i) => { const st = window.__floatModels.smart(i); let was = st.camera.position.clone(); window.__turned = []; const f = () => { if (st.camera.position.distanceTo(was) > 1e-4) { window.__turned.push(Date.now()); was = st.camera.position.clone(); } requestAnimationFrame(f); }; f(); }, id);
  await phone.evaluate(() => { window.__went = []; document.querySelector("#view").addEventListener("pointermove", () => window.__went.push(Date.now()), true); });
  const cdp = await phone.context().newCDPSession(phone), one = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: on1(x, .6)[0], y: on1(x, .6)[1], id: 0, radiusX: 4, radiusY: 4 }] });
  await one("touchStart", .3); await one("touchMove", .34); await phone.waitForTimeout(700);
  const ways = [];
  for (let i = 1; i <= 15; i++) { await pc.evaluate(() => { window.__turned.length = 0; }); await phone.evaluate(() => { window.__went.length = 0; }); await one("touchMove", .34 + i * .02); await phone.waitForTimeout(260); const a = await phone.evaluate(() => window.__went[0]), b = await pc.evaluate(() => window.__turned[0]); if (a && b) ways.push(b - a); }
  await one("touchEnd", 0);
  ways.sort((a, b) => a - b);
  console.log(`     MEASURED one way, phone to the PC's view: middle ${ways[ways.length >> 1]} ms, worst ${ways.at(-1)} ms of ${ways.length} (no Wi-Fi in it)`);
  check("5. the PC shows a move in under 50 ms", ways.length > 8 && ways[ways.length >> 1] < 50, ways.join());
  const ms = Number(await phone.locator("#ms").getAttribute("data-ms"));
  console.log(`     MEASURED: a finger's move is back on the phone as a picture in ${ms} ms (middle of the last 30, both on this PC, no Wi-Fi in it)`);
  check("5. the phone measures its own delay", ms > 0);

  /* ---- 6. notes made alone; off */
  const away = await phone.context().newPage();
  await phone.context().route("https://polio-two.vercel.app/**", (r) => r.fulfill({ contentType: "text/html", body: "<p>alone</p>" }));
  await away.goto("https://polio-two.vercel.app/phone/draw");
  const kept = await away.evaluate(({ url }) => new Promise((done) => {
    const w = window.open(url, "polio-pad");
    addEventListener("message", (e) => { if (e.data?.ready) w.postMessage({ notes: [{ id: "alone-note-1", at: "2026-12-14T10:00:00Z", model: "1911 A", what: "the slide", words: "shorter here", picture: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==" }] }, new URL(url).origin); if (e.data?.kept) done(e.data.kept); });
    setTimeout(() => done(null), 15000);
  }), { url: `http://127.0.0.1:${PORT}/phone/pad` });
  check("6. the PC says which notes it has", kept?.[0] === "alone-note-1", JSON.stringify(kept));
  check("6. the note waits in the C-Panel with the Builder's own", !!(await until(() => pc.evaluate(() => Object.values(localStorage).some((v) => v.includes("From your phone") && v.includes("shorter here"))), 6000)) );
  link.setDraw(false);
  const pads = phone.context().pages().filter((p) => p.url().endsWith("/phone/pad"));
  check("6. turned off, every pad says so", (await Promise.all(pads.map((p) => until(async () => /Drawing is off|took over/.test(await p.locator("#say").innerText()), 12_000)))).every(Boolean));
  await phone.context().close(); await pc.context().close();

  /* ---- 7. alone */
  const solo = await (await browser.newContext(PHONE)).newPage();
  solo.on("pageerror", (e) => errors.push(`alone: ${e}`));
  await solo.goto(`${BASE}/phone/draw`, { timeout: 300_000 });
  check("7. the sandbox opens on the phone alone", !!(await until(() => solo.locator('[data-alone="ready"]').count(), 180_000)));
  await solo.waitForTimeout(6000);
  const sh = await handOf(solo), v = await solo.locator(".pen-view").boundingBox(), slideAt = () => solo.evaluate(() => { const st = window.__penAlone.stage, o = st.root.getObjectByName("slide_mesh"); o.geometry.computeBoundingBox(); const e = st.toScreen(o.geometry.boundingBox.getCenter(st.controls.target.clone()).applyMatrix4(o.matrixWorld)); return [e.x, e.y]; });
  let c = await slideAt();
  for (let i = 0; i < 40; i++) { await solo.waitForTimeout(700); const n = await slideAt(), still = Math.hypot(n[0] - c[0], n[1] - c[1]) < 1; c = n; if (still && i > 2) break; }
  const eyeAlone = () => solo.evaluate(() => window.__penAlone.stage.camera.position.toArray()), ea = await eyeAlone();
  await sh.swipe([c[0] - 50, c[1]], [c[0] + 50, c[1] + 8]);
  await solo.waitForTimeout(400);
  check("7. drawing with a finger does not turn the view too", Math.hypot(...(await eyeAlone()).map((x, i) => x - ea[i])) < 0.01);
  check("7. a mark waits on the phone", !!(await until(() => solo.locator('[data-alone-send="1"]').count())));
  await solo.locator('[data-alone-key="move"]').click();
  await sh.swipe(c, [c[0] + 60, c[1] - 70]);
  check("7. a drag alone is a note too", !!(await until(() => solo.evaluate(() => JSON.parse(localStorage.getItem("polio.phone.waiting") ?? "[]").some((n) => /^Move the .*:/.test(n.words) && n.picture.startsWith("data:image"))))), await solo.evaluate(() => (localStorage.getItem("polio.phone.waiting") ?? "").replace(/base64,[^"]+/g, "…").slice(0, 500)));
  await shot(solo, "alone-upright");
  const fits = () => solo.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r(".pen-bar"), b = r(".pen-view"), d = r(".pen-foot"), hit = (p, q) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1; return !hit(a, b) && !hit(b, d) && !hit(a, d) && b.width > 250 && b.height > 250 && d.bottom <= innerHeight + 1 && d.right <= innerWidth + 1; });
  check("7. upright: the keys, the view and the words never overlap", await fits());
  await solo.setViewportSize({ width: 880, height: 400 });
  await solo.waitForTimeout(600);
  check("7. on its side too", await fits());
  await shot(solo, "alone-side");
  await solo.reload();
  check("7. the notes are still there after a reload", !!(await until(() => solo.locator('[data-alone-send="2"]').count(), 60_000)));
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 600));
} catch (e) { for (const c of browser.contexts()) for (const p of c.pages()) console.log(p.url(), (await p.evaluate(() => [performance.now() | 0, !!window.__floatModels, document.querySelector("[data-phone-hand]") ? "hand" : "", document.body.innerText.slice(0, 160)].join(" | ")).catch(() => "?")).replace(/\n/g, " ")); check("the run finished", false, String(e).slice(0, 400)); console.log(errors.join("\n").slice(0, 800)); }
finally { await browser.close(); await link.stop(); await h.close?.(); rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? `${fails} FAILED` : "all green");
process.exit(fails ? 1 : 0);
